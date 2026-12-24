import type { AudioEngine, Shot } from '../engine.ts';
import { ParcelSounds } from './act3.ts';
import type { Recipe, TakeName } from './bank.ts';
import * as city from './city.ts';
import { GIANTS, type GiantKind } from './city.ts';
import { spotOf, type Where } from './desk.ts';
import { clamp, dB, glide, lerp, num, smooth, VOICE_SR } from './dsp.ts';
import { Loop, type Layer, type Spot } from './loops.ts';
import { airflow, note } from './timing.ts';

export { GIANTS, type GiantKind } from './city.ts';

/** The notes that tuned takes are made at. */
const PULSE_HZ = 587.33, STOREY_HZ = 440, TINE_HZ = 1174.66;

/** The takes of Act IV, for the bank. */
export const CITY = {
  grind: { n: GIANTS.length, sr: VOICE_SR, loop: true, make: (r, i) => city.grind(r, i) },
  bite: { n: 2 * GIANTS.length, sr: VOICE_SR, make: (r, i) => city.bite(r, i) },
  cry: { n: GIANTS.length, sr: VOICE_SR, make: (r, i) => city.cry(r, i) },
  maw: { n: 3, sr: VOICE_SR, make: (r, i) => city.maw(r, i) },
  exhale: { n: 2, sr: VOICE_SR, make: (r, i) => city.exhale(r, i) },
  wedge: { n: 2, sr: VOICE_SR, make: (r, i) => city.wedge(r, i) },
  uncork: { n: 2, sr: VOICE_SR, make: (r, i) => city.uncork(r, i) },
  spit: { n: 2, sr: VOICE_SR, make: (r) => city.spit(r) },
  gate: { n: 2, sr: VOICE_SR, make: (r, i) => city.shutter(r, i) },
  tray: { n: 1, sr: VOICE_SR, loop: true, make: (r) => city.tray(r) },
  clinks: { n: 3, sr: VOICE_SR, make: (r, i) => city.clinks(r, i) },
  carpet: { n: 2, sr: VOICE_SR, make: (r, i) => city.carpet(r, i) },
  whisper: { n: 1, sr: VOICE_SR, loop: true, make: (r) => city.whisper(r) },
  shush: { n: 4, sr: VOICE_SR, make: (r, i) => city.shush(r, i) },
  horror: { n: 2, sr: VOICE_SR, make: (r, i) => city.horror(r, i) },
  yawn: { n: 2, sr: VOICE_SR, make: (r, i) => city.yawn(r, i) },
  lather: { n: 1, sr: VOICE_SR, loop: true, make: (r) => city.lather(r) },
  plop: { n: 3, sr: VOICE_SR, make: (r, i) => city.plop(r, i) },
  roar: { n: 1, sr: VOICE_SR, loop: true, make: (r) => city.roar(r) },
  terrace: { n: 2, sr: VOICE_SR, make: (r, i) => city.terrace(r, i) },
  clock: { n: 2, sr: VOICE_SR, make: (r, i) => city.clock(r, i) },
  steam: { n: 3, sr: VOICE_SR, make: (r, i) => city.steam(r, i) },
  crate: { n: 3, sr: VOICE_SR, make: (r, i) => city.crate(r, i) },
  stamp: { n: 5, sr: VOICE_SR, make: (r, i) => city.stamp(r, i) },
  paper: { n: 3, sr: VOICE_SR, make: (r, i) => city.paper(r, i) },
  turbine: { n: 1, sr: VOICE_SR, loop: true, make: (r) => city.turbine(r) },
  pulse: { n: 1, sr: VOICE_SR, make: (r) => city.pulse(r) },
  flaps: { n: 3, sr: VOICE_SR, make: (r, i) => city.flaps(r, i) },
  storey: { n: 2, sr: VOICE_SR, make: (r, i) => city.storey(r, i) },
  bellows: { n: 1, sr: VOICE_SR, make: (r) => city.bellows(r) },
  winch: { n: 1, sr: VOICE_SR, make: (r) => city.winch(r) },
  ball: { n: 2, sr: VOICE_SR, make: (r, i) => city.ball(r, i) },
  mill: { n: 1, sr: VOICE_SR, make: (r) => city.mill(r) },
  hawser: { n: 1, sr: VOICE_SR, make: (r) => city.hawser(r) },
  airbag: { n: 1, sr: VOICE_SR, make: (r) => city.airbag(r) },
  multitude: { n: 1, sr: VOICE_SR, loop: true, make: (r) => city.multitude(r) },
} as const satisfies Record<string, Recipe>;

/** Levels in dB, all in one place. Takes come equally loud. */
const MIX = {
  grind: -4, bite: 1.5, lip: -5, cry: -7, pop: -5, maw: 0.5, exhale: 5.5, wedge: -2, uncork: 0, boing: -7, spit: 1, gate: -4, coin: -7,
  tray: -9, clinks: -9, carpet: -4, slide: -8, thud: -2, ay: -7, whisper: -16, snore: -9, shush: -7, horror: 0, yawn: -9, lather: -10, plop: -5, drop: -15, roar: -12, terrace: -4,
  clock: -15, steam: -2, hiss: -14, crate: -5, stamp: -1, paper: -13, tine: -9, turbine: -20, pulse: -11, flaps: -10, storey: -3, bellows: -6, davul: -5, clap: -9,
  winch: -5, ball: 0, mill: -5, hawser: -4, airbag: 0, brass: -8, bell: -12, creak: -9, step: -11,
} as const;

