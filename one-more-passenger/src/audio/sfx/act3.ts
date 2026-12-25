import type { AudioEngine } from '../engine.ts';
import { smallness } from '../depth.ts';
import { tine, ting, twang } from '../toybox.ts';
import type { Recipe } from './bank.ts';
import type { Where } from './desk.ts';
import { clamp, dB, glide, lerp, smooth, VOICE_SR } from './dsp.ts';
import { Loop, type Layer } from './loops.ts';
import { MoodSounds } from './moods.ts';
import * as plush from './plush.ts';
import { airflow, note } from './timing.ts';

/** The notes that tuned takes are made at. */
const TINE_HZ = 1174.66, TWANG_HZ = 293.66, DONG_HZ = 587.33;

/** The takes of Act III, for the bank. */
export const PARCELS = {
  plup: { n: 4, make: (r, i) => plush.plup(r, i % 2) },
  cloth: { n: 1, sr: VOICE_SR, loop: true, make: (r) => plush.cloth(r) },
  gut: { n: 1, sr: VOICE_SR, loop: true, make: (r) => plush.gut(r) },
  strap: { n: 2, make: (r) => plush.strap(r) },
  heave: { n: 6, make: (r, i) => plush.heave(r, i % 3) },
  flop: { n: 8, make: (r, i) => plush.flop(r, i) },
  tine: { n: 3, make: (r) => tine(r, TINE_HZ) },
  twang: { n: 3, make: (r) => twang(r, TWANG_HZ) },
  parcel: { n: 6, make: (r) => plush.parcel(r) },
  relief: { n: 3, sr: VOICE_SR, make: (r, i) => plush.relief(r, i) },
  hup: { n: 4, sr: VOICE_SR, make: (r, i) => plush.hup(r, i) },
  heart: { n: 2, sr: VOICE_SR, make: (r) => plush.heart(r) },
  tear: { n: 2, make: (r) => plush.tear(r) },
  tiny: { n: 3, make: (r) => plush.tiny(r) },
  ting: { n: 2, make: (r) => ting(r, 2093) },
  dong: { n: 1, make: (r) => plush.dong(r) },
  tube: { n: 2, make: (r) => plush.tube(r) },
  tock: { n: 4, make: (r, i) => plush.tock(r, i % 2) },
  reveille: { n: 2, make: (r) => plush.reveille(r) },
  tin: { n: 3, make: (r) => plush.tin(r) },
} as const satisfies Record<string, Recipe>;

/** Levels in dB, all in one place. Takes come equally loud. */
const MIX = {
  plup: -5, cloth: -5, gut: -10, groan: -8, heart: -8, strap: -9, heave: -7, stretch: -11, flop: 1.5, pat: -5, tine: -6, twang: -9, spark: -15, parcel: -4.5, relief: -1, hup: 0.5, wobble: -8,
  tear: -7, tiny: -5, toot: -13, ting: -10, dong: -1.5, tube: -4, voice: -8, knock: -9, coin: -8,
  tock: -9, reveille: -3.5, tin: -1.5, whoosh: -8, rustle: -9, slideDown: -10,
} as const;

/** What the three tricks sound like, moment by moment: see `trick`. */
export const TRICK_SOUNDS = ['lift', 'throw', 'lands', 'knock', 'sways', 'slides', 'opens', 'tied', 'taut', 'double', 'slips', 'tick', 'rings', 'express'] as const;
export type TrickSound = (typeof TRICK_SOUNDS)[number];

/** Folds in less than this many seconds after each other climb. */
const QUICK = 18;
/** One step of the climb after another, in notes of the scale from the octave on: never the same interval twice in a row. */
const LADDER = [0, 1, 2, 4, 5, 7, 8, 9] as const;
/** How the little tune of a fold goes, by how tight the load was: from "ting" to a whole hand. Notes on top of the ladder. */
const FIGURES: readonly (readonly (readonly number[])[])[] = [
  [[0], [2], [4]],
  [[0, 2], [2, 4], [4, 2], [0, 4]],
  [[0, 2, 4], [2, 0, 4], [4, 2, 4], [0, 4, 2]],
  [[0, 2, 4, 7], [4, 2, 4, 7], [2, 4, 5, 7], [0, 4, 2, 7]],
];

