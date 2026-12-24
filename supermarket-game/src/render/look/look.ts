/**
 * The look of the game: a product photograph from 1974 that one can walk into, in the low sun of a harbour far up in the
 * north. How surfaces answer to light is in solid.ts, skin.ts and glass.ts, the sky in sky.ts, the film in finish.ts, the
 * hours of the day in day.ts, and what a material is to the light in kinds.ts.
 */
import { Vector2, Vector3, Vector4 } from 'three';
import type { Lamps } from '../lamps';
import type { HourNow } from './hours';

/** So many lamps of the shop draw a pool with an edge at the same time. */
export const POOLS = 8;

const lamps = Array.from({ length: POOLS * 2 }, () => new Vector4());

/** What the look tells its shaders beside the light itself. */
export const uniforms = {
  /** 1 by day, 0 when only lamps are on. */
  uDay: { value: 1 },
  /** Lamps of the shop: place, and 1 if one shines to all sides; then half its length along x and z, and its strength. */
  uPoolCount: { value: 0 },
  uPools: { value: lamps },
  // Everything below follows from the hour and is the same for every pixel, so it is worked out here and not a million times.
  /** 1 when only lamps are on, 0 by day. */
  uNight: { value: 0 },
  /** How much of the colour of the light one leaves out who reads print. */
  uKnown: { value: 0 },
  /** The light at which shade begins, and what goods in a shelf get more of it. */
  uDim: { value: 1 },
  uShelf: { value: 1 },
  /** How far an ink in the shade goes towards indigo. */
  uViolet: { value: 0 },
  uSunBright: { value: 0 },
  /** What the film makes of a place: darkest and brightest, how much of that holds at night, and per unit of light. */
  uBright: { value: new Vector4() },
  /** The three parts of the film for daylight, see developed() in room.ts. */
  uGrey: { value: new Vector4() },
  uGold: { value: new Vector2() },
  uNightInk: { value: new Vector3() },
  uLampInk: { value: new Vector3() },
  /** The same film for small machines: what it makes of the light itself, of its brightness, and of an ink in the shade. */
  uPlainTint: { value: new Vector3() },
  uPlainGrey: { value: new Vector3() },
  uPlainShade: { value: new Vector3() },
  /** 1 for the shop at night, seen from the street, and how bright the street is for the eye. */
  uLantern: { value: 0 },
  uAhead: { value: 1 },
  /** 1 while the picture is drawn that polished things mirror, see squeeze.ts. */
  uIsMirror: { value: 0 },
};

const luminance = ({ x, y, z }: { x: number; y: number; z: number }) => 0.2126 * x + 0.7152 * y + 0.0722 * z;
const smooth = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** Before every picture: the light of the moment, and the lamps of the shop that are on. */
export function follow(now: HourNow, on: Lamps['on']): void {
  uniforms.uDay.value = smooth(0.08, 0.5, luminance(now.horizon));
  const day = uniforms.uDay.value;
  // While the sun is low and golden, not around noon.
  const gold = day * (now.sun.x > 0 ? smooth(0.5, 0.75, 1 - now.sun.z / now.sun.x) : 1);
  const night = 1 - day;
  uniforms.uNight.value = night;
  uniforms.uKnown.value = 0.6 * day + 0.88 * night;
  uniforms.uDim.value = 1.43 * day + 3.33 * night;
  uniforms.uShelf.value = 1.3 * day + 1.95 * night;
  uniforms.uViolet.value = 0.33 * day + 0.67 * night;
  uniforms.uSunBright.value = luminance(now.sun);
  uniforms.uBright.value.set(0.5 * day + 0.2 * night, 2.6 * day + 1.25 * night, night, 1.43 * day + 2.94 * night);
  uniforms.uGrey.value.set(day + 0.86 * night, 0.14 * night, 0.05 * day, 0);
  uniforms.uGold.value.set(day - 0.4 * gold, -0.45 * gold);
  uniforms.uNightInk.value.set(0.66, 0.88, 1.36).multiplyScalar(night);
  uniforms.uLampInk.value.set(0.46, 0.12, -0.58).multiplyScalar(night);
  const part = day - 0.625 * gold;
  uniforms.uPlainTint.value.set(1.21, 1.25, 1.275).multiplyScalar(part).add(uniforms.uNightInk.value);
  uniforms.uPlainGrey.value.set(1.05, 1, 0.9).multiplyScalar(day - part).addScalar(-0.25 * part);
  uniforms.uPlainShade.value.set(0.95, 0.92, 1.42 * day + 1.5 * night);
  uniforms.uPoolCount.value = uniforms.uDay.value < 1 ? Math.min(POOLS, on.length) : 0;
  for (let i = 0; i < uniforms.uPoolCount.value; i++) {
    const { x, y, z, isOpen, half, strength } = on[i] as Lamps['on'][number];
    lamps[2 * i]?.set(x, y, z, isOpen ? 1 : 0);
    lamps[2 * i + 1]?.set(half.x, half.z, strength, 0);
  }
}

/** Before every picture, and before those that polished things mirror: whether the eye is in the shop or in the street. */
export function seenFrom({ z }: { z: number }, isMirror = false): void {
  uniforms.uIsMirror.value = isMirror ? 1 : 0;
  uniforms.uLantern.value = z > 0.3 ? Math.min(1, 2.6 * uniforms.uNight.value) : 0;
  // From indoors the street is bright, but a film can take it.
  uniforms.uAhead.value = 0.76 + 0.24 * smooth(-0.3, 0.3, z);
}
