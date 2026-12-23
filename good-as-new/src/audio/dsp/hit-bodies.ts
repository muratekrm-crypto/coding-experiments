/**
 * What things ring like. A body is a material, a shape and a size in metres; out come the tones it
 * can ring in, how long each lasts and how strongly it is heard. The physics is that of textbooks:
 * bars, plates, rings and cups have known rows of tones, and a tone dies the faster the higher it
 * is and the more the material rubs against itself.
 */
import { Rand, clamp, sane } from './core.ts';

export interface Material {
  /** Speed of sound in a bar of it, metres per second. */
  readonly speed: number;
  /** Share of its energy a tone loses per radian: steel hardly any, rubber nearly all. */
  readonly loss: number;
  /** How long a tap by something very hard would last, in milliseconds. Soft things take their time. */
  readonly soft: number;
  /** Above this many Hz it hardly sounds: thick, dull and porous things keep their treble inside. */
  readonly dull: number;
}

export const MATERIALS = {
  steel: { speed: 5100, loss: 0.0011, soft: 0.03, dull: 16000 },
  iron: { speed: 4000, loss: 0.013, soft: 0.05, dull: 5200 },
  brass: { speed: 3500, loss: 0.0016, soft: 0.07, dull: 12000 },
  aluminium: { speed: 5050, loss: 0.005, soft: 0.09, dull: 8500 },
  sheet: { speed: 5100, loss: 0.0021, soft: 0.05, dull: 9500 },
  enamel: { speed: 4900, loss: 0.009, soft: 0.05, dull: 10000 },
  glass: { speed: 5400, loss: 0.0022, soft: 0.035, dull: 15000 },
  plastic: { speed: 1600, loss: 0.055, soft: 0.22, dull: 4500 },
  wood: { speed: 3300, loss: 0.038, soft: 0.3, dull: 2600 },
  concrete: { speed: 3100, loss: 0.05, soft: 0.1, dull: 3200 },
  rubber: { speed: 260, loss: 0.32, soft: 0.9, dull: 900 },
  cloth: { speed: 190, loss: 0.5, soft: 1.3, dull: 4200 },
  skin: { speed: 220, loss: 0.45, soft: 1.1, dull: 1100 },
} as const satisfies Record<string, Material>;

export type MaterialId = keyof typeof MATERIALS;
export type ShapeId = 'bar' | 'plate' | 'ring' | 'cup' | 'block';

export interface Body {
  material: MaterialId;
  shape: ShapeId;
  /** Longest side or diameter in metres. */
  size: number;
  /** Thickness in metres. Shapes have a usual one. */
  thick?: number;
  /** 0 hangs free, 1 is held in a fist or lies in a rag. */
  grip?: number;
  /** Which one of its kind it is: the same number always has the same row of tones, only lower when it is bigger. */
  which?: number;
  /** Everything a little higher or lower, 1 as made. For what differs from blow to blow. */
  bend?: number;
}

/** Most tones a body can have. A multiple of four, because they are computed in fours. */
export const TONES = 36;

/** Tones of one body, the longest-lasting first. */
export interface Tones {
  readonly hz: Float64Array;
  /** Per second: how quickly each fades. A tone is a thousand times weaker after 6.9 / fade. */
  readonly fade: Float64Array;
  readonly gain: Float64Array;
  count: number;
}

export function tones(): Tones {
  return { hz: new Float64Array(TONES), fade: new Float64Array(TONES), gain: new Float64Array(TONES), count: 0 };
}

/** Free bar bending one way, then the other; then a rod twisting. */
const BAR = [1, 1.83, 2.757, 5.05, 5.404, 6.4, 8.933, 9.9, 13.34, 16.3];
/** Ring in its own plane. Every tone is double, because no ring is perfectly round. */
const RING = [1, 2.828, 5.423, 8.771, 12.87];
/** Cup with a bottom. */
const CUP = [1, 2.32, 4.25, 6.63, 9.38, 12.2];
/** Plate two thirds as wide as long: every pair of so many bumps this way and so many that way. */
const PLATE = Array.from({ length: 140 }, (_, i) => (1 + (i % 14)) ** 2 + (1 + Math.floor(i / 14)) ** 2 / 0.45).sort((a, b) => a - b);
const LOWEST = 40;
const HIGHEST = 15000;

