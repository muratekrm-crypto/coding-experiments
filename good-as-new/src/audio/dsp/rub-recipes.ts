/**
 * How things rub. Two surfaces stick, bend, let go and stick again; how often, how evenly and with
 * how much dust in between makes the difference between a creaking thread and a rag on paint.
 */
import { clamp, mix, step } from './core.ts';

/** What the voice is doing right now. Recipes write into it, nothing is made anew. */
export interface Friction {
  /** Slips per second. */
  rate: number;
  /** 0 slips like clockwork, 1 like rain. */
  jitter: number;
  /** How much slips differ in strength, 0 to 1. */
  scatter: number;
  /** Every second slip weaker by this share: the pitch falls apart into two. */
  limp: number;
  /** Milliseconds one slip takes. Short is bright. */
  width: number;
  /** Fibres and dust between the slips. */
  dust: number;
  /** The whole contact opens and closes: how often per second, how deeply, and how far the pitch goes along. */
  flutter: number;
  depth: number;
  wobble: number;
  /** All tones higher or lower than written. */
  stretch: number;
  /** Tiny cracks per second, of metal that tears. */
  tears: number;
  level: number;
}

export function friction(): Friction {
  return {
    rate: 0, jitter: 0, scatter: 0, limp: 0, width: 0.3, dust: 0, flutter: 8, depth: 0, wobble: 0, stretch: 1, tears: 0, level: 0,
  };
}

export interface Recipe {
  /** What is shaken: Hz, loss, loudness. */
  readonly tones: readonly (readonly [hz: number, loss: number, gain: number])[];
  /** Slips of one turn differ always in the same way. */
  readonly pattern?: readonly number[];
  /** `speed` 0 to 1 is a fast hand, `load` 1 is as tight or as strong as it should be. */
  set(f: Friction, speed: number, load: number, size: number): void;
}

/** Bolts up to this torque are fine. Beyond it iron begins to give, and one can hear it. */
export const YIELD = 1.02;
/** Torque at which every thread is gone. */
export const STRIPPED = 1.4;

const bolted = (mm: number): number => clamp(mm, 6, 36);

/** Rag on something; all four are the same cloth. */
function rag(tones: Recipe['tones'], set: (f: Friction, v: number) => void): Recipe {
  return {
    tones,
    set(f, speed) {
      const v = Math.sqrt(speed);
      f.jitter = 1;
      f.scatter = 0.8;
      f.limp = 0;
      f.width = 0.5;
      f.wobble = 0;
      f.tears = 0;
      f.flutter = 5 + 7 * speed;
      f.depth = 0.35;
      f.stretch = 0.65 + 0.6 * v;
      set(f, v);
    },
  };
}

