/*
 * Localization (Italian default + English) without relying on Intl ICU data
 * which may be incomplete on 2017 Samsung Tizen 3.0 (Chromium M47).
 */
(function (root) {
    'use strict';

    var STRINGS = {
        it: {
            weekdaysFull: ['DOMENICA', 'LUNEDÌ', 'MARTEDÌ', 'MERCOLEDÌ', 'GIOVEDÌ', 'VENERDÌ', 'SABATO'],
            weekdaysShort: ['DOM', 'LUN', 'MAR', 'MER', 'GIO', 'VEN', 'SAB'],
            monthsFull: [
                'GENNAIO', 'FEBBRAIO', 'MARZO', 'APRILE', 'MAGGIO', 'GIUGNO',
                'LUGLIO', 'AGOSTO', 'SETTEMBRE', 'OTTOBRE', 'NOVEMBRE', 'DICEMBRE'
            ],
            indoorTitle: 'IN CASA',
            legendHeat: 'RISCALDAMENTO',
            legendCool: 'RAFFREDDAMENTO',
            legendIdle: 'IN TEMPERATURA',
            setPrefix: 'IMP ',
            setOff: 'SPENTO',
            airPrefix: 'ARIA',
            highPrefix: 'Max ',
            lowPrefix: 'Min ',
            feelsPrefix: 'Percepiti ',
            wmo: {
                clear: 'Sereno',
                mainlyClear: 'Prevalentemente sereno',
                partlyCloudy: 'Parzialmente nuvoloso',
                overcast: 'Coperto',
                fog: 'Nebbia',
                drizzle: 'Pioviggine',
                rain: 'Pioggia',
                heavyRain: 'Pioggia intensa',
                snow: 'Neve',
                showers: 'Rovesci',
                snowShowers: 'Rovesci di neve',
                thunderstorm: 'Temporale'
            },
            moon: {
                newMoon: 'Luna nuova',
                waxingCrescent: 'Luna crescente',
                firstQuarter: 'Primo quarto',
                waxingGibbous: 'Gibbosa crescente',
                fullMoon: 'Luna piena',
                waningGibbous: 'Gibbosa calante',
                lastQuarter: 'Ultimo quarto',
                waningCrescent: 'Luna calante'
            },
            eaqi: ['Buona', 'Discreta', 'Moderata', 'Scarsa', 'Molto scarsa', 'Estrema'],
            usaqi: ['Buona', 'Moderata', 'Sensibili', 'Insalubre', 'Molto insalubre', 'Pericolosa'],
            settingsTitle: 'Impostazioni',
            cityLabel: 'POSIZIONE METEO',
            cityPlaceholder: 'Scrivi una città, poi premi Cerca',
            btnSearch: 'Cerca',
            btnAuto: 'Automatica',
            prefsLabel: 'PREFERENZE',
            unitsCelsius: 'Unità: °C',
            unitsFahrenheit: 'Unità: °F',
            clock24: 'Orologio: 24h',
            clock12: 'Orologio: 12h',
            aqiEuro: 'Aria: EAQI Europeo',
            aqiUs: 'Aria: US AQI',
            langLabel: 'Lingua: Italiano',
            haLabel: 'HOME ASSISTANT',
            haNotConfigured: 'Non configurato (usa scripts/configure per generare config.local.js)',
            haConfiguredPrefix: 'Connesso a ',
            haRoomsWord: 'stanze',
            haRoomWord: 'stanza',
            btnRefresh: 'Aggiorna ora',
            btnReset: 'Ripristina predefiniti',
            btnClose: 'Chiudi',
            hint: 'Telecomando: Frecce naviga  ·  OK conferma  ·  Rosso aggiorna  ·  Indietro chiude',
            locNotFound: 'Posizione non ancora rilevata',
            locForPrefix: 'Meteo per ',
            locAutoSuffix: '  ·  posizione automatica',
            searching: 'Ricerca in corso…',
            findingLoc: 'Rilevamento posizione in corso…',
            noCityFound: 'Nessuna città trovata',
            searchFailed: 'Ricerca fallita: controlla la connessione',
            autoLocFailed: 'Posizione automatica non riuscita: cerca una città',
            citySavedPrefix: 'Impostata: ',
            toastRefreshing: 'Aggiornamento meteo e sensori…',
            toastExitAgain: 'Premi di nuovo Indietro per uscire',
            toastReset: 'Impostazioni ripristinate',
            webcamLoading: 'Caricamento webcam…',
            webcamError: 'Impossibile caricare la webcam',
            webcamTlsHint: 'Se il sito usa HTTPS non supportato da Tizen 3.0, abbinala a una Generic Camera (camera.*) su Home Assistant.',
            webcamUpdatedPrefix: 'Aggiornata alle ',
            webcamHint: '◀ ▶ Cambia  ·  Info dettagli  ·  Rosso aggiorna  ·  Indietro Dashboard'
        },
        en: {
            weekdaysFull: ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'],
            weekdaysShort: ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'],
            monthsFull: [
                'JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE',
                'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'
            ],
            indoorTitle: 'INSIDE',
            legendHeat: 'HEATING',
            legendCool: 'COOLING',
            legendIdle: 'AT TEMP',
            setPrefix: 'SET ',
            setOff: 'OFF',
            airPrefix: 'AIR',
            highPrefix: 'H ',
            lowPrefix: 'L ',
            feelsPrefix: 'Feels ',
            wmo: {
                clear: 'Clear',
                mainlyClear: 'Mainly clear',
                partlyCloudy: 'Partly cloudy',
                overcast: 'Overcast',
                fog: 'Fog',
                drizzle: 'Drizzle',
                rain: 'Rain',
                heavyRain: 'Heavy rain',
                snow: 'Snow',
                showers: 'Showers',
                snowShowers: 'Snow showers',
                thunderstorm: 'Thunderstorm'
            },
            moon: {
                newMoon: 'New moon',
                waxingCrescent: 'Waxing crescent',
                firstQuarter: 'First quarter',
                waxingGibbous: 'Waxing gibbous',
                fullMoon: 'Full moon',
                waningGibbous: 'Waning gibbous',
                lastQuarter: 'Last quarter',
                waningCrescent: 'Waning crescent'
            },
            eaqi: ['Good', 'Fair', 'Moderate', 'Poor', 'Very poor', 'Extremely poor'],
            usaqi: ['Good', 'Moderate', 'Unhealthy for some', 'Unhealthy', 'Very unhealthy', 'Hazardous'],
            settingsTitle: 'Settings',
            cityLabel: 'WEATHER LOCATION',
            cityPlaceholder: 'Type a city, then press Search',
            btnSearch: 'Search',
            btnAuto: 'Automatic',
            prefsLabel: 'PREFERENCES',
            unitsCelsius: 'Units: °C',
            unitsFahrenheit: 'Units: °F',
            clock24: 'Clock: 24h',
            clock12: 'Clock: 12h',
            aqiEuro: 'Air: European AQI',
            aqiUs: 'Air: US AQI',
            langLabel: 'Language: English',
            haLabel: 'HOME ASSISTANT',
            haNotConfigured: 'Not configured (run scripts/configure to create config.local.js)',
            haConfiguredPrefix: 'Connected to ',
            haRoomsWord: 'rooms',
            haRoomWord: 'room',
            btnRefresh: 'Refresh now',
            btnReset: 'Reset defaults',
            btnClose: 'Close',
            hint: 'Remote: Arrows navigate  ·  OK select  ·  Red refresh  ·  Back close',
            locNotFound: 'Location not found yet',
            locForPrefix: 'Forecast for ',
            locAutoSuffix: '  ·  automatic location',
            searching: 'Searching…',
            findingLoc: 'Finding your location…',
            noCityFound: 'No city found',
            searchFailed: 'Search failed: no connection?',
            autoLocFailed: 'Could not find your location: pick a city instead',
            citySavedPrefix: 'Selected: ',
            toastRefreshing: 'Refreshing weather and sensors…',
            toastExitAgain: 'Press Back again to exit',
            toastReset: 'Settings restored to defaults',
            webcamLoading: 'Loading webcam…',
            webcamError: 'Could not load webcam image',
            webcamTlsHint: 'If this site uses HTTPS unsupported on Tizen 3.0, link a Home Assistant Generic Camera (camera.*) as proxy.',
            webcamUpdatedPrefix: 'Updated ',
            webcamHint: '◀ ▶ Switch  ·  Info overlay  ·  Red refresh  ·  Back Dashboard'
        }
    };

    function getPack(lang) {
        return lang === 'en' ? STRINGS.en : STRINGS.it;
    }

    function pad2(n) {
        return n < 10 ? ('0' + n) : String(n);
    }

    function formatClock(date, use24h) {
        var h = date.getHours();
        var m = date.getMinutes();
        if (use24h) {
            return pad2(h) + ':' + pad2(m);
        }
        var h12 = h % 12;
        if (h12 === 0) {
            h12 = 12;
        }
        return h12 + ':' + pad2(m);
    }

    function formatDate(date, lang) {
        var p = getPack(lang);
        return p.weekdaysFull[date.getDay()] + ' ' + date.getDate() + ' ' + p.monthsFull[date.getMonth()];
    }

    function shortWeekdayFromIso(isoDate, lang) {
        if (!isoDate || typeof isoDate !== 'string') {
            return '';
        }
        var parts = isoDate.split('-');
        if (parts.length < 3) {
            return '';
        }
        var y = parseInt(parts[0], 10);
        var mo = parseInt(parts[1], 10) - 1;
        var d = parseInt(parts[2], 10);
        var dt = new Date(y, mo, d, 12, 0, 0);
        var p = getPack(lang);
        return p.weekdaysShort[dt.getDay()];
    }

    function formatSunTime(isoDateTime, use24h) {
        if (!isoDateTime || typeof isoDateTime !== 'string') {
            return '';
        }
        var tIdx = isoDateTime.indexOf('T');
        if (tIdx === -1) {
            return '';
        }
        var hm = isoDateTime.substring(tIdx + 1).split(':');
        if (hm.length < 2) {
            return '';
        }
        var h = parseInt(hm[0], 10);
        var m = parseInt(hm[1], 10);
        if (isNaN(h) || isNaN(m)) {
            return '';
        }
        if (use24h) {
            return pad2(h) + ':' + pad2(m);
        }
        var h12 = h % 12;
        if (h12 === 0) {
            h12 = 12;
        }
        return h12 + ':' + pad2(m);
    }

    function describeWmo(code, lang) {
        var w = getPack(lang).wmo;
        if (code === 0) { return w.clear; }
        if (code === 1) { return w.mainlyClear; }
        if (code === 2) { return w.partlyCloudy; }
        if (code === 3) { return w.overcast; }
        if (code === 45 || code === 48) { return w.fog; }
        if (code >= 51 && code <= 57) { return w.drizzle; }
        if (code >= 61 && code <= 64) { return w.rain; }
        if (code >= 65 && code <= 67) { return w.heavyRain; }
        if (code >= 71 && code <= 77) { return w.snow; }
        if (code >= 80 && code <= 82) { return w.showers; }
        if (code === 85 || code === 86) { return w.snowShowers; }
        if (code >= 95) { return w.thunderstorm; }
        return '';
    }

    function aqiLabel(aqi, scale, lang) {
        var p = getPack(lang);
        if (typeof aqi !== 'number' || isNaN(aqi) || aqi < 0) {
            return '';
        }
        if (scale === 'us') {
            if (aqi <= 50) { return p.usaqi[0]; }
            if (aqi <= 100) { return p.usaqi[1]; }
            if (aqi <= 150) { return p.usaqi[2]; }
            if (aqi <= 200) { return p.usaqi[3]; }
            if (aqi <= 300) { return p.usaqi[4]; }
            return p.usaqi[5];
        }
        // European AQI (Open-Meteo standard thresholds: 0-20, 20-40, 40-60, 60-80, 80-100, 100+)
        if (aqi <= 20) { return p.eaqi[0]; }
        if (aqi <= 40) { return p.eaqi[1]; }
        if (aqi <= 60) { return p.eaqi[2]; }
        if (aqi <= 80) { return p.eaqi[3]; }
        if (aqi <= 100) { return p.eaqi[4]; }
        return p.eaqi[5];
    }

    function formatDecimalTemp(val, lang) {
        if (typeof val !== 'number' || !isFinite(val) || isNaN(val)) {
            return '\u2013';
        }
        var rounded = Math.round(val * 10) / 10;
        if (rounded === 0) {
            rounded = 0;
        }
        var str = rounded.toFixed(1);
        if (lang !== 'en') {
            str = str.replace('.', ',');
        }
        return str + '\u00B0';
    }

    var api = {
        get: getPack,
        formatClock: formatClock,
        formatDate: formatDate,
        shortWeekdayFromIso: shortWeekdayFromIso,
        formatSunTime: formatSunTime,
        formatDecimalTemp: formatDecimalTemp,
        describeWmo: describeWmo,
        aqiLabel: aqiLabel
    };

    root.WeatherClock = root.WeatherClock || {};
    root.WeatherClock.I18n = api;
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    }
}(typeof window !== 'undefined' ? window : global));
