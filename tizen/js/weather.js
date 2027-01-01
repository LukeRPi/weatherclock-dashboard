/*
 * Open-Meteo Forecast, Air Quality, Geocoding, and IP Geolocation (ES5).
 * Mirrors Android Weather.java timing, caching, and staleness rules,
 * plus European AQI support and HTTPS -> HTTP fallback for Tizen 3.0.
 */
(function (root) {
    'use strict';

    var CACHE_KEY = 'wc_weather_cache_v1';
    var GEO_KEY = 'wc_geo_cache_v1';

    var REFRESH_MS = 30 * 60 * 1000;      // 30 minutes
    var STALE_MS = 20 * 60 * 1000;        // 20 minutes
    var TOO_OLD_MS = 6 * 60 * 60 * 1000;  // 6 hours
    var RELOCATE_MS = 24 * 60 * 60 * 1000; // 24 hours
    var TIMEOUT_MS = 10000;

    var DEFAULT_FORECAST_BASE = 'https://api.open-meteo.com';
    var DEFAULT_AIR_BASE = 'https://air-quality-api.open-meteo.com';
    var DEFAULT_GEO_BASE = 'https://geocoding-api.open-meteo.com';

    var lastDiagnostic = '';

    function getNet() {
        return root.WeatherClock && root.WeatherClock.Net;
    }

    function readJsonStorage(key) {
        if (typeof root.localStorage === 'undefined') {
            return null;
        }
        try {
            var raw = root.localStorage.getItem(key);
            return raw ? JSON.parse(raw) : null;
        } catch (e) {
            return null;
        }
    }

    function writeJsonStorage(key, val) {
        if (typeof root.localStorage === 'undefined') {
            return;
        }
        try {
            if (val === null) {
                root.localStorage.removeItem(key);
            } else {
                root.localStorage.setItem(key, JSON.stringify(val));
            }
        } catch (e) {
            // Ignore storage errors
        }
    }

    function isFiniteNum(v) {
        return typeof v === 'number' && isFinite(v) && !isNaN(v);
    }

    function parseFloatSafe(v) {
        if (typeof v === 'number') {
            return isFinite(v) && !isNaN(v) ? v : NaN;
        }
        if (typeof v === 'string' && v !== '') {
            var n = parseFloat(v);
            return isFinite(n) && !isNaN(n) ? n : NaN;
        }
        return NaN;
    }

    function parseForecastPayload(json, placeName, units, nowMs) {
        if (!json || !json.current || !json.daily) {
            return null;
        }
        var cur = json.current;
        var daily = json.daily;
        var times = daily.time || [];
        var codes = daily.weather_code || [];
        var maxs = daily.temperature_2m_max || [];
        var mins = daily.temperature_2m_min || [];
        var sunrises = daily.sunrise || [];
        var sunsets = daily.sunset || [];

        var temp = parseFloatSafe(cur.temperature_2m);
        var feels = parseFloatSafe(cur.apparent_temperature);
        if (isNaN(temp)) {
            return null;
        }

        var todayMax = maxs.length > 0 ? parseFloatSafe(maxs[0]) : temp;
        var todayMin = mins.length > 0 ? parseFloatSafe(mins[0]) : temp;
        var days = [];
        var i;
        for (i = 1; i <= 3 && i < times.length; i++) {
            var dMax = parseFloatSafe(maxs[i]);
            var dMin = parseFloatSafe(mins[i]);
            if (isNaN(dMax) || isNaN(dMin)) {
                continue;
            }
            days.push({
                date: times[i],
                code: typeof codes[i] === 'number' ? codes[i] : 3,
                max: Math.round(dMax),
                min: Math.round(dMin)
            });
        }

        return {
            fetchedAt: typeof nowMs === 'number' ? nowMs : new Date().getTime(),
            place: placeName || '',
            units: units || 'celsius',
            temp: Math.round(temp),
            feels: isNaN(feels) ? Math.round(temp) : Math.round(feels),
            code: typeof cur.weather_code === 'number' ? cur.weather_code : 3,
            isDay: cur.is_day === 1 || cur.is_day === true,
            todayMax: Math.round(isNaN(todayMax) ? temp : todayMax),
            todayMin: Math.round(isNaN(todayMin) ? temp : todayMin),
            sunrise: sunrises.length > 0 ? sunrises[0] : null,
            sunset: sunsets.length > 0 ? sunsets[0] : null,
            days: days,
            europeanAqi: -1,
            usAqi: -1
        };
    }

    function loadCached(units) {
        var cached = readJsonStorage(CACHE_KEY);
        if (!cached || typeof cached.fetchedAt !== 'number') {
            return null;
        }
        if (units && cached.units && cached.units !== units) {
            return null;
        }
        return cached;
    }

    function clearCache() {
        writeJsonStorage(CACHE_KEY, null);
    }

    function isExpired(data, nowMs) {
        if (!data || typeof data.fetchedAt !== 'number') {
            return true;
        }
        var now = typeof nowMs === 'number' ? nowMs : new Date().getTime();
        return (now - data.fetchedAt) > TOO_OLD_MS;
    }

    function isStale(data, nowMs) {
        if (!data || typeof data.fetchedAt !== 'number') {
            return true;
        }
        var now = typeof nowMs === 'number' ? nowMs : new Date().getTime();
        return (now - data.fetchedAt) > STALE_MS;
    }

    function resolveAutoLocation(cfg, callback) {
        var net = getNet();
        var cachedGeo = readJsonStorage(GEO_KEY);
        var now = new Date().getTime();

        if (cachedGeo && isFiniteNum(cachedGeo.lat) && isFiniteNum(cachedGeo.lon) &&
            typeof cachedGeo.locatedAt === 'number' && (now - cachedGeo.locatedAt) < RELOCATE_MS) {
            callback(null, cachedGeo);
            return;
        }

        function saveAndReturn(name, lat, lon) {
            var entry = {
                locatedAt: new Date().getTime(),
                name: name || '',
                lat: lat,
                lon: lon
            };
            if (cachedGeo && cachedGeo.name && cachedGeo.name !== entry.name) {
                clearCache();
            }
            writeJsonStorage(GEO_KEY, entry);
            callback(null, entry);
        }

        function tryFallbackGeoJs() {
            net.getJsonWithFallback('https://get.geojs.io/v1/ip/geo.json', {
                timeoutMs: TIMEOUT_MS,
                allowHttpFallback: !!cfg.weatherHttpFallback
            }, function (err, data) {
                if (!err && data) {
                    var lat = parseFloatSafe(data.latitude);
                    var lon = parseFloatSafe(data.longitude);
                    if (!isNaN(lat) && !isNaN(lon)) {
                        saveAndReturn(data.city || '', lat, lon);
                        return;
                    }
                }
                if (cachedGeo && isFiniteNum(cachedGeo.lat) && isFiniteNum(cachedGeo.lon)) {
                    callback(null, cachedGeo);
                    return;
                }
                callback(err || new Error('IP geolocation failed'), null);
            });
        }

        net.getJsonWithFallback('https://ipwho.is/', {
            timeoutMs: TIMEOUT_MS,
            allowHttpFallback: !!cfg.weatherHttpFallback
        }, function (err, data) {
            if (!err && data && data.success !== false) {
                var lat = parseFloatSafe(data.latitude);
                var lon = parseFloatSafe(data.longitude);
                if (!isNaN(lat) && !isNaN(lon)) {
                    saveAndReturn(data.city || '', lat, lon);
                    return;
                }
            }
            tryFallbackGeoJs();
        });
    }

    function clearAutoLocationCache() {
        writeJsonStorage(GEO_KEY, null);
    }

    function searchCities(query, cfg, callback) {
        var net = getNet();
        var trimmed = typeof query === 'string' ? query.replace(/^\s+|\s+$/g, '') : '';
        if (!trimmed) {
            callback(null, []);
            return;
        }
        var base = cfg.weatherApiBase || DEFAULT_GEO_BASE;
        var lang = cfg.language === 'en' ? 'en' : 'it';
        var url = base + '/v1/search?count=5&format=json&language=' + lang + '&name=' + encodeURIComponent(trimmed);

        net.getJsonWithFallback(url, {
            timeoutMs: TIMEOUT_MS,
            allowHttpFallback: !!cfg.weatherHttpFallback
        }, function (err, data) {
            if (err) {
                callback(err, []);
                return;
            }
            var raw = (data && data.results && typeof data.results.length === 'number') ? data.results : [];
            var out = [];
            var i;
            for (i = 0; i < raw.length; i++) {
                var r = raw[i];
                if (!r || !isFiniteNum(r.latitude) || !isFiniteNum(r.longitude)) {
                    continue;
                }
                var name = r.name || '';
                var label = name;
                if (r.admin1 && r.admin1 !== name) {
                    label += ', ' + r.admin1;
                }
                if (r.country) {
                    label += ', ' + r.country;
                }
                out.push({
                    name: name,
                    label: label,
                    lat: r.latitude,
                    lon: r.longitude
                });
            }
            callback(null, out);
        });
    }

    function fetchForCoordinates(lat, lon, placeName, cfg, callback) {
        var net = getNet();
        var units = cfg.units === 'fahrenheit' ? 'fahrenheit' : 'celsius';
        var forecastBase = cfg.weatherApiBase || DEFAULT_FORECAST_BASE;
        var airBase = cfg.weatherApiBase || DEFAULT_AIR_BASE;

        var fUrl = forecastBase + '/v1/forecast' +
            '?latitude=' + encodeURIComponent(String(lat)) +
            '&longitude=' + encodeURIComponent(String(lon)) +
            '&current=temperature_2m,apparent_temperature,weather_code,is_day' +
            '&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset' +
            '&timezone=auto&forecast_days=4' +
            '&temperature_unit=' + units;

        net.getJsonWithFallback(fUrl, {
            timeoutMs: TIMEOUT_MS,
            allowHttpFallback: !!cfg.weatherHttpFallback
        }, function (err, data, meta) {
            if (err) {
                lastDiagnostic = 'Open-Meteo: ' + (err.message || 'error');
                callback(err, null);
                return;
            }
            var parsed = parseForecastPayload(data, placeName, units);
            if (!parsed) {
                lastDiagnostic = 'Open-Meteo: invalid payload';
                callback(new Error('Invalid forecast payload'), null);
                return;
            }

            var modeTag = (meta && meta.usedHttpFallback) ? 'HTTP fallback' : 'HTTPS';
            lastDiagnostic = 'Open-Meteo OK (' + modeTag + ')';

            var aUrl = airBase + '/v1/air-quality' +
                '?latitude=' + encodeURIComponent(String(lat)) +
                '&longitude=' + encodeURIComponent(String(lon)) +
                '&current=european_aqi,us_aqi';

            net.getJsonWithFallback(aUrl, {
                timeoutMs: TIMEOUT_MS,
                allowHttpFallback: !!cfg.weatherHttpFallback
            }, function (airErr, airData) {
                if (!airErr && airData && airData.current) {
                    var eu = parseFloatSafe(airData.current.european_aqi);
                    var us = parseFloatSafe(airData.current.us_aqi);
                    if (!isNaN(eu)) {
                        parsed.europeanAqi = Math.round(eu);
                    }
                    if (!isNaN(us)) {
                        parsed.usAqi = Math.round(us);
                    }
                }
                writeJsonStorage(CACHE_KEY, parsed);
                callback(null, parsed);
            });
        });
    }

    function fetchWeather(cfg, callback) {
        var loc = cfg.location || {};
        if (!loc.auto && isFiniteNum(loc.lat) && isFiniteNum(loc.lon)) {
            fetchForCoordinates(loc.lat, loc.lon, loc.name || '', cfg, callback);
            return;
        }
        resolveAutoLocation(cfg, function (geoErr, geo) {
            if (geoErr || !geo) {
                lastDiagnostic = 'Geolocation: ' + (geoErr ? geoErr.message : 'failed');
                callback(geoErr || new Error('Location unavailable'), null);
                return;
            }
            fetchForCoordinates(geo.lat, geo.lon, geo.name || '', cfg, callback);
        });
    }

    function getLastDiagnostic() {
        return lastDiagnostic;
    }

    var api = {
        REFRESH_MS: REFRESH_MS,
        STALE_MS: STALE_MS,
        TOO_OLD_MS: TOO_OLD_MS,
        parseForecastPayload: parseForecastPayload,
        loadCached: loadCached,
        clearCache: clearCache,
        clearAutoLocationCache: clearAutoLocationCache,
        isExpired: isExpired,
        isStale: isStale,
        resolveAutoLocation: resolveAutoLocation,
        searchCities: searchCities,
        fetchWeather: fetchWeather,
        getLastDiagnostic: getLastDiagnostic
    };

    root.WeatherClock = root.WeatherClock || {};
    root.WeatherClock.Weather = api;
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    }
}(typeof window !== 'undefined' ? window : global));