/** The door is on this side unless one is told. */
const DOOR_X = 1100;
const kindOf = (k: GiantKind): number => Math.max(0, GIANTS.indexOf(k));

export interface GiantParams {
  /** 0..1, how hard the hand pushes now. */
  force: number;
  /** 0..1, strain of the bus. */
  strain?: number;
  /** `city.giant.door` 0..1: the more of it is in, the tighter it sounds, until the thickest part is through. */
  door?: number;
  x?: number;
}

/** A building in a door: what it is made of rubs along the frame, with the rubber of the bus under it. */
export class Giant extends Loop {
  private readonly stone: Layer;
  private readonly rubber: Layer;
  private readonly lid: BiquadFilterNode;
  private p: GiantParams;

  constructor(audio: AudioEngine, kind: GiantKind, p: GiantParams, spot: Spot) {
    super(audio, 'effects', spot);
    this.p = { ...p };
    this.lid = this.own(new BiquadFilterNode(this.ctx, { type: 'lowpass', frequency: 1800, Q: 1 }));
    this.lid.connect(this.level);
    this.stone = this.layer('grind', this.lid, 1, 0.8, kindOf(kind));
    this.rubber = this.layer('gritty', this.lid, 0, 0.5);
    this.turn(0.001);
    this.level.gain.setValueAtTime(0, audio.now);
    this.level.gain.linearRampToValueAtTime(this.loud(), audio.now + 0.02);
  }

  set(p: Partial<GiantParams>): void {
    if (this.dead) return;
    Object.assign(this.p, p);
    this.turn(0.04);
    this.to(this.level.gain, this.loud(), 0.04);
  }

  /** `gone`: some of it went in. Otherwise it leans back. */
  release(gone = true): void {
    if (this.dead) return;
    for (const l of [this.stone, this.rubber]) this.to(l.src.playbackRate, l === this.stone ? (gone ? 1.5 : 0.55) : gone ? 1 : 0.35, 0.04);
    this.stop(gone ? 0.09 : 0.25);
  }

  private loud(): number {
    return dB(MIX.grind + lerp(-10, 2, clamp(this.p.force) ** 0.7));
  }
  private turn(tau: number): void {
    const { force, strain = 0, door = 0, x } = this.p, f = clamp(force), waist = Math.exp(-(((clamp(door) - 0.5) / 0.18) ** 2)), tight = clamp(0.45 * f + 0.3 * clamp(strain) + 0.25 * waist);
    this.to(this.stone.src.playbackRate, lerp(0.72, 1.28, tight), tau);
    this.to(this.rubber.src.playbackRate, lerp(0.36, 0.85, tight), tau);
    this.to(this.rubber.amp.gain, 0.34 * smooth(0.2, 0.9, tight), tau);
    this.to(this.lid.frequency, lerp(900, 4600, tight), tau);
    this.at(x);
  }
}

/** What `rule` listens to: `game.city.rule` as it is, and whose rule it is. What is left out is not there. */
export interface RuleSound {
  /** Whose rule: the `kind` of the district. */
  kind: GiantKind;
  /** The hand has hold of the giant. Soap only squeaks in a hand, and a wave rides under one. Default true. */
  held?: boolean;
  /** Where the door is. */
  x?: number;
  lean?: number;
  sway?: number;
  carpet?: number;
  laps?: number;
  wave?: number;
  noise?: number;
  awake?: number;
  band?: number;
  dry?: number;
  sticks?: boolean;
  /** 0..1, and bars until it blows. */
  stack?: number;
  whistle?: number;
  stamps?: number;
  ink?: boolean;
  /** Hours, 0..12. */
  lag?: number;
  floors?: number;
  loose?: boolean;
}

/**
 * The rule of a district as something one can hear all the time: one loop or two, and what falls on a beat. The beats come from `audio.breath`, so the
 * core sets the tempo; each is given to the sound card a few hundredths ahead and is there to the millisecond.
 */
class Rule extends Loop {
  private readonly main: Layer | null = null;
  private readonly second: Layer | null = null;
  private readonly tone: BiquadFilterNode;
  private p: RuleSound;
  private was: RuleSound;
  /** Audio time at which each beat was last planned. */
  private readonly planned = new Map<string, number>();
  private lastNow: number;
  private speed = 0;
  private hushed = -1;
  private readonly offUpdate: () => void;

  constructor(audio: AudioEngine, p: RuleSound, spot: Spot, private readonly desk: Hatch) {
    super(audio, 'effects', spot);
    this.p = this.was = p;
    this.lastNow = audio.now;
    this.tone = this.own(new BiquadFilterNode(this.ctx, { type: 'lowpass', frequency: 5000, Q: 0 }));
    this.tone.connect(this.level);
    const loop = ({ ferry: 'tray', market: 'cloth', campus: 'whisper', hamam: 'lather', stadium: 'roar', factory: 'air', airliner: 'turbine' } as const)[p.kind as 'ferry'] as 'tray' | undefined;
    if (loop) this.main = this.layer(loop, this.tone, 0, 1);
    if (p.kind === 'ferry') this.second = this.layer('slosh', this.tone, 0, 0.55);
    this.to(this.level.gain, 1, 0.1);
    this.offUpdate = audio.onUpdate(() => this.live());
  }