/** The sound of the way itself: a rush of plush past the ears that is there while the ear moves, and as loud as it is quick. */
class Passage extends Loop {
  private readonly rush: Layer;
  private readonly mouth: BiquadFilterNode;
  private last: number;
  private lastNow: number;
  private speed = 0;
  /** Audio time since when nothing has moved. */
  private still: number;
  private readonly offUpdate: () => void;

  constructor(audio: AudioEngine, from: number) {
    super(audio, 'effects', { inside: true });
    this.last = from;
    this.lastNow = this.still = audio.now;
    this.mouth = this.own(new BiquadFilterNode(this.ctx, { type: 'lowpass', frequency: 3000, Q: 1 }));
    this.mouth.connect(this.level);
    this.rush = this.layer('cloth', this.mouth, 1, 1);
    this.offUpdate = audio.onUpdate(() => this.follow());
  }

  override stop(fade?: number): void {
    if (!this.dead) this.offUpdate();
    super.stop(fade);
  }

  private follow(): void {
    const { depth, now } = this.audio, dt = now - this.lastNow;
    if (dt <= 0) return;
    // Levels per second. A dive takes about 0.9 s.
    const v = Math.min(4, Math.abs(depth - this.last) / dt);
    this.speed += (v - this.speed) * (1 - Math.exp(-dt / 0.035));
    if (depth !== this.last) this.still = now;
    // Nobody has to tell it that the way is over.
    else if (now - this.still > 1.2) return this.stop(0.3);
    this.last = depth;
    this.lastNow = now;
    // Bright with the head outside, dark with the head in; tightest half way, where the window is.
    const u = depth - Math.floor(Math.min(depth, 1.999)), waist = Math.sin(Math.PI * u), small = glide(1, 1.3, depth / 2);
    this.to(this.mouth.frequency, glide(4200, 900, smooth(0, 1, u)) * small, 0.03);
    this.to(this.rush.src.playbackRate, lerp(0.72, 1.2, clamp(this.speed / 2.5)) * small, 0.05);
    this.to(this.level.gain, dB(MIX.cloth) * Math.min(1.25, this.speed / 1.4) ** 0.8 * (0.5 + 0.5 * waist), 0.025);
  }
}

export interface HullParams {
  /** 0..1, strain of the bus around the ear: `Glimpse.sky`. */
  strain: number;
  /** With the ear at depth 2: strain of the big bus around that one. Default 0. */
  beyond?: number;
}

/**
 * The bus one is in, from within. It breathes with everybody in it, rumbles, and the more it strains the higher it hums, the more often it groans,
 * until one hears its heart. Silent in the street.
 */
class Hull extends Loop {
  private readonly hum: Layer;
  private readonly breath: Layer;
  private readonly lid: BiquadFilterNode;
  private readonly throat: BiquadFilterNode;
  private p: Required<HullParams> = { strain: 0, beyond: 0 };
  private nextGroan = 0;
  private nextBeat = 0;
  private readonly offUpdate: () => void;

  constructor(audio: AudioEngine) {
    super(audio, 'effects', { inside: true });
    this.lid = this.own(new BiquadFilterNode(this.ctx, { type: 'lowpass', frequency: 420, Q: 0 }));
    this.lid.connect(this.level);
    this.hum = this.layer('gut', this.lid, 0.8, 0.8);
    this.throat = this.own(new BiquadFilterNode(this.ctx, { type: 'bandpass', frequency: 420, Q: 0.8 }));
    this.throat.connect(this.level);
    this.breath = this.layer('air', this.throat, 0, 0.6);
    this.nextGroan = audio.now + 1;
    this.offUpdate = audio.onUpdate(() => this.live());
  }

  set(p: HullParams): void {
    this.p = { beyond: 0, ...p };
  }

  override stop(fade?: number): void {
    if (!this.dead) this.offUpdate();
    super.stop(fade);
  }

