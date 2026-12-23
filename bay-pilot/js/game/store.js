// Settings and best results, kept in the browser when it allows storage.
const KEY = 'korfez-pilotu-1'; let mem = {};
try { mem = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { mem = {}; }
const DEF = { quality: 'auto', easy: true, invert: false, mouse: false, volume: 0.8, labels: true, units: 'havacilik', sens: 1, hud: true, helped: false };
export const store = {
  get(k) { return mem[k] ?? DEF[k]; },
  set(k, v) { mem[k] = v; try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch { /* private window */ } },
  best(id) { return (mem.best || {})[id]; },
  // keeps the better of two results; higher is better unless low is true
  record(id, value, medal, low = false) { const b = { ...(mem.best || {}) }, o = b[id]; const better = !o || (low ? value < o.value : value > o.value); if (better) { b[id] = { value, medal }; this.set('best', b); } return better; },
};
