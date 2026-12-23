/**
 * The state of all light as plain numbers. Baked light is stored without colour or strength, so time
 * of day and weather are a mix of two of these (`mixDaylight`), and nothing is baked twice.
 *
 * The unit is the brightness of a white matt sheet: under a clear noon sky about 1 from the sky and
 * about 5 from the sun.
 */
import { GRADES, mixGrades } from './grade.ts';
import type { Grade } from './grade.ts';
import { linear } from './palette.ts';
import type { Rgb } from './palette.ts';

export interface Glow {
  /** `#rrggbb` */
  colour: string;
  strength: number;
}

export interface Daylight {
  /** Strength of the baked components indoors: daylight through the door, the sun's bounce, electric light, the stove. */
  inside: { door: Glow; bounce: Glow; tubes: Glow; fire: Glow };
  /** Outdoors: open sky, sun off the ground and the houses, shop windows and neon, street lamps. */
  outside: { door: Glow; bounce: Glow; tubes: Glow; fire: Glow };
  /** Degrees: 0 is towards −Z, 90 towards +X; and above the horizon. */
  sun: Glow & { towards: number; height: number };
  sky: { top: Glow; rim: Glow; ground: Glow; clouds: number; haze: number };
  /** Outdoor haze: share of a thing hidden per metre, about. */
  air: Glow & { density: number };
  /** How far the eye opens in the dark of a room and under the sky. */
  exposure: { inside: number; outside: number };
  /** 0 dry, 1 everything under the sky is soaked and puddles stand. */
  wet: number;
  grade: Grade;
}

const glow = (colour: string, strength: number): Glow => ({ colour, strength });

export const DAYLIGHT = {
  morning: {
    inside: { door: glow('#b4cbec', 2.1), bounce: glow('#ffba7c', 5.6), tubes: glow('#fff0d2', 0), fire: glow('#ff8240', 0.35) },
    outside: { door: glow('#b4cbec', 0.95), bounce: glow('#ffc68e', 0.75), tubes: glow('#ffd9a0', 0), fire: glow('#ffb060', 0) },
    sun: { ...glow('#ffb169', 5.6), towards: 152, height: 24 },
    sky: { top: glow('#6d9bd0', 0.75), rim: glow('#ffdfb8', 1.7), ground: glow('#8b7a66', 0.6), clouds: 0.35, haze: 1 },
    air: { ...glow('#ffd9ae', 1.1), density: 0.006 },
    exposure: { inside: 2.35, outside: 0.8 }, wet: 0, grade: GRADES.heat,
  },
  noon: {
    inside: { door: glow('#cfdef4', 2.8), bounce: glow('#ffdcb0', 7.2), tubes: glow('#fff0d2', 0), fire: glow('#ff8240', 0) },
    outside: { door: glow('#cfdcef', 1.15), bounce: glow('#ffe6c6', 1.0), tubes: glow('#ffd9a0', 0), fire: glow('#ffb060', 0) },
    sun: { ...glow('#fff0d8', 6.2), towards: 205, height: 62 },
    sky: { top: glow('#5f95d6', 1.0), rim: glow('#dfe9f4', 1.7), ground: glow('#94897a', 0.8), clouds: 0.25, haze: 0.4 },
    air: { ...glow('#dfe6ee', 1.3), density: 0.003 },
    exposure: { inside: 2.4, outside: 0.62 }, wet: 0, grade: GRADES.neutral,
  },
  rain: {
    inside: { door: glow('#a9bfd8', 1.0), bounce: glow('#c8d2dc', 0), tubes: glow('#fff0d2', 0.42), fire: glow('#ff8240', 0.7) },
    outside: { door: glow('#a6bad4', 0.8), bounce: glow('#c8d2dc', 0.05), tubes: glow('#ffb45c', 0.25), fire: glow('#ffb060', 0) },
    sun: { ...glow('#ffffff', 0), towards: 180, height: 50 },
    sky: { top: glow('#8595a8', 0.75), rim: glow('#b9c6d4', 1.0), ground: glow('#5c6066', 0.4), clouds: 0.8, haze: 0 },
    air: { ...glow('#a3b4c8', 0.8), density: 0.013 },
    exposure: { inside: 2.0, outside: 1.35 }, wet: 1, grade: GRADES.rain,
  },
  evening: {
    inside: { door: glow('#5277cc', 0.42), bounce: glow('#ff8a4a', 0), tubes: glow('#ffe6c0', 0.7), fire: glow('#ff7a38', 1.1) },
    outside: { door: glow('#456ccc', 0.36), bounce: glow('#ff8a4a', 0.02), tubes: glow('#ffb45c', 0.1), fire: glow('#ffa24a', 0.12) },
    sun: { ...glow('#ff9a55', 0), towards: 250, height: 4 },
    sky: { top: glow('#1d2f63', 0.35), rim: glow('#d98a72', 0.34), ground: glow('#2b2a35', 0.15), clouds: 0.45, haze: 0 },
    air: { ...glow('#4a5784', 0.2), density: 0.01 },
    exposure: { inside: 1.9, outside: 2.6 }, wet: 0, grade: GRADES.evening,
  },
  lamp: {
    inside: { door: glow('#4f6db4', 0.12), bounce: glow('#ffffff', 0), tubes: glow('#ffffff', 0), fire: glow('#ff8648', 0.3) },
    outside: { door: glow('#48639f', 0.035), bounce: glow('#ffffff', 0), tubes: glow('#ffb45c', 0.02), fire: glow('#ffa24a', 0.10) },
    sun: { ...glow('#ffffff', 0), towards: 180, height: 40 },
    sky: { top: glow('#0c1530', 0.12), rim: glow('#26355f', 0.13), ground: glow('#14151c', 0.05), clouds: 0.4, haze: 0 },
    air: { ...glow('#1c2542', 0.08), density: 0.012 },
    exposure: { inside: 2.8, outside: 4 }, wet: 0, grade: GRADES.evening,
  },
} as const satisfies Record<string, Daylight>;