  private live(): void {
    const { audio } = this, { rng, now } = audio, inside = clamp(audio.depth), k = glide(1, 1.22, audio.depth - 1);
    const s = clamp(this.p.strain), all = Math.max(s, 0.7 * clamp(this.p.beyond)), flow = airflow(audio.breath), full = Math.max(0, flow), out = Math.max(0, -flow);
    this.to(this.level.gain, inside * inside * dB(lerp(-3, 3.5, all)), 0.05);
    this.to(this.hum.src.playbackRate, lerp(0.75, 1.5, s ** 1.5) * k * (0.94 + 0.12 * full), 0.12);
    this.to(this.hum.amp.gain, dB(MIX.gut + 3) * (0.8 + 0.35 * full), 0.08);
    this.to(this.lid.frequency, lerp(340, 900, s) * k, 0.1);
    // In: the walls go out and it whispers in the seams. Out: a long low "hooo" all round.
    this.to(this.throat.frequency, (flow > 0 ? lerp(520, 900, full) : lerp(230, 380, out)) * k, 0.07);
    this.to(this.breath.amp.gain, dB(lerp(-15, -9, s)) * (0.55 * full + out) ** 1.3, 0.05);
    if (inside < 0.6) return;
    if (now >= this.nextGroan) {
      // Rubber is stretched while they breathe in, and that is when it says so.
      if (all > 0.35 && flow > 0.2) {
        const thick = rng.chance(0.65), x = rng.range(300, 1620);
        audio.play({ take: thick ? 'skin' : 'creak', i: clamp(Math.round(all * 4 + rng.range(-1, 0.6)), 0, 4), inside: true, x, gain: MIX.groan + lerp(-7, 2.5, all), rate: (thick ? 0.72 : 0.62) * lerp(0.9, 1.2, all) * k, dull: lerp(900, 1700, all), rank: 3, max: 2 });
        this.nextGroan = now + lerp(4.6, 0.75, smooth(0.35, 1, all)) * rng.range(0.75, 1.3);
      } else this.nextGroan = now + 0.1;
    }
    if (all > 0.72 && now >= this.nextBeat) {
      audio.play({ take: 'heart', inside: true, gain: MIX.heart + lerp(-7, 2, smooth(0.72, 1, all)), rate: lerp(0.95, 1.25, smooth(0.72, 1, all)) * k, rank: 4, max: 2, vary: 0.4 });
      this.nextBeat = now + lerp(1.05, 0.5, smooth(0.72, 1, all));
    }
  }
}

/** What Act III adds to `Sfx`. */
export class ParcelSounds extends MoodSounds {
  private passage: Passage | null = null;
  private walls: Hull | null = null;
  /** Audio time of the last window that was passed, and of the last fold. */
  private passed = -1;
  private foldedAt = -1e9;
  private climbed = -1;
  private figure = -1;
  private readonly lastFlop: number[] = [];

  // The way

  /**
   * Where the ear is: 0 in the street, 1 in the belly, 2 in the belly of the bus in there. Call it every frame with where the camera is. The
   * mix follows it (`AudioEngine.dive`), plush rushes past as fast as it changes, and half way, in the window, the ears close or open. It may stop
   * and turn round anywhere.
   */
  dive({ depth }: { depth: number }): void {
    const { audio } = this, was = audio.depth;
    audio.dive(depth);
    if (audio.depth === was || !audio.on) return;
    if (!this.passage || this.passage.dead) this.passage = new Passage(audio, was);
    const gate = Math.floor(was + 0.5), now = Math.floor(audio.depth + 0.5);
    if (gate === now || audio.now - this.passed < 0.12) return;
    this.passed = audio.now;
    const into = now > gate, small = glide(1, 1.35, Math.max(gate, now) - 1);
    this.shot('plup', MIX.plup, { inside: true }, { i: (into ? 0 : 1) + 2 * audio.rng.int(2), rate: small, rank: 6, max: 2, vary: 0.5 });
  }

  /** The bus one is in, heard from within: it breathes, groans, and near the end its heart beats. Every frame; silent in the street. `strain` 0 is a bus at ease; `off` ends it. */
  hull({ off = false, ...p }: HullParams & { off?: boolean }): void {
    const { audio } = this;
    if (off || audio.depth < 0.02) {
      this.walls?.stop(0.2);
      this.walls = null;
    } else if (audio.on) (this.walls ??= new Hull(audio)).set(p);
  }

  /** A small bus comes to its stop: sewing machine, brake, springs, and a little bell. About 1.3 s. */
  arrives({ bell = true, ...p }: { bell?: boolean } & Where = {}): void {
    const w = { level: 1, ...p }, d = w.delay ?? 0;
    this.shot('tiny', MIX.tiny, w, { rate: (w.level > 1 ? 1.35 : 1) / smallness(w.level), rank: 4, max: 2, vary: 0.6 });
    if (bell) for (const at of [1.12, 1.25]) this.shot('ting', MIX.ting - 2, w, { delay: d + at, rank: 3, max: 3, vary: 0.2 });
  }

  // Folding

