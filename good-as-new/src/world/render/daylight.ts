/**
 * The state of all light as plain numbers. Baked light is stored without colour or strength, so time
 * of day and weather are a mix of two of these (`mixDaylight`), and nothing is baked twice.
 *
 * The unit is the brightness of a white matt sheet: under a clear noon sky about 1 from the sky and
 * about 4 from the sun, which is a little less than the truth: a film shows less than an eye sees.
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
  /**
   * Degrees: 0 is towards −Z, 90 towards +X; and above the horizon. `leaves`: how much of what comes
   * in at the door falls through the plane tree across the street, 0..1.
   */
  sun: Glow & { towards: number; height: number; leaves?: number };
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

/** The exposure up to which the light of the day is let in as it is. An eye that is open wider gets that much less of it. */
export const OUTDOORS = 0.7;

/** What is left of street, sky and sun for an eye that is used to the dark. */
export const dimmed = (exposure: number): number => Math.min(1, OUTDOORS / exposure);

/**
 * Whoever sees two of these the size of a stamp should say at once which hour it is. So each has one
 * lamp that makes the picture, one colour against it, and keeps the rest down: docs/style.md, 4.
 */
export const DAYLIGHT = {
  /** Every lamp is off. The door is the light: low gold through the plane tree, and a blue floor beside it. */
  morning: {
    inside: { door: glow('#7ab4f0', 8.5), bounce: glow('#ffb872', 4.6), tubes: glow('#dcefe6', 0), fire: glow('#ff9a48', 0) },
    outside: { door: glow('#9cc0f0', 0.8), bounce: glow('#ffbe84', 0.7), tubes: glow('#ffd9a0', 0), fire: glow('#ffb060', 0) },
    sun: { ...glow('#ffc580', 6.2), towards: 158, height: 20, leaves: 0.9 },
    sky: { top: glow('#4f97d6', 0.9), rim: glow('#ffe2b4', 1.7), ground: glow('#8b7a66', 0.6), clouds: 0.18, haze: 1 },
    air: { ...glow('#ffd8ac', 0.9), density: 0.005 },
    exposure: { inside: 2.8, outside: 0.72 }, wet: 0, grade: GRADES.heat,
  },
  /** The sun stands over the roofs and never gets in, but everything it hits throws light inside. */
  noon: {
    inside: { door: glow('#d2e6fa', 5.4), bounce: glow('#ffe4be', 8.0), tubes: glow('#dcefe6', 0), fire: glow('#ff9a48', 0) },
    outside: { door: glow('#c6d8f0', 1.3), bounce: glow('#ffe6c6', 0.9), tubes: glow('#ffd9a0', 0), fire: glow('#ffb060', 0) },
    sun: { ...glow('#fff0d6', 4.6), towards: 205, height: 62 },
    sky: { top: glow('#5f9ada', 1.2), rim: glow('#dfeaf4', 2.0), ground: glow('#94897a', 0.8), clouds: 0.25, haze: 0.4 },
    air: { ...glow('#dfe6ee', 1.3), density: 0.003 },
    exposure: { inside: 2.9, outside: 0.52 }, wet: 0, grade: GRADES.neutral,
  },
  /** The sun is behind our own roofs. We stand in the shade, and the houses opposite burn and throw it back in. */
  afternoon: {
    inside: { door: glow('#a9c0ea', 4.4), bounce: glow('#ff9e58', 9.5), tubes: glow('#dcefe6', 0), fire: glow('#ff9a48', 0) },
    outside: { door: glow('#8eaef0', 0.95), bounce: glow('#ffae70', 0.6), tubes: glow('#ffc070', 0.02), fire: glow('#ffb060', 0) },
    sun: { ...glow('#ffa95e', 6.4), towards: 293, height: 21 },
    sky: { top: glow('#5a86d0', 0.85), rim: glow('#ffd09a', 1.6), ground: glow('#7f6a5c', 0.4), clouds: 0.3, haze: 0.8 },
    air: { ...glow('#ffc890', 0.8), density: 0.006 },
    exposure: { inside: 2.8, outside: 0.8 }, wet: 0, grade: GRADES.heat,
  },
  /** Night stands blue in the door, and lamps make islands. */
  evening: {
    inside: { door: glow('#3f6ee6', 1.3), bounce: glow('#ff8a4a', 0), tubes: glow('#d2ecdc', 1.1), fire: glow('#ffa04e', 2.4) },
    outside: { door: glow('#3a63e4', 1.0), bounce: glow('#ff8a4a', 0.02), tubes: glow('#ffb45c', 0.25), fire: glow('#ffa24a', 0.24) },
    sun: { ...glow('#ff9a55', 0), towards: 293, height: 4 },
    sky: { top: glow('#1f3f9e', 0.9), rim: glow('#e08a72', 0.75), ground: glow('#2b2a35', 0.15), clouds: 0.45, haze: 0 },
    air: { ...glow('#3f5cc0', 0.4), density: 0.014 },
    exposure: { inside: 1.9, outside: 2.5 }, wet: 0, grade: GRADES.evening,
  },
  /** Week 2. Silver: a grey door, a wet yard that doubles every lamp, and the tubes on at noon. */
  rain: {
    inside: { door: glow('#c0d2e4', 6.6), bounce: glow('#c8d2dc', 0), tubes: glow('#e4f0ea', 0.3), fire: glow('#ff9a50', 0.6) },
    outside: { door: glow('#b4c6da', 1.7), bounce: glow('#c8d2dc', 0.1), tubes: glow('#ffb45c', 0.3), fire: glow('#ffb060', 0) },
    sun: { ...glow('#ffffff', 0), towards: 180, height: 50 },
    sky: { top: glow('#93a4b8', 1.3), rim: glow('#cfdae4', 2.0), ground: glow('#5c6066', 0.4), clouds: 0.8, haze: 0 },
    air: { ...glow('#b4c4d4', 1.1), density: 0.010 },
    exposure: { inside: 2.2, outside: 0.7 }, wet: 1, grade: GRADES.rain,
  },
  /** Week 3. White fog where the street was, and a stove. */
  fog: {
    inside: { door: glow('#d4dee6', 3.4), bounce: glow('#e6e6e2', 0.6), tubes: glow('#e4f0ea', 0.35), fire: glow('#ff8a46', 1.4) },
    outside: { door: glow('#cdd6de', 0.72), bounce: glow('#d6d6d2', 0.3), tubes: glow('#ffc070', 0.26), fire: glow('#ffb060', 0.07) },
    sun: { ...glow('#fff2e0', 0), towards: 158, height: 14 },
    sky: { top: glow('#c4ccd4', 1.08), rim: glow('#dde0e2', 1.16), ground: glow('#a9aaa8', 0.8), clouds: 0.3, haze: 0 },
    air: { ...glow('#d8dde2', 1.06), density: 0.06 },
    exposure: { inside: 2.1, outside: 0.82 }, wet: 0.35, grade: GRADES.cold,
  },
  /** Week 4. The ground is the lamp: cold light from below, and every window warm. */
  snow: {
    inside: { door: glow('#bcd8ff', 5.0), bounce: glow('#dbe8ff', 8.0), tubes: glow('#e4f0ea', 0.2), fire: glow('#ff9048', 1.4) },
    outside: { door: glow('#b4cdf4', 1.0), bounce: glow('#e2ecff', 1.5), tubes: glow('#ffb45c', 0.35), fire: glow('#ffa24a', 0.1) },
    sun: { ...glow('#ffe6c8', 3.0), towards: 160, height: 17 },
    sky: { top: glow('#7fb0e4', 0.95), rim: glow('#eaf0fa', 1.5), ground: glow('#dfe8f6', 1.2), clouds: 0.4, haze: 0.3 },
    air: { ...glow('#dce8f8', 1.1), density: 0.006 },
    exposure: { inside: 2.0, outside: 0.6 }, wet: 0.15, grade: GRADES.snow,
  },
  /** Nothing burns but the lamp in the hand. */
  lamp: {
    inside: { door: glow('#3d66d8', 0.4), bounce: glow('#ffffff', 0), tubes: glow('#ffffff', 0), fire: glow('#ff8648', 0) },
    outside: { door: glow('#3f62c8', 0.20), bounce: glow('#ffffff', 0), tubes: glow('#ffb45c', 0.04), fire: glow('#ffa24a', 0.17) },
    sun: { ...glow('#ffffff', 0), towards: 180, height: 40 },
    sky: { top: glow('#0c1530', 0.30), rim: glow('#26355f', 0.33), ground: glow('#14151c', 0.05), clouds: 0.4, haze: 0 },
    air: { ...glow('#1c2542', 0.20), density: 0.012 },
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
    sun: { ...mixGlow(a.sun, b.sun, t), towards: mix(a.sun.towards, b.sun.towards, t), height: mix(a.sun.height, b.sun.height, t), leaves: mix(a.sun.leaves ?? 0, b.sun.leaves ?? 0, t) },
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
