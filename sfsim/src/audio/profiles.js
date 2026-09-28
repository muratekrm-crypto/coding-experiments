// Engine sound profiles, transcribed from the FlightGear sound configurations (GPL-2.0):
//   c172p/c172-sound.xml + Systems/sounds.xml, A320-family/Systems/cfm56-sound.xml (SASA CFM56-5B set),
//   f16/Systems/f16-sound.xml + jsb-misc.xml (Timi cockpit set, GEED/FGUK exterior set).
// Layer: { snd, view: 'int'|'ext'|'both', vol(p) -> 0..1, pitch(p) -> playback rate, dir?: 'front'|'rear', far?: bool }
// p = engine parameters { rpm, n1, n2, ab, run } for one engine. `perEngine`: one layer set per engine (A320 cockpit).
const tbl = (pts) => (x) => {
  if (!(x > pts[0][0])) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0); }
  return pts[pts.length - 1][1];
};
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const eqp = (t) => Math.sqrt(0.5 * (1 + clamp(t, -1, 1)));      // FG F-16 equal-power crossfade helper

// ---- Cessna 172P (Lycoming O-320): FG engine-idle + engine layers --------------------------------------
const c172ramp = (r) => clamp(r * 0.001, 0, 1);
export const C172 = {
  id: 'c172p', param: 'rpm', gain: 1.0, intLowpass: 3400, intGain: 1.25, extGain: 1.0, refDist: 14,
  layers: [
    { snd: 'c172-idle', view: 'both', vol: (p) => clamp(1.923 - p.rpm * 0.000769, 0, 1) * c172ramp(p.rpm), pitch: (p) => 0.9 + p.rpm / 7000 },
    { snd: 'c172-engine', view: 'both', vol: (p) => clamp(p.rpm * 0.000294 + 0.206, 0.5, 0.95) * c172ramp(p.rpm), pitch: (p) => Math.max(0.25, p.rpm / 2300) },
  ],
  sounds: ['c172-idle', 'c172-engine', 'c172-crank', 'c172-start', 'c172-cut', 'rumble', 'flaps-motor', 'trim', 'stall-horn', 'touchdown', 'crash', 'splash', 'ap-off', 'lever'],
  rumble: 'rumble', rumbleGain: 1.6, flaps: 'flaps-motor', stall: { snd: 'stall-horn', loop: true, gain: 0.55 }, touchdown: 'touchdown', crash: 'crash',
  apOff: 'ap-off', trim: 'trim', wind: { int: 0.3, ext: 0.12 }, crank: 'c172-crank', start: 'c172-start', cut: 'c172-cut',
};