  /**
   * The load is strapped: a strap, three heaves, and one breath in which nothing happens; then call `fold`. `seconds` as in the event `folding`. `tight`
   * 0..1 is how full it was. `stop()` it if something comes between.
   */
  folding({ seconds = 1.222, tight = 0.5, ...p }: { seconds?: number; tight?: number } & Where = {}): { stop(fade?: number): void } {
    const w = { level: 1, ...p }, t = clamp(tight), d = w.delay ?? 0, { rng } = this.audio, all: ReturnType<ParcelSounds['shot']>[] = [];
    all.push(this.shot('strap', MIX.strap, w, { rank: 4, max: 2 }));
    // When the picture pulls: `HEAVES` in render/interior/fold.ts.
    for (const [k, at] of [0.13, 0.225, 0.32].entries()) {
      all.push(this.shot('heave', MIX.heave + lerp(-3, 1.5, t) + k * 0.8, w, { i: k + 3 * rng.int(2), delay: d + (at / 0.47) * seconds, rate: lerp(0.94, 1.08, t), rank: 4, max: 6, vary: 0.4 }));
    }
    if (t > 0.45) all.push(this.shot('stretch', MIX.stretch + 4 * t, w, { i: this.near(t, 4), delay: d + 0.78 * seconds, cut: 0.2 * seconds, rank: 3, max: 2 }));
    return { stop: (fade = 0.06) => all.forEach((v) => v?.stop(fade)) };
  }

  /**
   * Folded: the reward of the act. Fwupp, the flaps, the bow, and a few tines of a music box: more of them the tighter it was (`tight` 0..1), lower and
   * heavier the larger it is (`size` 0..1). Folds that follow each other quickly climb by themselves; at the top they run up the whole comb. Give
   * `streak` (0, 1, 2 …) to say yourself how far it has climbed. `coins`: postage was paid. Returns how far it is.
   */
  fold({ size = 0.4, tight = 0.5, streak, coins = false, ...p }: { size?: number; tight?: number; streak?: number; coins?: boolean } & Where = {}): number {
    const { audio } = this, { rng, tuning } = audio, w = { level: 1, ...p }, s = clamp(size), t = clamp(tight), d = w.delay ?? 0;
    const at = audio.now + d, own = streak === undefined;
    const step = own ? (at - this.foldedAt < QUICK ? this.climbed + 1 : 0) : Math.max(0, Math.floor(streak));
    if (own && audio.on) [this.foldedAt, this.climbed] = [at, step];
    if (!audio.on) return step;
    const heavy = lerp(1.16, 0.84, s);
    // Never one of the last three.
    const free = Array.from({ length: PARCELS.flop.n }, (_, i) => i).filter((i) => !this.lastFlop.includes(i)), i = rng.pick(free);
    this.lastFlop.push(i);
    if (this.lastFlop.length > 3) this.lastFlop.shift();
    this.shot('flop', MIX.flop + lerp(-2, 0.8, s), w, { i, rate: heavy, rank: 6, max: 3, vary: 0.8 });
    if (s > 0.35) this.shot('pat', MIX.pat + lerp(-6, 1.5, s), w, { rate: heavy * 0.82, delay: d + 0.006, rank: 4, max: 2 });
    // The bow is tied after the last flap, and is in tune with what comes on top.
    const top = step >= LADDER.length, rung = LADDER[Math.min(step, LADDER.length - 1)]!;
    this.shot('twang', MIX.twang, w, { rate: note(tuning, [0, 2, 4][step % 3]!) / TWANG_HZ, delay: d + 0.135, rank: 4, max: 3, vary: 0.15 });
    const grade = t < 0.3 ? 0 : t < 0.6 ? 1 : t < 0.9 ? 2 : 3, list = FIGURES[grade]!;
    this.figure = (this.figure + 1 + rng.int(list.length - 1)) % list.length;
    const tune = top ? [0, 2, 4, 5, 7, 9, 11] : list[this.figure]!, base = top ? 7 + (step % 3) : 7 + rung, gap = top ? 0.042 : lerp(0.082, 0.062, t);
    tune.forEach((n, k) => {
      const last = k === tune.length - 1, high = Math.max(0, base + n - 14);
      this.shot('tine', MIX.tine + (last ? 1.2 : -1.6) - 0.35 * high, { ...w, x: (w.x ?? 960) + 26 * (k - 1) }, { rate: note(tuning, base + n) / TINE_HZ, delay: d + 0.062 + k * gap, rank: last ? 5 : 4, max: 12, vary: 0.1 });
    });
    // The load that was at the edge leaves a glitter behind.
    if (grade === 3 || top) for (let k = 0; k < 4; k++) this.shot('tine', MIX.spark - k, w, { rate: note(tuning, base + 7 + ((k * 3) % 5)) / TINE_HZ, delay: d + 0.36 + 0.055 * k * rng.range(0.85, 1.15), rank: 2, max: 14, vary: 0.2 });
    if (coins) for (let k = 0; k < 3; k++) this.shot('coin', MIX.coin - k, w, { rate: note(tuning, 2 + 2 * k) / 293.66, delay: d + 0.3 + 0.07 * k, rank: 3, vary: 0.1, max: 8 });
    return step;
  }

