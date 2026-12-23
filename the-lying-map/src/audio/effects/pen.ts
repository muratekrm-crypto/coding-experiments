// The pen while it moves. Three stretches of paper noise for each end of it go round without a stop; how fast the hand moves, and
// which way, only opens and shuts them. So a stroke may start, turn and end at any moment.
import {
  blank, clamp, db, ease, filter, gain, loop, mix, shape, sum, tone, wander, white, type Wave,
} from '../engine/dsp.ts';
import { bufferOf } from '../engine/buffer.ts';
import type { Engine } from '../engine/engine.ts';
import { settle } from '../engine/loudness.ts';
import { HAND_PAN } from '../engine/place.ts';
import { Random } from '../engine/random.ts';
import { anyBubble, crackles } from './grains.ts';
import { put } from './hand.ts';

/** `draw` with ink, `rub` with the other end, `dry` when the pen has no ink of that colour. */
export type PenKind = 'draw' | 'rub' | 'dry';

export interface PenMove {
  /** cells of the map a second; a calm stroke is about 6 */
  speed: number;
  /** where it is going, in radians on the screen: 0 right, π/2 down */
  angle?: number;
  /** 1 freshly dipped, 0 nearly empty; 0.6 */
  wet?: number;
  at?: number;
}

interface Strand {
  /** LUFS at a calm stroke */
  level: number;
  make(r: Random): Wave;
  /** Share of the level at a speed from 0 to about 2 (1 is calm). */
  at(speed: number, wet: number): number;
  /** How much the speed of the hand changes the speed of the stretch, 0 to 1. */
  follows: number;
}

const CALM = 6;

/** Laid paper has ribs, about a millimetre apart, and loose fibres between them. `skip` leaves holes. */
function ribs(r: Random, seconds: number, a: number, depth: number, skip = 0): (t: number) => number {
  const hand = wander(r, 3);
  const hole = wander(r, 9);
  let phase = 0;
  let last = 0;
  let size = 1;
  return (t) => {
    phase += (t - last) * a * (1 + 0.25 * hand(t));
    last = t;
    if (phase >= 1) {
      phase -= Math.floor(phase);
      size = r.between(0.55, 1.2);
    }
    const rib = 1 - depth + depth * size * Math.exp(-phase * 3.2) * 1.8;
    return rib * (1 + 0.25 * hand(t)) * (skip ? ease(-skip, 0.35, hole(t)) : 1) * Number(t <= seconds);
  };
}

const STRANDS: Record<PenKind, readonly Strand[]> = {
  draw: [
    {
      level: -31.5,
      follows: 0.75,
      at: (s) => s ** 0.75,
      make(r) {
        const n = 2.9;
        const x = shape(white(r, n), ribs(r, n, 92, 0.6));
        return loop(filter(filter(x, 'band', 1500, 0.5), 'low', 3800), 0.25);
      },
    },
    {
      // The table under the paper hums along with the hand.
      level: -37,
      follows: 0.4,
      at: (s) => s ** 0.9,
      make(r) {
        const n = 3.4;
        return loop(filter(shape(white(r, n), ribs(r, n, 41, 0.5)), 'band', 255, 1), 0.3);
      },
    },
    {
      // Ink runs down the slit and lies wet behind the nib.
      level: -36.5,
      follows: 0.3,
      at: (s, wet) => wet * clamp(s * 1.4) ** 0.5,
      make(r) {
        const n = 4.3;
        const slow = wander(r, 7);
        const x = shape(filter(white(r, n), 'band', 690, 1.3), (t) => 0.7 + 0.5 * slow(t));
        for (let t = 0.05; t < n - 0.1; t += r.wait(16)) {
          const b = anyBubble(r.between(2, 4.2));
          put(x, b.wave, t, b.level * r.between(0.1, 0.45));
        }
        return loop(x, 0.3);
      },
    },
  ],
  rub: [
    {
      level: -30,
      follows: 0.5,
      at: (s) => s ** 0.7,
      make(r) {
        // Soft rubber drags the paper along until it lets go: a flutter near 80 times a second under a broad hush,
        // the whole of it to and fro.
        const n = 3.08;
        const grip = ribs(r, n, 78, 0.75);
        const x = shape(white(r, n), grip);
        const hush = sum(filter(x.slice(), 'band', 540, 0.7), gain(filter(x, 'band', 1350, 0.8), 0.42));
        return loop(filter(shape(hush, (t) => 0.32 + 0.9 * Math.abs(Math.sin(Math.PI * 6.5 * t)) ** 1.4), 'low', 2900), 0.308);
      },
    },
    {
      level: -41,
      follows: 0.35,
      at: (s) => clamp(s - 0.25, 0, 1.6),
      make(r) {
        // Here and there it squeaks, never for long.
        const n = 5.6;
        const x = blank(n);
        for (let t = 0.3; t < n - 0.6; t += r.between(0.45, 1.3)) {
          const f = r.between(560, 820);
          const long = r.between(0.05, 0.11);
          put(x, tone(long, (u) => f * (1 + 0.35 * (u / long)), (u) => ease(0, 0.015, u) * (1 - ease(long * 0.5, long, u)) * (0.6 + 0.4 * Math.sin(u * 6.283 * 88)), 0.3), t, r.between(0.4, 1));
        }
        return loop(x, 0.3);
      },
    },
    {
      level: -47,
      follows: 0,
      at: (s) => clamp(s) ** 0.5,
      make(r) {
        // Crumbs roll away.
        const n = 4.7;
        const x = blank(n);
        const box = crackles();
        for (let t = 0.02; t < n - 0.1; t += r.wait(21)) put(x, r.pick(box), t, 0.2 + 0.6 * r.force());
        return loop(filter(x, 'high', 700), 0.2);
      },
    },
  ],
  dry: [
    {
      level: -34,
      follows: 0.8,
      at: (s) => s ** 0.7,
      make(r) {
        // Bare metal: thinner and higher, and it skips.
        const n = 3.3;
        const x = shape(white(r, n), ribs(r, n, 128, 0.85, 0.5));
        filter(filter(x, 'band', 2050, 1), 'low', 4200);
        const box = crackles();
        for (let t = 0.02; t < n - 0.1; t += r.wait(14)) put(x, r.pick(box), t, 0.4 * r.force());
        return loop(filter(x, 'high', 800), 0.25);
      },
    },
  ],
};

