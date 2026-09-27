// Per-viewer UI preferences that are not part of ctx.settings (shared by UI and audio).
// Stored in localStorage (best effort) under its own key.
const KEY = 'sf-flight-sim:ui:v1';
const DEFAULTS = { callouts: true, mapZoom: 1 };

let values = { ...DEFAULTS };
try {
  values = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
} catch {
  /* storage unavailable */
}
const listeners = new Set();

export const prefs = {
  get(key) {
    return values[key];
  },
  set(key, value) {
    if (values[key] === value) return;
    values[key] = value;
    try {
      localStorage.setItem(KEY, JSON.stringify(values));
    } catch {
      /* ignore */
    }
    for (const fn of listeners) fn(key, value);
  },
  onChange(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
};