// ---- Airbus A320 (CFM56-5B, SASA recordings) -----------------------------------------------------------
const fakeN2 = (n1) => (n1 < 18.9 ? (n1 * 59.4) / 18.9 : 59.4 + ((n1 - 18.9) * 40.6) / 85.1);
const aN2 = (p) => (p.n2 > 1 ? p.n2 : fakeN2(p.n1));
const aIdleP = tbl([[18.9, 1.1], [42.5, 1.65]]), aSpoolP = tbl([[31, 0.63], [95, 2]]), aBuzzP = tbl([[31, 0.315], [95, 1]]);
const aRumbleP = tbl([[60, 0.5], [100, 1]]), aHumP = tbl([[58, 1], [82, 1.5]]);
const aSpoolV = tbl([[31, 0], [50, 0.07], [69, 0.98], [76.4, 0.886], [88, 0.172]]), aLowV = tbl([[31, 0], [50, 0.464], [69, 0.24], [76.4, 0.205], [88, 0.043]]);
const aExtBuzzV = tbl([[75, 0], [82, 0.6], [87, 0.8], [90, 0.83], [95, 0.85]]);
export const A320 = {
  id: 'a320', param: 'n1', gain: 0.8, intGain: 0.9, extGain: 1.0, refDist: 45, perEngineInt: true,
  layers: [
    { snd: 'a320-c-idle', view: 'int', vol: (p) => tbl([[12, 0], [18.9, 0.9], [41.7, 0.673], [55, 0.297], [57.2, 0.042], [70, 0]])(p.n1), pitch: (p) => aIdleP(p.n1) },
    { snd: 'a320-c-idle2', view: 'int', vol: (p) => tbl([[18.9, 0], [41.7, 0.62], [55, 0.964], [57.2, 1], [83, 0.18]])(aN2(p)), pitch: (p) => tbl([[58, 1], [82.5, 1.5]])(aN2(p)) },
    { snd: 'a320-c-lowspool', view: 'int', vol: (p) => Math.min(1, aSpoolV(p.n1) + aLowV(p.n1)), pitch: (p) => aSpoolP(p.n1) },
    { snd: 'a320-c-hum', view: 'int', vol: (p) => tbl([[20, 0], [41.7, 0.005], [55, 0.02], [57.2, 0.09], [65, 0.8], [75, 0]])(aN2(p)), pitch: (p) => aHumP(aN2(p)) },
    { snd: 'a320-c-comb', view: 'int', vol: (p) => tbl([[59, 0], [62, 0.4], [74, 0.128], [78, 0.056], [84, 0.056], [94.4, 0.04]])(aN2(p)), pitch: (p) => tbl([[60, 1], [100, 2]])(aN2(p)) },
    { snd: 'a320-c-comb2', view: 'int', vol: (p) => tbl([[62, 0], [74, 0.013], [78, 0.4025], [84, 0.98], [94.4, 1]])(aN2(p)), pitch: (p) => tbl([[60, 0.5], [100, 1]])(aN2(p)) },
    { snd: 'a320-c-buzz', view: 'int', vol: (p) => tbl([[75, 0], [80, 0.894], [87, 0.995], [89, 1], [95, 0.936]])(p.n1), pitch: (p) => aBuzzP(p.n1) },
    { snd: 'a320-x-idle', view: 'ext', dir: 'front', vol: (p) => tbl([[12, 0], [14, 0.01], [18.9, 0.9], [41.7, 0.31], [70, 0.018], [99.8, 0]])(p.n1), pitch: (p) => tbl([[18.9, 1], [42.5, 1.5]])(p.n1) },
    { snd: 'a320-x-idlerear', view: 'ext', dir: 'rear', vol: (p) => tbl([[12, 0], [14, 0.01], [18.9, 1], [41.7, 0.41], [55, 0.24], [57.2, 0.1], [70, 0.018], [99.8, 0]])(p.n1), pitch: (p) => tbl([[18.9, 1], [42.5, 1.5]])(p.n1) },
    { snd: 'a320-x-spool', view: 'ext', vol: (p) => tbl([[31, 0], [60, 0.6], [76, 0.63], [91, 0.55], [95, 0.2]])(p.n1), pitch: (p) => aSpoolP(p.n1) },
    { snd: 'a320-x-rumble', view: 'ext', dir: 'rear', vol: (p) => tbl([[60, 0], [90, 0.25], [100, 0.83]])(aN2(p)), pitch: (p) => aRumbleP(aN2(p)) },
    { snd: 'a320-x-rumbledist', view: 'ext', dir: 'rear', far: true, vol: (p) => tbl([[62, 0], [74, 0.05], [88, 0.55], [90, 0.8], [94, 0.83], [99, 0.85]])(p.n1), pitch: (p) => aRumbleP(aN2(p)) },
    { snd: 'a320-x-buzz', view: 'ext', dir: 'front', vol: (p) => aExtBuzzV(p.n1), pitch: (p) => aBuzzP(p.n1) },
    { snd: 'a320-x-buzzdist', view: 'ext', dir: 'front', far: true, vol: (p) => aExtBuzzV(p.n1), pitch: (p) => aBuzzP(p.n1) },
  ],
  sounds: ['a320-c-idle', 'a320-c-idle2', 'a320-c-lowspool', 'a320-c-hum', 'a320-c-comb', 'a320-c-comb2', 'a320-c-buzz', 'a320-x-idle', 'a320-x-idlerear',
    'a320-x-spool', 'a320-x-rumble', 'a320-x-rumbledist', 'a320-x-buzz', 'a320-x-buzzdist', 'rumble-heavy', 'touchdown-heavy', 'flaps-hyd', 'gear-transit', 'gear-lock',
    'stall-voice', 'explode', 'splash', 'ap-off-a320', 'airbrake', 'wind-rush', 'lever',
    'gpws-2500', 'gpws-1000', 'gpws-500', 'gpws-400', 'gpws-300', 'gpws-200', 'gpws-100', 'gpws-50', 'gpws-40', 'gpws-30', 'gpws-20', 'gpws-10', 'gpws-retard'],
  rumble: 'rumble-heavy', rumbleGain: 0.45, flaps: 'flaps-hyd', gear: true, stall: { snd: 'stall-voice', loop: false, every: 1.9, gain: 0.8 }, touchdown: 'touchdown-heavy',
  crash: 'explode', apOff: 'ap-off-a320', airbrake: true, wind: { int: 0.14, ext: 0.12 }, rush: 0.25, gpws: true,
};

