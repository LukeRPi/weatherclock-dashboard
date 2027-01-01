/*
 * Weather Clock Dashboard — Main Orchestrator (ES5 for Samsung Tizen 3.0).
 *
 * Manages:
 * - 1920x1080 stage scaling (native 1:1 on TV, responsive fit in browser)
 * - 1200ms startup fade-in & dual-layer 5-color ambient glow (60s cycle, 8s cross-fade)
 * - Clock, Date, Open-Meteo Weather + AQI, Astronomical Moon, Home Assistant Indoor Rooms
 * - Samsung TV remote control shortcuts & Settings overlay
 */
(function (root) {
    'use strict';

    var GLOW_PALETTE = [
        [43, 92, 255],   // #2B5CFF royal blue
        [0, 163, 154],   // #00A39A teal
        [138, 63, 252],  // #8A3FFC purple
        [224, 102, 27],  // #E0661B burnt orange
        [214, 51, 108]   // #D6336C rose/magenta
    ];

    var GLOW_INTERVAL_MS = 60000;
    var EXIT_CONFIRM_MS = 3000;

    var cfg = null;
    var weatherData = null;
    var homeData = null;
    var pageIdx = 0; // 0 = Dashboard, 1..N = webcams[pageIdx - 1]
    var glowIdx = 0;
    var glowFront = 'a';
    var lastClockText = '';
    var lastDateText = '';
    var lastBackAt = 0;
    var toastTimer = null;
    var weatherTimer = null;
    var homeTimer = null;

    var el = {};

    function byId(id) {
        return document.getElementById(id);
    }

    function setHidden(node, hidden) {
        if (!node) {
            return;
        }
        var cls = node.className || '';
        var has = /\bis-hidden\b/.test(cls);
        if (hidden && !has) {
            node.className = cls ? (cls + ' is-hidden') : 'is-hidden';
        } else if (!hidden && has) {
            node.className = cls.replace(/\s*\bis-hidden\b/g, '');
        }
    }

    function getOutdoorTempText() {
        var Weather = root.WeatherClock.Weather;
        if (!weatherData || Weather.isExpired(weatherData)) {
            return '';
        }
        return weatherData.temp + '\u00B0';
    }

    function fitStage() {
        var vw = root.innerWidth || 1920;
        var vh = root.innerHeight || 1080;
        var scale = Math.min(vw / 1920, vh / 1080);
        var offsetX = Math.floor((vw - 1920 * scale) / 2);
        var offsetY = Math.floor((vh - 1080 * scale) / 2);

        if (vw === 1920 && vh === 1080) {
            el.stage.style.webkitTransform = 'none';
            el.stage.style.transform = 'none';
            el.stage.style.left = '0px';
            el.stage.style.top = '0px';
            return;
        }
        var tr = 'scale(' + scale.toFixed(4) + ')';
        el.stage.style.left = offsetX + 'px';
        el.stage.style.top = offsetY + 'px';
        el.stage.style.webkitTransform = tr;
        el.stage.style.transform = tr;
    }

    function glowGradient(rgb) {
        var r = rgb[0];
        var g = rgb[1];
        var b = rgb[2];
        return 'radial-gradient(circle 1056px at 50% 50%, ' +
            'rgba(' + r + ',' + g + ',' + b + ',0.251) 0%, ' +
            'rgba(' + r + ',' + g + ',' + b + ',0.078) 50%, ' +
            'rgba(' + r + ',' + g + ',' + b + ',0) 100%)';
    }

    function initGlow() {
        glowIdx = Math.floor(Math.random() * GLOW_PALETTE.length);
        glowFront = 'a';
        el.ambientA.style.backgroundImage = glowGradient(GLOW_PALETTE[glowIdx]);
        el.ambientA.style.opacity = '1';
        el.ambientB.style.opacity = '0';

        setInterval(function () {
            glowIdx = (glowIdx + 1) % GLOW_PALETTE.length;
            var nextBg = glowGradient(GLOW_PALETTE[glowIdx]);
            if (glowFront === 'a') {
                el.ambientB.style.backgroundImage = nextBg;
                el.ambientB.style.opacity = '1';
                el.ambientA.style.opacity = '0';
                glowFront = 'b';
            } else {
                el.ambientA.style.backgroundImage = nextBg;
                el.ambientA.style.opacity = '1';
                el.ambientB.style.opacity = '0';
                glowFront = 'a';
            }
        }, GLOW_INTERVAL_MS);
    }

    function renderClock() {
        var I18n = root.WeatherClock.I18n;
        var Webcams = root.WeatherClock.Webcams;
        var now = new Date();
        var cText = I18n.formatClock(now, cfg.clock24h);
        var dText = I18n.formatDate(now, cfg.language);
        if (cText !== lastClockText) {
            lastClockText = cText;
            el.clock.textContent = cText;
            if (Webcams && Webcams.isActive()) {
                Webcams.updateHudClock(cText, getOutdoorTempText());
            }
        }
        if (dText !== lastDateText) {
            lastDateText = dText;
            el.date.textContent = dText;
        }
    }

    function renderMoon() {
        var Moon = root.WeatherClock.Moon;
        var I18n = root.WeatherClock.I18n;
        var state = Moon.getState();
        var pack = I18n.get(cfg.language);
        el.moonSlot.innerHTML = state.svg;
        el.moonName.textContent = pack.moon[state.key] || '';
    }

    function renderWeather() {
        var Weather = root.WeatherClock.Weather;
        var I18n = root.WeatherClock.I18n;
        var Icons = root.WeatherClock.Icons;
        var pack = I18n.get(cfg.language);

        if (!weatherData || Weather.isExpired(weatherData)) {
            setHidden(el.weather, true);
            setHidden(el.sunRow, true);
            setHidden(el.air, true);
            return;
        }

        el.nowIcon.innerHTML = Icons.weatherSvg(weatherData.code, weatherData.isDay);
        el.nowTemp.textContent = weatherData.temp + '\u00B0';
        el.nowText.textContent = I18n.describeWmo(weatherData.code, cfg.language);
        el.nowDetail.textContent =
            pack.highPrefix + weatherData.todayMax + '\u00B0   ' +
            pack.lowPrefix + weatherData.todayMin + '\u00B0   \u00B7   ' +
            pack.feelsPrefix + weatherData.feels + '\u00B0';

        // 3-day forecast
        el.days.innerHTML = '';
        var i;
        var days = weatherData.days || [];
        for (i = 0; i < days.length; i++) {
            var d = days[i];
            var col = document.createElement('div');
            col.className = 'day-col';

            var nameEl = document.createElement('div');
            nameEl.className = 'day-name';
            nameEl.textContent = I18n.shortWeekdayFromIso(d.date, cfg.language);

            var iconEl = document.createElement('div');
            iconEl.className = 'day-icon';
            iconEl.innerHTML = Icons.weatherSvg(d.code, true);

            var tempEl = document.createElement('div');
            tempEl.className = 'day-temps';
            tempEl.textContent = d.max + '\u00B0  ' + d.min + '\u00B0';

            col.appendChild(nameEl);
            col.appendChild(iconEl);
            col.appendChild(tempEl);
            el.days.appendChild(col);
        }

        el.place.textContent = weatherData.place || '';
        setHidden(el.weather, false);

        // Sunrise / Sunset
        var sr = I18n.formatSunTime(weatherData.sunrise, cfg.clock24h);
        var ss = I18n.formatSunTime(weatherData.sunset, cfg.clock24h);
        if (sr && ss) {
            el.sunrise.textContent = sr;
            el.sunset.textContent = ss;
            setHidden(el.sunRow, false);
        } else {
            setHidden(el.sunRow, true);
        }

        // Air Quality (EAQI or US AQI)
        var aqiVal = cfg.aqiScale === 'us' ? weatherData.usAqi : weatherData.europeanAqi;
        var aqiText = I18n.aqiLabel(aqiVal, cfg.aqiScale, cfg.language);
        if (typeof aqiVal === 'number' && aqiVal >= 0 && aqiText) {
            el.air.innerHTML = pack.airPrefix + ' <span class="air-val">' + aqiVal + '</span> ' + aqiText;
            setHidden(el.air, false);
        } else {
            setHidden(el.air, true);
        }
    }

    function renderHome() {
        var Home = root.WeatherClock.Home;
        var I18n = root.WeatherClock.I18n;
        var pack = I18n.get(cfg.language);

        el.indoorTitle.textContent = pack.indoorTitle;
        el.legendHeat.textContent = pack.legendHeat;
        el.legendCool.textContent = pack.legendCool;
        el.legendIdle.textContent = pack.legendIdle;

        if (!Home.isConfigured(cfg) || !homeData || Home.isExpired(homeData) ||
            !homeData.rooms || homeData.rooms.length === 0) {
            setHidden(el.indoor, true);
            return;
        }

        var isCompact = homeData.rooms.length >= 5;
        el.indoor.className = isCompact ? 'is-compact' : '';

        el.indoorRooms.innerHTML = '';
        var i;
        for (i = 0; i < homeData.rooms.length; i++) {
            var r = homeData.rooms[i];
            var row = document.createElement('div');
            row.className = 'room-row';

            var info = document.createElement('div');
            info.className = 'room-info';

            var nameEl = document.createElement('div');
            nameEl.className = 'room-name';
            nameEl.textContent = r.name;
            info.appendChild(nameEl);

            var sp = Home.formatSetpoint(r, pack);
            if (sp) {
                var setEl = document.createElement('div');
                setEl.className = 'room-set';
                setEl.textContent = sp;
                info.appendChild(setEl);
            }

            var tempEl = document.createElement('div');
            tempEl.className = 'room-temp';
            if (r.action === 'heating') {
                tempEl.className += ' is-heating';
            } else if (r.action === 'cooling') {
                tempEl.className += ' is-cooling';
            }
            tempEl.textContent = I18n.formatDecimalTemp(r.temp, cfg.language);

            row.appendChild(info);
            row.appendChild(tempEl);

            if (typeof r.humidity === 'number' && !isNaN(r.humidity)) {
                var humEl = document.createElement('div');
                humEl.className = 'room-hum';
                humEl.textContent = Math.round(r.humidity) + '%';
                row.appendChild(humEl);
            }

            el.indoorRooms.appendChild(row);
        }

        setHidden(el.indoorLegend, !homeData.hasThermostat);
        setHidden(el.indoor, false);
    }

    function showToast(msg) {
        if (!msg) {
            return;
        }
        el.toast.textContent = msg;
        setHidden(el.toast, false);
        if (toastTimer) {
            clearTimeout(toastTimer);
        }
        toastTimer = setTimeout(function () {
            setHidden(el.toast, true);
        }, 2800);
    }

    function refreshWeatherNow() {
        var Weather = root.WeatherClock.Weather;
        Weather.fetchWeather(cfg, function (err, data) {
            if (!err && data) {
                weatherData = data;
            }
            renderWeather();
        });
    }

    function refreshHomeNow() {
        var Home = root.WeatherClock.Home;
        if (!Home.isConfigured(cfg)) {
            homeData = null;
            renderHome();
            return;
        }
        Home.fetchRooms(cfg, function (err, snapshot) {
            if (!err && snapshot) {
                homeData = snapshot;
            }
            renderHome();
        });
    }

    function schedulePolling() {
        var Weather = root.WeatherClock.Weather;
        var Home = root.WeatherClock.Home;

        if (weatherTimer) {
            clearInterval(weatherTimer);
        }
        if (homeTimer) {
            clearInterval(homeTimer);
        }

        weatherData = Weather.loadCached(cfg.units);
        renderWeather();
        if (!weatherData || Weather.isStale(weatherData)) {
            refreshWeatherNow();
        }
        weatherTimer = setInterval(refreshWeatherNow, Weather.REFRESH_MS);

        if (Home.isConfigured(cfg)) {
            homeData = Home.loadCached();
            renderHome();
            refreshHomeNow();
            homeTimer = setInterval(refreshHomeNow, Home.REFRESH_MS);
        } else {
            homeData = null;
            renderHome();
        }
    }

    function goToPage(nextPage) {
        var Webcams = root.WeatherClock.Webcams;
        var camCount = (cfg && cfg.webcams) ? cfg.webcams.length : 0;
        if (camCount === 0) {
            pageIdx = 0;
            if (Webcams) {
                Webcams.hide();
            }
            return;
        }
        var total = 1 + camCount;
        pageIdx = ((nextPage % total) + total) % total;
        if (pageIdx === 0) {
            Webcams.hide();
        } else {
            Webcams.show(pageIdx - 1, lastClockText, getOutdoorTempText());
        }
    }

    function onKeyDown(e) {
        var Settings = root.WeatherClock.Settings;
        var Platform = root.WeatherClock.Platform;
        var Webcams = root.WeatherClock.Webcams;
        var KEYS = Platform.KEYS;
        var code = e.keyCode || e.which;

        if (Settings.isOpen()) {
            Settings.handleKeyDown(e);
            return;
        }

        // Carousel browsing with Left / Right remote arrows
        if (code === KEYS.RIGHT) {
            if (cfg && cfg.webcams && cfg.webcams.length > 0) {
                e.preventDefault();
                goToPage(pageIdx + 1);
            }
            return;
        }

        if (code === KEYS.LEFT) {
            if (cfg && cfg.webcams && cfg.webcams.length > 0) {
                e.preventDefault();
                goToPage(pageIdx - 1);
            }
            return;
        }

        // Info key reveals HUD on webcam screens; opens Settings on Dashboard
        if (code === KEYS.INFO || code === KEYS.KEY_I) {
            e.preventDefault();
            if (Webcams && Webcams.isActive()) {
                Webcams.revealHud();
            } else {
                Settings.open(cfg);
            }
            return;
        }

        if (code === KEYS.ENTER || code === KEYS.MENU || code === KEYS.MENU_ALT || code === KEYS.KEY_M) {
            e.preventDefault();
            Settings.open(cfg);
            return;
        }

        if (code === KEYS.RED || code === KEYS.KEY_R) {
            e.preventDefault();
            if (Webcams && Webcams.isActive()) {
                Webcams.refreshNow();
            } else {
                showToast(root.WeatherClock.I18n.get(cfg.language).toastRefreshing);
                refreshWeatherNow();
                refreshHomeNow();
            }
            return;
        }

        if (code === KEYS.RETURN || code === KEYS.ESCAPE || code === KEYS.EXIT) {
            e.preventDefault();
            if (Webcams && Webcams.isActive() && code !== KEYS.EXIT) {
                goToPage(0);
                return;
            }
            if (code === KEYS.ESCAPE) {
                return;
            }
            var now = new Date().getTime();
            if (code === KEYS.EXIT || (now - lastBackAt) < EXIT_CONFIRM_MS) {
                Platform.exitApp();
            } else {
                lastBackAt = now;
                showToast(root.WeatherClock.I18n.get(cfg.language).toastExitAgain);
            }
        }
    }

    function boot() {
        var Config = root.WeatherClock.Config;
        var Icons = root.WeatherClock.Icons;
        var Platform = root.WeatherClock.Platform;
        var Settings = root.WeatherClock.Settings;
        var Webcams = root.WeatherClock.Webcams;

        el.stage = byId('stage');
        el.ambientA = byId('ambient-a');
        el.ambientB = byId('ambient-b');
        el.content = byId('content');
        el.clock = byId('clock');
        el.date = byId('date');
        el.weather = byId('weather');
        el.nowIcon = byId('now-icon');
        el.nowTemp = byId('now-temp');
        el.nowText = byId('now-text');
        el.nowDetail = byId('now-detail');
        el.days = byId('days');
        el.place = byId('place');
        el.indoor = byId('indoor');
        el.indoorIcon = byId('indoor-icon');
        el.indoorTitle = byId('indoor-title');
        el.indoorRooms = byId('indoor-rooms');
        el.indoorLegend = byId('indoor-legend');
        el.legendHeat = byId('legend-heat');
        el.legendCool = byId('legend-cool');
        el.legendIdle = byId('legend-idle');
        el.sunRow = byId('sun-row');
        el.sunriseIcon = byId('sunrise-icon');
        el.sunrise = byId('sunrise');
        el.sunsetIcon = byId('sunset-icon');
        el.sunset = byId('sunset');
        el.moonSlot = byId('moon-slot');
        el.moonName = byId('moon-name');
        el.air = byId('air');
        el.toast = byId('toast');

        // Inject static corner SVG icons
        el.indoorIcon.innerHTML = Icons.corner.thermostat;
        el.sunriseIcon.innerHTML = Icons.corner.sunrise;
        el.sunsetIcon.innerHTML = Icons.corner.sunset;

        cfg = Config.load();
        Platform.init();
        if (Webcams) {
            Webcams.init(cfg);
        }

        fitStage();
        root.addEventListener('resize', fitStage, false);

        initGlow();
        renderClock();
        renderMoon();

        setInterval(renderClock, 1000);
        setInterval(renderMoon, 60000);

        Settings.init({
            onConfigChanged: function (nextCfg, refetchWeather) {
                cfg = nextCfg;
                lastClockText = '';
                lastDateText = '';
                renderClock();
                renderMoon();
                renderWeather();
                renderHome();
                if (Webcams) {
                    Webcams.updateConfig(cfg);
                    if (Webcams.isActive()) {
                        Webcams.updateHudClock(lastClockText, getOutdoorTempText());
                    }
                }
                if (refetchWeather) {
                    refreshWeatherNow();
                }
            },
            onRefresh: function () {
                showToast(root.WeatherClock.I18n.get(cfg.language).toastRefreshing);
                refreshWeatherNow();
                refreshHomeNow();
                if (Webcams && Webcams.isActive()) {
                    Webcams.refreshNow();
                }
            },
            onToast: showToast
        });

        schedulePolling();
        document.addEventListener('keydown', onKeyDown, false);

        // Smooth 1200ms fade-in matching Android WeatherScene.java
        setTimeout(function () {
            if (el.content.className.indexOf('is-visible') === -1) {
                el.content.className += (el.content.className ? ' ' : '') + 'is-visible';
            }
        }, 50);
    }

    if (typeof document !== 'undefined') {
        if (document.readyState === 'complete' || document.readyState === 'interactive') {
            boot();
        } else {
            document.addEventListener('DOMContentLoaded', boot, false);
        }
    }
}(typeof window !== 'undefined' ? window : global));
