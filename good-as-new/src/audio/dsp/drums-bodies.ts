/**
 * What the band's drummer and the apprentices hit, and how. A darbuka is one skin over a cup of
 * air; where the finger lands and how long it stays decides which of its tones wake, and that is
 * all the difference between *düm* and *tek*. The rest comes from the bench: spanners, a tray,
 * two wooden spoons and somebody's tea glass.
 */
import { ring, tones } from './hit-bodies.ts';
import type { Body } from './hit-bodies.ts';

export interface Tone {
  hz: number;
  /** Per second: a thousand times weaker after 6.9 / fade. */
  fade: number;
  gain: number;
}

/**
 * Head of 22 cm, cast shell. The deepest is the air in the neck, helped by the skin; then the skin's
 * own rows, pulled together by the air as in every small drum; the last three are the shell.
 */
const SKIN: readonly (readonly [hz: number, fade: number])[] = [
  [82, 13], [228, 24], [374, 24], [521, 27], [588, 40], [667, 29], [792, 42], [838, 33], [974, 40],
  [1136, 48], [1392, 58], [1718, 74], [2156, 92], [2740, 120], [3380, 52], [4720, 70], [6150, 130],
];

export type BodyId = 'skin' | 'small' | 'big' | 'tray' | 'spoon' | 'spoon2' | 'glass';

/** Struck where it hangs or lies, held lightly between two fingers. Tuned to the band by filing the ear. */
const steel = (size: number, thick: number, grip: number, which: number, bend: number): Body =>
  ({ material: 'steel', shape: 'bar', size, thick, grip, which, bend });

const THINGS: Readonly<Record<Exclude<BodyId, 'skin'>, Body>> = {
  small: steel(0.148, 0.0062, 0.1, 50, 0.9),
  big: steel(0.236, 0.0082, 0.14, 59, 1.32),
  tray: { material: 'sheet', shape: 'plate', size: 0.34, thick: 0.0011, grip: 0.09, which: 5 },
  spoon: { material: 'wood', shape: 'bar', size: 0.17, thick: 0.011, grip: 0.04, which: 21 },
  spoon2: { material: 'wood', shape: 'bar', size: 0.185, thick: 0.0105, grip: 0.04, which: 22 },
  glass: { material: 'glass', shape: 'cup', size: 0.052, thick: 0.0019, grip: 0.1, which: 31 },
};

export const BODY_IDS: readonly BodyId[] = ['skin', 'small', 'big', 'tray', 'spoon', 'spoon2', 'glass'];

export function bodyTones(id: BodyId): Tone[] {
  if (id === 'skin') return SKIN.map(([hz, fade]) => ({ hz, fade, gain: 1 }));
  const t = tones();
  ring(THINGS[id], t);
  return Array.from({ length: t.count }, (_, i) => ({ hz: t.hz[i]!, fade: t.fade[i]!, gain: t.gain[i]! }));
}

export interface Stroke {
  readonly body: BodyId;
  /** Seconds of contact: short is bright. */
  readonly width: number;
  readonly loud: number;
  /** How strongly each tone of the skin is woken. Other bodies answer as a whole. */
  readonly wakes?: readonly number[];
  /** Skin and nail on the drum: loudness, lowest and highest Hz, seconds. */
  readonly noise: readonly [loud: number, from: number, to: number, seconds: number];
  /** The hand stays on the skin: extra fading per second, for a tenth of a second. */
  readonly stays?: number;
  /** A second thing that is struck in the same moment, and how hard. */
  readonly also?: BodyId;
}

export const STROKES = {
  /** *Düm*: flat fingers, a third of the way in, and off again. */
  dum: { body: 'skin', width: 0.0034, loud: 1, wakes: [1, 0.42, 0.2, 0.12, 0.12, 0.05, 0.04, 0.03, 0.02], noise: [0.05, 200, 1800, 0.012] },
  /** *Tek*: the ring finger of the strong hand snaps against the rim. */
  tek: {
    body: 'skin', width: 0.0002, loud: 1.05,
    wakes: [0.03, 0.05, 0.14, 0.26, 0.15, 0.55, 0.45, 0.85, 0.85, 0.95, 1.15, 1.3, 1.35, 1.3, 1.7, 1.5, 1], noise: [0.34, 1800, 9000, 0.006],
  },
  /** *Ka*: the same with the hand that holds the drum. Softer, duller, lower. */
  ka: {
    body: 'skin', width: 0.00034, loud: 0.74,
    wakes: [0.04, 0.12, 0.42, 0.9, 0.42, 0.8, 0.6, 0.75, 0.6, 0.55, 0.55, 0.45, 0.36, 0.28, 0.4, 0.2, 0.1], noise: [0.22, 1200, 6000, 0.007],
  },
  /** *Tokat*: a slap, and the hand stays. */
  slap: {
    body: 'skin', width: 0.00026, loud: 1, stays: 60,
    wakes: [0.25, 0.6, 0.8, 0.8, 0.9, 0.8, 0.9, 0.7, 0.8, 0.7, 0.7, 0.6, 0.5, 0.45, 0.2, 0.12, 0.1], noise: [0.2, 900, 6000, 0.012],
  },
  /** *Fiske*: a fingertip flicked at the metal of the rim. */
  flick: {
    body: 'skin', width: 0.00012, loud: 0.42,
    wakes: [0, 0.02, 0.08, 0.14, 0.1, 0.2, 0.25, 0.3, 0.4, 0.45, 0.6, 0.7, 0.8, 0.85, 1, 0.9, 0.7], noise: [0.12, 2500, 11000, 0.004],
  },
  small: { body: 'small', width: 0.00016, loud: 0.34, noise: [0, 2000, 9000, 0.004], also: 'big' },
  big: { body: 'big', width: 0.00022, loud: 0.38, noise: [0, 2000, 9000, 0.004], also: 'small' },
  tray: { body: 'tray', width: 0.00045, loud: 0.42, noise: [0.02, 800, 5000, 0.008] },
  spoon: { body: 'spoon', width: 0.00026, loud: 0.72, noise: [0.05, 700, 5000, 0.004], also: 'spoon2' },
  glass: { body: 'glass', width: 0.0002, loud: 0.26, noise: [0, 2000, 9000, 0.004] },
  /** Two fingers and a thumb: a crack in the hollow of the hand. */
  snap: { body: 'spoon', width: 0.0006, loud: 0.3, noise: [2.2, 1300, 3600, 0.007] },
} as const satisfies Record<string, Stroke>;

export type StrokeId = keyof typeof STROKES;
