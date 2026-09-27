// User settings (ctx.settings). Change with settings.set(key, value) so listeners hear
// 'settings:changed' on the bus. Persisted per-browser (best effort).

const DEFAULTS = {
  aircraftId: 'c172', // 'c172' | 'b737' | 'fa18'
  spawnId: 'sfo-28r', // see src/world/airports/spawns.js
  timeOfDay: 16.5, // Pacific Daylight clock time (hours, 0..24) on 2026-09-27
  fog: 0.35, // 0 = crystal clear, 1 = Karl the Fog rolls in thick
  clouds: 0.4, // 0..1 coverage
  wind: { speedKt: 8, fromDeg: 280 }, // typical SFO westerlies
  quality: 'high', // 'low' | 'medium' | 'high'
  units: 'imperial', // 'imperial' (kt/ft) | 'metric'
  lang: 'tr', // UI language: 'tr' | 'en' (aviation abbreviations stay English)
  showHud: true,
  volume: 0.7,
  invertPitch: false,
  flightAssist: true, // bank/attitude hold + auto-trim + yaw damper (flight model)
};

const KEY = 'sf-flight-sim:settings:v1';

export function createSettings(bus) {
  let stored = {};
  try {
    stored = JSON.parse(localStorage.getItem(KEY) || '{}');
  } catch {
    stored = {};
  }
  const values = { ...DEFAULTS, ...stored };
  const api = {
    ...values,
    set(key, value) {
      if (api[key] === value) return;
      api[key] = value;
      try {
        const snapshot = {};
        for (const k of Object.keys(DEFAULTS)) snapshot[k] = api[k];
        localStorage.setItem(KEY, JSON.stringify(snapshot));
      } catch {
        /* storage unavailable: settings just won't persist */
      }
      bus.emit('settings:changed', { key, value });
    },
    defaults: DEFAULTS,
  };
  return api;
}