  /** It comes down on the pile. `height` 0..1: how high that is; `size` 0..1 of the parcel. */
  stack({ height = 0.3, size = 0.4, ...p }: { height?: number; size?: number } & Where = {}): void {
    const w = { level: 1, ...p }, h = clamp(height), s = clamp(size);
    this.shot('parcel', MIX.parcel + lerp(-2.5, 1, s), w, { rate: lerp(0.86, 1.14, h) * lerp(1.12, 0.88, s), rank: 4, max: 4 });
    if (h > 0.6) this.shot('creak', MIX.groan - 2, w, { i: 1, rate: 0.9, delay: (w.delay ?? 0) + 0.09, rank: 2, max: 2 });
  }

  /** There is room again in the bus around, and it sighs. `room` 0..1 as in `folded` (share that is free now); `level` is that of the bus that sighs, default the big one. */
  relief({ room = 0.2, ...w }: { room?: number } & Where = {}): void {
    const s = clamp(room / 0.4) ** 0.7, i = Math.round(s * 2);
    this.audio.duck('crowd', -5 * s, 0.7);
    this.hullShot('relief', MIX.relief + lerp(-6, 0, s), w, { i, rate: lerp(1.08, 0.95, s), dull: 2200, rank: 6, max: 2, vary: 0.6 });
  }

  // When it goes wrong

  /**
   * A small bus has burst in there (`burst` with its `level`), and the one around it, `level`, hiccups. `shock` as in the event. `chain`: this one is going
   * to scream now; two more, quicker and higher, and rubber that does not know where to go. The burst that follows takes `chain` as well.
   */
  shaken({ shock = 0.15, chain = false, ...w }: { shock?: number; chain?: boolean } & Where = {}): void {
    const s = clamp((shock - 0.04) / 0.16), d = (w.delay ?? 0) + 0.11, { rng } = this.audio;
    const once = (at: number, g: number, k: number): void => void this.hullShot('hup', MIX.hup + lerp(-6, 0, s) + g, { ...w, delay: at }, { i: this.near(s, 4), rate: k, rank: 7, max: 3, vary: 0.5 });
    once(d, 0, 1);
    this.hullShot('wobble', MIX.wobble + lerp(-5, 2, s), { ...w, delay: d + 0.16 }, { i: 2 + rng.int(2), rank: 3, max: 2 });
    if (s > 0.4) for (let k = 0; k < 3; k++) this.hullShot('creak', MIX.groan - 2 * k, { ...w, delay: d + 0.3 + 0.13 * k * rng.range(0.8, 1.2), x: rng.range(400, 1500) }, { i: 2 + k, rate: 0.85, rank: 2, max: 3 });
    if (!chain) return;
    once(d + 0.52, 0.5, 1.13);
    once(d + 0.86, 1, 1.3);
    this.hullShot('skin', MIX.groan + 5, { ...w, delay: d + 1.02 }, { i: 4, rate: 0.95, dull: 2600, rank: 5, max: 2 });
  }

  /** What a chain adds to the big burst: the little one, still at it, and its hubcap, which has the last word. */
  protected echo(d: number, hubcap: number, w: Where): void {
    const x = w.x ?? 960;
    this.shot('bang', -5, { ...w, x: x + 180, delay: d + 0.34 }, { rate: smallness(2), rank: 6 });
    this.pfft({ ...w, x: x + 180, size: 0.1, character: 'squeal', react: false, delay: d + 0.42, gain: (w.gain ?? 0) - 5 });
    this.shot('hubcap', -9, { ...w, x: x - 260, delay: d + hubcap + 1.15 }, { rate: smallness(2), rank: 6, max: 3 });
  }