  get kind(): GiantKind {
    return this.p.kind;
  }
  set(p: RuleSound): void {
    this.p = p;
  }
  override stop(fade?: number): void {
    if (!this.dead) this.offUpdate();
    super.stop(fade);
  }

  /** Seconds from now to `phase` of the bar, once per bar and a little ahead of it; else null. */
  private due(key: string, phase: number): number | null {
    const { audio } = this, at = audio.nextPhase(((phase % 1) + 1) % 1), d = at - audio.now;
    if (!(d < 0.05) || at - (this.planned.get(key) ?? -1) < 0.4 * audio.breath.period) return null;
    this.planned.set(key, at);
    return Math.max(0, d);
  }

  private loops(layer: Layer | null, db: number, rate: number, tau = 0.06): void {
    if (!layer) return;
    this.to(layer.amp.gain, db <= -60 ? 0 : dB(db), tau);
    this.to(layer.src.playbackRate, rate, tau);
  }

  private live(): void {
    const { audio, p, was, desk } = this, { tuning, breath, rng } = audio, door = p.x ?? DOOR_X, x = door, dt = Math.max(1e-3, audio.now - this.lastNow), flow = airflow(breath);
    this.lastNow = audio.now;
    this.was = { ...p };
    switch (p.kind) {
      case 'ferry': {
        // Everything that is loose on the deck rolls to the side they lean to: there is the door, and there it rings higher.
        const lean = num(p.lean), v = Math.abs(lean - num(was.lean)) / dt, far = 1920 - door;
        this.speed += (v - this.speed) * (1 - Math.exp(-dt / 0.09));
        const quick = clamp(this.speed / 1.6);
        this.loops(this.main, quick < 0.02 ? -60 : MIX.tray + 8 * Math.log2(0.12 + quick) + 4, lerp(0.86, 1.24, (lean + 1) / 2) * lerp(0.9, 1.1, quick));
        this.loops(this.second, MIX.tray - 6 + 10 * Math.log10(0.05 + quick), lerp(0.45, 0.65, quick));
        this.at(lerp(far, door, (clamp(lean, -1, 1) + 1) / 2));
        // Just before the end of the roll they are all there.
        const side = lean > 0 ? 1 : -1;
        if (Math.abs(lean) > 0.24 && this.speed > 0.05 && v < 0.35 * this.speed + 0.12 && audio.now - (this.planned.get(`side${side}`) ?? -9) > 0.7 * breath.period) {
          this.planned.set(`side${side}`, audio.now);
          desk.shot('clinks', MIX.clinks + lerp(-5, 2, Math.abs(lean)), { x: side > 0 ? door : far }, { rate: side > 0 ? 1.16 : 0.82, rank: 3, max: 2, vary: 0.4 });
        }
        break;
      }
      case 'market': {
        // The carpet runs out: a rush that sinks for as long as it will still carry somebody.
        const c = num(p.carpet);
        this.loops(this.main, c > 0 ? MIX.carpet - 6 + 5 * (c - 1) : c < 0 ? MIX.carpet - 10 : -60, c > 0 ? glide(0.8, 1.9, c) : 0.6, 0.025);
        this.to(this.tone.frequency, c > 0 ? glide(700, 4200, c) : 800, 0.03);
        this.at(x);
        break;
      }
      case 'campus': {
        const awake = num(p.awake) > 0, noise = clamp(num(p.noise));
        this.loops(this.main, awake ? -60 : MIX.whisper + lerp(0, 11, noise), lerp(0.9, 1.15, noise), 0.15);
        this.to(this.tone.frequency, lerp(2600, 5000, noise), 0.1);
        // They sleep by the breath of the bus: in through the nose, and out through everything.
        const out = this.due('snore', breath.exhale);
        if (out !== null && !awake) desk.shot('snore', MIX.snore - 6 * noise, { x: x + rng.range(-300, 300), delay: out }, { rate: lerp(0.8, 1, noise), dull: 1800, rank: 2, max: 2 });
        // Nobody wants to be the one: the band goes on tiptoe.
        if (!awake && audio.now >= this.hushed) audio.duck('music', -5, 0.5), (this.hushed = audio.now + 0.3);
        break;
      }
      case 'hamam': {
        // It squeaks because it slips; higher and tighter the drier they are. When it holds it is suddenly quiet.
        const dry = clamp(num(p.dry)), slips = p.held !== false && !p.sticks;
        this.loops(this.main, slips ? MIX.lather + lerp(-4, 2, dry) : -60, glide(0.62, 1.75, dry), slips ? 0.05 : 0.012);
        this.at(x);
        if (p.sticks && !was.sticks && p.held !== false) desk.shot('plop', MIX.plop, { x }, { i: 2, rank: 5, max: 2, vary: 0.2 });
        const drop = this.due('drop', rng.chance(0.6) ? 1 / 9 : 3 / 9);
        if (drop !== null) desk.shot('plop', MIX.drop, { x: rng.range(300, 1600), delay: drop }, { i: 1, rate: rng.range(0.8, 1.3), rank: 0, max: 2 });
        break;
      }
      case 'stadium': {
        // It goes round once a bar: loud and bright at the door, dull on the far side. With each lap a step higher, and more of them.
        const laps = clamp(num(p.laps), 0, 4), at = num(p.wave), near = 0.5 + 0.5 * Math.cos(2 * Math.PI * at);
        this.loops(this.main, MIX.roar + lerp(-3, 9, laps / 4) + lerp(-9, 0, near), 2 ** ((2 * laps + 1.5 * near - 1) / 12) * 0.92, 0.06);
        this.to(this.tone.frequency, glide(520, lerp(2200, 5200, laps / 4), near), 0.05);
        this.at(lerp(960, x, 0.6) + 760 * Math.sin(2 * Math.PI * at));
        break;
      }
      case 'factory': {
        // The clock over the gate: tick on the beats, and in the last bar on every one of the nine. Steam comes up with it.
        const left = num(p.whistle, 3), last = left <= 1, full = clamp(num(p.stack));
        for (let k = 0; k < 9; k++) {
          const strong = k === 0 || k === 2 || k === 4 || k === 6;
          if (!strong && !last) continue;
          const d = this.due(`tick${k}`, k / 9);
          if (d !== null) desk.shot('clock', MIX.clock + (strong ? 0 : -4) + (last ? 5 : 0), { x: 700, delay: d }, { i: k === 0 || k === 4 || k === 8 ? 0 : 1, rate: last ? 1.12 : 1, rank: 2, max: 4, vary: 0.05 });
        }
        this.loops(this.main, last ? MIX.hiss + lerp(-12, 3, 1 - clamp(left)) + 3 * full : -60, lerp(1.1, 1.9, 1 - clamp(left)), 0.08);
        this.at(700);
        break;
      }
      case 'ministry': {
        // Somebody taps along with a pencil where the stamps belong; and if there is ink they are ready for the long one.
        for (const k of [0, 2, 4]) {
          const d = this.due(`desk${k}`, k / 9);
          if (d !== null) desk.shot('clock', MIX.clock + 4, { x: x - 200, delay: d }, { i: 0, rate: 1.7, rank: 1, max: 4, vary: 0.05 });
        }
        break;
      }
      case 'airliner': {
        // Our clock and theirs. An hour is a semitone and a twenty-fourth of a bar: at last they are one note, at one moment.
        const lag = clamp(num(p.lag), 0, 12), ours = this.due('ours', breath.exhale), theirs = this.due('theirs', breath.exhale - lag / 24), home = 7;
        if (ours !== null) desk.shot('pulse', MIX.pulse, { x: x - 420, delay: ours }, { rate: note(tuning, home) / PULSE_HZ, rank: 3, max: 4, vary: 0 });
        if (theirs !== null) {
          desk.shot('pulse', MIX.pulse + 3, { x: x + 420, delay: theirs }, { rate: (note(tuning, home) / PULSE_HZ) * 2 ** (-lag / 12), rank: 3, max: 4, vary: 0 });
          if (lag < 0.05) desk.shot('tine', MIX.tine - 3, { x, delay: theirs }, { rate: note(tuning, home + 4) / TINE_HZ, rank: 2, max: 4, vary: 0 });
        }
        this.loops(this.main, MIX.turbine + 3 * Math.max(0, -flow), glide(0.7, 1, 1 - lag / 12), 0.2);
        this.at(x + 300);
        break;
      }
      case 'tower': {
        // There is something to get hold of again: a small tick, a note above the last floor.
        if (p.loose && !was.loose) desk.shot('clock', MIX.clock + 5, { x }, { i: 0, rate: note(tuning, num(p.floors)) / 293.66, rank: 3, max: 2, vary: 0 });
        break;
      }
      default: // The band is the rule of the wedding.
    }
  }
}

