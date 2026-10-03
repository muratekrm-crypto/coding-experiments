// Persistent user settings. localStorage can throw (private mode / blocked storage / file://),
// so every access is guarded and the game always works with the defaults.
const KEY = 'piston-cup-final-race.settings.v1';

export const DEFAULT_SETTINGS = Object.freeze({
  graphics: {
    quality: 'auto',          // 'auto' | 'low' | 'medium' | 'high' | 'ultra'
    resolutionScale: 1,       // 0.5 .. 1.5 (multiplied with devicePixelRatio cap)
    shadows: true,
    ambientOcclusion: true,
    bloom: true,
    motionBlur: true,
    depthOfField: true,       // replays / photo / garage only
    antialias: 'smaa',        // 'off' | 'fxaa' | 'smaa' | 'taa'
    fov: 60,                  // chase-camera base vertical FOV (deg)
    crowdDensity: 1,          // 0..1
  },
  gameplay: {
    laps: 10,
    fieldSize: 36,            // incl. player
    aiDifficulty: 0.9,        // 0.5 (easy) .. 1.05 (legend)
    damage: 'visual',         // 'off' | 'visual' | 'sim'
    tireWear: 1,              // 0 = off, 1 = realistic, 2 = accelerated
    fuel: 1,                  // 0 = off, 1 = realistic
    cautions: true,
    startPosition: 'back',    // 'pole' | 'mid' | 'back' | 'random'
    timeOfDay: 'movie',       // 'movie' (late-afternoon gold) | 'noon' | 'sunset' | 'night'
    seed: 1,
  },
  assists: {
    abs: true,
    tcs: true,
    stability: false,
    autoShift: true,
    steering: 'assisted',     // 'assisted' | 'normal' | 'simulation'
    brakingLine: true,
    autoPitLimiter: true,
  },
  controls: {
    steeringSensitivity: 1,
    steeringLinearity: 1.3,
    deadzone: 0.08,
    vibration: true,
  },
  audio: { master: 0.9, engine: 1, effects: 1, crowd: 0.8, announcer: 0.8 },
  ui: { units: 'mph', hud: true, characterEyes: true, minimap: true },
});

function deepMerge(base, over) {
  if (!over || typeof over !== 'object') return structuredClone(base);
  const out = Array.isArray(base) ? [...base] : { ...base };
  for (const k of Object.keys(base)) {
    const b = base[k], o = over[k];
    if (b && typeof b === 'object' && !Array.isArray(b)) out[k] = deepMerge(b, o);
    else if (o !== undefined && typeof o === typeof b) out[k] = o;
    else out[k] = b;
  }
  return out;
}

export function loadSettings() {
  try {
    const raw = globalThis.localStorage?.getItem(KEY);
    return deepMerge(DEFAULT_SETTINGS, raw ? JSON.parse(raw) : null);
  } catch {
    return deepMerge(DEFAULT_SETTINGS, null);
  }
}

export function saveSettings(settings) {
  try { globalThis.localStorage?.setItem(KEY, JSON.stringify(settings)); } catch { /* storage unavailable */ }
}