export type DaylightName = keyof typeof DAYLIGHT;

/** Colour times strength, linear. */
export function shining({ colour, strength }: Glow): Rgb {
  const [r, g, b] = linear(colour);
  return [r * strength, g * strength, b * strength];
}

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Mixes the light itself, not the hex numbers, so a dark blue and a bright amber meet correctly. */
function mixGlow(a: Glow, b: Glow, t: number): Glow {
  const [p, q] = [shining(a), shining(b)];
  const light = [mix(p[0], q[0], t), mix(p[1], q[1], t), mix(p[2], q[2], t)];
  const strength = Math.max(...light);
  if (strength <= 0) return { colour: t < 0.5 ? a.colour : b.colour, strength: 0 };
  const hex = light.map((c) => {
    const x = c / strength;
    const s = x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055;
    return Math.round(s * 255).toString(16).padStart(2, '0');
  });
  return { colour: `#${hex.join('')}`, strength };
}

/** Exposure is a factor, so half way between 1 and 4 is 2. */
export const between = (a: number, b: number, t: number): number => a * (b / a) ** t;

type Four = Daylight['inside'];
const mixFour = (a: Four, b: Four, t: number): Four => ({
  door: mixGlow(a.door, b.door, t), bounce: mixGlow(a.bounce, b.bounce, t),
  tubes: mixGlow(a.tubes, b.tubes, t), fire: mixGlow(a.fire, b.fire, t),
});

/** Any moment between two states: `t` 0 is `a`, 1 is `b`. */
export function mixDaylight(a: Daylight, b: Daylight, t: number): Daylight {
  return {
    inside: mixFour(a.inside, b.inside, t),
    outside: mixFour(a.outside, b.outside, t),
    sun: { ...mixGlow(a.sun, b.sun, t), towards: mix(a.sun.towards, b.sun.towards, t), height: mix(a.sun.height, b.sun.height, t) },
    sky: {
      top: mixGlow(a.sky.top, b.sky.top, t), rim: mixGlow(a.sky.rim, b.sky.rim, t), ground: mixGlow(a.sky.ground, b.sky.ground, t),
      clouds: mix(a.sky.clouds, b.sky.clouds, t), haze: mix(a.sky.haze, b.sky.haze, t),
    },
    air: { ...mixGlow(a.air, b.air, t), density: mix(a.air.density, b.air.density, t) },
    exposure: { inside: between(a.exposure.inside, b.exposure.inside, t), outside: between(a.exposure.outside, b.exposure.outside, t) },
    wet: mix(a.wet, b.wet, t),
    grade: mixGrades(a.grade, b.grade, t),
  };
}

/** The way towards the sun. */
export function sunDirection({ towards, height }: { towards: number; height: number }): Rgb {
  const [a, h] = [(towards * Math.PI) / 180, (height * Math.PI) / 180];
  return [Math.sin(a) * Math.cos(h), Math.sin(h), -Math.cos(a) * Math.cos(h)];
}
