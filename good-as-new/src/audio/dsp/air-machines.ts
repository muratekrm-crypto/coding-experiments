/**
 * Machines that are only heard, never mended: the compressor in the corner, the lathe across the
 * street, whatever drives past. Each is a beat, a hum, a whine and a rush of air in its own
 * proportions. The engine under your hands is made far better, in `engine.ts`.
 */
import { clamp, mix, step } from './core.ts';

export interface Works {
  /** Strokes per second, how unevenly they come, how long one pushes in milliseconds. */
  beat: number;
  uneven: number;
  push: number;
  strokes: number;
  /** Air that comes with every stroke: middle, width, how long in milliseconds, how loud. */
  gaspHz: number;
  gaspWidth: number;
  gaspMillis: number;
  gasp: number;
  /** A tone with its multiples, as transformers and gears make them. */
  humHz: number;
  hum: number;
  /** How much of the higher multiples there is, 0 to 1. */
  edge: number;
  /** Something that turns fast. */
  whineHz: number;
  whine: number;
  /** What rubs all the time: tyres, a cutting tool. */
  rubHz: number;
  rubWidth: number;
  rub: number;
  /** And how often per second it swells, for something that isn't quite round. */
  round: number;
  roundDepth: number;
  /** All its tones higher or lower. */
  stretch: number;
}

export function works(): Works {
  return {
    beat: 10, uneven: 0.05, push: 2, strokes: 0, gaspHz: 1000, gaspWidth: 1, gaspMillis: 10, gasp: 0, humHz: 100, hum: 0, edge: 0.3,
    whineHz: 1000, whine: 0, rubHz: 1000, rubWidth: 1, rub: 0, round: 1, roundDepth: 0, stretch: 1,
  };
}

export interface MachineRecipe {
  readonly tones: readonly (readonly [hz: number, loss: number, gain: number])[];
  /** Strokes differ always in the same way. */
  readonly pattern?: readonly number[];
  /** Seconds until it is up to speed, and until it stands. */
  readonly up: number;
  readonly down: number;
  /** Seconds of the sigh when it stops: air that is let off. */
  readonly sigh?: number;
  /** `turn` 0 to 1 is how far it has come up to speed, `speed` 0 to 1 and `load` 0 to 1 are its own business. */
  set(w: Works, turn: number, speed: number, load: number): void;
}

