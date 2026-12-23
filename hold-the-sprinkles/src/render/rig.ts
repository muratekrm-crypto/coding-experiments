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
import { FILL_DIR, KEY_DIR } from './diner.ts';
import { blankHarmonics, fallingOn, roomHarmonics } from './harmonics.ts';

export { FILL_DIR, KEY_DIR };

/** How much of the key wraps round (0: a single lamp, Lambert; 1: half-Lambert squared, many lamps). */
export const KEY_WRAP = 0.45;
/** The window's fill: share of it that reaches every side (the rest follows the angle), and its weight. */
export const FILL_BASE = 0.4;
export const FILL_W = 0.6;
/** The room's light from every side (sky above, walls at the sides, the counter below), and its weight. */
export const AMBIENT_W = 0.72;
/** The neon's light on the donut, per unit of the sign's strength. */
export const NEON_W = 0.1;
const _room = blankHarmonics();
const dot = (a: readonly number[], b: readonly number[]): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a: readonly number[]): number[] => {
  const l = Math.hypot(a[0], a[1], a[2]);
  return [a[0] / l, a[1] / l, a[2] / l];
};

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
  roomHarmonics(l, _room);
  const around = fallingOn(_room, n);
  const out: [number, number, number] = [0, 0, 0];
  for (let i = 0; i < 3; i++) out[i] = (l.key[i] * k + l.fill[i] * fl + around[i] * AMBIENT_W) * l.exposure;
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