/** All that a rule needs of the desk. */
interface Hatch {
  shot(take: TakeName, gain: number, w: Where, more?: Partial<Shot>): unknown;
}

/** Everything a `gesture` of the core can be. */
export const GESTURES = [
  'sways', 'rolls', 'laid', 'glides', 'rug', 'lap', 'crest', 'breaks', 'stirs', 'wakes', 'dozes', 'faster', 'stumbles', 'held', 'slipped', 'stacks', 'crowded', 'whistle', 'unstamped', 'clerk',
  'nearer', 'later', 'folds', 'puffs', 'springs', 'opens', 'lifts', 'knocks', 'winds', 'slides', 'tows', 'pops',
] as const;
export type GestureSound = (typeof GESTURES)[number];

/** What Act IV adds to `Sfx`. Every giant has its own voice and is as soft as a sofa. */
export class CitySounds extends ParcelSounds {
  private readonly giants = new Set<Giant>();
  private ruling: Rule | null = null;
  private cried = -99;
  private wait = 3;

  // The shove

  /**
   * A giant under the hand, instead of `squeeze`: from press to release. `set({force, strain, door})` every frame, `release(true)` when some of it went in,
   * `release(false)` when it did not. Null without sound.
   */
  giant({ kind = 'ferry', ...p }: { kind?: GiantKind } & GiantParams & Where): Giant | null {
    const { audio } = this;
    if (!audio.on) return null;
    for (const g of this.giants) if (g.dead) this.giants.delete(g);
    if (this.giants.size >= 2) [...this.giants][0]!.release(false);
    this.shot('grab', MIX.step + 4, p, { rate: 0.62, rank: 5 });
    const g = new Giant(audio, kind, p, spotOf(p));
    this.giants.add(g);
    return g;
  }