export const MACHINES = {
  /**
   * Two pistons on a tank. `load` is how full the tank is: the last bar comes hard, it slows down
   * and digs deeper. When it cuts out, the valve lets the air off its back.
   */
  compressor: {
    tones: [[57, 0.09, 1], [96, 0.06, 1], [152, 0.05, 0.9], [235, 0.035, 0.8], [372, 0.03, 0.7], [610, 0.03, 0.55], [1040, 0.03, 0.4], [1810, 0.03, 0.3], [2950, 0.03, 0.2]],
    pattern: [1, 0.78],
    up: 0.35,
    down: 0.3,
    sigh: 0.75,
    set(w, turn, _speed, load) {
      w.beat = 31 * turn * (1 - 0.1 * load);
      w.uneven = 0.02;
      w.push = 3.4;
      w.strokes = turn * (0.75 + 0.45 * load);
      w.gaspHz = 640;
      w.gaspWidth = 1.2;
      w.gaspMillis = 9;
      w.gasp = 0.3 * turn;
      w.humHz = 100;
      w.hum = 0.16 * (turn > 0.02 ? 1.5 - 0.5 * turn : 0);
      w.edge = 0.35;
      w.whineHz = 24.5 * 11 * turn;
      w.whine = 0.03 * turn;
      w.rubHz = 1900;
      w.rubWidth = 1.4;
      w.rub = 0.1 * turn;
      w.round = w.beat / 5.2;
      w.roundDepth = 0.55;
    },
  },

  /** Vahit's lathe. `speed` is the spindle, `load` how deep the tool bites. */
  lathe: {
    tones: [[88, 0.06, 0.8], [176, 0.05, 0.8], [295, 0.03, 0.9], [470, 0.025, 0.7], [815, 0.02, 0.6], [1350, 0.02, 0.5], [2240, 0.018, 0.5], [3600, 0.02, 0.35]],
    pattern: [1, 0.5, 0.7, 0.4, 0.85, 0.45, 0.6],
    up: 0.9,
    down: 1.6,
    set(w, turn, speed, load) {
      const spindle = (2.2 + 9 * speed) * turn;
      // Every gear knocks a little at every tooth it likes least.
      w.beat = spindle * 7;
      w.uneven = 0.04;
      w.push = 1.3;
      w.strokes = 0.42 * turn;
      w.humHz = 100;
      w.hum = 0.14 * Math.min(1, turn * 3);
      w.edge = 0.2;
      w.whineHz = 48 * spindle;
      w.whine = 0.11 * turn * (1 + 0.4 * load);
      w.rubHz = 2300 + 1500 * speed;
      w.rubWidth = 0.5;
      w.rub = 0.75 * load * turn;
      w.round = Math.max(0.5, spindle);
      w.roundDepth = 0.75;
    },
  },

  /** Fifty cubic centimetres and an opinion. `load` is how far the grip is turned. */
  moped: {
    tones: [[165, 0.25, 0.8], [340, 0.18, 1], [560, 0.14, 0.9], [910, 0.12, 0.8], [1450, 0.12, 0.55], [2300, 0.13, 0.35], [3700, 0.16, 0.2]],
    pattern: [1, 0.86, 0.96, 0.9, 1.04, 0.82, 0.95],
    up: 0.25,
    down: 0.5,
    set(w, turn, speed, load) {
      w.beat = (24 + 78 * speed) * Math.max(0.3, turn);
      w.uneven = mix(0.1, 0.02, speed);
      w.push = 1.9 - 0.8 * load;
      w.strokes = turn * (0.4 + 0.8 * load);
      w.gaspHz = 1150 + 600 * load;
      w.gaspWidth = 1.2;
      w.gaspMillis = 3.4;
      w.gasp = 0.55 * turn * (0.3 + 0.7 * load);
      w.hum = 0;
      w.whineHz = 860 + 2100 * speed;
      w.whine = 0.018 * turn;
      w.rubHz = 900;
      w.rubWidth = 1.4;
      w.rub = 0.09 * speed;
      w.roundDepth = 0;
    },
  },

  /** A car going by: more tyres than engine. `load` is water on the road. */
  car: {
    tones: [[72, 0.2, 1], [118, 0.16, 1], [190, 0.15, 0.7], [320, 0.16, 0.45], [540, 0.2, 0.25], [980, 0.25, 0.12]],
    pattern: [1, 0.93, 1.05, 0.96],
    up: 0.3,
    down: 0.4,
    set(w, turn, speed, load) {
      w.beat = (26 + 62 * speed) * Math.max(0.4, turn);
      w.uneven = 0.02;
      w.push = 3.6 - 1.2 * speed;
      w.strokes = turn * (0.6 + 0.35 * speed);
      w.gaspHz = 420;
      w.gaspWidth = 1.2;
      w.gaspMillis = 7;
      w.gasp = 0.16 * turn;
      w.hum = 0;
      w.whineHz = 420 * (0.6 + speed);
      w.whine = 0.012 * turn;
      w.rubHz = mix(760, 3900, load);
      w.rubWidth = mix(1.2, 1.9, load);
      w.rub = (0.32 + 0.75 * load) * (0.15 + 0.85 * speed);
      w.round = 2.5;
      w.roundDepth = 0.12;
    },
  },

  /** A minibus with a diesel that has seen the town. */
  minibus: {
    tones: [[61, 0.16, 1], [104, 0.12, 1], [168, 0.1, 0.9], [290, 0.09, 0.8], [520, 0.07, 0.7], [890, 0.06, 0.6], [1530, 0.06, 0.55], [2500, 0.06, 0.4], [3900, 0.07, 0.25]],
    pattern: [1, 0.82, 1.1, 0.9],
    up: 0.4,
    down: 0.6,
    set(w, turn, speed, load) {
      w.beat = (21 + 44 * speed) * Math.max(0.4, turn);
      w.uneven = 0.05;
      w.push = 1.1;
      w.strokes = turn * (0.8 + 0.25 * speed);
      w.gaspHz = 520;
      w.gaspWidth = 1.3;
      w.gaspMillis = 9;
      w.gasp = 0.3 * turn;
      w.hum = 0;
      w.whineHz = 1500 * (0.4 + speed);
      w.whine = 0.02 * turn;
      w.rubHz = mix(620, 3400, load);
      w.rubWidth = mix(1.2, 1.9, load);
      w.rub = (0.3 + 0.6 * load) * (0.1 + 0.9 * speed);
      w.round = 2;
      w.roundDepth = 0.15;
    },
  },

  /** The tyre man's wheel gun. `load` 1 is a nut that has made up its mind. */
  impact: {
    tones: [[410, 0.07, 0.7], [760, 0.055, 0.9], [1240, 0.045, 1], [1980, 0.04, 1], [2870, 0.04, 0.9], [4100, 0.04, 0.8], [5900, 0.045, 0.5]],
    pattern: [1, 0.8, 0.95],
    up: 0.05,
    down: 0.07,
    sigh: 0.09,
    set(w, turn, _speed, load) {
      w.beat = 17 + 9 * turn - 4 * load;
      w.uneven = 0.07;
      w.push = 0.24;
      // Until it bites it only spins.
      w.strokes = 15 * step(0.1, 0.4, load) * step(0.4, 0.9, turn);
      w.gaspHz = 2100;
      w.gaspWidth = 1.3;
      w.gaspMillis = 9;
      w.gasp = 0.22 * turn;
      w.hum = 0;
      w.whineHz = 640 * turn * (1.6 - 0.9 * step(0.1, 0.4, load));
      w.whine = 0.16 * turn;
      w.rubHz = 3200;
      w.rubWidth = 1.4;
      w.rub = 0.2 * turn;
      w.round = w.beat;
      w.roundDepth = 0.3 * load;
    },
  },

  /** Tube light: the choke hums, and louder while it struggles. `load` is how old the tube is. */
  tube: {
    tones: [[300, 0.03, 0.3], [600, 0.02, 0.2]],
    up: 0.02,
    down: 0.04,
    set(w, turn, _speed, load) {
      w.beat = 100;
      w.uneven = 0.002;
      w.push = 0.5;
      w.strokes = 0.1 * turn;
      w.humHz = 100;
      w.hum = 0.34 * turn;
      w.edge = 0.55 + 0.4 * load;
      w.rubHz = 5200;
      w.rubWidth = 0.7;
      w.rub = 0.035 * turn * (0.4 + load);
      w.round = 100;
      w.roundDepth = 0.8;
    },
  },
} as const satisfies Record<string, MachineRecipe>;

export type MachineId = keyof typeof MACHINES;

/** Seconds a wheel nut takes the gun. */
export const nutSeconds = (tight: number): number => 0.35 + 0.9 * clamp(tight, 0, 1);
