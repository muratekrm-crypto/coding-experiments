// Race / game settings model: defaults, the schema the setup screen is generated from, and localStorage persistence.

const KEY = 'pistoncup.ui.v1';

export const DEFAULTS = {
  // --- race rules
  preset: 'custom',      // tiebreaker | field | custom   (see PRESETS)
  laps: 10,
  opponents: 20,
  difficulty: 'pro',     // rookie | pro | champion | legend
  start: 'grid',         // grid | rolling
  pitStops: true,
  tyreFuel: 'normal',    // off | normal | realistic   (tyre wear AND fuel use)
  damage: 'cosmetic',    // off | cosmetic | full
  // --- driving assists
  abs: true, tcs: true, stability: true, steerAssist: true, autoShift: true,
  // --- view
  camera: 'chase',       // chase | hood | bumper | tv
  units: 'mph',          // mph | kph
  quality: 'high',       // low | medium | high | ultra
  resScale: 1,           // 0.5 .. 1.5 render-resolution multiplier
  fov: 70,               // vertical degrees 50..110
  // --- audio (0..1)
  master: 0.8, engine: 0.8, ambience: 0.6, sfx: 0.8,
};

const opt = (v, label, hint) => ({ v, label: label ?? String(v), hint });

/** Race presets. 'tiebreaker' = the film's three-car race, 'field' = every racer on the grid. */
export const PRESETS = [
  { v: 'tiebreaker', label: 'Tie-Breaker', desc: 'As in the film: The King, Chick Hicks and Lightning McQueen, 3 cars, 200 laps (compress it with Laps below).' },
  { v: 'field', label: 'Full Field', desc: 'Every Piston Cup racer on the grid at once (36 cars including you).' },
  { v: 'custom', label: 'Custom', desc: 'Pick the number of opponents yourself.' },
];
const onOff = [opt(true, 'ON'), opt(false, 'OFF')];

/** Tabs -> rows. type: 'choice' | 'toggle' | 'slider'. `when(settings, ctx)` hides a row. */
export const SCHEMA = [
  { id: 'race', label: 'Race', rows: [
    { key: 'preset', label: 'Race preset', type: 'choice', opts: PRESETS.map((p) => opt(p.v, p.label)), when: (s, c) => c.mode !== 'timetrial',
      info: (s) => PRESETS.find((p) => p.v === s.preset).desc },
    { key: 'laps', label: 'Laps', type: 'choice', opts: [5, 10, 20, 50, 100, 200].map((n) => opt(n)),
      info: (s, c) => (s.preset === 'tiebreaker' && c.mode !== 'timetrial' ? (s.laps >= 200 ? 'Full film distance: 200 laps.' : `Compressed: ${s.laps} laps instead of the film's 200.`) : `Each lap is ${c.lapMi} miles / ${c.lapKm} km.`) },
    { key: 'opponents', label: 'Opponents', type: 'slider', min: 0, max: (c) => c.maxOpp, step: 1, fmt: (v) => (v === 0 ? 'SOLO' : String(v)), when: (s, c) => c.mode !== 'timetrial',
      locked: (s) => s.preset !== 'custom', info: (s, c) => (s.preset === 'custom' ? `Cars on track besides you (0-${c.maxOpp}).` : 'Set by the preset. Change it to switch to Custom.') },
    { key: 'difficulty', label: 'Difficulty', type: 'choice', opts: [opt('rookie', 'Rookie'), opt('pro', 'Pro'), opt('champion', 'Champion'), opt('legend', 'Legend')], when: (s, c) => c.mode !== 'timetrial', info: 'AI pace and aggression.' },
    { key: 'start', label: 'Start', type: 'choice', opts: [opt('grid', 'Standing grid'), opt('rolling', 'Rolling')], when: (s, c) => c.mode !== 'timetrial' },
    { key: 'pitStops', label: 'Pit stops', type: 'toggle', info: 'Pit road, speed limiter and crew service.' },
    { key: 'tyreFuel', label: 'Tyre wear & fuel', type: 'choice', opts: [opt('off', 'Off'), opt('normal', 'Normal'), opt('realistic', 'Realistic')], info: 'Realistic needs a pit strategy on long races.' },
    { key: 'damage', label: 'Damage', type: 'choice', opts: [opt('off', 'Off'), opt('cosmetic', 'Cosmetic'), opt('full', 'Full')] },
  ] },
  { id: 'driving', label: 'Driving', rows: [
    { key: 'abs', label: 'ABS', type: 'toggle', info: 'Prevents wheel lock under braking.' },
    { key: 'tcs', label: 'Traction control', type: 'toggle', info: 'Limits wheelspin on throttle.' },
    { key: 'stability', label: 'Stability control', type: 'toggle', info: 'Catches slides and spins.' },
    { key: 'steerAssist', label: 'Steering assist', type: 'toggle', info: 'Smooths and speed-limits steering input.' },
    { key: 'autoShift', label: 'Auto-shift', type: 'toggle', info: 'Off = manual gear changes (Shift / Ctrl).' },
    { key: 'camera', label: 'Default camera', type: 'choice', opts: [opt('chase', 'Chase'), opt('hood', 'Hood'), opt('bumper', 'Bumper'), opt('tv', 'TV')], info: 'Press C in-race to cycle.' },
    { key: 'units', label: 'Speed units', type: 'choice', opts: [opt('mph', 'MPH'), opt('kph', 'KPH')] },
  ] },
  { id: 'video', label: 'Video', rows: [
    { key: 'quality', label: 'Graphics quality', type: 'choice', opts: [opt('low', 'Low'), opt('medium', 'Medium'), opt('high', 'High'), opt('ultra', 'Ultra')], info: 'Shadows, reflections, post-FX and crowd density.' },
    { key: 'resScale', label: 'Resolution scale', type: 'slider', min: 0.5, max: 1.5, step: 0.05, fmt: (v) => Math.round(v * 100) + '%', info: 'Lower for more FPS, higher for sharper edges.' },
    { key: 'fov', label: 'Field of view', type: 'slider', min: 50, max: 110, step: 1, fmt: (v) => v + '°', info: 'Vertical field of view of the in-race camera.' },
  ] },
  { id: 'audio', label: 'Audio', rows: [
    { key: 'master', label: 'Master volume', type: 'slider', min: 0, max: 1, step: 0.05, fmt: (v) => Math.round(v * 100) + '%', info: 'Overall level of everything.' },
    { key: 'engine', label: 'Engine', type: 'slider', min: 0, max: 1, step: 0.05, fmt: (v) => Math.round(v * 100) + '%', info: 'Engine and exhaust of all cars.' },
    { key: 'ambience', label: 'Ambience & crowd', type: 'slider', min: 0, max: 1, step: 0.05, fmt: (v) => Math.round(v * 100) + '%', info: 'Grandstand crowd, wind and track ambience.' },
    { key: 'sfx', label: 'Effects & UI', type: 'slider', min: 0, max: 1, step: 0.05, fmt: (v) => Math.round(v * 100) + '%', info: 'Impacts, pit gun, horn and menu sounds.' },
  ] },
];

