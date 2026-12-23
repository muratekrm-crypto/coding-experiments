// The front door. Everything the game wants to be heard goes through one object:
//
//   const sounds = new Sounds({ seed });
//   sounds.wakeOn(window);                               // browsers allow sound only after a press
//   sounds.play('postmark');                             // now
//   sounds.play('riverDrains', { at: sounds.now + 0.2, x: 0.3, to: { x: 0.4, depth: 0 } });
//   sounds.pen('draw', { speed: 7, angle: 1.2 });        // every frame while the nib is down; sounds.penUp() at the end
//   sounds.room({ air: 1, river: { level: 0.6, x: 0.3, depth: 0.5 } });
//   sounds.tick();                                       // every frame: gusts and birds
//
// Any call may come at any time. Without sound they all do nothing.
import { bufferOf, canBuffer } from '../engine/buffer.ts';
import { db, gain as scaleBy, mix, samples, Tape, type Wave } from '../engine/dsp.ts';
import { Engine, type Bus, type EngineOptions } from '../engine/engine.ts';
import { finish, peak } from '../engine/loudness.ts';
import { dullness, HAND_PAN, MIDDLE, nearness, openness, panOf, unfolded, type Spot } from '../engine/place.ts';
import { Random } from '../engine/random.ts';
import { Voices, type Voice } from '../engine/voices.ts';
import { creatures } from './creatures.ts';
import { EVENTS, type EventName, type Params } from './events.ts';
import { ground } from './ground.ts';
import { hand } from './hand.ts';
import type { Given, Maker, Makers } from './make.ts';
import { PenNoise, type PenKind, type PenMove } from './pen.ts';
import { post } from './post.ts';
import { Room, type LayerName, type LayerWish } from './room.ts';
import { water } from './water.ts';
import { winter } from './winter.ts';
import { wood } from './wood.ts';

export const MAKERS: Makers<EventName> = { ...hand, ...water, ...winter, ...wood, ...ground, ...post, ...creatures };

export interface Placing {
  /** Seconds on `sounds.now`. */
  at?: number;
  x?: number;
  depth?: number;
  /** Decibels more than the list says. */
  louder?: number;
}

export interface Playing {
  /** When it will have ended, on the clock of sound; the answer of the hills may last a little longer. 0 if it is not heard at all. */
  readonly until: number;
  /** Ends it early, softly. Also takes back what has not begun. */
  stop(at?: number, fade?: number): void;
}

const SILENT: Playing = { until: 0, stop() {} };

/** Something asked for this long ago is no longer worth hearing: the window slept, or a frame was very late. */
const TOO_LATE = 0.25;
/** Repeats closer than this belong together: they walk the scale, and each is a little softer than the first. */
const TOGETHER = 0.9;
const VOICES = 28;
/** D major without its fourth and seventh: no two notes of it quarrel, and none quarrels with much. */
const SCALE = [62, 64, 66, 69, 71, 74, 76, 78];
/** What a player does in the first minute, made ready before anything else; and how many takes of each. */
const FIRST: readonly (readonly [EventName, number?])[] = [
  ['nibDown'], ['hover'], ['riverDrains'], ['riverRuns'], ['boot'], ['inkDrop'], ['refuse'], ['press'], ['undo'], ['postmark', 3],
  ['letterboxFlap', 2], ['letterFalls', 2], ['letterPulled', 2], ['flagUp', 2], ['lakeBursts', 1], ['lakeDrains', 1], ['wellClinks', 2],
];
const LATER: readonly EventName[] = ['lakeBursts', 'lakeDrains', 'lakeFills', 'fishFlaps', 'slipLift', 'slipDrop', 'sheep', 'duck', 'splash', 'songbird'];
/** Seconds of sound that are kept ready; the longest unused ones go first. Two tracks take 0.4 MB a second. */
const KEEP = 90;
/** Silence at the head of a sound that is only a slow beginning; anything longer is meant. */
const HEAD = 0.04;

export class Sounds {
  readonly engine: Engine;
  private readonly voices = new Voices(VOICES);
  private readonly penNoise: PenNoise;
  private readonly life: Room;
  private readonly r: Random;
  private readonly kept = new Map<string, { list: AudioBuffer[]; last: number }>();
  private readonly recent = new Map<EventName, { at: number; times: number; heat: number }>();
  private scale: readonly number[] = SCALE;
  private todo: (() => boolean)[] = [];

  constructor({ seed = 1, ...options }: EngineOptions & { seed?: number } = {}) {
    this.engine = new Engine(options);
    this.r = new Random(seed);
    this.penNoise = new PenNoise(this.engine, seed + 7000);
    this.life = new Room(this.engine, (name, how) => this.start(name, how, 'room'), seed + 9000);
    this.todo.push(() => this.penNoise.prepare());
    for (const [name, takes] of FIRST) this.prepare(name, {}, takes);
    this.todo.push(() => this.life.prepare());
    for (const name of LATER) this.prepare(name);
  }

  /** Seconds on the clock of sound. */
  get now(): number {
    return this.engine.now;
  }