/** Extra fading of something held in a fist, per second. */
export const HELD = 260;

/** Fills `into` with the tones of a body. Deterministic. */
export function ring({ material, shape, size, which = 1, ...rest }: Body, into: Tones): void {
  const m = MATERIALS[material] ?? MATERIALS.steel;
  const L = sane(size, 0.004, 5, 0.1);
  const thick = rest.thick === undefined ? undefined : sane(rest.thick, 0.0001, L, L * 0.05);
  const grip = sane(rest.grip, 0, 1, 0);
  const bend = sane(rest.bend, 0.2, 5, 1);
  const chance = new Rand(Math.imul(which | 0, 7919) + shape.length);
  into.count = 0;
  const add = (hz: number, gain: number): void => {
    // Each piece is a little out of true, always in the same way.
    const f = hz * bend * (1 + 0.012 * chance.white());
    if (into.count >= TONES || f < LOWEST || f > HIGHEST) return;
    const i = into.count++;
    into.hz[i] = f;
    into.fade[i] = 3 + Math.PI * f * m.loss * (1 + f / 14000) + HELD * grip * grip;
    into.gain[i] = (gain * (0.7 + 0.3 * chance.unit())) / (1 + (f / m.dull) ** 2);
  };
  switch (shape) {
    case 'bar': {
      const first = (1.028 * m.speed * (thick ?? L * 0.05)) / L ** 2;
      BAR.forEach((ratio, k) => add(first * ratio, 1 / (1 + 0.22 * k)));
      break;
    }
    case 'ring':
    case 'cup': {
      const h = thick ?? L * 0.03;
      const first = ((2.683 / (2 * Math.PI)) * m.speed * h) / Math.sqrt(12) / (L / 2) ** 2;
      (shape === 'ring' ? RING : CUP).forEach((ratio, k) => {
        add(first * ratio, 1 / (1 + 0.35 * k));
        add(first * ratio * (1.004 + 0.006 * chance.unit()), 0.7 / (1 + 0.35 * k));
      });
      break;
    }
    case 'plate': {
      // Rows of bumps along both sides. The lowest are all there, further up they get so dense
      // that a few stand for many.
      const first = (0.48 * m.speed * (thick ?? L * 0.004)) / L ** 2;
      let last = 0;
      for (let k = 0; k < PLATE.length; k++) {
        const hz = first * PLATE[k]!;
        const room = k < 6 ? 1.02 : 1.06 + 0.1 * chance.unit();
        if (hz < last * room) continue;
        last = hz;
        // A thin plate is heard best where its waves are as long as those in the air, higher up.
        add(hz, 0.25 + 0.75 * Math.min(1, hz / 1600));
      }
      break;
    }
    case 'block': {
      // Walls, ribs and corners: no row at all, only more and more of them.
      let hz = (0.1 * m.speed) / L;
      for (let k = 0; k < TONES; k++) {
        add(hz, 1 / (1 + 0.06 * k));
        hz *= 1 + (0.34 * (0.55 + 0.9 * chance.unit())) / (1 + 0.12 * k);
      }
    }
  }
  sortByFade(into);
}

/** So that whoever computes them can stop early at the end of the list. */
function sortByFade({ hz, fade, gain, count }: Tones): void {
  for (let i = 1; i < count; i++) {
    for (let k = i; k > 0 && fade[k]! < fade[k - 1]!; k--) {
      for (const list of [hz, fade, gain]) {
        const v = list[k]!;
        list[k] = list[k - 1]!;
        list[k - 1] = v;
      }
    }
  }
}

/**
 * Seconds two things touch when they meet. Hard and small is short, and short is bright; a faster
 * blow is shorter still. `size` is that of the smaller one, `speed` 1 is a good knock.
 */
export function contact(a: MaterialId, b: MaterialId, size: number, speed: number): number {
  const soft = MATERIALS[a].soft + MATERIALS[b].soft;
  return (soft / 1000) * 1.6 * (clamp(size, 0.005, 1) / 0.04) ** 0.7 * clamp(speed, 0.03, 3) ** -0.35;
}
