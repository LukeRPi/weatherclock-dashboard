/*
 * ES5 XMLHttpRequest network helper with explicit timeouts and
 * automatic HTTPS -> HTTP fallback for 2017 Samsung Tizen 3.0 TVs.
 */
(function (root) {
    'use strict';

    var preferHttpHosts = {};

    function extractHost(url) {
        var idx = url.indexOf('://');
        if (idx === -1) {
            return '';
        }
        var rest = url.substring(idx + 3);
        var slash = rest.indexOf('/');
        return slash >= 0 ? rest.substring(0, slash) : rest;
    }

    function toHttp(url) {
        if (url.indexOf('https://') === 0) {
            return 'http://' + url.substring(8);
        }
        return url;
    }

    function getJson(url, options, callback) {
        var opts = options || {};
        var timeoutMs = typeof opts.timeoutMs === 'number' ? opts.timeoutMs : 10000;
        var headers = opts.headers || null;
        var xhr = new XMLHttpRequest();
        var done = false;

        function finish(err, data, status) {
            if (done) {
                return;
            }
            done = true;
            callback(err, data, { status: status, url: url });
        }

        try {
            xhr.open('GET', url, true);
            xhr.timeout = timeoutMs;
            if (headers) {
                var k;
                for (k in headers) {
                    if (headers.hasOwnProperty(k)) {
                        xhr.setRequestHeader(k, headers[k]);
                    }
                }
            }
        } catch (e) {
            finish(e, null, 0);
            return;
        }

        xhr.onreadystatechange = function () {
            if (xhr.readyState !== 4) {
                return;
            }
            if (xhr.status >= 200 && xhr.status < 300) {
                try {
                    var parsed = JSON.parse(xhr.responseText);
                    finish(null, parsed, xhr.status);
                } catch (parseErr) {
                    finish(new Error('Invalid JSON response'), null, xhr.status);
                }
            } else {
                var err = new Error('HTTP ' + xhr.status);
                err.status = xhr.status;
                finish(err, null, xhr.status);
            }
        };

        xhr.ontimeout = function () {
            var err = new Error('Request timed out');
            err.status = 0;
            err.isTimeout = true;
            finish(err, null, 0);
        };

        xhr.onerror = function () {
            var err = new Error('Network or TLS error');
            err.status = 0;
            finish(err, null, 0);
        };

        try {
            xhr.send(null);
        } catch (sendErr) {
            sendErr.status = 0;
            finish(sendErr, null, 0);
        }
    }

    function getJsonWithFallback(url, options, callback) {
        var opts = options || {};
        var allowHttp = !!opts.allowHttpFallback && url.indexOf('https://') === 0;
        var host = extractHost(url);

        if (allowHttp && host && preferHttpHosts[host]) {
            getJson(toHttp(url), opts, function (err, data, meta) {
                meta.usedHttpFallback = true;
                callback(err, data, meta);
            });
            return;
        }

        getJson(url, opts, function (err, data, meta) {
            if (!err) {
                meta.usedHttpFallback = false;
                callback(null, data, meta);
                return;
            }
            // status === 0 indicates network/TLS handshake failure (common on 2017 Tizen 3.0)
            if (allowHttp && meta.status === 0 && !err.isTimeout) {
                var httpUrl = toHttp(url);
                getJson(httpUrl, opts, function (err2, data2, meta2) {
                    if (!err2 && host) {
                        preferHttpHosts[host] = true;
                    }
                    meta2.usedHttpFallback = true;
                    callback(err2, data2, meta2);
                });
                return;
            }
            meta.usedHttpFallback = false;
            callback(err, null, meta);
        });
    }

    function resetFallbackCache() {
        preferHttpHosts = {};
    }

    var api = {
        getJson: getJson,
        getJsonWithFallback: getJsonWithFallback,
        resetFallbackCache: resetFallbackCache
    };

    root.WeatherClock = root.WeatherClock || {};
    root.WeatherClock.Net = api;
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    }
}(typeof window !== 'undefined' ? window : global));