export function loadState() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return {};
    const o = JSON.parse(raw);
    return o && typeof o === 'object' ? o : {};
  } catch (e) { return {}; }
}
export function saveState(state) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* private mode / quota: ignore */ }
}

/** Merge unknown input over defaults, coercing to the types in DEFAULTS and dropping junk. */
export function sanitize(input) {
  const out = { ...DEFAULTS };
  if (!input) return out;
  for (const k of Object.keys(DEFAULTS)) {
    if (!(k in input)) continue;
    const v = input[k], d = DEFAULTS[k];
    if (k === 'preset') { if (v === 'tiebreaker' || v === 'field' || v === 'custom') out[k] = v; continue; }
    if (typeof d === 'boolean') out[k] = !!v;
    else if (typeof d === 'number') { const n = Number(v); if (isFinite(n)) out[k] = n; }
    else if (typeof v === 'string') out[k] = v;
  }
  return out;
}

/** Apply preset / dependent-field rules after `key` changed. */
export function normalize(s, key, ctx) {
  if (key === 'preset') {
    if (s.preset === 'field') s.opponents = ctx.maxOpp;
    else if (s.preset === 'tiebreaker') s.opponents = 2;
  } else if (key === 'opponents') {
    if (s.preset !== 'custom') s.preset = 'custom';
  }
  s.opponents = Math.max(0, Math.min(ctx.maxOpp, Math.round(s.opponents)));
  return s;
}

/** Structured options object handed to the game (`start-race` payload / `ui.getOptions()`).
 *  ctx = { mode, carId, maxOpp, tieIds } */
export function toOptions(s, ctx = {}) {
  let opponents = s.opponents, opponentIds;
  if (ctx.mode === 'timetrial') opponents = 0;
  else if (s.preset === 'tiebreaker') {
    const ids = ctx.tieIds || [];
    opponentIds = ids.filter((id) => id !== ctx.carId);
    opponents = opponentIds.length;
  } else if (s.preset === 'field') opponents = ctx.maxOpp ?? opponents;
  const o = {
    preset: ctx.mode === 'timetrial' ? 'custom' : s.preset,
    laps: s.laps, opponents, difficulty: s.difficulty, start: s.start, pitStops: s.pitStops,
    tyreFuel: s.tyreFuel, tyreWear: s.tyreFuel, fuel: s.tyreFuel, damage: s.damage,
    assists: { abs: s.abs, tcs: s.tcs, stability: s.stability, steerAssist: s.steerAssist, autoShift: s.autoShift },
    camera: s.camera, units: s.units, quality: s.quality, resolutionScale: s.resScale, fov: s.fov,
    volumes: { master: s.master, engine: s.engine, ambience: s.ambience, sfx: s.sfx },
  };
  if (opponentIds) o.opponentIds = opponentIds;
  if (s.preset === 'tiebreaker' && ctx.mode !== 'timetrial') o.filmLaps = 200;
  return o;
}