const KINDS = Object.keys(STRANDS) as PenKind[];

/** A pen that has lain still for this long gives back what it uses. */
const REST = 4;

/** Without a new word from the hand for this long, the pen has stopped. */
const PATIENCE = 0.12;

/** Stretches do not change once they are made, whoever plays them. */
const stretches = new Map<string, AudioBuffer>();

interface Desk {
  context: BaseAudioContext;
  tone: BiquadFilterNode;
  strands: Record<PenKind, { strand: Strand; source: AudioBufferSourceNode; gain: GainNode }[]>;
}

export class PenNoise {
  private readonly engine: Engine;
  private readonly seed: number;
  private desk?: Desk;
  private kind?: PenKind;
  private last = 0;

  constructor(engine: Engine, seed: number) {
    this.engine = engine;
    this.seed = seed;
  }

  move(kind: PenKind, { speed, angle = 0, wet = 0.6, at = this.engine.now }: PenMove): void {
    if (!this.engine.live || !STRANDS[kind]) return;
    const desk = this.open();
    const t = this.engine.start(at);
    const s = clamp((Number.isFinite(speed) ? Math.abs(speed) : 0) / CALM, 0, 2.2);
    if (this.kind && this.kind !== kind) this.quiet(this.kind, t);
    this.kind = kind;
    this.last = Math.max(this.last, t);
    // Held in a right hand, the nib is pulled down and to the right, and pushed against its points the other way.
    const against = -Math.cos(angle - Math.PI * 0.3);
    const loudness = kind === 'draw' ? db(1.6 * against) : 1;
    const f = desk.tone.frequency;
    f.cancelScheduledValues(t);
    f.setTargetAtTime(kind === 'rub' ? 1500 + 1100 * s : (1500 + 1900 * s) * (kind === 'dry' ? 1.35 : 1 + 0.28 * against), t, 0.03);
    for (const { strand, source, gain: g } of desk.strands[kind]) {
      g.gain.cancelScheduledValues(t);
      g.gain.setTargetAtTime(s < 0.02 ? 0 : clamp(strand.at(s, clamp(wet)), 0, 1.9) * loudness, t, 0.014);
      g.gain.setTargetAtTime(0, t + PATIENCE, 0.03);
      source.playbackRate.cancelScheduledValues(t);
      source.playbackRate.setTargetAtTime(mix(1, clamp(0.55 + 0.45 * s, 0.5, 1.5), strand.follows), t, 0.04);
    }
  }

  /** The pen leaves the paper. */
  lift(at = this.engine.now): void {
    if (!this.engine.live || !this.desk || !this.kind) return;
    this.quiet(this.kind, this.engine.start(at));
    this.kind = undefined;
  }

  tick(): void {
    if (!this.desk || this.engine.now < this.last + REST) return;
    for (const kind of KINDS) for (const { source } of this.desk.strands[kind]) source.stop();
    this.desk.tone.disconnect();
    this.desk = this.kind = undefined;
  }

  prepare(): boolean {
    const all = KINDS.flatMap((k) => STRANDS[k]);
    const missing = all.find((s) => !stretches.has(this.label(s)));
    if (missing) this.stretch(missing);
    return !!missing;
  }

  private quiet(kind: PenKind, t: number): void {
    for (const { gain: g } of this.desk!.strands[kind]) {
      g.gain.cancelScheduledValues(t);
      g.gain.setTargetAtTime(0, t, 0.018);
    }
  }

  private label(strand: Strand): string {
    return `${KINDS.flatMap((k) => STRANDS[k]).indexOf(strand)} ${this.seed}`;
  }

  private stretch(strand: Strand): AudioBuffer {
    const label = this.label(strand);
    let b = stretches.get(label);
    if (!b) {
      const x = strand.make(new Random(this.seed + 61 * parseInt(label)));
      settle(x, strand.level);
      stretches.set(label, (b = bufferOf(x)));
    }
    return b;
  }

  private open(): Desk {
    const ctx = this.engine.context!;
    if (this.desk?.context === ctx) return this.desk;
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.Q.value = -3;
    low.frequency.value = 2500;
    const pan = ctx.createStereoPanner();
    pan.pan.value = HAND_PAN;
    low.connect(pan).connect(this.engine.bus('hand')!.input);
    const strands = Object.fromEntries(KINDS.map((kind) => [kind, STRANDS[kind].map((strand) => {
      const source = ctx.createBufferSource();
      source.buffer = this.stretch(strand);
      source.loop = true;
      const g = ctx.createGain();
      g.gain.value = 0;
      source.connect(g).connect(low);
      source.start();
      return { strand, source, gain: g };
    })])) as unknown as Desk['strands'];
    this.kind = undefined;
    return (this.desk = { context: ctx, tone: low, strands });
  }
}