  wake(): Promise<boolean> {
    return this.engine.wake();
  }

  wakeOn(target: EventTarget): () => void {
    return this.engine.wakeOn(target);
  }

  pause(): void {
    this.engine.pause();
  }

  resume(): Promise<boolean> {
    return this.engine.resume();
  }

  /** A slider, 0 to 1. `all` is the whole game. */
  volume(bus: Bus | 'all', value: number): void {
    this.engine.volume(bus, value);
  }

  /** Notes (as in MIDI, low to high) for the few effects that sing: undo, reset, a stamp. The music calls this when its chord changes. */
  tune(notes: readonly number[]): void {
    if (notes.length > 1) this.scale = [...notes];
  }

  /**
   * Makes sounds ready for about `ms` milliseconds (a big one, such as a lake, takes up to 60 by itself on a slow machine), best while loading. Needs no
   * context. True when nothing is left to do. What is not ready is made when it is first asked for.
   */
  warm(ms = 6): boolean {
    if (!canBuffer) return true;
    const end = performance.now() + ms;
    while (this.todo.length && performance.now() < end) if (!this.todo[0]()) this.todo.shift();
    return !this.todo.length;
  }

  /** Has a sound made in advance by `warm`: for the big ones a sheet is likely to need, with the lengths they will have there. */
  prepare<K extends EventName>(name: K, how: Params[K] & Placing = {} as Params[K] & Placing, takes = this.maker(name).takes ?? 4): void {
    for (let i = 0; i < takes; i++) {
      this.todo.push(() => {
        const given = this.given(how, 0);
        const label = this.label(name, given);
        if (label && (this.kept.get(label)?.list.length ?? 0) < takes) this.take(name, given);
        return false;
      });
    }
  }

  play<K extends EventName>(name: K, how: Params[K] & Placing = {} as Params[K] & Placing): Playing {
    return this.start(name, how, EVENTS[name]?.bus);
  }

  /** The pen moves over the paper. Call it every frame; when the calls stop, so does the sound. */
  pen(kind: PenKind, move: PenMove): void {
    this.penNoise.move(kind, move);
  }

  penUp(at?: number): void {
    this.penNoise.lift(at);
  }

  /** Fades the lasting sounds to this mixture in `fade` seconds. What is not named goes. */
  room(layers: Partial<Record<LayerName, LayerWish>>, fade?: number, at?: number): void {
    this.life.set(layers, fade, at);
  }

  /** Every frame. `ahead` is how far into the future gusts and birds are thrown. */
  tick(ahead = 1.2): void {
    if (!this.engine.live) return;
    this.voices.sweep(this.now);
    this.penNoise.tick();
    this.life.tick(this.now + ahead);
  }

  /** Ends everything of one kind of sound, what is on its way included: for a wave that is turned back halfway. */
  hush(bus: Bus, at = this.now, fade = 0.14): void {
    for (const v of this.voices.known) if (v.kind in EVENTS && EVENTS[v.kind as EventName].bus === bus) this.voices.end(v, at, fade);
  }

  /** How many sounds are due at that moment. */
  sounding(at = this.now): number {
    return this.voices.count(at);
  }

  private maker<K extends EventName>(name: K): Maker<Params[K]> {
    return MAKERS[name] as Maker<Params[K]>;
  }