  /**
   * Some of it is in: `shoved` in Act IV, instead of `pop`. `part` 0..1: how large the bite was (`gain` / 10 is good), `grade` and `streak` as for `pop`. Now
   * and then the giant has something to say; `cry` true or false decides it yourself. `light`: by itself, or by a helper.
   */
  bite({ kind = 'ferry', part = 0.4, grade = 'good', streak = 1, cry, light = false, ...w }: { kind?: GiantKind; part?: number; grade?: 'dull' | 'good' | 'perfect'; streak?: number; cry?: boolean; light?: boolean } & Where = {}): void {
    const { audio } = this, k = kindOf(kind), s = clamp(part), d = w.delay ?? 0;
    this.shot('bite', MIX.bite + lerp(-5, 1, s) + (light ? -8 : grade === 'dull' ? -2.5 : 0), w, { i: 2 * k + audio.rng.int(2), rate: lerp(1.18, 0.9, s) * (grade === 'dull' ? 0.92 : 1), rank: light ? 2 : 6, max: 3, vary: 0.6 });
    if (light) return;
    // The door says what it has always said, from under a building.
    if (grade === 'perfect') this.shot('popPerfect', MIX.pop - 0.3 * Math.min(8, streak), w, { rate: note(audio.tuning, 9 + clamp(Math.floor(num(streak, 1)) - 1, 0, 8)) / 806, rank: 5, vary: 0.15 });
    else if (grade === 'good') this.shot('popGood', MIX.pop - 3, w, { rate: 0.7, rank: 4 });
    if (s > 0.55) this.shot('squelch', MIX.lip, { ...w, delay: d + 0.12 }, { rate: 0.55, rank: 2, max: 9 });
    if (!audio.on || !(cry ?? (audio.now - this.cried > this.wait && s > 0.15))) return;
    [this.cried, this.wait] = [audio.now, audio.rng.range(5, 11)];
    this.shot('cry', MIX.cry, { ...w, delay: d + 0.16 }, { i: k, rate: audio.rng.range(0.94, 1.05), rank: 3, max: 2, vary: 0.5 });
  }

  /** It did not go in and leans back: `bounced`. */
  rebound({ kind = 'ferry', force = 0.6, ...w }: { kind?: GiantKind; force?: number } & Where = {}): void {
    const f = clamp(force), d = w.delay ?? 0;
    this.shot('bite', MIX.bite - 7 + 3 * f, w, { i: 2 * kindOf(kind) + 1, rate: 0.78, dull: 900, rank: 5, max: 3 });
    this.shot('boing', MIX.boing + lerp(-6, 0, f), { ...w, delay: d + 0.05 }, { rate: 0.6, rank: 4, max: 2 });
  }

  /** It is stuck in the door, at its thickest: half of it is in and nothing moves. `free`: a cork the size of a building. */
  wedged({ free = false, ...w }: { free?: boolean } & Where = {}): void {
    this.shot(free ? 'uncork' : 'wedge', free ? MIX.uncork : MIX.wedge, w, { rank: 5, max: 2, vary: 0.5 });
  }

  /** The last of it is in: `swallowed`. `size` 0..1, `coins`: the bonus is paid at once. Then comes `packed`, by itself after 0.35 s in the core. */
  swallowed({ size = 0.6, coins = true, ...w }: { size?: number; coins?: boolean } & Where = {}): void {
    const s = clamp(size), { tuning } = this.audio, d = w.delay ?? 0;
    this.audio.duck('music', -5, d + 0.9);
    this.shot('maw', MIX.maw + lerp(-3, 1, s), w, { rate: lerp(1.12, 0.9, s), rank: 7, max: 2, vary: 0.4 });
    if (coins) for (let k = 0; k < 9; k++) this.shot('coin', MIX.coin - 0.4 * k, { ...w, delay: d + 0.1 + 0.055 * k }, { rate: note(tuning, [0, 2, 4, 7, 9, 11, 14, 11, 14][k]!) / 293.66, rank: 3, vary: 0.1, max: 10 });
  }

  /** Folded, tied, on the shelf: `packed`. The biggest sigh of the game: everybody and the bus. `size` 0..1 as in the event. About 3.5 s; the rest makes way for it. */
  packed({ size = 0.6, ...w }: { size?: number } & Where = {}): void {
    const s = clamp(size), { audio } = this, d = w.delay ?? 0;
    this.fold({ ...w, level: 0, size: 1, tight: s, streak: 0, gain: (w.gain ?? 0) - 3 });
    audio.duck('music', -7, d + 1.6);
    audio.duck('crowd', -9, d + 2.2);
    this.shot('exhale', MIX.exhale + lerp(-4, 0, s), { ...w, delay: d + 0.12 }, { i: s > 0.5 ? 1 : 0, rate: lerp(1.08, 0.94, s), rank: 8, max: 1, vary: 0.3 });
  }

  /** The apprentices are stuck: `jam`. A clonk, elastic that is at its end, and three strokes on the bell on the wall. `free`: `unjammed`, and it all goes at once. */
  jam({ free = false, ...w }: { free?: boolean } & Where = {}): void {
    const d = w.delay ?? 0;
    if (free) {
      this.wedged({ ...w, free: true });
      this.shot('swash', MIX.maw - 4, { ...w, delay: d + 0.12 }, { rate: 0.8, rank: 4, max: 2 });
      this.shot('hey', MIX.cry, { ...w, delay: d + 0.3 }, { i: 1, rank: 4 });
      return;
    }
    this.shot('clank', MIX.step + 5, w, { rate: 0.7, rank: 5 });
    this.wedged({ ...w, delay: d + 0.06, gain: (w.gain ?? 0) - 2 });
    this.doorbell({ ...w, delay: d + 0.75, urgent: true });
    this.shout({ ...w, call: 'full', who: 2, delay: d + 1.95, gain: (w.gain ?? 0) - 2 });
  }

