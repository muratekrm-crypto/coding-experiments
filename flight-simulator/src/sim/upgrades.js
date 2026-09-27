// Internal upgrades: engine, systems and handling only — the airframe never changes. Eight upgrades, five levels
// each, stored per aircraft in localStorage (when available).
export const UPGRADES = [
  { id: 'engine', name: 'Engine tuning', desc: 'More power / thrust', unit: '+7% thrust per level' },
  { id: 'spool', name: 'Throttle response', desc: 'Faster spool-up and throttle response (acceleration)', unit: '-14% spool time' },
  { id: 'aero', name: 'Drag reduction', desc: 'Sealed gaps, smoother skin, cleaner cooling flow (top speed)', unit: '-4% parasite drag' },
  { id: 'weight', name: 'Weight saving', desc: 'Lighter interior, systems and avionics', unit: '-2.5% mass' },
  { id: 'controls', name: 'Control actuators', desc: 'Faster, stronger control surfaces (roll and pitch rate)', unit: '+8% authority' },
  { id: 'stability', name: 'Stability augmentation', desc: 'Yaw damper and pitch damping (steadier handling)', unit: '+15% damping' },
  { id: 'brakes', name: 'Brakes & spoilers', desc: 'Carbon brakes, stronger speed brakes', unit: '+12% braking' },
  { id: 'structure', name: 'Structural reinforcement', desc: 'Internal strengthening: higher g and speed limits', unit: '+5% g / Vne' },
];
const KEY = 'tinyflight.upgrades.v6';
let store = {};
try { store = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { store = {}; }
export function getUpgrades(id) { const u = store[id] || {}; const out = {}; for (const g of UPGRADES) out[g.id] = Math.max(0, Math.min(5, u[g.id] | 0)); return out; }
export function setUpgrade(id, key, level) {
  const u = getUpgrades(id); u[key] = Math.max(0, Math.min(5, level)); store[id] = u;
  try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* storage unavailable: keep in memory */ }
  return u;
}
/** effective performance after upgrades */
export function effective(perf, u) {
  const e = { ...perf };
  e.thrustK = 1 + 0.07 * u.engine;
  e.spoolK = Math.pow(0.86, u.spool);
  e.cd0 = perf.cd0 * (1 - 0.04 * u.aero);
  e.mass = perf.mass * (1 - 0.025 * u.weight);
  e.ctrlK = 1 + 0.08 * u.controls;
  e.dampK = 1 + 0.15 * u.stability;
  e.brakeK = 1 + 0.12 * u.brakes;
  e.gMax = perf.gMax * (1 + 0.05 * u.structure);
  e.Vne = perf.Vne * (1 + 0.05 * u.structure);
  return e;
}
