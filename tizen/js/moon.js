/*
 * Astronomical moon phase calculation and SVG rendering.
 * Ported directly from Android MoonView.java.
 */
(function (root) {
    'use strict';

    var SYNODIC_DAYS = 29.530588853;
    var NEW_MOON_MS = 947182440000; // 6 Jan 2000 18:14:00 UTC

    function phaseFraction(nowMs) {
        var ms = typeof nowMs === 'number' ? nowMs : new Date().getTime();
        var days = (ms - NEW_MOON_MS) / 86400000;
        var f = (days % SYNODIC_DAYS) / SYNODIC_DAYS;
        if (f < 0) {
            f += 1;
        }
        return f;
    }

    function phaseKey(f) {
        if (f < 0.0339 || f >= 0.9661) { return 'newMoon'; }
        if (f < 0.2161) { return 'waxingCrescent'; }
        if (f < 0.2839) { return 'firstQuarter'; }
        if (f < 0.4661) { return 'waxingGibbous'; }
        if (f < 0.5339) { return 'fullMoon'; }
        if (f < 0.7161) { return 'waningGibbous'; }
        if (f < 0.7839) { return 'lastQuarter'; }
        return 'waningCrescent';
    }

    function renderSvg(f) {
        var cx = 12;
        var cy = 12;
        var r = 10.5;
        var angle = f * 2 * Math.PI;
        var k = Math.cos(angle); // +1 at new, -1 at full
        var waxing = f < 0.5;
        var w = Math.abs(k) * r;
        var bulgesOut = k < 0;

        var topY = cy - r;
        var botY = cy + r;

        var litMarkup = '';
        if (f <= 0.005 || f >= 0.995) {
            // Pure new moon: dark disc only
            litMarkup = '';
        } else if (Math.abs(f - 0.5) <= 0.005) {
            // Pure full moon
            litMarkup = '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="#E9E6F2"/>';
        } else {
            // Outer semicircular limb from top (cx, topY) to bottom (cx, botY)
            // SVG arc sweep-flag: 1 = clockwise (right limb), 0 = counter-clockwise (left limb)
            var outerSweep = waxing ? 1 : 0;
            var d = 'M ' + cx + ' ' + topY +
                ' A ' + r + ' ' + r + ' 0 0 ' + outerSweep + ' ' + cx + ' ' + botY;

            if (w < 0.05) {
                // Exact quarter: straight terminator line back to top
                d += ' L ' + cx + ' ' + topY + ' Z';
            } else {
                // Terminator ellipse from bottom (cx, botY) back to top (cx, topY)
                // Waxing: bulgesOut -> sweep 1 (bulges left); crescent -> sweep 0 (cuts right)
                // Waning: bulgesOut -> sweep 0 (bulges right); crescent -> sweep 1 (cuts left)
                var termSweep = waxing ? (bulgesOut ? 1 : 0) : (bulgesOut ? 0 : 1);
                d += ' A ' + w.toFixed(3) + ' ' + r + ' 0 0 ' + termSweep + ' ' + cx + ' ' + topY + ' Z';
            }
            litMarkup = '<path d="' + d + '" fill="#E9E6F2"/>';
        }

        return '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">' +
            '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="rgba(255,255,255,0.141)"/>' +
            litMarkup +
            '</svg>';
    }

    function getState(nowMs) {
        var f = phaseFraction(nowMs);
        return {
            fraction: f,
            key: phaseKey(f),
            svg: renderSvg(f)
        };
    }

    var api = {
        SYNODIC_DAYS: SYNODIC_DAYS,
        NEW_MOON_MS: NEW_MOON_MS,
        phaseFraction: phaseFraction,
        phaseKey: phaseKey,
        renderSvg: renderSvg,
        getState: getState
    };

    root.WeatherClock = root.WeatherClock || {};
    root.WeatherClock.Moon = api;
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    }
}(typeof window !== 'undefined' ? window : global));
