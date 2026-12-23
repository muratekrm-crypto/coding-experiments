// What is always there: the air over the meadow, the water that runs, the wood, the wind, the night. Each layer is a short stretch
// that goes round twice at once, at two speeds that never meet again; gusts and small events are thrown over it by chance, so
// that nobody hears it come round in four hours.
import {
  clamp, db, ease, filter, gain, lines, loop, mix, pink, ring, samples, shape, sum, Tape, wander, white, type Wave,
} from '../engine/dsp.ts';
import { bufferOf } from '../engine/buffer.ts';
import type { Engine } from '../engine/engine.ts';
import { finish, settle } from '../engine/loudness.ts';
import { dullness, MIDDLE, nearness, panOf, type Spot } from '../engine/place.ts';
import { Random } from '../engine/random.ts';
import type { EventName, Params } from './events.ts';
import { creak, drip, knock, rustle, thump } from './grains.ts';
import { put } from './hand.ts';
import { bubbling, lap, rush } from './water.ts';

export const LAYERS = ['air', 'river', 'lake', 'wood', 'wind', 'night', 'mill'] as const;
export type LayerName = (typeof LAYERS)[number];

/** How much of a layer, 0 to 1; and, for what stands somewhere, where. */
export type LayerWish = number | (Partial<Spot> & { level: number });

type Play = <K extends EventName>(name: K, how: Params[K] & Spot & { at: number; louder: number }) => void;

interface Layer {
  /** LUFS when it is fully there. */
  level: number;
  make(r: Random): Wave;
  /** How far apart the two rounds stand, 0 to 1. */
  width: number;
  /** Gusts: seconds between them, the softest share of the level, and the low-pass (in hertz) at its lowest and highest. */
  gust?: { every: number; least: number; dark: number; light: number; q?: number; kind?: 'bandpass' };
  /** Small things that happen now and then: seconds between, and what. */
  life?: { every: number; act(r: Random, at: number, play: Play, near: number): void }[];
}

const far = (r: Random): Spot => ({ x: r.next(), depth: r.between(0.7, 1) });

const LIST: Record<LayerName, Layer> = {
  air: {
    level: -37,
    width: 0.8,
    make(r) {
      const n = 9.6;
      const low = filter(filter(pink(r, n), 'low', 520, 0.5), 'high', 90);
      const grass = filter(filter(rustle(r, n, 900, 1500, () => 1, 0.5), 'low', 3200), 'high', 500);
      return loop(sum(low, gain(grass, 0.16)), 0.6);
    },
    gust: { every: 3.4, least: 0.5, dark: 520, light: 2400 },
    life: [{ every: 11, act: (r, at, play, near) => play('songbird', { ...far(r), at, louder: -3 + near }) }],
  },
  river: {
    level: -36,
    width: 0.5,
    make(r) {
      const n = 8.7;
      const tape = new Tape(n);
      const eddies = wander(r, 0.9);
      bubbling(r, tape, { to: n - 0.2, rate: () => 150, size: [1.1, 7.5], level: (t) => 0.28 * (1 + 0.4 * eddies(t)), pan: () => -1 });
      const water = tape.left;
      sum(water, gain(filter(filter(rush(r, n, 900, 220, () => 1), 'band', 520, 0.5), 'low', 1600), 0.3));
      return loop(water, 0.5);
    },
    gust: { every: 2.6, least: 0.8, dark: 2600, light: 5200 },
  },
  lake: {
    level: -38,
    width: 0.9,
    make(r) {
      const n = 10.3;
      const slow = wander(r, 0.45);
      const x = shape(filter(filter(pink(r, n), 'band', 260, 0.6), 'low', 900), (t) => 1 + 0.6 * slow(t));
      const tape = new Tape(n);
      bubbling(r, tape, { to: n - 0.3, rate: () => 9, size: [2, 8], level: () => 0.12, pan: () => -1 });
      return loop(sum(x, tape.left), 0.8);
    },
    gust: { every: 4, least: 0.6, dark: 500, light: 1500 },
    // Shore waves, never two alike and never in step.
    life: [{ every: 2.3, act: () => {} }],
  },
  wood: {
    level: -36.5,
    width: 0.9,
    make(r) {
      const n = 10.9;
      const crowns = filter(rustle(r, n, 2400, 1350, () => 1, 0.5), 'low', 3600);
      const deep = filter(pink(r, n), 'band', 300, 0.6);
      return loop(sum(crowns, gain(deep, 0.55)), 0.7);
    },
    gust: { every: 2.7, least: 0.28, dark: 700, light: 3000 },
    life: [
      { every: 9, act: (r, at, play, near) => play('songbird', { x: r.next(), depth: r.between(0.45, 0.9), at, louder: -2 + near }) },
    ],
  },
  wind: {
    level: -28.5, // before its gusts, which let only a narrow band through
    width: 0.7,
    make(r) {
      const n = 9.1;
      return loop(filter(filter(pink(r, n), 'low', 1500), 'high', 110), 0.6);
    },
    // Round a chimney: the gust chooses the note.
    gust: { every: 1.9, least: 0.35, dark: 290, light: 760, q: 2.4, kind: 'bandpass' },
  },
  night: {
    level: -38,
    width: 0.8,
    make(r) {
      const n = 11.6;
      const out = gain(filter(filter(pink(r, n), 'low', 300, 0.5), 'high', 80), 1.1);
      // Crickets of the bush kind: higher than a tune, softer than a clock. Each keeps its own time.
      for (const [hertz, every, level] of [[5350, 0.62, 0.05], [5760, 0.83, 0.032], [5080, 1.13, 0.022]] as const) {
        const teeth = 3;
        for (let t = r.between(0, every); t < n - 0.3; t += every * r.near(1, 0.05)) {
          const chirp = shape(ring([{ hertz: hertz * r.near(1, 0.004), decay: 10, gain: 1 }], teeth * 0.026), (u) => {
            const k = (u / 0.026) % 1;
            return ease(0, 0.35, k) * (1 - ease(0.45, 0.85, k)) * (0.6 + 0.4 * (u / (teeth * 0.026)));
          });
          put(out, chirp, t, level * r.between(0.8, 1));
        }
      }
      return loop(out, 0.7);
    },
    gust: { every: 5, least: 0.75, dark: 9000, light: 12_000 },
    life: [
      { every: 24, act: (r, at, play, near) => play('owl', { ...far(r), at, louder: -5 + near }) },
    ],
  },
  mill: {
    level: -35,
    width: 0.25,
    make(r) {
      // Two rounds of a wheel with eight paddles: each comes up, tips, and slaps.
      const round = 4.4;
      const n = 2 * round + 0.5;
      const out = gain(filter(filter(rush(r, n, 1100, 160, () => 1), 'band', 480, 0.5), 'low', 1800), 0.5);
      for (let k = 0; k < 16; k++) {
        const at = (k * round) / 8 + 0.03 + r.swing() * 0.02;
        const x = filter(shape(white(r, 0.28), lines([0, 0], [0.03, 1], [0.27, 0])), 'low', lines([0, 1500], [0.25, 420]));
        put(out, x, at, 0.3 * r.between(0.8, 1));
        put(out, thump(r, 96, 0.05, 0.2, 0.8), at + 0.01, 0.16);
        for (let j = 0; j < 3; j++) put(out, drip(r, r.between(2.6, 5.5)), at + r.between(0.08, 0.4), 0.1);
        // The axle complains at the same place in every round.
        if (k % 8 === 2) put(out, creak(r, 0.42, 26, 41, 1.5), at + 0.1, 0.24);
        if (k % 8 === 5) put(out, creak(r, 0.3, 38, 27, 1.6), at + 0.16, 0.16);
        if (k % 4 === 3) put(out, knock(r, 118, 0.05, 0.4), at + 0.22, 0.24);
      }
      return loop(out.slice(0, samples(n)), 0.5);
    },
  },
};

