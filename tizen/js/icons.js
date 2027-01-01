/*
 * Soft-color minimalist SVG weather icons (replacing emojis unavailable on Tizen 3.0)
 * plus exact corner vector icons from the original Android TV drawables.
 */
(function (root) {
    'use strict';

    var CLOUD_MAIN = '<path d="M20 46h25a9 9 0 0 0 1.4-17.9A13 13 0 0 0 21.5 24 10 10 0 0 0 20 46z" fill="#E6ECF5"/>';
    var CLOUD_SMALL = '<path d="M25 48h22a7.5 7.5 0 0 0 1.1-14.9 10.5 10.5 0 0 0-20-3.2A8.5 8.5 0 0 0 25 48z" fill="#E6ECF5"/>';
    var CLOUD_DARK = '<path d="M19 42h26a8.5 8.5 0 0 0 1.3-16.9A12.5 12.5 0 0 0 22.3 21.5 9.5 9.5 0 0 0 19 42z" fill="#CFD8E6"/>';

    var WEATHER_SVGS = {
        clearDay:
            '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">' +
            '<circle cx="32" cy="32" r="13" fill="#FFCA58"/>' +
            '<g stroke="#FFCA58" stroke-width="3.2" stroke-linecap="round">' +
            '<line x1="32" y1="8" x2="32" y2="14"/>' +
            '<line x1="32" y1="50" x2="32" y2="56"/>' +
            '<line x1="8" y1="32" x2="14" y2="32"/>' +
            '<line x1="50" y1="32" x2="56" y2="32"/>' +
            '<line x1="15" y1="15" x2="19.3" y2="19.3"/>' +
            '<line x1="44.7" y1="44.7" x2="49" y2="49"/>' +
            '<line x1="49" y1="15" x2="44.7" y2="19.3"/>' +
            '<line x1="19.3" y1="44.7" x2="15" y2="49"/>' +
            '</g></svg>',

        clearNight:
            '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">' +
            '<path d="M40.5 15.5A17 17 0 1 0 51 39.2 13.8 13.8 0 0 1 40.5 15.5z" fill="#F2E7B8"/>' +
            '<circle cx="46" cy="18" r="2" fill="#F2E7B8" fill-opacity="0.7"/>' +
            '<circle cx="52" cy="26" r="1.4" fill="#F2E7B8" fill-opacity="0.55"/>' +
            '</svg>',

        mainlyClearDay:
            '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">' +
            '<circle cx="26" cy="26" r="10.5" fill="#FFCA58"/>' +
            '<g stroke="#FFCA58" stroke-width="2.8" stroke-linecap="round">' +
            '<line x1="26" y1="8" x2="26" y2="12"/>' +
            '<line x1="8" y1="26" x2="12" y2="26"/>' +
            '<line x1="13.3" y1="13.3" x2="16.2" y2="16.2"/>' +
            '<line x1="38.7" y1="13.3" x2="35.8" y2="16.2"/>' +
            '<line x1="13.3" y1="38.7" x2="16.2" y2="35.8"/>' +
            '</g>' +
            CLOUD_SMALL +
            '</svg>',

        partlyCloudy:
            '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">' +
            '<circle cx="24" cy="24" r="9.5" fill="#FFCA58"/>' +
            '<g stroke="#FFCA58" stroke-width="2.6" stroke-linecap="round">' +
            '<line x1="24" y1="8" x2="24" y2="11.5"/>' +
            '<line x1="8" y1="24" x2="11.5" y2="24"/>' +
            '<line x1="12.7" y1="12.7" x2="15.2" y2="15.2"/>' +
            '<line x1="35.3" y1="12.7" x2="32.8" y2="15.2"/>' +
            '</g>' +
            CLOUD_MAIN +
            '</svg>',

        partlyCloudyNight:
            '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">' +
            '<path d="M27 11a11 11 0 1 0 9.5 16.5A9 9 0 0 1 27 11z" fill="#F2E7B8"/>' +
            CLOUD_MAIN +
            '</svg>',

        overcast:
            '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">' +
            '<path d="M26 35h22a7.5 7.5 0 0 0 1-14.9A10.5 10.5 0 0 0 29 17a8 8 0 0 0-3 18z" fill="#A9B6C9"/>' +
            CLOUD_MAIN +
            '</svg>',

        fog:
            '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">' +
            '<path d="M20 35h24a8 8 0 0 0 1.2-15.9A11.5 11.5 0 0 0 22.8 16 9 9 0 0 0 20 35z" fill="#CFD8E6"/>' +
            '<g stroke="#B8C4D6" stroke-width="3.2" stroke-linecap="round">' +
            '<line x1="14" y1="42" x2="50" y2="42"/>' +
            '<line x1="18" y1="49" x2="46" y2="49" stroke-opacity="0.78"/>' +
            '<line x1="23" y1="56" x2="41" y2="56" stroke-opacity="0.55"/>' +
            '</g></svg>',

        drizzle:
            '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">' +
            '<circle cx="22" cy="21" r="8" fill="#FFCA58"/>' +
            CLOUD_DARK +
            '<g stroke="#7EC4FF" stroke-width="3" stroke-linecap="round">' +
            '<line x1="24" y1="48" x2="22" y2="54"/>' +
            '<line x1="34" y1="48" x2="32" y2="54"/>' +
            '<line x1="44" y1="48" x2="42" y2="54"/>' +
            '</g></svg>',

        rain:
            '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">' +
            CLOUD_DARK +
            '<g stroke="#68B5FF" stroke-width="3.2" stroke-linecap="round">' +
            '<line x1="22" y1="47" x2="18.5" y2="55"/>' +
            '<line x1="32" y1="47" x2="28.5" y2="55"/>' +
            '<line x1="42" y1="47" x2="38.5" y2="55"/>' +
            '</g></svg>',

        snow:
            '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">' +
            CLOUD_DARK +
            '<g fill="#DDF0FF">' +
            '<circle cx="22" cy="49" r="2.6"/>' +
            '<circle cx="32" cy="52" r="2.6"/>' +
            '<circle cx="42" cy="49" r="2.6"/>' +
            '<circle cx="27" cy="57" r="2.1" fill-opacity="0.8"/>' +
            '<circle cx="37" cy="57" r="2.1" fill-opacity="0.8"/>' +
            '</g></svg>',

        thunderstorm:
            '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">' +
            CLOUD_DARK +
            '<polygon points="34,42 25,52 31,52 28,60 40,49 34,49" fill="#FFCA58"/>' +
            '<line x1="20" y1="47" x2="18" y2="53" stroke="#68B5FF" stroke-width="2.8" stroke-linecap="round"/>' +
            '<line x1="44" y1="47" x2="42" y2="53" stroke="#68B5FF" stroke-width="2.8" stroke-linecap="round"/>' +
            '</svg>'
    };

    var CORNER_SVGS = {
        sunrise:
            '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">' +
            '<path d="M5,18a7,7 0 0,1 14,0M3,18h18M12,4v4M9.5,6.5L12,4l2.5,2.5" ' +
            'fill="none" stroke="rgba(255,255,255,0.62)" stroke-width="1.8" ' +
            'stroke-linecap="round" stroke-linejoin="round"/></svg>',

        sunset:
            '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">' +
            '<path d="M5,18a7,7 0 0,1 14,0M3,18h18M12,8V4M9.5,5.5L12,8l2.5,-2.5" ' +
            'fill="none" stroke="rgba(255,255,255,0.62)" stroke-width="1.8" ' +
            'stroke-linecap="round" stroke-linejoin="round"/></svg>',

        thermostat:
            '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">' +
            '<path d="M12,2a10,10 0 1,1 0,20a10,10 0 1,1 0,-20z" fill="none" stroke="rgba(255,255,255,0.502)" stroke-width="1.6"/>' +
            '<path d="M12,5a7,7 0 1,1 0,14a7,7 0 1,1 0,-14z" fill="rgba(255,255,255,0.078)" stroke="rgba(255,255,255,0.502)" stroke-width="1"/>' +
            '<path d="M8.2,14.6a4.6,4.6 0 1,1 7.6,0" fill="none" stroke="#F0883E" stroke-width="1.4" stroke-linecap="round"/>' +
            '</svg>',

        wind:
            '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">' +
            '<path d="M3,8h11.5a2.5,2.5 0 1,0 -2.5,-2.5M3,12h15a2.5,2.5 0 1,1 -2.5,2.5M3,16h8.5a2,2 0 1,1 -2,2" ' +
            'fill="none" stroke="rgba(255,255,255,0.82)" stroke-width="1.8" ' +
            'stroke-linecap="round" stroke-linejoin="round"/></svg>'
    };

    function weatherSvg(code, isDay) {
        if (code === 0) {
            return isDay ? WEATHER_SVGS.clearDay : WEATHER_SVGS.clearNight;
        }
        if (code === 1) {
            return isDay ? WEATHER_SVGS.mainlyClearDay : WEATHER_SVGS.clearNight;
        }
        if (code === 2) {
            return isDay ? WEATHER_SVGS.partlyCloudy : WEATHER_SVGS.partlyCloudyNight;
        }
        if (code === 3) {
            return WEATHER_SVGS.overcast;
        }
        if (code === 45 || code === 48) {
            return WEATHER_SVGS.fog;
        }
        if ((code >= 51 && code <= 57) || (code >= 80 && code <= 82)) {
            return WEATHER_SVGS.drizzle;
        }
        if (code >= 61 && code <= 67) {
            return WEATHER_SVGS.rain;
        }
        if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
            return WEATHER_SVGS.snow;
        }
        if (code >= 95) {
            return WEATHER_SVGS.thunderstorm;
        }
        return WEATHER_SVGS.overcast;
    }

    var api = {
        weatherSvg: weatherSvg,
        corner: CORNER_SVGS
    };

    root.WeatherClock = root.WeatherClock || {};
    root.WeatherClock.Icons = api;
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    }
}(typeof window !== 'undefined' ? window : global));