  private start<K extends EventName>(name: K, how: Params[K] & Placing, bus: Bus): Playing {
    const entry = EVENTS[name];
    const { engine } = this;
    const channel = engine.live ? engine.bus(bus) : undefined;
    if (!entry || !channel) return SILENT;
    const ctx = engine.context!;
    const wanted = how.at ?? engine.now;
    if (!(wanted >= engine.now - TOO_LATE)) return SILENT;
    const at = Math.max(wanted, engine.now);

    const before = this.recent.get(name);
    const again = !!before && Math.abs(at - before.at) < TOGETHER;
    const times = again ? before.times + 1 : 0;
    // Ten in a second are one long event to the ear, so together they may be only a little louder than one.
    const heat = again ? Math.min(3, before.heat * Math.exp(-Math.abs(at - before.at) / 0.5) + 1) : 0;
    this.recent.set(name, { at, times, heat });

    const given = this.given(how, times);
    const maker = this.maker(name);
    const buffer = this.take(name, given);
    const tuned = !maker.same || (maker.takes ?? 4) < 2 || !!maker.dry;
    const speed = tuned ? 1 : this.r.near(1, 0.025);
    const until = at + buffer.duration / speed;
    if (!this.voices.room(name, entry.most, entry.rank, at, until)) return SILENT;

    const close = bus === 'hand' || bus === 'interface' || !!maker.dry;
    const level = entry.level + (maker.louder?.(given) ?? 0) + (how.louder ?? 0) - (name === 'boot' ? 0 : heat * 2.2) + (tuned ? 0 : this.r.swing());
    const lean = close ? (bus === 'post' ? HAND_PAN / 2 : HAND_PAN) : panOf(given.x);
    const fold = (pan: number) => (buffer.numberOfChannels > 1 ? unfolded(pan) : 1);
    const volume = db(Math.min(level, entry.level + 12)) * fold(lean) * (close ? 1 : nearness(given.depth));

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = speed;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(gain);
    const pan = ctx.createStereoPanner();
    pan.pan.value = lean;
    if (close) gain.connect(pan);
    else {
      const dull = ctx.createBiquadFilter();
      dull.type = 'lowpass';
      dull.Q.value = -3; // no hump: 0.707, which this kind of filter wants in decibels
      dull.frequency.value = dullness(given.depth);
      const to = (how as { to?: Spot }).to;
      const seconds = (to && maker.travels?.(given)) || 0;
      if (to && seconds) {
        // It runs over the land: from where it starts to where it ends, nearer or further on the way.
        const from = engine.start(at);
        const near = ctx.createGain();
        for (const [param, a, b] of [[pan.pan, lean, panOf(to.x)], [dull.frequency, dullness(given.depth), dullness(to.depth)]] as const) {
          param.setValueAtTime(a, from);
          param.linearRampToValueAtTime(b, from + seconds);
        }
        const loud = (k: number) => nearness(mix(given.depth, to.depth, k)) * fold(mix(lean, panOf(to.x), k));
        near.gain.setValueCurveAtTime(Float32Array.from({ length: 9 }, (_, i) => loud(i / 8) / loud(0)), from, seconds);
        gain.connect(near).connect(dull).connect(pan);
      } else gain.connect(dull).connect(pan);
    }
    pan.connect(channel.input);
    if (!close) {
      const air = ctx.createGain();
      air.gain.value = openness(given.depth);
      pan.connect(air).connect(channel.air);
    }
    source.onended = () => {
      source.disconnect();
      pan.disconnect();
    };
    source.start(engine.start(at));

    if (entry.clears) for (const other of ['room', 'music', 'land'] as const) if (other !== bus) engine.duck(other, at, entry.clears, 0.24, 0.5);

    let stopping = Infinity;
    const voice: Voice = {
      kind: name, rank: entry.rank, from: at, to: until,
      stop: (when, fade) => {
        if (when >= stopping) return;
        stopping = when;
        const t = engine.start(when);
        gain.gain.cancelScheduledValues(0);
        gain.gain.setValueAtTime(volume, t);
        gain.gain.linearRampToValueAtTime(0, t + fade);
        source.stop(t + fade);
      },
    };
    this.voices.add(voice);
    return { until, stop: (when = engine.now, fade = 0.12) => this.voices.end(voice, Math.max(when, engine.now), Math.max(0.01, fade)) };
  }

  private given<K extends EventName>(how: Params[K] & Placing, step: number): Params[K] & Given {
    return { ...how, x: how.x ?? MIDDLE.x, depth: how.depth ?? MIDDLE.depth, scale: this.scale, step };
  }

  private label<K extends EventName>(name: K, given: Params[K] & Given): string | undefined {
    const same = this.maker(name).same?.(given);
    return same === undefined ? undefined : `${name} ${same}`;
  }

  /** A finished sound: one of the kept ones where it may repeat (never the same twice running), or a new one. */
  private take<K extends EventName>(name: K, given: Params[K] & Given): AudioBuffer {
    const label = this.label(name, given);
    if (!label) return this.make(name, given);
    const shelf = this.kept.get(label) ?? { list: [], last: 0 };
    this.kept.delete(label); // and to the end of the map again: the first in it is the one unused for longest
    this.kept.set(label, shelf);
    const most = this.maker(name).takes ?? 4;
    if (shelf.list.length < most) shelf.last = shelf.list.push(this.make(name, given)) - 1;
    else if (most > 1) shelf.last = (shelf.last + this.r.whole(1, most - 1)) % most;
    this.tidy();
    return shelf.list[shelf.last];
  }

  private tidy(): void {
    let seconds = 0;
    for (const { list } of this.kept.values()) for (const b of list) seconds += b.duration * (b.numberOfChannels / 2);
    for (const [label, { list }] of this.kept) {
      if (seconds <= KEEP) break;
      for (const b of list) seconds -= b.duration * (b.numberOfChannels / 2);
      this.kept.delete(label);
    }
  }

  private make<K extends EventName>(name: K, given: Params[K] & Given): AudioBuffer {
    return bufferOf(...ready(name, this.maker(name).make(this.r.fork(), given)));
  }
}

/** Trimmed, clean at both ends, and exactly 0 LUFS at its loudest: the level of the list is given in the graph. */
export function ready(name: EventName, made: Wave | Tape): Wave[] {
  let tracks = made instanceof Tape ? [made.left, made.right] : [made];
  const top = peak(...tracks) * 0.003;
  let first = 0;
  while (first < samples(HEAD) && tracks.every((x) => Math.abs(x[first]) < top)) first++;
  if (first > 24 && first < samples(HEAD)) tracks = tracks.map((x) => x.subarray(first - 24));
  const { level } = EVENTS[name];
  finish(tracks, level, (MAKERS[name] as Maker<unknown>).ceiling ?? -5);
  for (const x of tracks) scaleBy(x, db(-level));
  return tracks;
}