/** Stretches do not change once they are made, whoever plays them. */
const stretches = new Map<string, AudioBuffer>();

const LAPS = 6;

interface Running {
  name: LayerName;
  layer: Layer;
  gust: GainNode;
  filter?: BiquadFilterNode;
  fader: GainNode;
  pan: StereoPannerNode;
  place: BiquadFilterNode;
  sources: AudioBufferSourceNode[];
  level: number;
  /** When it will have faded away, if it is on its way out. */
  gone: number;
  /** The next gust and the next small event, in seconds. */
  nextGust: number;
  nextLife: number[];
  r: Random;
}

export class Room {
  private readonly engine: Engine;
  private readonly play: Play;
  private readonly seed: number;
  private wishes: Partial<Record<LayerName, LayerWish>> = {};
  private readonly running = new Map<LayerName, Running>();
  private laps?: AudioBuffer[];
  private context?: BaseAudioContext;

  constructor(engine: Engine, play: Play, seed: number) {
    this.engine = engine;
    this.play = play;
    this.seed = seed;
    engine.whenLive(() => {
      // A new context knows nothing of the old one's nodes.
      if (this.context !== engine.context) {
        this.context = engine.context;
        this.running.clear();
        this.laps = undefined;
        this.set(this.wishes, 1.5);
      }
    });
  }

  /** Fades to a new mixture. What is not named fades away. */
  set(wishes: Partial<Record<LayerName, LayerWish>>, fade = 1.5, at = this.engine.now): void {
    this.wishes = { ...wishes };
    if (!this.engine.live) return;
    for (const name of LAYERS) {
      const wish = wishes[name] ?? 0;
      const want = typeof wish === 'number' ? { level: wish } : wish;
      const level = clamp(Number.isFinite(want.level) ? want.level : 0);
      let on = this.running.get(name);
      if (!on) {
        if (level === 0) continue;
        on = this.begin(name, at);
        this.running.set(name, on);
      }
      on.level = level;
      on.gone = level > 0 ? Infinity : at + fade * 2.5;
      const depth = want.depth ?? MIDDLE.depth;
      on.fader.gain.setTargetAtTime(level * nearness(depth), at, fade / 3.5);
      on.pan.pan.setTargetAtTime(want.x === undefined ? 0 : panOf(want.x), at, fade / 3.5);
      on.place.frequency.setTargetAtTime(want.x === undefined && want.depth === undefined ? 15_000 : dullness(depth), at, fade / 3.5);
    }
  }