// ---- F-16 (F110 turbofan + afterburner) ------------------------------------------------------------------
const fN2 = (p) => (p.n2 > 1 ? p.n2 : p.n1 > 1 ? 60 + p.n1 * 0.4 : 0);
const fOut1 = tbl([[0.5, 0], [15, 1], [30, 1], [40, 0]]), fOut2 = tbl([[0.5, 0], [5, 0.2], [10, 0.55], [15, 1], [30, 1], [100, 0.3]]);
const fVolA = (p) => clamp(fN2(p) / 60, 0, 1) * eqp(tbl([[60, 1], [95, -1]])(fN2(p)));
const fVolBC = (p) => eqp(tbl([[60, -1], [80, 1]])(fN2(p))) * eqp(tbl([[80, 1], [100, -1]])(fN2(p)));
const fVolD = (p) => eqp(tbl([[80, -1], [100, 1]])(fN2(p)));
const fFanP = (p) => 0.8 + 0.00666 * p.n1;
export const F16 = {
  id: 'f16', param: 'n1', gain: 0.9, intGain: 1.5, extGain: 1.0, refDist: 22,
  layers: [
    { snd: 'f16-c-idlelow', view: 'int', vol: fVolA, pitch: (p) => 0.8635 + 0.00455 * p.n1 },
    { snd: 'f16-c-idlehigh', view: 'int', vol: fVolA, pitch: (p) => Math.max(0.3, -0.8468 + 0.03078 * fN2(p)) },
    { snd: 'f16-c-n88low', view: 'int', vol: fVolBC, pitch: (p) => 0.9193 + 0.00102 * p.n1 },
    { snd: 'f16-c-n88high', view: 'int', vol: fVolBC, pitch: (p) => Math.max(0.3, -2.1529 + 0.03583 * fN2(p)) },
    { snd: 'f16-c-n100low', view: 'int', vol: fVolD, pitch: (p) => 0.9 + 0.001 * p.n1 },
    { snd: 'f16-c-n100high', view: 'int', vol: fVolD, pitch: (p) => Math.max(0.3, fN2(p) / 100) },
    { snd: 'f16-c-ab', view: 'int', vol: (p) => p.ab * 0.9, pitch: () => 1 },
    { snd: 'f16-x-idle', view: 'ext', vol: (p) => tbl([[0, 0], [5, 0.3], [15, 1], [35, 0.9], [55, 0.35], [80, 0.05]])(p.n1), pitch: (p) => tbl([[0, 0.6], [20, 1], [60, 1.35]])(p.n1) },
    { snd: 'f16-x-whine', view: 'ext', dir: 'front', vol: (p) => fOut1(p.n1) * 0.4, pitch: fFanP },
    { snd: 'f16-x-fan', view: 'ext', dir: 'front', vol: (p) => fOut2(p.n1) * 0.45, pitch: fFanP },
    { snd: 'f16-x-mil', view: 'ext', dir: 'front', vol: (p) => tbl([[30, 0], [55, 0.45], [80, 0.85], [100, 1]])(p.n1), pitch: (p) => tbl([[40, 0.78], [100, 1.08]])(p.n1) },
    { snd: 'f16-x-milaft', view: 'ext', dir: 'rear', vol: (p) => tbl([[35, 0], [60, 0.5], [85, 0.95], [100, 1]])(p.n1), pitch: (p) => tbl([[40, 0.8], [100, 1.05]])(p.n1) },
    { snd: 'f16-x-roar', view: 'ext', dir: 'rear', far: true, vol: (p) => tbl([[20, 0], [60, 0.4], [100, 0.9]])(p.n1) + p.ab * 0.3, pitch: fFanP },
    { snd: 'f16-x-ab', view: 'ext', dir: 'rear', vol: (p) => p.ab, pitch: () => 1 },
  ],
  sounds: ['f16-c-idlelow', 'f16-c-idlehigh', 'f16-c-n88low', 'f16-c-n88high', 'f16-c-n100low', 'f16-c-n100high', 'f16-c-ab', 'f16-x-idle', 'f16-x-whine',
    'f16-x-fan', 'f16-x-mil', 'f16-x-milaft', 'f16-x-roar', 'f16-x-ab', 'rumble', 'touchdown', 'gear-transit', 'gear-lock', 'stall-buffet', 'explode', 'splash',
    'ap-off', 'airbrake', 'wind-rush', 'lever'],
  rumble: 'rumble', rumbleGain: 1.2, gear: true, stall: { snd: 'stall-buffet', loop: true, gain: 0.6, alpha: true }, touchdown: 'touchdown', crash: 'explode',
  apOff: 'ap-off', airbrake: true, wind: { int: 0.1, ext: 0.12 }, rush: 0.3,
};

export const PROFILES = { c172p: C172, a320: A320, f16: F16 };
export const COMMON_SOUNDS = ['wind'];
export function profileFor(typeId, category) {
  if (PROFILES[typeId]) return PROFILES[typeId];
  return category === 'piston' ? C172 : category === 'fighter' ? F16 : A320;
}
