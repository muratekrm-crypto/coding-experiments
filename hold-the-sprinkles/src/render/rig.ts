// The diner's light rig, as numbers (no three.js here): the shaders are built
// from these (glsl.ts, LIGHTING), and tests/rules/look.test.ts reads the light
// that falls on the glaze in every time of day with the same weights.
//
// The key is the pendant lamps over the counter: warm, from above, mostly
// directional (the sprinkles get a lit top and shaded sides) with some wrap,
// because there are several of them. The fill is the window: cool by day,
// golden at the end of the afternoon, deep blue at night. The room around
// (ceiling, walls, booths) gives a soft light from every side, and the counter
// and the plate throw a little back up from below. Toward closing time the
// neon in the window adds a faint pink from the window's side.

import type { Light } from './daylight.ts';

/** How much of the key wraps round (0: a single lamp, Lambert; 1: half-Lambert squared, many lamps). */
export const KEY_WRAP = 0.45;
/** The window's fill: share of it that reaches every side (the rest follows the angle), and its weight. */
export const FILL_BASE = 0.4;
export const FILL_W = 0.6;
/** The room's light from every side (sky above, walls at the sides, the counter below), and its weight. */
export const AMBIENT_W = 0.5;
/** The neon's light on the donut, per unit of the sign's strength. */
export const NEON_W = 0.1;
/** The counter's mint (linear), lit by the room: what is thrown back up from below. */
export const GROUND_ALBEDO: readonly [number, number, number] = [0.521, 0.768, 0.631];
export const GROUND_K = 0.75;

/** The light from below: the counter lit by the room (linear RGB, before exposure). */
export function groundOf(l: Light): [number, number, number] {
  return [GROUND_ALBEDO[0] * l.sky[0] * GROUND_K, GROUND_ALBEDO[1] * l.sky[1] * GROUND_K, GROUND_ALBEDO[2] * l.sky[2] * GROUND_K];
}