  /** Throws gusts, birds and small waves over what is to come, up to `until`. */
  tick(until: number): void {
    if (!this.engine.live) return;
    for (const on of this.running.values()) {
      const { layer, r } = on;
      if (on.gone < this.engine.now) {
        for (const s of on.sources) s.stop();
        on.fader.disconnect();
        this.running.delete(on.name);
        continue;
      }
      for (; on.nextGust < until; on.nextGust += layer.gust!.every * r.between(0.5, 1.5)) {
        const { least, dark, light } = layer.gust!;
        const force = r.next();
        const slow = layer.gust!.every * r.between(0.2, 0.4);
        on.gust.gain.setTargetAtTime(mix(least, 1, force), on.nextGust, slow);
        on.filter?.frequency.setTargetAtTime(dark * (light / dark) ** force, on.nextGust, slow);
      }
      layer.life?.forEach((life, i) => {
        for (; on.nextLife[i] < until; on.nextLife[i] += life.every * r.between(0.45, 1.6)) {
          if (on.level < 0.05 || on.nextLife[i] < this.engine.now) continue;
          if (on.name === 'lake') this.shore(on, on.nextLife[i]);
          else life.act(r, on.nextLife[i], this.play, 20 * Math.log10(on.level));
        }
      });
    }
  }

  /** Computes what the layers need. Each step takes a few hundredths of a second at most; false when there is no more to do. */
  prepare(): boolean {
    const missing = LAYERS.find((name) => !stretches.has(this.label(name)));
    if (missing) this.stretch(missing);
    return !!missing;
  }

  private label(name: LayerName): string {
    return `${name} ${this.seed}`;
  }

  private stretch(name: LayerName): AudioBuffer {
    let b = stretches.get(this.label(name));
    if (!b) {
      const x = LIST[name].make(new Random(this.seed + LAYERS.indexOf(name) * 977));
      settle(x, 0);
      stretches.set(this.label(name), (b = bufferOf(x)));
    }
    return b;
  }

  private begin(name: LayerName, at: number): Running {
    const ctx = this.engine.context!;
    const layer = LIST[name];
    const r = new Random(this.seed * 31 + LAYERS.indexOf(name));
    const buffer = this.stretch(name);
    const gust = ctx.createGain();
    const fader = ctx.createGain();
    fader.gain.value = 0;
    const pan = ctx.createStereoPanner();
    const place = ctx.createBiquadFilter();
    place.type = 'lowpass';
    place.frequency.value = 15_000;
    place.Q.value = -3;
    let into: AudioNode = gust;
    let tone: BiquadFilterNode | undefined;
    if (layer.gust) {
      tone = ctx.createBiquadFilter();
      tone.type = layer.gust.kind ?? 'lowpass';
      tone.Q.value = layer.gust.q ?? -3;
      tone.frequency.value = Math.sqrt(layer.gust.dark * layer.gust.light);
      gust.gain.value = mix(layer.gust.least, 1, 0.5);
      tone.connect(gust);
      into = tone;
    }
    const sources = [-1, 1].map((side) => {
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.playbackRate.value = side < 0 ? 0.983 : 1.011;
      const at1 = ctx.createStereoPanner();
      at1.pan.value = side * layer.width;
      source.connect(at1).connect(into);
      // Half a round apart, so that no moment is heard twice at once.
      source.start(this.engine.start(at), side < 0 ? r.between(0, 1) : buffer.duration / 2 + r.between(0, 1));
      return source;
    });
    const level = ctx.createGain();
    level.gain.value = db(layer.level) * Math.SQRT1_2;
    gust.connect(level).connect(place).connect(pan).connect(fader).connect(this.engine.bus('room')!.input);
    return {
      name, layer, gust, filter: tone, fader, pan, place, sources, r, level: 0, gone: Infinity,
      nextGust: layer.gust ? at : Infinity,
      nextLife: (layer.life ?? []).map((l) => at + l.every * r.between(0.3, 1)),
    };
  }

  private shore(on: Running, at: number): void {
    const ctx = this.engine.context!;
    this.laps ??= Array.from({ length: LAPS }, (_, i) => {
      const x = lap(new Random(this.seed + 5000 + i), i / LAPS);
      finish([x], -35);
      return bufferOf(x);
    });
    const source = ctx.createBufferSource();
    source.buffer = on.r.pick(this.laps);
    source.playbackRate.value = on.r.between(0.85, 1.12);
    const g = ctx.createGain();
    g.gain.value = db(on.r.between(-7, 0));
    const side = ctx.createStereoPanner();
    side.pan.value = on.r.swing() * 0.7;
    source.connect(g).connect(side).connect(on.place);
    source.onended = () => side.disconnect();
    source.start(this.engine.start(at));
  }
}
