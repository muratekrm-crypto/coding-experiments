// User settings (ctx.settings). Change values with settings.set(key, value) so every listener
// hears 'settings:changed' {key, value}. Persisted per browser, best effort.

export const SETTINGS_DEFAULTS = Object.freeze({
  aircraftId: 'c172', // 'c172' | 'b737' | 'fa18'
  spawnId: 'sfo-28r', // ids from src/world/airports/spawns.js
  timeOfDay: 16.5, // Pacific Daylight clock time, hours 0..24 (date: late September)
  fog: 0.35, // 0 = crystal clear … 1 = Karl the Fog pours in thick
  clouds: 0.35, // cloud coverage 0..1
  wind: Object.freeze({ speedKt: 8, fromDeg: 280 }), // typical SFO westerly
  quality: 'high', // 'low' | 'medium' | 'high' (adaptive resolution runs on top)
  units: 'imperial', // 'imperial' (kt, ft, fpm) | 'metric'
  lang: 'tr', // UI language 'tr' | 'en' (aviation abbreviations stay English)
  showHud: true,
  volume: 0.7, // master volume 0..1
  invertPitch: false,
  flightAssist: true, // bank/attitude hold, auto-trim, yaw damper, runway heading hold
  traffic: true, // ambient life: AI aircraft, boats, road traffic
  callouts: true, // spoken altitude callouts / ATC chatter
});

const KEY = 'sf-flight-sim:settings:v2';

export function createSettings(bus) {
  let stored = {};
  try {
    stored = JSON.parse(localStorage.getItem(KEY) || '{}') ?? {};
  } catch {
    stored = {};
  }
  const api = {
    ...SETTINGS_DEFAULTS,
    ...Object.fromEntries(Object.entries(stored).filter(([k]) => k in SETTINGS_DEFAULTS)),
    defaults: SETTINGS_DEFAULTS,
    /** true on a browser's first visit (nothing stored yet) — main.js picks device-appropriate defaults */
    firstRun: Object.keys(stored).length === 0,
    set(key, value) {
      if (!(key in SETTINGS_DEFAULTS)) console.warn(`[settings] unknown key "${key}"`);
      if (api[key] === value) return;
      api[key] = value;
      try {
        const snapshot = {};
        for (const k of Object.keys(SETTINGS_DEFAULTS)) snapshot[k] = api[k];
        localStorage.setItem(KEY, JSON.stringify(snapshot));
      } catch {
        /* storage unavailable: settings just won't persist */
      }
      bus.emit('settings:changed', { key, value });
    },
  };
  return api;
}
