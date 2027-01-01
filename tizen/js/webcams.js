/*
 * Full-screen Webcam Carousel Viewer (ES5 for Samsung Tizen 3.0 / Chromium M47).
 *
 * - Renders panoramic (360 deg Panomax) and standard webcams onto a fixed
 *   1920x1080 <canvas> so GPU textures never exceed Tizen 3.0 hardware limits.
 * - Auto-refreshes every 5 minutes only while visible.
 * - Automatic HTTPS -> HTTP fallback + optional Home Assistant camera_proxy
 *   (XHR blob + Bearer token) if 2017 Tizen 3.0 rejects a site's TLS cert.
 * - Auto-hiding 4-second HUD overlay (re-shown via Info or page switch).
 */
(function (root) {
    'use strict';

    var CANVAS_W = 1920;
    var CANVAS_H = 1080;
    var REFRESH_MS = 5 * 60 * 1000; // 5 minutes
    var HUD_AUTO_HIDE_MS = 4000;    // 4 seconds
    var LOAD_TIMEOUT_MS = 15000;

    var el = {};
    var ctx = null;
    var cfg = null;
    var activeIndex = -1; // -1 = Dashboard, 0..N-1 = webcam index
    var loadSeq = 0;
    var refreshTimer = null;
    var hudTimer = null;
    var loadTimeoutTimer = null;
    var activeObjectUrl = null;
    var preferHttpUrls = {};
    var lastUpdatedText = '';
    var hasDrawnFrame = false;
    var lastTelemetry = null;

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

    function withCacheBuster(url) {
        if (!url || url.indexOf('data:') === 0) {
            return url;
        }
        var sep = url.indexOf('?') >= 0 ? '&' : '?';
        return url + sep + '_t=' + new Date().getTime();
    }

    function toHttp(url) {
        if (url && url.indexOf('https://') === 0) {
            return 'http://' + url.substring(8);
        }
        return url;
    }

    /*
     * Pure geometry helper (exported for unit tests).
     * Computes source crop (sx, sy, sw, sh) and destination rect (dx, dy, dw, dh)
     * onto a 1920x1080 canvas without stretching or exceeding GPU texture bounds.
     */
    function computeDrawRect(imgW, imgH, cam, canvasW, canvasH) {
        var cw = canvasW || CANVAS_W;
        var ch = canvasH || CANVAS_H;
        if (!imgW || !imgH || imgW <= 0 || imgH <= 0) {
            return null;
        }
        var targetAspect = cw / ch;
        var imgAspect = imgW / imgH;
        var isPano = (cam && cam.mode === 'panorama') || imgAspect > 3.0;

        if (isPano) {
            var zoom = (cam && typeof cam.zoom === 'number' && cam.zoom >= 1) ? cam.zoom : 1.0;
            var cropX = (cam && typeof cam.cropX === 'number') ? cam.cropX : 0.1;
            var cropY = (cam && typeof cam.cropY === 'number') ? cam.cropY : 0.5;
            if (cropX < 0) { cropX = 0; }
            if (cropX > 1) { cropX = 1; }
            if (cropY < 0) { cropY = 0; }
            if (cropY > 1) { cropY = 1; }

            var sh = imgH / zoom;
            var sw = sh * targetAspect;
            if (sw > imgW) {
                sw = imgW;
                sh = sw / targetAspect;
            }

            var sx = cropX * imgW;
            if (sx + sw > imgW) {
                sx = imgW - sw;
            }
            if (sx < 0) {
                sx = 0;
            }
            var sy = (imgH - sh) * cropY;
            if (sy < 0) {
                sy = 0;
            }
            return {
                sx: Math.round(sx),
                sy: Math.round(sy),
                sw: Math.round(sw),
                sh: Math.round(sh),
                dx: 0,
                dy: 0,
                dw: cw,
                dh: ch
            };
        }

        // Standard webcam: contain cleanly inside 1920x1080 (fills 100% for 16:9,
        // preserves full mountain peaks for 4:3 without cropping top/bottom).
        var dw, dh, dx, dy;
        if (imgAspect >= targetAspect) {
            dw = cw;
            dh = Math.round(cw / imgAspect);
            dx = 0;
            dy = Math.round((ch - dh) / 2);
        } else {
            dh = ch;
            dw = Math.round(ch * imgAspect);
            dx = Math.round((cw - dw) / 2);
            dy = 0;
        }
        return {
            sx: 0,
            sy: 0,
            sw: imgW,
            sh: imgH,
            dx: dx,
            dy: dy,
            dw: dw,
            dh: dh
        };
    }

    function revokeObjectUrl() {
        if (activeObjectUrl && typeof root.URL !== 'undefined' && root.URL.revokeObjectURL) {
            try {
                root.URL.revokeObjectURL(activeObjectUrl);
            } catch (e) {
                // Ignore revoke error
            }
        }
        activeObjectUrl = null;
    }

    function clearTimers() {
        if (refreshTimer) {
            clearInterval(refreshTimer);
            refreshTimer = null;
        }
        if (hudTimer) {
            clearTimeout(hudTimer);
            hudTimer = null;
        }
        if (loadTimeoutTimer) {
            clearTimeout(loadTimeoutTimer);
            loadTimeoutTimer = null;
        }
    }

    function showHud(autoHide) {
        if (!el.hud) {
            return;
        }
        if (hudTimer) {
            clearTimeout(hudTimer);
            hudTimer = null;
        }
        el.hud.className = 'webcam-hud is-visible';
        if (autoHide !== false) {
            hudTimer = setTimeout(function () {
                if (el.hud) {
                    el.hud.className = 'webcam-hud';
                }
            }, HUD_AUTO_HIDE_MS);
        }
    }

    function renderDots() {
        if (!el.dots || !cfg) {
            return;
        }
        var totalPages = 1 + (cfg.webcams ? cfg.webcams.length : 0);
        var currentPage = activeIndex + 1;
        el.dots.innerHTML = '';
        var i;
        for (i = 0; i < totalPages; i++) {
            var dot = document.createElement('span');
            dot.className = (i === currentPage) ? 'page-dot is-active' : 'page-dot';
            el.dots.appendChild(dot);
        }
    }

    function updateHudClock(clockText, tempText) {
        if (!el.clock) {
            return;
        }
        el.clock.textContent = clockText || '';
        if (el.temp) {
            if (tempText) {
                el.temp.textContent = tempText;
                setHidden(el.temp, false);
            } else {
                el.temp.textContent = '';
                setHidden(el.temp, true);
            }
        }
    }

    function setMessage(titleText, subText, visible) {
        if (!el.msgBox) {
            return;
        }
        el.msgTitle.textContent = titleText || '';
        el.msgSub.textContent = subText || '';
        setHidden(el.msgSub, !subText);
        setHidden(el.msgBox, !visible);
    }

    function drawImageOnCanvas(img, cam) {
        if (!ctx) {
            return false;
        }
        var w = img.naturalWidth || img.width;
        var h = img.naturalHeight || img.height;
        var rect = computeDrawRect(w, h, cam, CANVAS_W, CANVAS_H);
        if (!rect) {
            return false;
        }
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
        ctx.drawImage(img, rect.sx, rect.sy, rect.sw, rect.sh, rect.dx, rect.dy, rect.dw, rect.dh);
        return true;
    }

    function onLoadSuccess(seq, img, cam, usedHttpFallback) {
        if (seq !== loadSeq || activeIndex < 0) {
            revokeObjectUrl();
            return;
        }
        if (loadTimeoutTimer) {
            clearTimeout(loadTimeoutTimer);
            loadTimeoutTimer = null;
        }
        if (usedHttpFallback && cam.url) {
            preferHttpUrls[cam.url] = true;
        }

        var ok = drawImageOnCanvas(img, cam);
        revokeObjectUrl();

        if (!ok) {
            onLoadFailure(seq, cam);
            return;
        }

        hasDrawnFrame = true;
        setMessage('', '', false);

        var I18n = root.WeatherClock.I18n;
        var pack = I18n.get(cfg.language);
        var nowStr = I18n.formatClock(new Date(), cfg.clock24h);
        lastUpdatedText = pack.webcamUpdatedPrefix + nowStr;
        el.updated.textContent = lastUpdatedText;
    }

    function onLoadFailure(seq, cam) {
        if (seq !== loadSeq || activeIndex < 0) {
            revokeObjectUrl();
            return;
        }
        if (loadTimeoutTimer) {
            clearTimeout(loadTimeoutTimer);
            loadTimeoutTimer = null;
        }
        revokeObjectUrl();

        // If we already have a previous frame drawn during background refresh, keep it visible
        if (hasDrawnFrame) {
            return;
        }
        var pack = root.WeatherClock.I18n.get(cfg.language);
        var hint = (cam && !cam.haCameraEntity && cam.url && cam.url.indexOf('https://') === 0)
            ? pack.webcamTlsHint
            : '';
        setMessage(pack.webcamError, hint, true);
        showHud(false);
    }

    function loadViaImageTag(seq, cam, url, allowHttpRetry, usedHttpFallback) {
        var img = new Image();
        var settled = false;

        if (loadTimeoutTimer) {
            clearTimeout(loadTimeoutTimer);
        }
        loadTimeoutTimer = setTimeout(function () {
            if (settled) {
                return;
            }
            settled = true;
            img.onload = null;
            img.onerror = null;
            if (allowHttpRetry && url.indexOf('https://') === 0) {
                loadViaImageTag(seq, cam, toHttp(url), false, true);
            } else {
                onLoadFailure(seq, cam);
            }
        }, LOAD_TIMEOUT_MS);

        img.onload = function () {
            if (settled) {
                return;
            }
            settled = true;
            img.onload = null;
            img.onerror = null;
            onLoadSuccess(seq, img, cam, usedHttpFallback);
        };

        img.onerror = function () {
            if (settled) {
                return;
            }
            settled = true;
            img.onload = null;
            img.onerror = null;
            if (allowHttpRetry && url.indexOf('https://') === 0) {
                loadViaImageTag(seq, cam, toHttp(url), false, true);
            } else {
                onLoadFailure(seq, cam);
            }
        };

        img.src = withCacheBuster(url);
    }

    function loadViaHomeAssistantProxy(seq, cam) {
        var ha = cfg && cfg.homeAssistant;
        var Config = root.WeatherClock.Config;
        if (!ha || !ha.url || !ha.token || !Config.isUrlAllowed(ha.url)) {
            if (cam.url) {
                loadDirect(seq, cam);
            } else {
                onLoadFailure(seq, cam);
            }
            return;
        }

        var proxyUrl = withCacheBuster(ha.url + '/api/camera_proxy/' + encodeURIComponent(cam.haCameraEntity));
        var xhr = new XMLHttpRequest();
        var settled = false;

        xhr.open('GET', proxyUrl, true);
        xhr.responseType = 'blob';
        xhr.timeout = LOAD_TIMEOUT_MS;
        xhr.setRequestHeader('Authorization', 'Bearer ' + ha.token);

        xhr.onreadystatechange = function () {
            if (xhr.readyState !== 4 || settled) {
                return;
            }
            settled = true;
            if (xhr.status >= 200 && xhr.status < 300 && xhr.response) {
                try {
                    revokeObjectUrl();
                    var urlApi = root.URL || root.webkitURL;
                    activeObjectUrl = urlApi.createObjectURL(xhr.response);
                    var img = new Image();
                    img.onload = function () {
                        img.onload = null;
                        img.onerror = null;
                        onLoadSuccess(seq, img, cam, false);
                    };
                    img.onerror = function () {
                        img.onload = null;
                        img.onerror = null;
                        onLoadFailure(seq, cam);
                    };
                    img.src = activeObjectUrl;
                } catch (e) {
                    onLoadFailure(seq, cam);
                }
            } else if (cam.url) {
                loadDirect(seq, cam);
            } else {
                onLoadFailure(seq, cam);
            }
        };

        xhr.ontimeout = function () {
            if (settled) {
                return;
            }
            settled = true;
            if (cam.url) {
                loadDirect(seq, cam);
            } else {
                onLoadFailure(seq, cam);
            }
        };

        xhr.onerror = function () {
            if (settled) {
                return;
            }
            settled = true;
            if (cam.url) {
                loadDirect(seq, cam);
            } else {
                onLoadFailure(seq, cam);
            }
        };

        try {
            xhr.send(null);
        } catch (e) {
            if (!settled) {
                settled = true;
                onLoadFailure(seq, cam);
            }
        }
    }

    function loadDirect(seq, cam) {
        if (!cam.url) {
            onLoadFailure(seq, cam);
            return;
        }
        var allowFb = cfg.weatherHttpFallback !== false;
        if (allowFb && preferHttpUrls[cam.url] && cam.url.indexOf('https://') === 0) {
            loadViaImageTag(seq, cam, toHttp(cam.url), false, true);
            return;
        }
        loadViaImageTag(seq, cam, cam.url, allowFb, false);
    }

    function pad2(n) {
        return n < 10 ? ('0' + n) : String(n);
    }

    function formatIsoDateLocal(d) {
        return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
    }

    function isFiniteNum(v) {
        return typeof v === 'number' && isFinite(v) && !isNaN(v);
    }

    function parseMinutesOfDay(timeStr) {
        if (typeof timeStr !== 'string') {
            return -1;
        }
        var parts = timeStr.split(':');
        if (parts.length < 2) {
            return -1;
        }
        var h = parseInt(parts[0], 10);
        var m = parseInt(parts[1], 10);
        if (isNaN(h) || isNaN(m)) {
            return -1;
        }
        return h * 60 + m;
    }

    /*
     * Picks the latest hourly entry from Panomax's weatherData array whose time
     * is <= current local time (falling back to the first valid entry).
     */
    function pickPanomaxEntry(json, nowDate) {
        if (!json || !json.weatherData || typeof json.weatherData.length !== 'number' || json.weatherData.length === 0) {
            return null;
        }
        var now = nowDate || new Date();
        var nowMin = now.getHours() * 60 + now.getMinutes();
        var list = json.weatherData;
        var best = null;
        var bestMin = -1;
        var firstValid = null;
        var i;

        for (i = 0; i < list.length; i++) {
            var item = list[i];
            if (!item || typeof item !== 'object') {
                continue;
            }
            if (!isFiniteNum(item.tempC) && !isFiniteNum(item.tempF)) {
                continue;
            }
            if (!firstValid) {
                firstValid = item;
            }
            var itemMin = parseMinutesOfDay(item.time);
            if (itemMin >= 0 && itemMin <= nowMin && itemMin >= bestMin) {
                bestMin = itemMin;
                best = item;
            }
        }
        return best || firstValid;
    }

    function renderBadge(entry) {
        if (!el.badge) {
            return;
        }
        if (!entry) {
            setHidden(el.badge, true);
            return;
        }
        var I18n = root.WeatherClock.I18n;
        var isF = cfg && cfg.units === 'fahrenheit';
        var tempVal = isF
            ? (isFiniteNum(entry.tempF) ? entry.tempF : (isFiniteNum(entry.tempC) ? (entry.tempC * 9 / 5 + 32) : NaN))
            : (isFiniteNum(entry.tempC) ? entry.tempC : (isFiniteNum(entry.tempF) ? ((entry.tempF - 32) * 5 / 9) : NaN));

        if (!isFiniteNum(tempVal)) {
            setHidden(el.badge, true);
            return;
        }

        el.badgeTemp.textContent = I18n.formatDecimalTemp(tempVal, cfg ? cfg.language : 'it');

        var windVal = isF
            ? (isFiniteNum(entry.windSpeedMph) ? entry.windSpeedMph : (isFiniteNum(entry.windSpeedKmh) ? (entry.windSpeedKmh * 0.621371) : NaN))
            : (isFiniteNum(entry.windSpeedKmh) ? entry.windSpeedKmh : (isFiniteNum(entry.windSpeedMph) ? (entry.windSpeedMph * 1.60934) : NaN));

        if (isFiniteNum(windVal) && windVal >= 0) {
            el.badgeWind.textContent = Math.round(windVal) + (isF ? ' mph' : ' km/h');
            setHidden(el.badgeWindWrap, false);
        } else {
            el.badgeWind.textContent = '';
            setHidden(el.badgeWindWrap, true);
        }

        setHidden(el.badge, false);
    }

    function fetchPanomaxWeather(seq, cam) {
        if (!cam || !cam.panomaxCamId) {
            lastTelemetry = null;
            renderBadge(null);
            return;
        }
        var Net = root.WeatherClock && root.WeatherClock.Net;
        if (!Net) {
            return;
        }
        var today = formatIsoDateLocal(new Date());
        var url = 'https://api.panomax.com/1.0/cams/' +
            encodeURIComponent(cam.panomaxCamId) +
            '/weather/data?startDate=' + today + '&endDate=' + today;

        Net.getJsonWithFallback(url, {
            timeoutMs: 10000,
            allowHttpFallback: cfg.weatherHttpFallback !== false
        }, function (err, data) {
            if (seq !== loadSeq || activeIndex < 0) {
                return;
            }
            if (err || !data) {
                return;
            }
            var entry = pickPanomaxEntry(data, new Date());
            if (entry) {
                lastTelemetry = entry;
                renderBadge(entry);
            }
        });
    }

    function fetchActiveCam(isManualOrSwitch) {
        if (activeIndex < 0 || !cfg || !cfg.webcams || !cfg.webcams[activeIndex]) {
            return;
        }
        var cam = cfg.webcams[activeIndex];
        loadSeq += 1;
        var seq = loadSeq;

        if (isManualOrSwitch && !hasDrawnFrame) {
            var pack = root.WeatherClock.I18n.get(cfg.language);
            setMessage(pack.webcamLoading, '', true);
        }

        fetchPanomaxWeather(seq, cam);

        if (cam.haCameraEntity) {
            loadViaHomeAssistantProxy(seq, cam);
        } else {
            loadDirect(seq, cam);
        }
    }

    function init(initialConfig) {
        cfg = initialConfig;
        el.view = byId('webcam-view');
        el.canvas = byId('webcam-canvas');
        el.badge = byId('webcam-badge');
        el.badgeTemp = byId('webcam-badge-temp');
        el.badgeWindWrap = byId('webcam-badge-wind-wrap');
        el.badgeWindIcon = byId('webcam-badge-wind-icon');
        el.badgeWind = byId('webcam-badge-wind');
        el.hud = byId('webcam-hud');
        el.name = byId('webcam-name');
        el.updated = byId('webcam-updated');
        el.clock = byId('webcam-clock');
        el.temp = byId('webcam-temp');
        el.dots = byId('webcam-dots');
        el.hint = byId('webcam-hint');
        el.msgBox = byId('webcam-message');
        el.msgTitle = byId('webcam-message-title');
        el.msgSub = byId('webcam-message-sub');

        if (el.badgeWindIcon && root.WeatherClock && root.WeatherClock.Icons) {
            el.badgeWindIcon.innerHTML = root.WeatherClock.Icons.corner.wind;
        }

        if (el.canvas && el.canvas.getContext) {
            el.canvas.width = CANVAS_W;
            el.canvas.height = CANVAS_H;
            ctx = el.canvas.getContext('2d');
        }
    }

    function updateConfig(nextCfg) {
        cfg = nextCfg;
        if (activeIndex >= 0) {
            if (!cfg.webcams || activeIndex >= cfg.webcams.length) {
                hide();
                return;
            }
            var pack = root.WeatherClock.I18n.get(cfg.language);
            el.name.textContent = cfg.webcams[activeIndex].name;
            el.hint.textContent = pack.webcamHint;
            renderDots();
            if (lastTelemetry) {
                renderBadge(lastTelemetry);
            }
        }
    }

    function show(index, clockText, tempText) {
        if (!cfg || !cfg.webcams || cfg.webcams.length === 0) {
            return false;
        }
        if (index < 0 || index >= cfg.webcams.length) {
            return false;
        }

        clearTimers();
        revokeObjectUrl();

        activeIndex = index;
        hasDrawnFrame = false;
        lastUpdatedText = '';
        lastTelemetry = null;
        renderBadge(null);

        var cam = cfg.webcams[activeIndex];
        var pack = root.WeatherClock.I18n.get(cfg.language);

        if (ctx) {
            ctx.fillStyle = '#000000';
            ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
        }

        el.name.textContent = cam.name;
        el.updated.textContent = '';
        el.hint.textContent = pack.webcamHint;
        updateHudClock(clockText, tempText);
        renderDots();

        setHidden(el.view, false);
        showHud(true);

        fetchActiveCam(true);
        refreshTimer = setInterval(function () {
            fetchActiveCam(false);
        }, REFRESH_MS);

        return true;
    }

    function hide() {
        clearTimers();
        revokeObjectUrl();
        loadSeq += 1;
        activeIndex = -1;
        hasDrawnFrame = false;
        lastTelemetry = null;
        renderBadge(null);
        setMessage('', '', false);
        setHidden(el.view, true);
    }

    function refreshNow() {
        if (activeIndex < 0) {
            return;
        }
        showHud(true);
        fetchActiveCam(true);
    }

    function revealHud() {
        if (activeIndex < 0) {
            return;
        }
        showHud(true);
    }

    var api = {
        CANVAS_W: CANVAS_W,
        CANVAS_H: CANVAS_H,
        REFRESH_MS: REFRESH_MS,
        HUD_AUTO_HIDE_MS: HUD_AUTO_HIDE_MS,
        computeDrawRect: computeDrawRect,
        pickPanomaxEntry: pickPanomaxEntry,
        init: init,
        updateConfig: updateConfig,
        show: show,
        hide: hide,
        refreshNow: refreshNow,
        revealHud: revealHud,
        updateHudClock: updateHudClock,
        isActive: function () { return activeIndex >= 0; },
        getActiveIndex: function () { return activeIndex; }
    };

    root.WeatherClock = root.WeatherClock || {};
    root.WeatherClock.Webcams = api;
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    }
}(typeof window !== 'undefined' ? window : global));