  // The street

  /**
   * After a burst of the bus in Act IV: `spatOut`. Call it with `burst`, not instead of it: a whole district comes out behind the bang, with everything it has, and
   * says so in its own voice. `size` 0..1. `back`: `walkedBack`; they have thought about it.
   */
  spat({ kind = 'market', size = 0.7, back = false, ...w }: { kind?: GiantKind; size?: number; back?: boolean } & Where = {}): void {
    const { rng } = this.audio, d = w.delay ?? 0, x = w.x ?? DOOR_X, s = clamp(size), k = kindOf(kind);
    if (back) {
      for (let j = 0; j < 14; j++) this.shot('step', MIX.step + rng.range(-3, 1), { ...w, x: lerp(x + 700, x, j / 13), delay: d + 0.09 * j * rng.range(0.85, 1.15) }, { rate: rng.range(0.6, 0.95), rank: 1, max: 14 });
      this.shot('bite', MIX.bite - 9, { ...w, delay: d + 1.3 }, { i: 2 * k, rate: 1.05, rank: 3 });
      return void this.say('hmm', MIX.ay, undefined, { ...w, delay: d + 0.5 });
    }
    this.shot('spit', MIX.spit + lerp(-4, 0, s), { ...w, delay: d + 0.1 }, { rate: lerp(1.1, 0.85, s), rank: 8, max: 2 });
    for (let j = 0; j < 5; j++) this.shot('bite', MIX.bite - 5 - j, { ...w, x: clamp(x + rng.range(-700, 700), 60, 1860), delay: d + 0.62 + 0.17 * j * rng.range(0.85, 1.15) }, { i: 2 * k + (j % 2), rate: rng.range(0.95, 1.25), rank: 5, max: 6 });
    this.shot('cry', MIX.cry + 3, { ...w, delay: d + 1.5 }, { i: k, rank: 5, max: 2 });
    this.shot('landing', MIX.step + 5, { ...w, delay: d + 1.75 }, { rate: 0.7, rank: 3 });
  }

  /** A district: `opens` as one comes in (event `district`), in its own voice; `emptied`: the last one has left; the shutters go down and somebody's cat is not amused. */
  district({ what = 'opens', kind = 'ferry', ...w }: { what?: 'opens' | 'emptied'; kind?: GiantKind } & Where = {}): void {
    const d = w.delay ?? 0;
    if (what === 'opens') {
      this.shot('gate', MIX.gate - 5, w, { i: 0, rate: 1.35, rank: 3, max: 1 });
      return void this.shot('cry', MIX.cry + 4, { ...w, delay: d + 0.55 }, { i: kindOf(kind), rank: 5, max: 2, vary: 0.3 });
    }
    this.shot('gate', MIX.gate, w, { i: 1, rank: 5, max: 1, vary: 0.2 });
    this.shot('meow', MIX.cry - 4, { ...w, delay: d + 2.1 }, { i: 1, rank: 2 });
  }

  // The rules

  /**
   * The rule of the district, as long as its giant is at the door: call it every frame with `{kind, held, x, ...game.city.rule}`; `off` ends it, and so does another kind.
   * The guest's rule needs none of its own. What happens once is `gesture`.
   */
  rule({ off = false, ...p }: RuleSound & { off?: boolean } & Where): void {
    if (this.ruling?.dead) this.ruling = null;
    if (off || (this.ruling && this.ruling.kind !== p.kind)) {
      this.ruling?.stop(0.25);
      this.ruling = null;
    }
    if (off || !this.audio.on) return;
    if (this.ruling) this.ruling.set(p);
    else this.ruling = new Rule(this.audio, p, spotOf(p), { shot: (...a) => this.shot(...a) });
  }

