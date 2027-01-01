/*
 * Samsung Tizen 3.0 TV Platform Adapter (ES5).
 * Safely degrades to no-ops in standard desktop browsers for preview/testing.
 */
(function (root) {
    'use strict';

    var KEYS = {
        ENTER: 13,
        ESCAPE: 27,
        LEFT: 37,
        UP: 38,
        RIGHT: 39,
        DOWN: 40,
        MENU: 18,
        MENU_ALT: 10133,
        INFO: 457,
        RED: 403,
        RETURN: 10009,
        EXIT: 10182,
        KEY_I: 73,
        KEY_M: 77,
        KEY_R: 82
    };

    function isTizen() {
        return typeof root.tizen !== 'undefined';
    }

    function setScreenSaverOff(off) {
        if (typeof root.webapis === 'undefined' || !root.webapis.appcommon) {
            return false;
        }
        try {
            var states = root.webapis.appcommon.AppCommonScreenSaverState;
            var target = off ? states.SCREEN_SAVER_OFF : states.SCREEN_SAVER_ON;
            root.webapis.appcommon.setScreenSaver(target, function () {}, function () {});
            return true;
        } catch (e) {
            return false;
        }
    }

    function registerRemoteKeys() {
        if (!isTizen() || !root.tizen.tvinputdevice) {
            return;
        }
        var names = ['ColorF0Red', 'Info', 'Menu'];
        var i;
        for (i = 0; i < names.length; i++) {
            try {
                root.tizen.tvinputdevice.registerKey(names[i]);
            } catch (e) {
                // Some firmware builds do not expose all optional key names
            }
        }
    }

    function init() {
        registerRemoteKeys();
        setScreenSaverOff(true);

        if (typeof document !== 'undefined' && document.addEventListener) {
            document.addEventListener('visibilitychange', function () {
                if (document.hidden) {
                    setScreenSaverOff(false);
                } else {
                    setScreenSaverOff(true);
                }
            }, false);
        }
    }

    function exitApp() {
        setScreenSaverOff(false);
        if (isTizen() && root.tizen.application) {
            try {
                root.tizen.application.getCurrentApplication().exit();
                return true;
            } catch (e) {
                return false;
            }
        }
        return false;
    }

    var api = {
        KEYS: KEYS,
        isTizen: isTizen,
        init: init,
        setScreenSaverOff: setScreenSaverOff,
        exitApp: exitApp
    };

    root.WeatherClock = root.WeatherClock || {};
    root.WeatherClock.Platform = api;
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    }
}(typeof window !== 'undefined' ? window : global));