export const RUBS = {
  /**
   * A thread under load. It starts as single ticks, runs together into a groan and climbs until
   * the bolt is tight, where it is at its cleanest. Beyond, the iron gives: the note starts to
   * shake, limps, and tiny cracks appear in it. That is the warning.
   */
  thread: {
    tones: [
      [185, 0.6, 0.2], [330, 0.4, 0.2], [520, 0.12, 0.6], [790, 0.05, 1.1], [1130, 0.045, 1.2], [1480, 0.04, 1.1], [1990, 0.035, 1.1],
      [2600, 0.03, 1], [3400, 0.028, 0.8], [4300, 0.025, 0.7], [5600, 0.025, 0.5], [7200, 0.025, 0.4],
    ],
    set(f, speed, load, size) {
      const t = clamp(load, 0, STRIPPED);
      const mm = bolted(size);
      const tight = step(0, 1, t);
      const gives = clamp((t - YIELD) / 0.28, 0, 1);
      f.rate = 24 * 2 ** (2.9 * t ** 0.85) * (13 / mm) ** 0.45 * (0.8 + 0.2 * speed);
      f.jitter = mix(0.5, 0.07, tight) + 0.22 * gives;
      f.scatter = mix(0.6, 0.15, tight) + 0.45 * gives;
      f.limp = 0.6 * gives;
      f.width = mix(0.55, 0.16, tight) - 0.04 * gives;
      f.dust = 0.05 + 0.05 * gives;
      // Someone who pulls fast has less time to hear it.
      f.flutter = 9 + 3 * gives + 10 * speed;
      f.depth = 0.85 * gives;
      f.wobble = 0.09 * gives;
      f.stretch = (13 / mm) ** 0.55 * (0.8 + 0.38 * t);
      f.tears = 40 * gives;
      f.level = (0.12 + 1.1 * t ** 1.25) * speed ** 0.6;
    },
  },

  /** A bolt spinning out of its thread: the same few high spots, turn after turn. */
  spin: {
    tones: [[620, 0.25, 0.5], [1150, 0.12, 0.7], [2050, 0.08, 0.7], [3950, 0.02, 0.8], [6600, 0.025, 0.7], [7150, 0.025, 0.7], [10900, 0.03, 0.5]],
    pattern: [1, 0.3, 0.55, 0.22, 0.8, 0.28, 0.42],
    // Speed is turns per second here.
    set(f, speed, _load, size) {
      f.rate = speed * 7;
      f.jitter = 0.12;
      f.scatter = 0.2;
      f.limp = 0;
      f.width = 0.16;
      f.dust = 0.03 + 0.006 * speed;
      f.flutter = Math.max(1, speed);
      f.depth = 0.35;
      f.wobble = 0;
      f.stretch = (13 / bolted(size)) ** 0.8;
      f.tears = 0;
      f.level = 0.35 + 0.05 * speed;
    },
  },

  'rag-paint': rag([[420, 0.9, 0.5], [900, 0.8, 0.8], [1700, 0.8, 1], [3000, 0.8, 0.9], [5200, 0.8, 0.6]], (f, v) => {
    f.rate = 60 + 300 * v;
    f.dust = 1;
    f.level = v;
  }),
  /** It slides, and what it carries smacks a little. */
  'rag-grease': rag([[190, 0.9, 1], [380, 0.8, 1], [760, 0.7, 0.8], [1500, 0.7, 0.45]], (f, v) => {
    f.rate = 14 + 34 * v;
    f.width = 2.4;
    f.dust = 0.45;
    f.depth = 0.6;
    f.level = 0.9 * v;
  }),
  /** Clean enough to sing. */
  'rag-glass': rag([[900, 0.5, 0.6], [1250, 0.12, 0.9], [2500, 0.12, 0.7], [3800, 0.5, 0.6], [6200, 0.6, 0.4]], (f, v) => {
    f.rate = 820 + 420 * v;
    f.jitter = 0.03;
    f.scatter = 0.2;
    f.width = 0.35;
    f.dust = 0.6;
    f.flutter = 4 + 6 * v;
    f.depth = mix(0.3, 1, step(0.45, 0.8, v));
    f.wobble = 0.05;
    f.stretch = 0.9 + 0.15 * v;
    f.level = 0.85 * v ** 1.4;
  }),
  /** Every pore of the casting catches a thread. */
  'rag-iron': rag([[300, 0.7, 0.8], [620, 0.6, 1], [1300, 0.5, 0.9], [2600, 0.5, 0.7], [4600, 0.6, 0.4]], (f, v) => {
    f.rate = 110 + 520 * v;
    f.width = 0.35;
    f.dust = 0.4;
    f.level = v;
  }),

  /** A blade under an old gasket. It chatters along and rings a little. */
  scrape: {
    tones: [[610, 0.12, 0.6], [1420, 0.03, 0.8], [2330, 0.025, 1], [3720, 0.02, 0.9], [5180, 0.02, 0.8], [6900, 0.02, 0.5], [9400, 0.03, 0.3]],
    set(f, speed, load) {
      f.rate = 240 + 900 * speed;
      f.jitter = 0.8;
      f.scatter = 0.8;
      f.limp = 0;
      f.width = mix(0.3, 0.14, speed);
      f.dust = 0.4;
      f.flutter = 17 + 30 * speed;
      f.depth = 0.75;
      f.wobble = 0;
      f.stretch = 0.9 + 0.15 * Math.min(1, load);
      f.tears = 0;
      f.level = Math.sqrt(speed) * (0.6 + 0.4 * load);
    },
  },

  /** A belt is walked over the rim of a pulley: rubber that climbs, catches and snaps on. */
  belt: {
    tones: [[95, 0.4, 0.9], [170, 0.3, 1], [310, 0.25, 1], [560, 0.22, 0.8], [980, 0.2, 0.6], [1750, 0.25, 0.35]],
    set(f, speed, load) {
      f.rate = 13 + 55 * speed;
      f.jitter = 0.35;
      f.scatter = 0.5;
      f.limp = 0.2;
      f.width = mix(3, 1.2, speed);
      f.dust = 0.28;
      f.flutter = 3 + 4 * speed;
      f.depth = 0.5;
      f.wobble = 0.12;
      f.stretch = 0.85 + 0.3 * load;
      f.tears = 0;
      f.level = Math.sqrt(speed) * (0.5 + 0.5 * load);
    },
  },

  /** Tape leaves the roll in little jerks. Slowly it crackles, quickly it rips. */
  tape: {
    tones: [[260, 0.5, 0.4], [900, 0.35, 0.6], [1750, 0.3, 0.9], [3100, 0.28, 1], [5200, 0.28, 0.9], [7900, 0.3, 0.7], [10800, 0.35, 0.4]],
    set(f, speed) {
      f.rate = 70 + 1900 * speed ** 1.2;
      f.jitter = 1;
      f.scatter = 0.9;
      f.limp = 0;
      f.width = 0.12;
      f.dust = 0.1 + 0.25 * speed;
      f.flutter = 14 + 34 * speed;
      f.depth = 0.8;
      f.wobble = 0.1;
      f.stretch = 0.8 + 0.35 * speed;
      f.tears = 0;
      f.level = speed ** 0.45;
    },
  },

  cardboard: {
    tones: [[170, 0.4, 1], [320, 0.35, 1], [560, 0.3, 0.9], [930, 0.35, 0.8], [1600, 0.4, 0.6], [2900, 0.5, 0.45]],
    set(f, speed) {
      f.rate = 45 + 260 * speed;
      f.jitter = 1;
      f.scatter = 0.9;
      f.limp = 0;
      f.width = 0.45;
      f.dust = 0.7;
      f.flutter = 5 + 8 * speed;
      f.depth = 0.45;
      f.wobble = 0;
      f.stretch = 0.85 + 0.3 * speed;
      f.tears = 0;
      f.level = Math.sqrt(speed);
    },
  },

  /** A rubber hose is twisted off its pipe. `load` is how far it is wound up. */
  hose: {
    tones: [[150, 0.3, 0.7], [270, 0.2, 1], [450, 0.17, 1], [720, 0.15, 0.9], [1150, 0.15, 0.7], [1900, 0.17, 0.4]],
    set(f, speed, load) {
      f.rate = 38 + 95 * load + 45 * speed;
      f.jitter = 0.1;
      f.scatter = 0.25;
      f.limp = 0.3;
      f.width = mix(2.2, 0.9, clamp(load, 0, 1));
      f.dust = 0.1;
      f.flutter = 5;
      f.depth = 0.5;
      f.wobble = 0.1;
      f.stretch = 0.9 + 0.35 * load;
      f.tears = 0;
      f.level = speed ** 0.6 * (0.5 + 0.5 * load);
    },
  },

  /** A drawer full of iron on wooden runners. `load` is how full it is. */
  drawer: {
    tones: [[104, 0.2, 0.9], [187, 0.16, 1], [318, 0.14, 0.9], [540, 0.13, 0.7], [910, 0.14, 0.5], [2150, 0.02, 0.45], [3480, 0.018, 0.45], [5230, 0.02, 0.35]],
    set(f, speed, load) {
      f.rate = 26 + 120 * speed;
      f.jitter = 0.9;
      f.scatter = 0.85;
      f.limp = 0;
      f.width = mix(1.5, 0.35, clamp(load, 0, 1));
      f.dust = 0.55;
      f.flutter = 7 + 9 * speed;
      f.depth = 0.5;
      f.wobble = 0;
      f.stretch = 1;
      f.tears = 34 * load * speed;
      f.level = Math.sqrt(speed) * (0.7 + 0.3 * load);
    },
  },

  /** Chalk on concrete. It skips, and pressed too hard it sings. */
  chalk: {
    tones: [[480, 0.4, 0.4], [1300, 0.3, 0.7], [2450, 0.16, 0.9], [3900, 0.14, 1], [6100, 0.2, 0.7], [8800, 0.3, 0.4]],
    set(f, speed, load) {
      f.rate = 380 + 1100 * speed;
      f.jitter = mix(1, 0.35, step(0.6, 1.1, load));
      f.scatter = 0.9;
      f.limp = 0;
      f.width = 0.16;
      f.dust = 0.5;
      f.flutter = 19 + 21 * speed;
      f.depth = 0.7;
      f.wobble = 0.05;
      f.stretch = 0.9 + 0.15 * speed;
      f.tears = 0;
      f.level = Math.sqrt(speed) * (0.55 + 0.45 * load);
    },
  },

  /** A strip of paper torn off along an edge: fibre by fibre, or all at once. */
  paper: {
    tones: [[420, 0.6, 0.35], [1150, 0.5, 0.7], [2300, 0.45, 1], [4100, 0.45, 1], [6700, 0.5, 0.8], [9900, 0.5, 0.45]],
    set(f, speed) {
      f.rate = 260 + 3300 * speed;
      f.jitter = 1;
      f.scatter = 0.95;
      f.limp = 0;
      f.width = 0.13;
      f.dust = 0.22;
      f.flutter = 11 + 26 * speed;
      f.depth = 0.45;
      f.wobble = 0;
      f.stretch = 0.75 + 0.45 * speed;
      f.tears = 0;
      f.level = speed ** 0.6;
    },
  },

  /** Dry joints of a chair or a stair. `load` is the weight on it. */
  wood: {
    tones: [[212, 0.1, 0.7], [385, 0.07, 1], [610, 0.06, 1], [935, 0.055, 0.9], [1420, 0.06, 0.6], [2300, 0.08, 0.35]],
    set(f, speed, load) {
      f.rate = 17 + 75 * speed + 26 * load;
      f.jitter = 0.28;
      f.scatter = 0.5;
      f.limp = 0.35;
      f.width = 0.9 - 0.3 * load;
      f.dust = 0.04;
      f.flutter = 2.5 + 3 * speed;
      f.depth = 0.75;
      f.wobble = 0.3;
      f.stretch = 0.85 + 0.25 * load + 0.12 * speed;
      f.tears = 0;
      f.level = speed ** 0.5 * (0.6 + 0.4 * load);
    },
  },

  /** An iron hinge without a drop of oil. `load` is what hangs on it: the more, the deeper. */
  hinge: {
    tones: [[330, 0.09, 0.5], [640, 0.04, 0.9], [985, 0.03, 1], [1530, 0.028, 0.9], [2280, 0.028, 0.7], [3300, 0.03, 0.4]],
    set(f, speed, load) {
      f.rate = (150 + 330 * speed) * (1 - 0.35 * clamp(load, 0, 1));
      f.jitter = 0.09;
      f.scatter = 0.3;
      f.limp = 0.2;
      f.width = 0.5;
      f.dust = 0.05;
      f.flutter = 3 + 5 * speed;
      f.depth = 0.85;
      f.wobble = 0.16;
      f.stretch = 1.12 - 0.35 * clamp(load, 0, 1);
      f.tears = 0;
      f.level = speed ** 0.6 * (0.6 + 0.4 * load);
    },
  },
} as const satisfies Record<string, Recipe>;

export type RubId = keyof typeof RUBS;