  /**
   * After a burst of the big bus: parcels roll out on the street. `saved` of them are whole, and each says so, one note higher than the last;
   * `lost` ones tear, and those who were in there sit up. From `delay` on, for about 1.4 s; the big bang is over after 0.9 s.
   */
  parcels({ saved = 3, lost = 2, ...w }: { saved?: number; lost?: number } & Where = {}): void {
    const { rng, tuning } = this.audio, d = w.delay ?? 0, x = w.x ?? 960, good = Math.round(clamp(saved, 0, 7)), bad = Math.round(clamp(lost, 0, 4)), n = good + bad;
    const order = rng.shuffle([...Array<boolean>(good).fill(true), ...Array<boolean>(bad).fill(false)]);
    let up = 0;
    order.forEach((whole, k) => {
      const at = d + (1.05 * k) / Math.max(4, n) + rng.range(0, 0.04), p = { ...w, x: clamp(x + rng.range(-520, 520), 60, 1860), delay: at }, rate = rng.range(0.84, 1.05);
      this.shot('parcel', MIX.parcel + 1.5, p, { rate, rank: 4, max: 9 });
      // Whole ones bounce.
      if (whole) {
        for (const [b, g] of [[0.15, -5], [0.25, -10]] as const) this.shot('parcel', MIX.parcel + g, { ...p, delay: at + b }, { rate: rate * 1.12, rank: 3, max: 9 });
        this.shot('tine', MIX.tine + 1, { ...p, delay: at + 0.03 }, { rate: note(tuning, 7 + LADDER[Math.min(up++, 7)]!) / TINE_HZ, rank: 5, max: 12, vary: 0.1 });
      } else {
        this.shot('tear', MIX.tear, { ...p, delay: at + 0.02 }, { rank: 4, max: 4 });
        this.say(rng.pick(['ay', 'oof', 'eh'] as const), MIX.voice, undefined, { ...p, delay: at + 0.22 }, 3, 3);
      }
    });
  }

  // The three tricks

