/*
 * Home Assistant Indoor Rooms Client (ES5 for Tizen 3.0 / Chromium M47).
 *
 * Supports dynamic list of N rooms with climate.* thermostats (temperature,
 * humidity, setpoint, heating/cooling action) and sensor.* temperature sensors
 * (+ optional separate humidity sensor). Never logs or displays the HA token.
 */
(function (root) {
    'use strict';

    var CACHE_KEY = 'wc_home_cache_v1';
    var REFRESH_MS = 5 * 60 * 1000;   // 5 minutes
    var TOO_OLD_MS = 60 * 60 * 1000;  // 1 hour
    var TIMEOUT_MS = 8000;

    var lastStatus = {
        code: 'unconfigured',
        roomsOk: 0,
        roomsTotal: 0
    };

    function getNet() {
        return root.WeatherClock && root.WeatherClock.Net;
    }

    function getConfigMod() {
        return root.WeatherClock && root.WeatherClock.Config;
    }

    function parseNum(v) {
        if (typeof v === 'number') {
            return isFinite(v) && !isNaN(v) ? v : NaN;
        }
        if (typeof v === 'string') {
            if (!v || v === 'unavailable' || v === 'unknown' || v === 'none') {
                return NaN;
            }
            var n = parseFloat(v);
            return isFinite(n) && !isNaN(n) ? n : NaN;
        }
        return NaN;
    }

    function isFiniteNum(v) {
        return typeof v === 'number' && isFinite(v) && !isNaN(v);
    }

    function parseRoomState(roomDef, stateJson, humidityJson) {
        var entity = roomDef.entity || '';
        var isClimate = entity.indexOf('climate.') === 0;
        var out = {
            name: roomDef.name || entity,
            entity: entity,
            isClimate: isClimate,
            mode: '',
            action: '',
            temp: NaN,
            humidity: NaN,
            target: NaN,
            low: NaN,
            high: NaN,
            valid: false
        };

        if (stateJson && typeof stateJson === 'object') {
            if (isClimate) {
                var attrs = stateJson.attributes || {};
                out.mode = typeof stateJson.state === 'string' ? stateJson.state : '';
                if (out.mode === 'unavailable' || out.mode === 'unknown') {
                    out.mode = '';
                }
                out.temp = parseNum(attrs.current_temperature);
                out.action = typeof attrs.hvac_action === 'string' ? attrs.hvac_action : '';
                out.target = parseNum(attrs.temperature);
                out.low = parseNum(attrs.target_temp_low);
                out.high = parseNum(attrs.target_temp_high);
                out.humidity = parseNum(attrs.current_humidity);
            } else {
                out.temp = parseNum(stateJson.state);
            }
        }

        if (isNaN(out.humidity) && humidityJson && typeof humidityJson === 'object') {
            out.humidity = parseNum(humidityJson.state);
        }

        out.valid = !isNaN(out.temp);
        return out;
    }

    function formatSetpoint(room, i18nPack) {
        if (!room || !room.isClimate) {
            return '';
        }
        var prefix = (i18nPack && i18nPack.setPrefix) ? i18nPack.setPrefix : 'IMP ';
        var offWord = (i18nPack && i18nPack.setOff) ? i18nPack.setOff : 'SPENTO';

        if (room.mode === 'off') {
            return prefix + offWord;
        }
        if (isFiniteNum(room.low) && isFiniteNum(room.high)) {
            return prefix + Math.round(room.low) + '\u2013' + Math.round(room.high) + '\u00B0';
        }
        if (isFiniteNum(room.target)) {
            return prefix + Math.round(room.target) + '\u00B0';
        }
        return '';
    }

    function readCache() {
        if (typeof root.localStorage === 'undefined') {
            return null;
        }
        try {
            var raw = root.localStorage.getItem(CACHE_KEY);
            if (!raw) {
                return null;
            }
            var parsed = JSON.parse(raw);
            if (!parsed || typeof parsed.fetchedAt !== 'number' || !parsed.rooms) {
                return null;
            }
            return parsed;
        } catch (e) {
            return null;
        }
    }

    function writeCache(snapshot) {
        if (typeof root.localStorage === 'undefined') {
            return;
        }
        try {
            root.localStorage.setItem(CACHE_KEY, JSON.stringify(snapshot));
        } catch (e) {
            // Ignore storage errors
        }
    }

    function isExpired(snapshot, nowMs) {
        if (!snapshot || typeof snapshot.fetchedAt !== 'number') {
            return true;
        }
        var now = typeof nowMs === 'number' ? nowMs : new Date().getTime();
        return (now - snapshot.fetchedAt) > TOO_OLD_MS;
    }

    function isConfigured(cfg) {
        var ha = cfg && cfg.homeAssistant;
        return !!(ha && ha.url && ha.token && ha.rooms && ha.rooms.length > 0);
    }

    function fetchSingleRoom(ha, roomDef, callback) {
        var net = getNet();
        var headers = { 'Authorization': 'Bearer ' + ha.token };
        var stateUrl = ha.url + '/api/states/' + encodeURIComponent(roomDef.entity);

        net.getJson(stateUrl, { timeoutMs: TIMEOUT_MS, headers: headers }, function (err, stateJson, meta) {
            if (err) {
                callback(err, null, meta ? meta.status : 0);
                return;
            }
            var firstPass = parseRoomState(roomDef, stateJson, null);
            if (isNaN(firstPass.humidity) && roomDef.humidityEntity) {
                var humUrl = ha.url + '/api/states/' + encodeURIComponent(roomDef.humidityEntity);
                net.getJson(humUrl, { timeoutMs: TIMEOUT_MS, headers: headers }, function (hErr, humJson) {
                    var combined = parseRoomState(roomDef, stateJson, hErr ? null : humJson);
                    callback(null, combined, 200);
                });
                return;
            }
            callback(null, firstPass, 200);
        });
    }

    function fetchRooms(cfg, callback) {
        if (!isConfigured(cfg)) {
            lastStatus = { code: 'unconfigured', roomsOk: 0, roomsTotal: 0 };
            callback(null, null);
            return;
        }

        var ha = cfg.homeAssistant;
        var configMod = getConfigMod();
        if (configMod && !configMod.isUrlAllowed(ha.url)) {
            lastStatus = { code: 'invalid_url', roomsOk: 0, roomsTotal: ha.rooms.length };
            callback(new Error('Home Assistant URL not allowed'), null);
            return;
        }

        var total = ha.rooms.length;
        var results = new Array(total);
        var completed = 0;
        var authFailed = false;
        var networkFailed = false;
        var i;

        function onDone(idx, err, roomData, status) {
            if (err) {
                if (status === 401 || status === 403) {
                    authFailed = true;
                } else if (status === 0) {
                    networkFailed = true;
                }
                results[idx] = null;
            } else {
                results[idx] = roomData;
            }
            completed += 1;
            if (completed < total) {
                return;
            }

            var validRooms = [];
            var hasThermostat = false;
            var j;
            for (j = 0; j < results.length; j++) {
                if (results[j] && results[j].valid) {
                    validRooms.push(results[j]);
                    if (results[j].isClimate && results[j].mode) {
                        hasThermostat = true;
                    }
                }
            }

            if (authFailed) {
                lastStatus = { code: 'auth_error', roomsOk: 0, roomsTotal: total };
                callback(new Error('Home Assistant token refused'), null);
                return;
            }

            if (validRooms.length === 0) {
                lastStatus = {
                    code: networkFailed ? 'network_error' : 'no_readings',
                    roomsOk: 0,
                    roomsTotal: total
                };
                callback(new Error(lastStatus.code), null);
                return;
            }

            var snapshot = {
                fetchedAt: new Date().getTime(),
                rooms: validRooms,
                hasThermostat: hasThermostat
            };
            lastStatus = { code: 'ok', roomsOk: validRooms.length, roomsTotal: total };
            writeCache(snapshot);
            callback(null, snapshot);
        }

        for (i = 0; i < total; i++) {
            (function (index) {
                fetchSingleRoom(ha, ha.rooms[index], function (err, data, status) {
                    onDone(index, err, data, status);
                });
            }(i));
        }
    }

    function getLastStatus() {
        return lastStatus;
    }

    var api = {
        REFRESH_MS: REFRESH_MS,
        TOO_OLD_MS: TOO_OLD_MS,
        parseRoomState: parseRoomState,
        formatSetpoint: formatSetpoint,
        loadCached: readCache,
        isExpired: isExpired,
        isConfigured: isConfigured,
        fetchRooms: fetchRooms,
        getLastStatus: getLastStatus
    };

    root.WeatherClock = root.WeatherClock || {};
    root.WeatherClock.Home = api;
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    }
}(typeof window !== 'undefined' ? window : global));
