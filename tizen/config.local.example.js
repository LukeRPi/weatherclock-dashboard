/*
 * Local configuration template for Weather Clock Dashboard (Tizen 3.0).
 *
 * Run scripts/configure.sh (Linux/macOS) or scripts/configure.ps1 (Windows),
 * or copy this file to tizen/config.local.js and edit your values locally.
 *
 * IMPORTANT: tizen/config.local.js is listed in .gitignore and must NEVER
 * be committed to git.
 */
window.WEATHERCLOCK_LOCAL_CONFIG = {
    language: 'it',          // 'it' | 'en'
    units: 'celsius',        // 'celsius' | 'fahrenheit'
    clock24h: true,          // true | false
    aqiScale: 'european',    // 'european' | 'us'
    location: {
        auto: true,          // true = IP geolocation, false = fixed city below
        name: '',            // e.g. 'Milano'
        lat: null,           // e.g. 45.4642
        lon: null            // e.g. 9.1900
    },
    // On 2017 Samsung TVs (Tizen 3.0), automatically retry Open-Meteo over HTTP
    // if HTTPS fails due to an outdated root CA store.
    weatherHttpFallback: true,
    // Optional: custom proxy base URL for Open-Meteo (leave empty for default).
    weatherApiBase: '',
    homeAssistant: {
        // Use local http:// on LAN (e.g. 'http://192.168.1.50:8123') for best
        // compatibility with Tizen 3.0. Leave empty to hide the indoor section.
        url: '',
        token: '',
        rooms: [
            // Example thermostat (climate.*):
            // { name: 'Soggiorno', entity: 'climate.soggiorno', humidityEntity: '' },
            // Example temperature sensor + separate humidity sensor:
            // { name: 'Camera', entity: 'sensor.camera_temperatura', humidityEntity: 'sensor.camera_umidita' }
        ]
    }
};