  /**
   * `lift`, `throw`, `lands`, `knock`: a parcel goes up on the roof, the `n`th; `knock` = against the breath out. `sways`: they wobble up there. `slides`, `opens`:
   * one goes down again, and tears in the street. `tied`, `taut`, `double`, `slips`: the rope between two cords. `tick`: one stroke of the clock, `n` = which one, and
   * `force` 0..1 how near the end is; `rings`; `express` = it has left in time. All of it happens at `level`, and what is out there is heard in here through the wall.
   */
  trick({ what = 'lands', n = 1, force = 0.5, ...w }: { what?: TrickSound; n?: number; force?: number } & Where = {}): void {
    const { audio } = this, { rng, tuning } = audio, d = w.delay ?? 0, f = clamp(force), k = Math.max(0, Math.round(n));
    const comb = (step: number, at: number, g = 0): void => void this.shot('tine', MIX.tine + g, w, { rate: note(tuning, step) / TINE_HZ, delay: d + at, rank: 4, max: 12, vary: 0.1 });
    const rope = (step: number, at: number, g = 0): void => void this.shot('twang', MIX.twang + g, w, { rate: note(tuning, step) / TWANG_HZ, delay: d + at, rank: 4, max: 4, vary: 0.15 });
    switch (what) {
      case 'lift':
        this.shot('parcel', MIX.rustle, w, { rate: 1.25, rank: 4, max: 3 });
        this.say('eh', MIX.voice - 4, undefined, { ...w, delay: d + 0.03 });
        break;
      case 'throw':
        this.shot('strap', MIX.whoosh, w, { rate: 1.3, rank: 4, max: 2 });
        this.shout({ ...w, call: 'hop', who: 0, gain: (w.gain ?? 0) - 5 });
        break;
      case 'lands':
      case 'knock':
        // Higher with every storey: the tower is a scale.
        this.hullShot('tin', MIX.tin + (what === 'knock' ? 1.5 : 0) + lerp(-2, 1, f), w, { rate: what === 'knock' ? 0.8 : 0.92 + 0.07 * k, rank: 6, max: 2 });
        this.shot('parcel', MIX.parcel, w, { rate: 0.95, delay: d + 0.012, rank: 4, max: 4 });
        if (what === 'lands') for (const [i, s] of [0, 2, 4].entries()) comb(5 + 2 * k + s, 0.09 + 0.07 * i, i === 2 ? 1 : -2);
        else {
          this.hullShot('creak', MIX.groan + 4, { ...w, delay: d + 0.12 }, { i: 4, rate: 0.8, rank: 4, max: 2 });
          this.say('ay', MIX.voice, undefined, { ...w, delay: d + 0.14 });
        }
        break;
      case 'sways':
        this.shot('creak', MIX.groan - 3 + 4 * f, w, { i: clamp(Math.round(2 + 3 * f), 0, 5), rate: lerp(1.25, 1.55, f), rank: 3, max: 2 });
        break;
      case 'slides':
        this.shot('strap', MIX.strap, w, { rate: 0.8, rank: 4, max: 2 });
        this.shot('slide', MIX.slideDown, w, { delay: d + 0.08, rate: 1.1, rank: 5, max: 2 });
        break;
      case 'opens':
        this.shot('parcel', MIX.parcel + 1.5, w, { rate: 0.86, rank: 5, max: 9 });
        this.shot('tear', MIX.tear + 1, w, { delay: d + 0.03, rank: 5, max: 4 });
        for (const [i, id] of (['oof', 'ay', 'eh'] as const).entries()) this.say(id, MIX.voice - i, undefined, { ...w, delay: d + 0.12 + 0.13 * i }, 3, 5);
        break;
      case 'tied':
        this.shot('strap', MIX.strap, w, { rate: 1.1, rank: 4, max: 2 });
        rope(0, 0.12);
        rope(4, 0.24);
        break;
      case 'taut':
        this.shot('stretch', MIX.stretch + 3, w, { i: 2, cut: 0.22, rank: 4, max: 2 });
        for (const [i, s] of [0, 2, 4, 7].entries()) rope(s, 0.1 + 0.06 * i, i === 3 ? 2 : 0);
        break;
      case 'double':
        for (const [i, s] of [0, 7].entries()) {
          rope(s, 0.1 * i, 2);
          this.shot('flop', MIX.flop - 3, w, { i: 2 + i, rate: 1 + 0.22 * i, delay: d + 0.1 * i, rank: 5, max: 3 });
        }
        for (const [i, s] of [0, 2, 4, 7, 9, 11, 14].entries()) comb(5 + s, 0.2 + 0.048 * i, -1);
        break;
      case 'slips':
        for (const [i, s] of [4, 2, 0].entries()) rope(s, 0.11 * i, 1 - i);
        this.say('hmm', MIX.voice, undefined, { ...w, delay: d + 0.36 });
        break;
      case 'tick':
        this.hullShot('tock', MIX.tock + lerp(0, 6, f), w, { i: (k % 2) + 2 * rng.int(2), rate: lerp(1, 1.12, f), dull: audio.depth > 0.5 ? 1150 : undefined, rank: 4, max: 3, vary: 0.2 });
        break;
      case 'rings':
        this.hullShot('reveille', MIX.reveille, w, { rate: 1, dull: audio.depth > 0.5 ? 1900 : undefined, rank: 7, max: 1 });
        this.shot('flop', MIX.flop, w, { i: 6, rate: 0.8, delay: d + 0.62, rank: 5, max: 3 });
        this.boing({ ...w, size: 1.6, delay: d + 0.64 });
        this.say('ay', MIX.voice, undefined, { ...w, delay: d + 0.7 });
        break;
      case 'express':
        for (const [i, s] of [11, 11, 14, 18].entries()) this.shot('ting', MIX.ting + 4 + (i === 3 ? 1.5 : 0), w, { rate: note(tuning, s) / 2093, delay: d + [0, 0.1, 0.2, 0.36][i]!, rank: 5, max: 5, vary: 0.1 });
        for (let i = 0; i < 4; i++) this.shot('coin', MIX.coin - i, w, { rate: note(tuning, 2 + 2 * i) / 293.66, delay: d + 0.4 + 0.06 * i, rank: 3, vary: 0.1, max: 8 });
        break;
    }
  }

  // Who helps, and who calls

