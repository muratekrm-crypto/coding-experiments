/**
 * How air makes itself heard. A jet is noise around a middle that rises with its speed and falls
 * with the size of the hole (Strouhal), and its loudness grows with a high power of its speed.
 */
import { clamp, mix, step } from './core.ts';

/** What the voice is doing right now. Recipes write into it, nothing is made anew. */
export interface Draught {
  /** Three bands of noise: middle, width as a share of it, loudness. */
  lowHz: number;
  lowWidth: number;
  low: number;
  midHz: number;
  midWidth: number;
  mid: number;
  highHz: number;
  highWidth: number;
  high: number;
  /** An edge or a gap that sings: Hz and loudness. */
  singHz: number;
  sing: number;
  /** How deeply and how fast the jet trembles, 0 to 1 and Hz. */
  tremble: number;
  trembleHz: number;
  /** Drops in the steam, sparks in the fire: how many per second, how long, where, how loud. */
  spits: number;
  spitMillis: number;
  spitHz: number;
  spit: number;
  /** How much of the spits goes into what stands around it (`tones`). */
  body: number;
  /** Seconds until it is there, and until it is gone. */
  attack: number;
  release: number;
}

export function draught(): Draught {
  return {
    lowHz: 200, lowWidth: 1, low: 0, midHz: 900, midWidth: 1, mid: 0, highHz: 5000, highWidth: 1, high: 0, singHz: 1000, sing: 0,
    tremble: 0, trembleHz: 10, spits: 1, spitMillis: 2, spitHz: 3000, spit: 0, body: 0, attack: 0.01, release: 0.04,
  };
}

export interface AirRecipe {
  /** What is shaken by it: Hz, loss, loudness. */
  readonly tones?: readonly (readonly [hz: number, loss: number, gain: number])[];
  /** `force` 0 to 1, `size` in millimetres is the hole it comes through. */
  set(d: Draught, force: number, size: number): void;
}

/** Metres per second of air that gets out from under so many bar. Faster than sound it can't. */
function jet(bar: number): number {
  return 340 * Math.min(1, Math.sqrt(Math.max(0, bar) / 0.9));
}

export const AIRS = {
  /** A leak. `force` 1 is six bar: a tyre has a third of that, a radiator cap a sixth. */
  hiss: {
    set(d, force, size) {
      const mm = clamp(size, 0.1, 30);
      const speed = jet(6 * force);
      // The middle of what a pinhole makes is far above every ear. This is the part of it that is heard.
      const hz = clamp((9000 * speed) / 340 / (1 + (mm / 2.5) ** 0.8), 450, 8000);
      // Beyond the speed of sound only the pressure still grows.
      const loud = (speed / 340) ** 2.2 * (0.15 + 0.85 * force) * clamp(mm / 3, 0.05, 4) ** 0.5;
      d.highHz = hz;
      d.highWidth = 1.5;
      d.high = loud;
      d.midHz = hz * 0.32;
      d.midWidth = 1.2;
      d.mid = 0.28 * loud;
      d.lowHz = clamp(hz * 0.07, 120, 700);
      d.lowWidth = 1.4;
      d.low = 0.06 * loud * step(1, 12, mm);
      // A small hole with a clean edge whistles a little.
      d.singHz = clamp(hz * 0.62, 900, 6200);
      d.sing = 0.09 * loud * (1 - step(0.8, 4, mm));
      d.tremble = 0.12 + 0.12 * step(2, 15, mm);
      d.trembleHz = 24;
      d.attack = 0.008;
      d.release = 0.03;
    },
  },

  /** Boiling water that finds a way out: a chest full of it, and drops in between. */
  steam: {
    set(d, force) {
      const f = clamp(force, 0, 1.2);
      d.lowHz = 190 + 210 * f;
      d.lowWidth = 1.1;
      d.low = 0.95 * f ** 2;
      d.midHz = 900 + 700 * f;
      d.midWidth = 1.3;
      d.mid = 0.6 * f ** 1.5;
      d.highHz = 4200 + 2300 * f;
      d.highWidth = 1.5;
      d.high = 0.7 * f ** 0.8;
      d.tremble = 0.3 + 0.25 * f;
      d.trembleHz = 14 + 9 * f;
      d.spits = 26 + 130 * f;
      d.spitMillis = 5;
      d.spitHz = 2100;
      d.spit = 0.42 * Math.sqrt(f);
      d.attack = 0.014;
      d.release = 0.13;
    },
  },

  /** The air gun. `size` is how close it is held, in millimetres: near a surface it screams. */
  gun: {
    set(d, force, size) {
      const f = clamp(force, 0, 1);
      const near = 1 - step(4, 60, size);
      d.highHz = 5200 + 2600 * f;
      d.highWidth = 1.3;
      d.high = f;
      d.midHz = 1500 + 500 * near;
      d.midWidth = 0.8;
      d.mid = 0.3 * f + 0.5 * near * f;
      d.lowHz = 330;
      d.lowWidth = 1.1;
      d.low = 0.32 * near * f;
      d.singHz = 2350 + 900 * f;
      d.sing = 0.35 * near * f ** 3;
      d.tremble = 0.1 + 0.35 * near;
      d.trembleHz = 34;
      d.attack = 0.004;
      d.release = 0.014;
    },
  },

  /** Out through the lips. `size` 0 is in through the nose, 10 is out with an effort. */
  breath: {
    set(d, force, size) {
      const f = clamp(force, 0, 1);
      const out = step(0, 10, size);
      d.lowHz = mix(420, 610, out);
      d.lowWidth = 0.55;
      d.low = 0.75 * out * f;
      d.midHz = mix(1900, 1350, out);
      d.midWidth = 0.5;
      d.mid = 0.6 * f;
      d.highHz = mix(4300, 3100, out);
      d.highWidth = 0.7;
      d.high = mix(0.65, 0.34, out) * f;
      d.tremble = 0.12 + 0.2 * f * out;
      d.trembleHz = 11;
      d.attack = 0.07;
      d.release = 0.11;
    },
  },

  /** The stove. `force` is how it draws; the wood does as it likes. */
  fire: {
    tones: [[142, 0.05, 0.9], [231, 0.045, 0.8], [388, 0.035, 0.9], [560, 0.03, 0.7], [905, 0.03, 0.6], [1420, 0.03, 0.5], [2280, 0.035, 0.4], [3600, 0.04, 0.3]],
    set(d, force) {
      const f = clamp(force, 0, 1);
      d.lowHz = 74 + 50 * f;
      d.lowWidth = 0.9;
      d.low = 0.3 + 1.2 * f;
      d.midHz = 310 + 160 * f;
      d.midWidth = 1;
      d.mid = 0.22 * f;
      d.highHz = 2600;
      d.highWidth = 1.5;
      d.high = 0.035 * f;
      d.tremble = 0.55;
      d.trembleHz = 5 + 6 * f;
      d.spits = 1.2 + 7 * f;
      d.spitMillis = 0.9;
      d.spitHz = 2400;
      d.spit = 0.16 + 0.1 * f;
      d.body = 1;
      d.attack = 0.4;
      d.release = 0.3;
    },
  },
} as const satisfies Record<string, AirRecipe>;

export type AirId = keyof typeof AIRS;
