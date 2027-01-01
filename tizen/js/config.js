/*
 * Configuration loader and persistence (ES5 for Tizen 3.0 / Chromium M47).
 *
 * Precedence: DEFAULTS < window.WEATHERCLOCK_LOCAL_CONFIG < localStorage overrides.
 * Never logs or prints the Home Assistant token.
 */
(function (root) {
    'use strict';

    var STORAGE_KEY = 'wc_settings_v1';

    var DEFAULTS = {
        language: 'it',
        units: 'celsius',
        clock24h: true,
        aqiScale: 'european',
        location: {
            auto: true,
            name: '',
            lat: null,
            lon: null
        },
        weatherHttpFallback: true,
        weatherApiBase: '',
        homeAssistant: {
            url: '',
            token: '',
            rooms: []
        },
        webcams: [
            {
                name: 'Monte Pora \u00B7 Pian del Termen',
                url: 'https://live-image.panomax.com/cams/3651/recent_reduced.jpg',
                mode: 'panorama',
                cropX: 0.155,
                cropY: 0.185,
                zoom: 1.0,
                haCameraEntity: '',
                panomaxCamId: '3651'
            },
            {
                name: 'Presolana Donico',
                url: 'https://www.presolana.family/webcam/presolanadonico.jpg',
                mode: 'standard',
                cropX: 0.5,
                cropY: 0.5,
                zoom: 1.0,
                haCameraEntity: '',
                panomaxCamId: ''
            }
        ]
    };

    function isFiniteNum(v) {
        return typeof v === 'number' && isFinite(v) && !isNaN(v);
    }

    function trimStr(s) {
        if (typeof s !== 'string') {
            return '';
        }
        return s.replace(/^\s+|\s+$/g, '');
    }

    function stripTrailingSlash(url) {
        var s = trimStr(url);
        while (s.length > 0 && s.charAt(s.length - 1) === '/') {
            s = s.substring(0, s.length - 1);
        }
        return s;
    }

    function startsWith(str, prefix) {
        return typeof str === 'string' && str.indexOf(prefix) === 0;
    }

    function endsWith(str, suffix) {
        if (typeof str !== 'string' || suffix.length > str.length) {
            return false;
        }
        return str.indexOf(suffix, str.length - suffix.length) !== -1;
    }

    /*
     * Mirrors Android Home.urlAllowed():
     * Allows https:// anywhere, and http:// only for LAN / private / local hosts.
     */
    function isUrlAllowed(rawUrl) {
        var url = trimStr(rawUrl);
        if (!url) {
            return false;
        }
        var lower = url.toLowerCase();
        if (startsWith(lower, 'https://')) {
            return url.length > 8;
        }
        if (!startsWith(lower, 'http://')) {
            return false;
        }
        var rest = lower.substring(7);
        var slashIdx = rest.indexOf('/');
        var hostPort = slashIdx >= 0 ? rest.substring(0, slashIdx) : rest;
        if (!hostPort) {
            return false;
        }
        var host = hostPort;
        if (host.charAt(0) === '[') {
            var endBracket = host.indexOf(']');
            host = endBracket > 0 ? host.substring(1, endBracket) : host;
        } else {
            var colonIdx = host.indexOf(':');
            if (colonIdx >= 0) {
                host = host.substring(0, colonIdx);
            }
        }
        if (!host) {
            return false;
        }
        if (host === 'localhost' || host === '::1') {
            return true;
        }
        if (host.indexOf('.') === -1 && host.indexOf(':') === -1) {
            return true;
        }
        if (endsWith(host, '.local') ||
            endsWith(host, '.lan') ||
            endsWith(host, '.home') ||
            endsWith(host, '.internal') ||
            endsWith(host, '.home.arpa')) {
            return true;
        }
        var parts = host.split('.');
        if (parts.length === 4) {
            var a = parseInt(parts[0], 10);
            var b = parseInt(parts[1], 10);
            var c = parseInt(parts[2], 10);
            var d = parseInt(parts[3], 10);
            if (!isNaN(a) && !isNaN(b) && !isNaN(c) && !isNaN(d) &&
                a >= 0 && a <= 255 && b >= 0 && b <= 255 &&
                c >= 0 && c <= 255 && d >= 0 && d <= 255) {
                if (a === 127 || a === 10) {
                    return true;
                }
                if (a === 192 && b === 168) {
                    return true;
                }
                if (a === 172 && b >= 16 && b <= 31) {
                    return true;
                }
            }
        }
        return false;
    }

    function normalizeRooms(rawRooms) {
        var out = [];
        if (!rawRooms || typeof rawRooms.length !== 'number') {
            return out;
        }
        var i;
        for (i = 0; i < rawRooms.length; i++) {
            var r = rawRooms[i];
            if (!r || typeof r !== 'object') {
                continue;
            }
            var entity = trimStr(r.entity);
            if (!entity) {
                continue;
            }
            var name = trimStr(r.name) || ('Stanza ' + (out.length + 1));
            var humidityEntity = trimStr(r.humidityEntity || r.humidity || '');
            out.push({
                name: name,
                entity: entity,
                humidityEntity: humidityEntity
            });
        }
        return out;
    }

    function clampNum(v, min, max, fallback) {
        if (!isFiniteNum(v)) {
            return fallback;
        }
        if (v < min) { return min; }
        if (v > max) { return max; }
        return v;
    }

    function extractPanomaxId(url) {
        if (typeof url !== 'string' || url.indexOf('panomax.com') === -1) {
            return '';
        }
        var m = url.match(/\/cams\/(\d+)\//);
        return m ? m[1] : '';
    }

    function normalizeWebcams(rawCams) {
        var out = [];
        if (!rawCams || typeof rawCams.length !== 'number') {
            return out;
        }
        var i;
        for (i = 0; i < rawCams.length; i++) {
            var c = rawCams[i];
            if (!c || typeof c !== 'object') {
                continue;
            }
            var url = trimStr(c.url || '');
            var haCam = trimStr(c.haCameraEntity || '');
            if (!url && !haCam) {
                continue;
            }
            var mode = c.mode === 'panorama' ? 'panorama' : 'standard';
            var panoId = trimStr(c.panomaxCamId || '') || extractPanomaxId(url);
            out.push({
                name: trimStr(c.name) || ('Webcam ' + (out.length + 1)),
                url: url,
                mode: mode,
                cropX: clampNum(c.cropX, 0, 1, mode === 'panorama' ? 0.1 : 0.5),
                cropY: clampNum(c.cropY, 0, 1, 0.5),
                zoom: clampNum(c.zoom, 1, 4, 1.0),
                haCameraEntity: haCam,
                panomaxCamId: panoId
            });
        }
        return out;
    }

    function cloneBase() {
        return {
            language: DEFAULTS.language,
            units: DEFAULTS.units,
            clock24h: DEFAULTS.clock24h,
            aqiScale: DEFAULTS.aqiScale,
            location: {
                auto: DEFAULTS.location.auto,
                name: DEFAULTS.location.name,
                lat: DEFAULTS.location.lat,
                lon: DEFAULTS.location.lon
            },
            weatherHttpFallback: DEFAULTS.weatherHttpFallback,
            weatherApiBase: DEFAULTS.weatherApiBase,
            homeAssistant: {
                url: '',
                token: '',
                rooms: []
            },
            webcams: normalizeWebcams(DEFAULTS.webcams)
        };
    }

    function applyLayer(target, src) {
        if (!src || typeof src !== 'object') {
            return target;
        }
        if (src.language === 'it' || src.language === 'en') {
            target.language = src.language;
        }
        if (src.units === 'celsius' || src.units === 'fahrenheit') {
            target.units = src.units;
        }
        if (typeof src.clock24h === 'boolean') {
            target.clock24h = src.clock24h;
        }
        if (src.aqiScale === 'european' || src.aqiScale === 'us') {
            target.aqiScale = src.aqiScale;
        }
        if (typeof src.weatherHttpFallback === 'boolean') {
            target.weatherHttpFallback = src.weatherHttpFallback;
        }
        if (typeof src.weatherApiBase === 'string') {
            target.weatherApiBase = stripTrailingSlash(src.weatherApiBase);
        }
        if (src.location && typeof src.location === 'object') {
            if (typeof src.location.auto === 'boolean') {
                target.location.auto = src.location.auto;
            }
            if (typeof src.location.name === 'string') {
                target.location.name = trimStr(src.location.name);
            }
            if (isFiniteNum(src.location.lat)) {
                target.location.lat = src.location.lat;
            } else if (src.location.lat === null) {
                target.location.lat = null;
            }
            if (isFiniteNum(src.location.lon)) {
                target.location.lon = src.location.lon;
            } else if (src.location.lon === null) {
                target.location.lon = null;
            }
        }
        if (src.homeAssistant && typeof src.homeAssistant === 'object') {
            if (typeof src.homeAssistant.url === 'string') {
                target.homeAssistant.url = stripTrailingSlash(src.homeAssistant.url);
            }
            if (typeof src.homeAssistant.token === 'string') {
                target.homeAssistant.token = trimStr(src.homeAssistant.token);
            }
            if (src.homeAssistant.rooms && typeof src.homeAssistant.rooms.length === 'number') {
                target.homeAssistant.rooms = normalizeRooms(src.homeAssistant.rooms);
            }
        }
        if (src.webcams && typeof src.webcams.length === 'number') {
            target.webcams = normalizeWebcams(src.webcams);
        }
        return target;
    }

    function readStorage(storageObj) {
        var st = storageObj || (typeof root.localStorage !== 'undefined' ? root.localStorage : null);
        if (!st) {
            return null;
        }
        try {
            var raw = st.getItem(STORAGE_KEY);
            if (!raw) {
                return null;
            }
            return JSON.parse(raw);
        } catch (e) {
            return null;
        }
    }

    function writeStorage(overrides, storageObj) {
        var st = storageObj || (typeof root.localStorage !== 'undefined' ? root.localStorage : null);
        if (!st) {
            return false;
        }
        try {
            st.setItem(STORAGE_KEY, JSON.stringify(overrides));
            return true;
        } catch (e) {
            return false;
        }
    }

    function load(localConfigOverride, storageObj) {
        var cfg = cloneBase();
        var localLayer = typeof localConfigOverride !== 'undefined'
            ? localConfigOverride
            : root.WEATHERCLOCK_LOCAL_CONFIG;
        applyLayer(cfg, localLayer);
        var saved = readStorage(storageObj);
        applyLayer(cfg, saved);
        return cfg;
    }

    function saveOverrides(patch, storageObj) {
        var current = readStorage(storageObj) || {};
        if (patch.language === 'it' || patch.language === 'en') {
            current.language = patch.language;
        }
        if (patch.units === 'celsius' || patch.units === 'fahrenheit') {
            current.units = patch.units;
        }
        if (typeof patch.clock24h === 'boolean') {
            current.clock24h = patch.clock24h;
        }
        if (patch.aqiScale === 'european' || patch.aqiScale === 'us') {
            current.aqiScale = patch.aqiScale;
        }
        if (patch.location && typeof patch.location === 'object') {
            current.location = {
                auto: !!patch.location.auto,
                name: trimStr(patch.location.name || ''),
                lat: isFiniteNum(patch.location.lat) ? patch.location.lat : null,
                lon: isFiniteNum(patch.location.lon) ? patch.location.lon : null
            };
        }
        writeStorage(current, storageObj);
        return load(undefined, storageObj);
    }

    function resetOverrides(storageObj) {
        var st = storageObj || (typeof root.localStorage !== 'undefined' ? root.localStorage : null);
        if (st) {
            try {
                st.removeItem(STORAGE_KEY);
            } catch (e) {
                // Ignore storage errors
            }
        }
        return load(undefined, storageObj);
    }

    /*
     * Safe host summary for Settings UI (never reveals path/credentials/token).
     */
    function displayHost(rawUrl) {
        var url = trimStr(rawUrl);
        if (!url) {
            return '';
        }
        var idx = url.indexOf('://');
        var body = idx >= 0 ? url.substring(idx + 3) : url;
        var slash = body.indexOf('/');
        return slash >= 0 ? body.substring(0, slash) : body;
    }

    var api = {
        STORAGE_KEY: STORAGE_KEY,
        DEFAULTS: DEFAULTS,
        isUrlAllowed: isUrlAllowed,
        load: load,
        saveOverrides: saveOverrides,
        resetOverrides: resetOverrides,
        displayHost: displayHost
    };

    root.WeatherClock = root.WeatherClock || {};
    root.WeatherClock.Config = api;
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    }
}(typeof window !== 'undefined' ? window : global));