  /**
   * The apprentice. `takes`: he takes the wheel, two strokes on his little bell and "hop!"; `learnt`: he has watched you, one stroke that climbs with his
   * `skill`, 0..1; `masters`: he can do all he can learn for now.
   */
  apprentice({ what = 'learnt', skill = 0.3, ...p }: { what?: 'takes' | 'learnt' | 'masters'; skill?: number } & Where = {}): void {
    const w = { level: 1, ...p }, { tuning } = this.audio, d = w.delay ?? 0, s = clamp(skill);
    const bell = (at: number, n: number, g = 0): void => void this.shot('ting', MIX.ting + 3 + g, { ...w, delay: d + at }, { rate: note(tuning, n) / 2093, rank: 4, max: 5, vary: 0.1 });
    if (what === 'learnt') {
      const n = 11 + Math.round(s * 7);
      bell(0, n);
      this.shot('tine', MIX.tine - 4, w, { rate: note(tuning, n - 7) / TINE_HZ, delay: d + 0.004, rank: 3, max: 12, vary: 0.1 });
      this.say('hmm', MIX.voice - 2, 'cocuk', { ...w, delay: d + 0.16 });
    } else if (what === 'takes') {
      for (const at of [0, 0.13]) bell(at, 14);
      this.shout({ ...w, call: 'hop', who: 2, delay: d + 0.3, gain: (w.gain ?? 0) - 2 });
    } else {
      for (const [k, n] of [11, 13, 14, 18].entries()) bell(0.095 * k, n, k === 3 ? 1.5 : -1.5);
      this.say('giggle', MIX.voice, 'cocuk', { ...w, delay: d + 0.42 });
    }
  }

  /** The tube: what one says into it goes up, bends and all, and the driver outside pulls away. `to` is the level it goes up to. About 1.2 s. */
  tube({ call = true, ...p }: { call?: boolean } & Where = {}): void {
    const w = { level: 1, ...p }, d = w.delay ?? 0;
    // Into the funnel, as from a tin.
    if (call) this.shot('shout', MIX.voice + 1, w, { i: 2, rate: 1.12, dull: 1500, rank: 5, max: 2 });
    this.shot('tube', MIX.tube, w, { delay: d + (call ? 0.2 : 0), rate: 1, rank: 5, max: 2, vary: 0.4 });
  }

  /** The doorbell on the wall in there: it gets tight outside. Ding-dong, and again at once if it is `urgent`. Heard wherever the ear is. */
  doorbell({ urgent = false, ...w }: { urgent?: boolean } & Where = {}): void {
    const { audio } = this, d = w.delay ?? 0, within = audio.depth > 0.5 ? { inside: true } : {};
    audio.duck('music', -5, d + 0.8);
    for (const [k, at] of (urgent ? [0, 0.26, 0.62, 0.88] : [0, 0.34]).entries()) {
      this.shot('dong', MIX.dong + (k % 2 ? -1 : 0), { ...w, ...within, x: 1500, delay: d + at }, { rate: note(audio.tuning, k % 2 ? 7 : 9) / DONG_HZ, rank: 6, max: 4, vary: 0.05 });
    }
  }

  /** Somebody in there would like a bus: knuckles on the inside of the glass, and small voices. `first`: the first time; a small horn answers. */
  calling({ first = false, ...p }: { first?: boolean } & Where = {}): void {
    const { audio } = this, { rng } = audio, level = p.level ?? 1, d = p.delay ?? 0;
    // They are behind the glass and not yet in their world: small, but near enough to be understood.
    const w: Where = { ...p, level: undefined, inside: true }, small = smallness(level) * 1.06;
    for (const at of first ? [0, 0.13, 0.26, 0.62, 0.75] : [0, 0.13, 0.26]) this.shot('tek', MIX.knock, { ...w, delay: d + at }, { rate: 1.5 * small * rng.range(0.97, 1.03), dull: 3000, rank: 4, max: 6, vary: 0.3 });
    const say = (what: 'eh' | 'hey', at: number, g: number): void => void this.shot(what, MIX.voice + g, { ...w, delay: d + at }, { rate: small * 1.12 * rng.range(0.96, 1.06), dull: 2600, rank: 4, max: 4 });
    say('hey', 0.4, 1);
    if (!first) return;
    say('eh', 0.95, -1);
    for (const [k, at] of [1.2, 1.36].entries()) this.shot('horn', MIX.toot + 2, { ...w, delay: d + at }, { i: k, rate: 1.9, dull: 2800, rank: 4, vary: 0.1 });
  }

  /** Ends what goes on by itself. */
  protected hush(fade: number): void {
    this.stopPassage(fade);
    this.walls?.stop(fade);
    this.walls = null;
  }

  private stopPassage(fade: number): void {
    this.passage?.stop(fade);
    this.passage = null;
  }
}