const dot = (a: readonly number[], b: readonly number[]): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a: readonly number[]): number[] => {
  const l = Math.hypot(a[0], a[1], a[2]);
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** Directions of the key and the fill (normalised in the renderer). */
export const KEY_DIR: readonly [number, number, number] = [0.32, 0.9, 0.28];
export const FILL_DIR: readonly [number, number, number] = [-0.82, 0.32, -0.48];

/**
 * The pendant lamps the glaze reflects and the room shows (glsl.ts, lampsAt; backdrop.ts). They hang in
 * rows across the room at one height over the counter (the donut is the size of a donut; the lamps are
 * the diner's): the first row passes right over the donut, its nearest lamp in the key's direction and
 * large in the sky (a big soft light, as over a food shoot), its others smaller and lower toward either
 * end of the room; a second row hangs farther off on the same side, over the booths. Lengths are in the
 * lamps' height over the donut.
 */
export const LAMP_ROWS = (() => {
  const key = norm(KEY_DIR);
  const keyAz = Math.atan2(key[2], key[0]);
  const reach = Math.sqrt(1 - key[1] * key[1]) / key[1];
  // across the key's azimuth: the row runs left to right as seen from the donut
  const along: [number, number, number] = [Math.cos(keyAz + Math.PI / 2), 0, Math.sin(keyAz + Math.PI / 2)];
  const out: [number, number, number] = [Math.cos(keyAz), 0, Math.sin(keyAz)];
  return {
    along,
    out,
    /** Distance of each row from straight over the donut, toward the key's side; each row's lamp radius and strength. */
    rows: [
      { off: reach, radius: 0.12, k: 1 },
      { off: reach + 2.6, radius: 0.1, k: 0.8 },
    ],
    /** Between lamps along a row, and how many either side of the middle one. */
    spacing: 1.25,
    reach: 7,
  } as const;
})();

/**
 * The ceiling's light strips: long lit panels running the length of the room, parallel to the rows of
 * pendants, high above them (lengths in the lamps' height over the donut). Their reflections are what
 * makes cleaned glaze read as wet from wherever the player looks down at it. `low` is the elevation (sine)
 * of the wall's top: below it the wall and the window hide the ceiling, so no strip is drawn or reflected.
 * `gain` is their light as the glaze reflects it, against the room's: a light source is many times brighter
 * than a wall, which is what lets a few percent of reflectance show as a bright line. Looked at directly
 * (`seen`) they are held lower, so the ceiling does not flare.
 */
export const STRIPS = { height: 1.6, gap: 0.7, width: 0.08, gain: 8, seen: 2.6, low: 0.36 } as const;

/**
 * The cove light: one warm lit band all round the room where the wall meets the ceiling (elevation as a
 * sine, its width in the same units). Every look across the glaze has it somewhere in its reflection, so a
 * cleaned lane seen from a few metres off shows a bright wavy line where a sprinkled one shows a dull
 * sheen. `gain` as reflected, `seen` looked at directly, as for the strips.
 */
export const COVE = { at: STRIPS.low + 0.012, width: 0.022, gain: 8, seen: 2.2 } as const;

/** The pools of lamp light on the wall: how many round the room, and how bright at their peak against the key. */
export const WASH = { pools: 24, gain: 0.9 } as const;

/** How bright a lamp's lit bowl is against the key's colour, as seen and as reflected. */
export const LAMP_GAIN = 7;
/** The window seen in reflections: how bright against its colour. */
export const WINDOW_GAIN = 1.9;


/**
 * The giant's skin (its hands, at the drip and at the ending, and the customer at Table 7): its colour; how
 * much light comes back out of it warm after going in, as much as the light all round it is bright whatever its
 * colour (red goes farthest in skin, so the shaded side stays warm instead of taking the window's blue, and the
 * warm light of the late stages is not doubled into orange); the key's share of that light (then the room's and
 * the window's as in the rig); and how much of the haze lies over it, against the glaze's (the hands are seen
 * across the room and must still read as hands: under the closing light and its violet haze the old hand,
 * hazed at 0.45 of the glaze's, went mauve). glsl.ts skinLight() and skinOn() below are the same sum.
 */
export const SKIN = { albedo: '#CB9478', scatter: 0.6, keyShare: 0.6, fog: 0.1 } as const;

/**
 * The light that falls on a surface facing `n` (linear RGB, after exposure), as diffuseLight() in glsl.ts
 * computes it (the neon left out, as it only adds). For the tests: the glaze facing up and facing sideways.
 */
export function lightOn(l: Light, n: readonly [number, number, number]): [number, number, number] {
  const key = norm(KEY_DIR);
  const fill = norm(FILL_DIR);
  const kl = dot(n, key);
  const kw = Math.min(1, Math.max(0, kl * 0.5 + 0.5));
  const k = Math.max(kl, 0) * (1 - KEY_WRAP) + kw * kw * KEY_WRAP;
  const fl = Math.max(dot(n, fill) * (1 - FILL_BASE) + FILL_BASE, 0) * FILL_W;
  const ground = groundOf(l);
  const out: [number, number, number] = [0, 0, 0];
  for (let i = 0; i < 3; i++) {
    const wall = l.sky[i] * 0.85;
    const amb = n[1] >= 0 ? wall + (l.sky[i] - wall) * n[1] : wall + (ground[i] - wall) * -n[1];
    out[i] = (l.key[i] * k + l.fill[i] * fl + amb * AMBIENT_W) * l.exposure;
  }
  return out;
}

/**
 * The giant's skin as the screen shows it, before the tone curve (linear RGB, after exposure): skin facing `n`
 * in light `l`, `metres` from the eye, hazed as the renderer hazes it (glsl.ts skinLight and applyFog, at
 * SKIN.fog of the glaze's haze). `albedo` is linear RGB.
 */
export function skinOn(l: Light, n: readonly [number, number, number], metres: number, albedo: readonly number[]): [number, number, number] {
  const lit = lightOn(l, n);
  const fog = 1 - Math.exp(-metres * SKIN.fog * l.fogDensity);
  const out: [number, number, number] = [0, 0, 0];
  const t = [0, 1, 2].map((i) => l.key[i] * SKIN.keyShare + l.sky[i] * AMBIENT_W + l.fill[i] * FILL_W * FILL_BASE);
  const through = 0.2126 * t[0] + 0.7152 * t[1] + 0.0722 * t[2];
  for (let i = 0; i < 3; i++) {
    const c = albedo[i] * (lit[i] / l.exposure) + albedo[i] * albedo[i] * through * SKIN.scatter;
    out[i] = (c * (1 - fog) + l.fog[i] * fog) * l.exposure;
  }
  return out;
}