  /** The event `gesture`, as it is: `what` and `n`. */
  gesture({ what, n: told = 0, ...w }: { what: GestureSound; n?: number } & Where): void {
    const { audio } = this, { tuning, rng } = audio, n = num(told), u = clamp(n), d = w.delay ?? 0, x = w.x ?? DOOR_X;
    const tine = (k: number, at = 0, g = 0): void => void this.shot('tine', MIX.tine + g, { ...w, delay: d + at }, { rate: note(tuning, k) / TINE_HZ, rank: 4, max: 8, vary: 0.1 });
    const boing = (rate: number, at = 0, g = 0): void => void this.shot('boing', MIX.boing + g, { ...w, delay: d + at }, { rate, rank: 4, max: 4 });
    switch (what) {
      // Pier
      case 'sways':
        this.shot('swash', MIX.clinks + 3 * u, w, { rate: lerp(1.05, 0.75, u), rank: 3, max: 2 });
        return tine(7 + 2 * Math.round(3 * u));
      case 'rolls':
        this.shot('swash', MIX.clinks + 5, { ...w, x: 1920 - x }, { rate: 0.62, rank: 4, max: 2 });
        for (let k = 0; k < 3; k++) this.shot('clinks', MIX.clinks + 4 - 2 * k, { ...w, x: lerp(x, 1920 - x, k / 2), delay: d + 0.14 * k }, { rate: 1.1 - 0.15 * k, rank: 4, max: 4 });
        return void this.shot('hey', MIX.ay - 3, { ...w, delay: d + 0.2 }, { i: 0, rate: 0.92 });
      // Bazaar
      case 'laid':
        return void this.shot('carpet', MIX.carpet, w, { i: 0, rank: 5, max: 2, vary: 0.4 });
      case 'glides':
        this.shot('slide', MIX.slide, w, { i: 0, rate: 1.25, cut: 0.55, rank: 5, max: 1 });
        for (const k of [0, 1, 2]) tine(7 + 2 * k, 0.07 * k);
        return;
      case 'rug':
        this.shot('carpet', MIX.carpet + 1, w, { i: 1, rank: 5, max: 2, vary: 0.4 });
        this.shot('thud', MIX.thud, { ...w, delay: d + 0.34 }, { rate: 0.8, rank: 5 });
        return this.say('ay', MIX.ay, undefined, { ...w, delay: d + 0.42 });
      // Stadium. Each lap is two notes higher than the last one.
      case 'lap':
        this.shot('terrace', MIX.terrace - 5 + 1.4 * n, w, { i: 0, rate: 0.9 * 2 ** ((2 * clamp(n, 0, 4)) / 12), cut: 0.8, rank: 5, max: 2, vary: 0 });
        return tine(5 + 2 * clamp(n, 0, 4), 0, 1);
      case 'crest':
        this.shot('terrace', MIX.terrace + 1 + 0.6 * n, w, { i: 0, rate: 1.12, rank: 6, max: 2 });
        for (const [k, m] of [0, 2, 4, 7].entries()) this.shot('brassLong', MIX.brass, { ...w, delay: d + 0.012 * k }, { rate: note(tuning, m) / 293.66, cut: 0.7, rank: 5, vary: 0.2, max: 10 });
        return void this.shot('swash', MIX.carpet, w, { rate: 0.7, rank: 3 });
      case 'breaks':
        return void this.shot('terrace', MIX.terrace, w, { i: 1, rate: 0.95, rank: 5, max: 2 });
      // Campus
      case 'stirs':
        this.shot('shush', MIX.shush + lerp(-7, 1, u), w, { i: u > 0.55 ? 1 + 2 * rng.int(2) : 2 * rng.int(2), rank: 4, max: 3 });
        if (u > 0.3) this.shot('creak', MIX.creak - 4, { ...w, delay: d + 0.1 }, { i: 1, rate: 1.3, rank: 2, max: 2 });
        return;
      case 'wakes':
        audio.duck('music', -10, d + 1.2);
        this.shot('horror', MIX.horror, w, { rank: 7, max: 1 });
        this.shot('bell', MIX.bell, { ...w, delay: d + 0.45 }, { rank: 5, max: 1, vary: 0 });
        for (let k = 0; k < 3; k++) this.shot('shush', MIX.shush - k, { ...w, x: rng.range(300, 1600), delay: d + 1.15 + 0.33 * k }, { i: k === 1 ? 1 : 2, rank: 4, max: 4 });
        return;
      case 'dozes':
        return void this.shot('yawn', MIX.yawn, w, { rank: 3, max: 1 });
      // Wedding Street
      case 'faster':
        for (const [k, at] of [0, 0.09].entries()) this.shot(k ? 'tek' : 'dum', MIX.davul - (k ? 5 : 0), { ...w, delay: d + at }, { rate: lerp(0.95, 1.3, u), rank: 3, max: 4 });
        return tine(7 + Math.round(7 * u));
      case 'stumbles':
        audio.duck('music', -9, d + 0.7);
        for (const [k, m] of [2, 1, 0, -3].entries()) this.shot('brassShort', MIX.brass, { ...w, delay: d + 0.13 * k * (1 + 0.18 * k) }, { rate: (note(tuning, m) / 293.66) * 0.97, rank: 5, max: 6, vary: 0.8 });
        this.shot('clinks', MIX.clinks + 6, { ...w, delay: d + 0.72 }, { i: 2, rate: 0.9, rank: 4 });
        return void this.shot('terrace', MIX.terrace - 7, { ...w, delay: d + 0.75 }, { i: 1, rate: 1.15, rank: 3, max: 1 });
      // Bathhouse
      case 'held':
        this.shot('plop', MIX.plop + 2, w, { i: 2, rate: 0.75, rank: 5, max: 3 });
        return tine(9, 0.05);
      case 'slipped':
        return void this.shot('plop', MIX.plop + 1, w, { i: 0, rate: lerp(1.1, 0.9, u), rank: 5, max: 3 });
      // Factory: higher and higher
      case 'stacks':
        this.shot('crate', MIX.crate, w, { rate: lerp(0.85, 1.3, u), rank: 4, max: 4 });
        return tine(3 + Math.round(8 * u), 0.01, -4);
      case 'crowded':
        this.shot('crate', MIX.crate + 1, w, { rate: 0.75, rank: 4, max: 4 });
        return this.say('no', MIX.ay, undefined, { ...w, delay: d + 0.08 });
      case 'whistle': {
        const i = n <= 0 ? 0 : n < 0.5 ? 1 : 2;
        if (i) audio.duck('music', -4, 0.7);
        this.shot('steam', MIX.steam + [-7, -2.5, 0][i]!, { ...w, x: 700 }, { i, rate: 1, rank: 6, max: 2, vary: 0.1 });
        // As many as there were loads.
        for (let k = 0; k < Math.round(9 * u); k++) this.shot('bite', MIX.bite - 7, { ...w, delay: d + 0.1 + 0.055 * k }, { i: 2 * kindOf('factory') + (k % 2), rate: 1.3 - 0.05 * k, rank: 4, max: 9, cut: 0.3 });
        return;
      }
      // Ministry
      case 'unstamped':
        for (const at of [0, 0.16]) this.shot('stamp', MIX.stamp - 7, { ...w, delay: d + at }, { i: 3, rate: at ? 0.8 : 1, rank: 4, max: 4 });
        return this.say('no', MIX.ay, 'dede', { ...w, delay: d + 0.3 });
      case 'clerk':
        this.shot('stamp', MIX.stamp - 7, w, { i: rng.int(3), rate: 1.25, rank: 3, max: 4 });
        return void this.shot('paper', MIX.paper + 2, { ...w, delay: d + 0.1 }, { rank: 1, max: 3 });
      // Airport: an hour is a semitone
      case 'nearer':
        this.shot('flaps', MIX.flaps, w, { rank: 3, max: 2 });
        return void this.shot('tine', MIX.tine + (n < 0.05 ? 3 : 0), { ...w, delay: d + 0.12 }, { rate: (note(tuning, 14) / TINE_HZ) * 2 ** (-clamp(n, 0, 12) / 12), rank: 4, max: 4, vary: 0 });
      case 'later':
        this.shot('flaps', MIX.flaps + 1, w, { i: 2, rate: 0.85, rank: 3, max: 2 });
        return void this.shot('yawn', MIX.yawn, { ...w, delay: d + 0.3 }, { rank: 2, max: 1 });
      // High-Rise: an accordion, a note for each floor
      case 'folds':
        return void this.shot('storey', MIX.storey, w, { rate: note(tuning, clamp(Math.round(n), 1, 8) - 1) / STOREY_HZ, rank: 5, max: 4, vary: 0 });
      case 'puffs':
        return void this.shot('bellows', MIX.bellows, w, { rank: 4, max: 2 });
      case 'springs':
        for (let k = 0; k < 7; k++) this.shot('storey', MIX.storey - 3, { ...w, delay: d + 0.07 * k }, { rate: note(tuning, k) / STOREY_HZ, cut: 0.16, rank: 5, max: 8, vary: 0 });
        for (const [k, r] of [0.55, 0.75, 1].entries()) boing(r, 0.1 + 0.16 * k, 3 - k);
        return void this.shot('hey', MIX.ay, { ...w, delay: d + 0.65 }, { i: 1, rate: 1.05, rank: 3 });
      case 'opens':
        this.shot('storey', MIX.storey - 8, w, { rate: note(tuning, -3) / STOREY_HZ, rank: 3, max: 4, vary: 0 });
        return boing(0.8, 0.06, -4);
      // What the garage has for it
      case 'lifts':
        return void this.shot('winch', MIX.winch, w, { rank: 4, max: 1 });
      case 'knocks':
        return void this.shot('ball', MIX.ball, w, { rank: 5, max: 2 });
      case 'winds':
        return void this.shot('mill', MIX.mill, w, { rank: 2, max: 1 });
      case 'slides':
        return void this.shot('plop', MIX.plop, w, { i: 0, rate: 0.62, rank: 4, max: 3 });
      case 'tows':
        return void this.shot('hawser', MIX.hawser, w, { rank: 4, max: 1 });
      case 'pops':
        return void this.shot('airbag', MIX.airbag, w, { rank: 7, max: 1 });
    }
  }

