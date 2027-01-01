/*
 * Remote-controlled Settings overlay (ES5 for Tizen 3.0 / Chromium M47).
 * Full D-pad spatial navigation across rows + desktop keyboard/mouse support.
 */
(function (root) {
    'use strict';

    var isOpen = false;
    var callbacks = null;
    var currentConfig = null;
    var focusRows = [];
    var rowIdx = 0;
    var colIdx = 0;
    var el = {};

    function byId(id) {
        return document.getElementById(id);
    }

    function getI18n() {
        return root.WeatherClock.I18n;
    }

    function getConfigMod() {
        return root.WeatherClock.Config;
    }

    function getWeatherMod() {
        return root.WeatherClock.Weather;
    }

    function getHomeMod() {
        return root.WeatherClock.Home;
    }

    function init(opts) {
        callbacks = opts || {};
        el.overlay = byId('settings-overlay');
        el.title = byId('set-title');
        el.locSummary = byId('set-location-summary');
        el.cityLabel = byId('set-city-label');
        el.cityInput = byId('set-city-input');
        el.btnSearch = byId('btn-search-city');
        el.btnAuto = byId('btn-auto-loc');
        el.searchStatus = byId('set-search-status');
        el.searchResults = byId('set-search-results');
        el.prefsLabel = byId('set-prefs-label');
        el.btnUnits = byId('btn-units');
        el.btnClock = byId('btn-clock');
        el.btnAqi = byId('btn-aqi');
        el.btnLang = byId('btn-lang');
        el.haLabel = byId('set-ha-label');
        el.haStatus = byId('set-ha-status');
        el.weatherDiag = byId('set-weather-diag');
        el.btnRefresh = byId('btn-refresh');
        el.btnReset = byId('btn-reset');
        el.btnClose = byId('btn-close-settings');
        el.hint = byId('set-hint');

        bindClicks();
    }

    function bindClicks() {
        el.btnSearch.addEventListener('click', function () {
            doSearch();
        }, false);

        el.btnAuto.addEventListener('click', function () {
            doAutomatic();
        }, false);

        el.btnUnits.addEventListener('click', function () {
            var next = currentConfig.units === 'celsius' ? 'fahrenheit' : 'celsius';
            getWeatherMod().clearCache();
            applyOverride({ units: next }, true);
        }, false);

        el.btnClock.addEventListener('click', function () {
            applyOverride({ clock24h: !currentConfig.clock24h }, false);
        }, false);

        el.btnAqi.addEventListener('click', function () {
            var next = currentConfig.aqiScale === 'european' ? 'us' : 'european';
            applyOverride({ aqiScale: next }, false);
        }, false);

        el.btnLang.addEventListener('click', function () {
            var next = currentConfig.language === 'it' ? 'en' : 'it';
            applyOverride({ language: next }, false);
        }, false);

        el.btnRefresh.addEventListener('click', function () {
            if (callbacks.onRefresh) {
                callbacks.onRefresh();
            }
            close();
        }, false);

        el.btnReset.addEventListener('click', function () {
            getWeatherMod().clearCache();
            getWeatherMod().clearAutoLocationCache();
            currentConfig = getConfigMod().resetOverrides();
            el.searchResults.innerHTML = '';
            el.searchStatus.textContent = '';
            if (callbacks.onConfigChanged) {
                callbacks.onConfigChanged(currentConfig, true);
            }
            if (callbacks.onToast) {
                callbacks.onToast(getI18n().get(currentConfig.language).toastReset);
            }
            render();
            rebuildFocusMap();
            applyFocus();
        }, false);

        el.btnClose.addEventListener('click', function () {
            close();
        }, false);
    }

    function applyOverride(patch, refetchWeather) {
        currentConfig = getConfigMod().saveOverrides(patch);
        if (callbacks.onConfigChanged) {
            callbacks.onConfigChanged(currentConfig, !!refetchWeather);
        }
        render();
    }

    function doSearch() {
        var pack = getI18n().get(currentConfig.language);
        var q = el.cityInput.value ? el.cityInput.value.replace(/^\s+|\s+$/g, '') : '';
        if (!q) {
            el.searchStatus.textContent = pack.cityPlaceholder;
            return;
        }
        el.searchStatus.textContent = pack.searching;
        el.searchResults.innerHTML = '';
        rebuildFocusMap();

        getWeatherMod().searchCities(q, currentConfig, function (err, places) {
            if (err) {
                el.searchStatus.textContent = pack.searchFailed;
                return;
            }
            if (!places || places.length === 0) {
                el.searchStatus.textContent = pack.noCityFound;
                return;
            }
            el.searchStatus.textContent = '';
            renderSearchResults(places);
        });
    }

    function renderSearchResults(places) {
        el.searchResults.innerHTML = '';
        var i;
        for (i = 0; i < places.length; i++) {
            (function (place) {
                var btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'result-btn';
                btn.textContent = place.label;
                btn.addEventListener('click', function () {
                    var pack = getI18n().get(currentConfig.language);
                    getWeatherMod().clearCache();
                    applyOverride({
                        location: {
                            auto: false,
                            name: place.name,
                            lat: place.lat,
                            lon: place.lon
                        }
                    }, true);
                    el.searchResults.innerHTML = '';
                    el.searchStatus.textContent = pack.citySavedPrefix + place.label;
                    rebuildFocusMap();
                    rowIdx = 0;
                    colIdx = 0;
                    applyFocus();
                }, false);
                el.searchResults.appendChild(btn);
            }(places[i]));
        }
        rebuildFocusMap();
        // Move focus directly to the first search result
        if (focusRows.length > 1) {
            rowIdx = 1;
            colIdx = 0;
            applyFocus();
        }
    }

    function doAutomatic() {
        var pack = getI18n().get(currentConfig.language);
        el.searchResults.innerHTML = '';
        el.searchStatus.textContent = pack.findingLoc;
        getWeatherMod().clearCache();
        getWeatherMod().clearAutoLocationCache();
        applyOverride({
            location: {
                auto: true,
                name: '',
                lat: null,
                lon: null
            }
        }, false);

        getWeatherMod().resolveAutoLocation(currentConfig, function (err, geo) {
            if (err || !geo) {
                el.searchStatus.textContent = pack.autoLocFailed;
                return;
            }
            el.searchStatus.textContent = geo.name ? (pack.citySavedPrefix + geo.name) : '';
            if (callbacks.onConfigChanged) {
                callbacks.onConfigChanged(currentConfig, true);
            }
            render();
        });
    }

    function formatHaStatus(cfg, pack) {
        var homeMod = getHomeMod();
        var configMod = getConfigMod();
        if (!homeMod.isConfigured(cfg)) {
            return pack.haNotConfigured;
        }
        var host = configMod.displayHost(cfg.homeAssistant.url);
        var count = cfg.homeAssistant.rooms.length;
        var word = count === 1 ? pack.haRoomWord : pack.haRoomsWord;
        var st = homeMod.getLastStatus();
        var detail = '';
        if (st.code === 'ok') {
            detail = 'OK (' + st.roomsOk + '/' + st.roomsTotal + ')';
        } else if (st.code === 'auth_error') {
            detail = cfg.language === 'en' ? 'Token refused (401)' : 'Token rifiutato (401)';
        } else if (st.code === 'invalid_url') {
            detail = cfg.language === 'en' ? 'Blocked non-local HTTP URL' : 'URL HTTP non locale bloccato';
        } else if (st.code === 'network_error') {
            detail = cfg.language === 'en' ? 'Server unreachable' : 'Server non raggiungibile';
        } else if (st.code === 'no_readings') {
            detail = cfg.language === 'en' ? 'No valid sensor readings' : 'Nessuna lettura sensore valida';
        }
        return pack.haConfiguredPrefix + host + '  ·  ' + count + ' ' + word + (detail ? ('  ·  ' + detail) : '');
    }

    function render() {
        var pack = getI18n().get(currentConfig.language);
        el.title.textContent = pack.settingsTitle;
        el.cityLabel.textContent = pack.cityLabel;
        el.cityInput.placeholder = pack.cityPlaceholder;
        el.btnSearch.textContent = pack.btnSearch;
        el.btnAuto.textContent = pack.btnAuto;
        el.prefsLabel.textContent = pack.prefsLabel;
        el.btnUnits.textContent = currentConfig.units === 'fahrenheit' ? pack.unitsFahrenheit : pack.unitsCelsius;
        el.btnClock.textContent = currentConfig.clock24h ? pack.clock24 : pack.clock12;
        el.btnAqi.textContent = currentConfig.aqiScale === 'us' ? pack.aqiUs : pack.aqiEuro;
        el.btnLang.textContent = pack.langLabel;
        el.haLabel.textContent = pack.haLabel;
        el.btnRefresh.textContent = pack.btnRefresh;
        el.btnReset.textContent = pack.btnReset;
        el.btnClose.textContent = pack.btnClose;
        el.hint.textContent = pack.hint;

        var cached = getWeatherMod().loadCached(currentConfig.units);
        var placeName = (currentConfig.location && !currentConfig.location.auto && currentConfig.location.name)
            ? currentConfig.location.name
            : (cached && cached.place ? cached.place : '');
        if (placeName) {
            el.locSummary.textContent = pack.locForPrefix + placeName +
                (currentConfig.location && currentConfig.location.auto ? pack.locAutoSuffix : '');
        } else {
            el.locSummary.textContent = pack.locNotFound;
        }

        el.haStatus.textContent = formatHaStatus(currentConfig, pack);
        var wDiag = getWeatherMod().getLastDiagnostic();
        el.weatherDiag.textContent = wDiag || '';
    }

    function rebuildFocusMap() {
        focusRows = [];
        focusRows.push([el.cityInput, el.btnSearch, el.btnAuto]);

        var resBtns = el.searchResults.getElementsByTagName('button');
        var i;
        for (i = 0; i < resBtns.length; i++) {
            focusRows.push([resBtns[i]]);
        }

        focusRows.push([el.btnUnits, el.btnClock, el.btnAqi, el.btnLang]);
        focusRows.push([el.btnRefresh, el.btnReset, el.btnClose]);

        if (rowIdx >= focusRows.length) {
            rowIdx = focusRows.length - 1;
        }
        if (rowIdx < 0) {
            rowIdx = 0;
        }
        if (colIdx >= focusRows[rowIdx].length) {
            colIdx = focusRows[rowIdx].length - 1;
        }
        if (colIdx < 0) {
            colIdx = 0;
        }
    }

    function clearFocusClasses() {
        var r, c;
        for (r = 0; r < focusRows.length; r++) {
            for (c = 0; c < focusRows[r].length; c++) {
                focusRows[r][c].className = focusRows[r][c].className.replace(/\s*\bis-focused\b/g, '');
            }
        }
    }

    function applyFocus() {
        clearFocusClasses();
        if (!focusRows.length) {
            return;
        }
        var node = focusRows[rowIdx][colIdx];
        if (!node) {
            return;
        }
        node.className += ' is-focused';
        try {
            node.focus();
        } catch (e) {
            // Ignore focus error
        }
    }

    function open(cfg) {
        currentConfig = cfg;
        isOpen = true;
        el.searchStatus.textContent = '';
        el.searchResults.innerHTML = '';
        render();
        el.overlay.className = el.overlay.className.replace(/\s*\bis-hidden\b/g, '');
        rebuildFocusMap();
        rowIdx = focusRows.length - 1; // Focus "Chiudi" initially so accidental OK doesn't pop keyboard
        colIdx = focusRows[rowIdx].length - 1;
        applyFocus();
    }

    function close() {
        if (!isOpen) {
            return;
        }
        isOpen = false;
        if (el.overlay.className.indexOf('is-hidden') === -1) {
            el.overlay.className += ' is-hidden';
        }
        if (el.cityInput && el.cityInput.blur) {
            el.cityInput.blur();
        }
        if (callbacks.onClose) {
            callbacks.onClose();
        }
    }

    function handleKeyDown(e) {
        if (!isOpen) {
            return false;
        }
        var KEYS = root.WeatherClock.Platform.KEYS;
        var code = e.keyCode || e.which;
        var activeNode = focusRows[rowIdx] && focusRows[rowIdx][colIdx];
        var isInput = activeNode === el.cityInput;

        if (code === KEYS.RETURN || code === KEYS.ESCAPE || code === KEYS.MENU || code === KEYS.MENU_ALT) {
            e.preventDefault();
            close();
            return true;
        }

        if (code === KEYS.UP) {
            e.preventDefault();
            if (isInput && el.cityInput.blur) {
                el.cityInput.blur();
            }
            rowIdx = rowIdx > 0 ? rowIdx - 1 : focusRows.length - 1;
            if (colIdx >= focusRows[rowIdx].length) {
                colIdx = focusRows[rowIdx].length - 1;
            }
            applyFocus();
            return true;
        }

        if (code === KEYS.DOWN) {
            e.preventDefault();
            if (isInput && el.cityInput.blur) {
                el.cityInput.blur();
            }
            rowIdx = (rowIdx + 1) % focusRows.length;
            if (colIdx >= focusRows[rowIdx].length) {
                colIdx = focusRows[rowIdx].length - 1;
            }
            applyFocus();
            return true;
        }

        if (code === KEYS.LEFT) {
            if (isInput) {
                return true; // Allow caret movement inside input
            }
            e.preventDefault();
            colIdx = colIdx > 0 ? colIdx - 1 : focusRows[rowIdx].length - 1;
            applyFocus();
            return true;
        }

        if (code === KEYS.RIGHT) {
            if (isInput && el.cityInput.selectionStart !== el.cityInput.value.length) {
                return true;
            }
            e.preventDefault();
            colIdx = (colIdx + 1) % focusRows[rowIdx].length;
            applyFocus();
            return true;
        }

        if (code === KEYS.ENTER) {
            e.preventDefault();
            if (isInput) {
                doSearch();
            } else if (activeNode && activeNode.click) {
                activeNode.click();
            }
            return true;
        }

        return false;
    }

    var api = {
        init: init,
        open: open,
        close: close,
        isOpen: function () { return isOpen; },
        handleKeyDown: handleKeyDown
    };

    root.WeatherClock = root.WeatherClock || {};
    root.WeatherClock.Settings = api;
}(typeof window !== 'undefined' ? window : global));