  /**
   * The Ministry: one stroke of the stamp, `stamped` in the core, or a dry one. `on`: it fell on one of the short beats and counts twice; `n`: how many are ready now, each a note
   * higher. `dry`: no ink left, or the stamp was refused.
   */
  stamp({ on = true, n = 1, dry = false, ...w }: { on?: boolean; n?: number; dry?: boolean } & Where = {}): void {
    const d = w.delay ?? 0, { rng, tuning } = this.audio;
    if (dry) return void this.shot('stamp', MIX.stamp - 4, w, { i: 3 + rng.int(2), rank: 5, max: 4 });
    this.shot('stamp', MIX.stamp + (on ? 0 : -6), w, { i: rng.int(3), rate: on ? 0.94 : 1.22, rank: 5, max: 4, vary: 0.4 });
    this.shot('paper', MIX.paper, { ...w, delay: d + 0.16 }, { rank: 1, max: 3 });
    if (!on) return;
    this.shot('stamp', MIX.stamp - 5, { ...w, delay: d + 0.075 }, { i: rng.int(3), rate: 1.12, rank: 4, max: 4 });
    this.shot('tine', MIX.tine, { ...w, delay: d + 0.01 }, { rate: note(tuning, 4 + clamp(Math.round(num(n)), 0, 9)) / TINE_HZ, rank: 4, max: 8, vary: 0.1 });
  }

  protected override hush(fade: number): void {
    super.hush(fade);
    this.ruling?.stop(fade);
    this.ruling = null;
  }

  protected override letGo(): void {
    super.letGo();
    for (const g of this.giants) g.release(false);
    this.giants.clear();
  }
}
