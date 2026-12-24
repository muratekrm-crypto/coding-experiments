import type { AudioEngine, Voice } from '../engine.ts';
import { PaperSounds } from './paper.ts';
import { spotOf, type Where } from './desk.ts';
import { clamp, lerp } from './dsp.ts';
import { Crowd, Kettle, Motor, Squeeze, Tremble, Wail, type CrowdParams, type Loop, type MotorParams, type SqueezeParams, type StrainParams } from './loops.ts';
import { note } from './timing.ts';
import { smallness } from '../depth.ts';
import type { SpeakerId } from './voice.ts';

export type { CrowdParams, MotorParams, Squeeze, SqueezeParams, StrainParams } from './loops.ts';
export type { SpeakerId } from './voice.ts';
export type { Where } from './desk.ts';
export type { Bubble, BubbleParams, Call, Character, GroupKind, Knead, KneadParams, Leaving } from './act2.ts';
export { GESTURES, GIANTS, type GestureSound, type Giant, type GiantKind, type GiantParams, type RuleSound } from './act4.ts';
export { ENDING_SOUND } from './finale.ts';
export { SOUNDS, SOUND_IDS, type ParamInfo, type SoundInfo } from './catalogue.ts';

/** Who speaks. Default: anyone. */
export interface Said extends Where {
  who?: SpeakerId;
}

/** Levels in dB, all in one place. Takes come equally loud. */
const MIX = {
  grab: -8, popPerfect: 0, popGood: -1.5, thud: 0, oof: -5, squelch: -5, step: -12, landing: -5, grunt: -9, bang: 2, raspberry: 0.5, slide: -4.5,
  hubcap: -6.5, creak: -7, stretch: -8, glass: -9, rivet: -4, scream: -1, coin: -6, chime: -7, horn: -3, brake: -7, ratchet: -7, clank: -4,
  brass: -6, drum: -5, lid: -11, hey: -5, tongue: -8, no: -8, clap: -11, dab: -14, button: -9, reaction: -6, snore: -7, meow: -7,
} as const;

/** One landing of a burst: when (seconds from the call) and where. */
export interface Landing {
  at: number;
  x: number;
}
export interface BurstPlan {
  landings: Landing[];
  /** When the hubcap starts to spin, and when all is quiet. */
  hubcap: number;
  end: number;
}

/**
 * Every effect of the game, one function each. All are safe to call at any time: without sound they do nothing.
 * `kettle`, `tremble`, `motor` and `crowd` are states, not events: call them every frame, or whenever the value changes.
 */
export class Sfx extends PaperSounds {
  /** By level: each bus has its own. */
  private readonly on: { kettle?: Kettle; tremble?: Tremble; motor?: Motor; crowd?: Crowd }[] = [{}, {}, {}];
  private readonly squeezes = new Set<Squeeze>();
  private readonly wails = new Set<Wail>();
  /** Engines on their way out of the picture. */
  private readonly leaving = new Set<Motor>();
  /** By level: audio time until which that bus is in pieces: strain and crowd stay silent, whatever the game still reports. */
  private readonly broken = [-1, -1, -1];

  // The shove

  /** From press to release. `set` it while the hand pushes, `release(true)` when the person is in. Null without sound. */
  squeeze(p: SqueezeParams & Where): Squeeze | null {
    const { audio } = this;
    if (!audio.on) return null;
    for (const s of this.squeezes) if (s.dead) this.squeezes.delete(s);
    // Three hands are enough; the first lets go.
    if (this.squeezes.size >= 3) [...this.squeezes][0]!.release(false);
    audio.play({ take: 'grab', gain: MIX.grab + lerp(-3, 1, clamp(p.force)) + (p.gain ?? 0), rate: smallness(p.level) / (p.size ?? 1) ** 0.4, x: p.x, inside: p.inside, level: p.level, rank: 5 });
    const s = new Squeeze(audio, p, spotOf(p));
    this.squeezes.add(s);
    return s;
  }

  /** In, on the exhale. `streak` counts perfect ones in a row, from 1; each is one note higher, for eight notes. */
  pop({ grade, streak = 1, size = 1, ...w }: { grade: 'perfect' | 'good'; streak?: number; size?: number } & Where): void {
    const k = 1 / clamp(size, 0.4, 3) ** 0.35;
    if (grade === 'good') return void this.shot('popGood', MIX.popGood, w, { rate: k, rank: 5 });
    const up = Math.min(8, Math.max(0, streak - 1));
    // The ring at the end of the take lies at 806 Hz. A smaller door rings higher: three notes, or a whole scale.
    this.shot('popPerfect', MIX.popPerfect - up * 0.35, w, { rate: note(this.audio.tuning, 9 + up + [0, 3, 7][levelOf(w)]!) / 806, rank: 5, vary: 0.15 });
    // High ones keep some belly.
    if (up > 2) this.shot('popGood', MIX.popGood - 7, w, { rate: 0.85 * k, rank: 3 });
  }

  /** In, on the inhale: a mattress. `oof` false for those who say nothing. */
  thud({ force = 0.6, size = 1, oof = true, who, ...w }: { force?: number; size?: number; oof?: boolean } & Said): void {
    const f = clamp(force);
    this.shot('thud', MIX.thud + lerp(-6, 1, f), w, { rate: lerp(1.12, 0.92, f) / clamp(size, 0.4, 3) ** 0.3, rank: 5 });
    if (oof) this.say('oof', MIX.oof + lerp(-4, 1, f), who, { ...w, delay: (w.delay ?? 0) + 0.045 });
  }

  /** The push runs through the crowd, away from `x`. `count` bodies long, `toX` where it ends. */
  ripple({ force = 0.6, count = 5, toX, ...w }: { force?: number; count?: number; toX?: number } & Where): void {
    const { rng } = this.audio, n = Math.round(clamp(count, 1, 9)), x = w.x ?? 960, end = toX ?? x + 500;
    let t = w.delay ?? 0;
    for (let k = 0; k < n; k++) {
      this.shot('squelch', MIX.squelch + lerp(-6, 1, clamp(force)) - k * 1.6, { ...w, x: lerp(x, end, k / Math.max(1, n - 1)), delay: t },
        { rate: rng.range(0.8, 1.2) * (1 + k * 0.03), dull: 5200 - k * 380, rank: 1, max: 9 });
      t += rng.range(0.028, 0.06) * (1 + k * 0.1);
    }
  }

  // The people

  /** Everybody aboard. Breathes with `audio.breath`. */
  crowd(p: CrowdParams & Where): void {
    const k = levelOf(p);
    if (p.people <= 0) return void this.end('crowd', 0.3, k);
    if (!this.whole(k)) return;
    (this.on[k]!.crowd ??= new Crowd(this.audio, spotOf(p))).set(p);
  }

  /** `people` of them clap for `time` seconds: all at once, then fewer and fewer. */
  applause({ people = 8, time = 0.9, ...w }: { people?: number; time?: number } & Where = {}): void {
    const { rng } = this.audio, n = Math.round(clamp(people * time * 2.2, 3, 34)), x = w.x ?? 960;
    for (let k = 0; k < n; k++) {
      const u = (k + rng.range(0, 0.8)) / n;
      this.shot('clap', MIX.clap + rng.range(-5, 1) - 7 * u * u, { ...w, x: x + rng.normal(0, 150), delay: (w.delay ?? 0) + time * u ** 1.3 }, { rate: rng.range(0.8, 1.3), rank: 1, max: 16 });
    }
  }
  oof({ who, ...w }: Said = {}): void {
    this.say('oof', MIX.reaction, who, w);
  }
  ay({ who, ...w }: Said = {}): void {
    this.say('ay', MIX.reaction, who, w);
  }
  hmm({ who, ...w }: Said = {}): void {
    this.say('hmm', MIX.reaction - 2, who, w);
  }
  eh({ who, ...w }: Said = {}): void {
    this.say('eh', MIX.reaction, who, w);
  }
  giggle({ who, ...w }: Said = {}): void {
    this.say('giggle', MIX.reaction - 1, who, w);
  }
  scold({ who = 'teyze', ...w }: Said = {}): void {
    this.say('scold', MIX.reaction + 1, who, w);
  }
  sigh({ who, ...w }: Said = {}): void {
    this.say('sigh', MIX.reaction - 2, who, w);
  }
  hiccup({ who, ...w }: Said = {}): void {
    this.say('hiccup', MIX.reaction, who, w);
  }
  snore(w: Where = {}): void {
    this.shot('snore', MIX.snore, w, { rank: 1, max: 2 });
  }
  /** `cross`: somebody sat on it. */
  meow({ cross = false, ...w }: { cross?: boolean } & Where = {}): void {
    this.shot('meow', MIX.meow, w, { i: (cross ? 2 : 0) + this.audio.rng.int(2), rank: 2 });
  }

  // Strain

  creak({ strain, ...w }: { strain: number } & Where): void {
    const s = clamp(strain);
    this.shot('creak', MIX.creak + lerp(-6, 1, s), w, { i: this.near(s, 6), rate: lerp(0.92, 1.12, s), max: 3 });
  }
  stretch({ strain, ...w }: { strain: number } & Where): void {
    const s = clamp(strain);
    this.shot('stretch', MIX.stretch + lerp(-5, 1, s), w, { i: this.near(s, 4), max: 2 });
  }
  /** A face slides on a window. */
  glass({ force = 0.5, ...w }: { force?: number } & Where = {}): void {
    this.shot('glass', MIX.glass + lerp(-5, 1, clamp(force)), w, { rate: lerp(0.86, 1.12, clamp(force)), max: 2 });
  }
  rivet(w: Where = {}): void {
    this.shot('rivet', MIX.rivet, w, { rank: 3, max: 4 });
  }
  /** Loose parts. Each value until the next call; 0 ends it. */
  tremble(p: StrainParams & Where): void {
    const k = levelOf(p);
    if (p.strain <= 0) return void this.end('tremble', 0.15, k);
    if (this.whole(k)) (this.on[k]!.tremble ??= new Tremble(this.audio, spotOf(p))).set(p);
  }
  /** The whistle. Each value until the next call; 0 ends it. */
  kettle(p: StrainParams & Where): void {
    const k = levelOf(p);
    if (p.strain <= 0) return void this.end('kettle', 0.25, k);
    if (this.whole(k)) (this.on[k]!.kettle ??= new Kettle(this.audio, spotOf(p))).set(p);
  }

  /**
   * The last chance, `seconds` (0.6) to the top. `stop()` it when the bus is saved. If it lasts longer than a second, as it does while the hand
   * is inside, a wail climbs all the way and the scream itself comes at the end.
   */
  scream({ people = 20, seconds: wish = 0.6, ...w }: { people?: number; seconds?: number } & Where = {}): { stop(fade?: number): void } {
    const { audio } = this, seconds = clamp(wish, 0, 60), x = w.x ?? 960, n = people > 25 ? 3 : people > 6 ? 2 : 1;
    if (seconds > 1 && audio.on) {
      const wail = new Wail(audio, spotOf(w), seconds, x), last = this.scream({ ...w, people, delay: (w.delay ?? 0) + seconds - 0.6 });
      this.wails.add(wail);
      return { stop: (fade = 0.12) => (wail.stop(fade), this.wails.delete(wail), last.stop(fade)) };
    }
    if ((w.delay ?? 0) < 0.2) audio.duck('music', w.level ? -5 : -9, 0.7);
    const all: (Voice | null)[] = [], small = w.level ? { level: w.level, rate: smallness(w.level) } : undefined;
    for (let k = 0; k < n; k++) {
      all.push(audio.play({
        take: 'scream', i: k, gain: MIX.scream - (n - 1) * 1.8 + (w.gain ?? 0), x: x + (k - (n - 1) / 2) * 420, delay: (w.delay ?? 0) + k * 0.018,
        inside: w.inside, rank: 6, vary: 0.6, ...small,
      }));
    }
    return { stop: (fade = 0.12) => all.forEach((v) => v?.stop(fade)) };
  }

  // The burst

  /**
   * All of it, about 3 s. Ends kettle, tremble, crowd and squeezes, and keeps the first three quiet for half a second. Returns when and where it lets people land, so that the picture can
   * follow; or pass `landings: false` and call `landing()` for each body as it hits the ground. `belly` 0..1: how much of the bus is
   * rubber by now; it makes the burst deep, and longer. A small bus (`level`) takes only what is in it along, and squeals. `chain`: it was a small
   * burst inside that has set this one off, and one hears both; see `shaken`.
   */
  burst({ people = 20, strain = 1, landings = true, belly = 0, chain = false, ...w }: { people?: number; strain?: number; landings?: boolean; belly?: number; chain?: boolean } & Where = {}): BurstPlan {
    const { audio } = this, { rng } = audio, x = w.x ?? 960, d = w.delay ?? 0;
    // Whatever is in it goes with it.
    const L = levelOf(w);
    for (let k = L; k < this.on.length; k++) {
      this.broken[k] = audio.now + d + 0.5;
      this.end('kettle', 0.05, k);
      this.end('tremble', 0.05, k);
      this.end('crowd', 0.15, k);
    }
    for (const s of this.squeezes) if (s.deck >= L) s.release(false);
    if (L === 0) this.letGo();
    for (const v of this.wails) v.stop(0.05);
    this.wails.clear();
    // The band in there is under the bus. The one out here plays on.
    if (L === 0) audio.duck('music', -14, d + 2.2);
    else audio.duck('music', -6, d + 0.9);
    const big = clamp(Math.log10(Math.max(1, people)) / 2);
    this.shot('bang', MIX.bang, w, { rate: lerp(1.15, 0.9, big), rank: 9 });
    if (belly > 0) this.deep(belly, { ...w, x, delay: d });
    else this.raspberry({ ...w, size: lerp(0.45, 1, big) * lerp(0.8, 1, clamp(strain)), delay: d + 0.06 });
    this.slideWhistle({ ...w, delay: d + 0.2 });
    const plan: BurstPlan = { landings: [], hubcap: 1.75 + 0.9 * clamp(belly), end: 3.6 + 0.9 * clamp(belly) };
    const n = Math.round(clamp(people, 1, 22));
    for (let k = 0; k < n; k++) {
      // Few at first, then a shower, then the last ones.
      const q = (k + rng.range(0.1, 0.9)) / n;
      plan.landings.push({ at: 0.72 + 1.25 * (0.5 + 0.5 * Math.sign(q - 0.5) * Math.abs(2 * q - 1) ** 1.25), x: clamp(x + rng.normal(0, 380), 60, 1860) });
    }
    if (landings) for (const [k, l] of plan.landings.entries()) this.landing({ ...w, x: l.x, delay: d + l.at, size: rng.range(0.75, 1.35), grunt: k % 2 === 0 });
    this.hubcap({ ...w, x: clamp(x + 420, 0, 1920), delay: d + plan.hubcap });
    if (L > 0) this.pfft({ ...w, size: 0.3, character: 'squeal', react: false, delay: d + 0.12, gain: (w.gain ?? 0) - 4 });
    if (chain && L === 0) this.echo(d, plan.hubcap, { ...w, x });
    return plan;
  }

  /** `size` 0..1. Also good for any air that leaves rudely. */
  raspberry({ size = 0.5, ...w }: { size?: number } & Where = {}): void {
    this.shot('raspberry', MIX.raspberry, w, { i: this.near(clamp(size), 4, false), rate: lerp(1.08, 0.95, clamp(size)), rank: 6, max: 3 });
  }
  slideWhistle(w: Where = {}): void {
    this.shot('slide', MIX.slide, w, { rank: 6, max: 2 });
  }
  landing({ size = 1, grunt = true, who, ...w }: { size?: number; grunt?: boolean } & Said = {}): void {
    this.shot('landing', MIX.landing + 3 * Math.log2(clamp(size, 0.5, 2)), w, { rate: 1 / clamp(size, 0.4, 3) ** 0.4, rank: 2, max: 14 });
    if (grunt) this.say('grunt', MIX.grunt, who, { ...w, delay: (w.delay ?? 0) + 0.03 }, 2, 10);
  }
  hubcap(w: Where = {}): void {
    this.shot('hubcap', MIX.hubcap, w, { rank: 6, max: 2 });
  }

  // Money

  /** The n-th coin of a payout, from 0. Climbs an octave and a half; a longer chain goes on climbing for ever without getting shrill. */
  coin({ step, value = 0, ...w }: { step: number; value?: number } & Where): void {
    const g = MIX.coin + 3 * clamp(value);
    for (const l of climb(step)) if (l.gain > 0.05) this.shot('coin', g + 20 * Math.log10(l.gain), w, { rate: note(this.audio.tuning, l.note) / 293.66, rank: 3, vary: 0.12, max: 8 });
  }

  /** The sum. `cram` is the bonus, 1..3: from two polite notes to a small feast. */
  total({ cram = 1, ...w }: { cram?: number } & Where = {}): void {
    const { audio } = this, d = w.delay ?? 0, grade = cram < 1.4 ? 0 : cram < 2 ? 1 : cram < 2.7 ? 2 : 3;
    const runs = [[4, 7], [2, 4, 7], [0, 2, 4, 7, 9], [0, 2, 4, 7, 9, 11, 14]] as const;
    const gap = [0.11, 0.095, 0.08, 0.07][grade]!;
    audio.duck('music', -4 - grade, 0.5 + 0.2 * grade);
    runs[grade]!.forEach((n, k, list) => {
      const last = k === list.length - 1;
      this.ring(n, MIX.chime + (last ? 1.5 : -2), { ...w, delay: d + k * gap });
      if (last && grade > 0) this.ring(n - 3, MIX.chime - 4, { ...w, delay: d + k * gap + 0.012 });
    });
    const end = d + (runs[grade]!.length - 1) * gap;
    if (grade >= 1) this.shot('dum', MIX.drum - 2, w, { delay: end });
    if (grade >= 2) {
      for (let k = 0; k < 6 + grade * 3; k++) this.coin({ ...w, step: 7 + ((k * 5) % 8), delay: end + 0.05 + k * 0.045 * audio.rng.range(0.8, 1.2), gain: -7 - k * 0.7 });
      this.shot('lid', MIX.lid, w, { delay: end });
    }
    if (grade === 3) this.shot('hey', MIX.hey, w, { delay: end + 0.02, rank: 4 });
  }

  // The bus

  /** `happy`: bip-beep. `nervous`: three short ones, a bit high. `proud`: one long. */
  horn({ mood = 'happy', ...w }: { mood?: 'happy' | 'nervous' | 'proud' } & Where = {}): void {
    const d = w.delay ?? 0;
    const beeps = { happy: [[0, 0, 1], [0.17, 1, 1]], nervous: [[0, 0, 1.12], [0.15, 0, 1.12], [0.3, 0, 1.19]], proud: [[0, 1, 0.89]] } as const;
    for (const [at, i, rate] of beeps[mood]) this.shot('horn', MIX.horn, w, { i, rate, delay: d + at, rank: 6, vary: 0.1 });
  }

  /** The engine. Each value until the next call; pass null to switch it off, or `off` for the one of a certain `level`. */
  motor(p: (MotorParams & { off?: boolean } & Where) | null): void {
    const k = p ? levelOf(p) : 0;
    if (p === null || p.off) return void this.end('motor', 0.25, k);
    if (this.audio.on) (this.on[k]!.motor ??= new Motor(this.audio, spotOf(p))).set(p);
  }

  /** Two gears and gone, 2.8 s. Takes over from `motor`. `toX`: where it leaves the screen. */
  driveOff({ load = 0.5, x = 960, toX = 2500, ...w }: { load?: number; toX?: number } & Where = {}): void {
    const { audio } = this;
    if (!audio.on) return;
    const on = this.on[levelOf(w)]!, m = on.motor ?? new Motor(audio, spotOf(w));
    delete on.motor;
    this.leaving.add(m);
    const heavy = lerp(1, 1.3, clamp(load)), t0 = audio.now;
    this.creak({ ...w, x, strain: load });
    // Clutch, first, a gap, second, away.
    const gears: [number, number, number][] = [[0, 0.1, 0.05], [0.1, 0.62, 0.32], [0.95, 0.24, 0.05], [1.1, 0.8, 0.5], [2.1, 0.62, 0.3]];
    let next = 0, lastPuff = 0;
    const off = audio.onUpdate(() => {
      const t = (audio.now - t0) / heavy, there = clamp((t - 0.25) / 2.4) ** 2;
      while (next < gears.length && t >= gears[next]![0]) {
        m.set({ rev: gears[next]![1], load }, gears[next]![2]);
        next++;
      }
      m.at(lerp(x, toX, there));
      m.far.gain.setTargetAtTime(1 - 0.9 * there, audio.now, 0.05);
      // It coughs with every gear.
      if (next > lastPuff && (next === 2 || next === 4)) {
        lastPuff = next;
        this.raspberry({ ...w, size: 0, gain: -11, x: lerp(x, toX, there) });
      }
      if (t > 2.8 || m.dead) {
        m.stop(0.3);
        this.leaving.delete(m);
        off();
      }
    });
  }

  /** Arrival. */
  brake({ load = 0, ...w }: { load?: number } & Where = {}): void {
    this.shot('brake', MIX.brake, w, { rate: lerp(1.06, 0.88, clamp(load)), rank: 4, max: 2 });
  }

  /** One slipper. */
  step({ size = 1, ...w }: { size?: number } & Where = {}): void {
    this.shot('step', MIX.step + 2 * Math.log2(clamp(size, 0.5, 2)), w, { rate: 1 / clamp(size, 0.4, 3) ** 0.4, rank: 0, max: 8 });
  }
  /** `count` people walking in by themselves, from x to toX, over `time` seconds. */
  patter({ count = 6, time = 1, toX, ...w }: { count?: number; time?: number; toX?: number } & Where = {}): void {
    const { rng } = this.audio, n = Math.round(clamp(count * 2, 2, 24)), x = w.x ?? 700;
    for (let k = 0; k < n; k++) {
      const t = (k + rng.range(0, 0.7)) / n;
      this.shot('step', MIX.step + rng.range(-3, 1), { ...w, x: lerp(x, toX ?? x + 250, t), delay: (w.delay ?? 0) + t * time }, { rate: rng.range(0.85, 1.25), rank: 0, max: 16 });
    }
  }

  // The garage and buttons

  /** Ratchet, clank, ta-da. `size` 0..1 is how big the part is; big ones get a longer ta-da. */
  purchase({ size = 0.5, ...w }: { size?: number } & Where = {}): void {
    const d = w.delay ?? 0, s = clamp(size), hitAt = d + 0.36;
    this.audio.duck('music', -5, 0.9);
    this.shot('ratchet', MIX.ratchet, w, { rank: 4, rate: lerp(1.1, 0.95, s) });
    this.shot('clank', MIX.clank, w, { delay: hitAt, rate: lerp(1.2, 0.82, s), rank: 5 });
    this.blow([[0, -3, 0.09], [0.12, 0, s > 0.6 ? 0.6 : 0.3], [0.12, 2, s > 0.6 ? 0.6 : 0.3], [0.12, 4, s > 0.6 ? 0.6 : 0.3]], { ...w, delay: hitAt + 0.13, gain: (w.gain ?? 0) - 3 });
    if (s > 0.8) this.shot('hey', MIX.hey - 3, w, { delay: hitAt + 0.27 });
  }

  /** The tongue says no, then the mouth does. */
  cannotAfford({ who, ...w }: Said = {}): void {
    const d = w.delay ?? 0;
    this.shot('tongue', MIX.tongue, w, { bus: 'ui', max: 2, rank: 4 });
    this.say('no', MIX.no, who, { ...w, delay: d + 0.09 }, 4, 1, 'ui');
  }

  hover(w: Where = {}): void {
    this.shot('dab', MIX.dab, w, { bus: 'ui', max: 3, rank: 1, vary: 1.6 });
  }
  /** The sun visor with its radio, switches and papers, for the pause menu: it can be heard while the street is silent. `k` 0..1. */
  visor({ what, k = 0 }: { what: 'open' | 'close' | 'hover' | 'press' | 'switch' | 'turn' | 'tear' | 'no' | 'yes'; k?: number }): void {
    const ui = { bus: 'ui', rank: 4, max: 3 } as const;
    const x = 960;
    if (what === 'open') {
      this.shot('creak', MIX.creak - 2, { x }, { ...ui, i: 1, rate: 1.2 });
      this.shot('lid', MIX.lid + 4, { x, delay: 0.24 }, { ...ui, rate: 0.8 });
    } else if (what === 'close') {
      this.shot('creak', MIX.creak - 5, { x }, { ...ui, i: 0, rate: 1.5 });
      this.shot('lid', MIX.lid + 3, { x, delay: 0.12 }, { ...ui, rate: 1.1 });
    } else if (what === 'hover') this.hover({ x });
    else if (what === 'press') this.press({ x });
    else if (what === 'switch') {
      this.shot('press', MIX.button + 1, { x }, { ...ui, rate: k > 0 ? 1.12 : 0.88 });
      this.shot('lid', MIX.lid, { x, delay: 0.03 }, { ...ui, rate: k > 0 ? 1.7 : 1.4 });
    } else if (what === 'turn') this.shot('release', MIX.button - 3, { x: 700 }, { ...ui, rate: 0.9 + 0.7 * clamp(k), vary: 0.1 });
    else if (what === 'tear') this.shot('ratchet', MIX.ratchet - 6, { x: 1400 }, { ...ui, rate: 1.9 + 0.5 * clamp(k) });
    else if (what === 'no') this.cannotAfford({ x });
    else for (const [i, n] of [4, 7].entries()) this.shot('chime', MIX.chime, { x, delay: 0.09 * i }, { ...ui, rate: note(this.audio.tuning, n) / 293.66, vary: 0.08 });
  }
  /** `down` when the button goes in, again with `down: false` when it comes out. */
  press({ down = true, ...w }: { down?: boolean } & Where = {}): void {
    this.shot(down ? 'press' : 'release', MIX.button - (down ? 0 : 2), w, { bus: 'ui', max: 3, rank: 4 });
  }

  /** The street band: one bar of 9/8 and a chord. `tier` 1..3 adds players. */
  fanfare({ tier = 1, ...w }: { tier?: number } & Where = {}): void {
    const { audio } = this, d = w.delay ?? 0, e = 0.125, big = clamp(tier, 1, 3);
    audio.duck('music', -12, d + 2.2);
    // 2 + 2 + 2 + 3
    for (const [k, at] of [0, 2, 4, 6].entries()) this.shot('dum', MIX.drum, w, { delay: d + at * e, rate: k === 3 ? 0.92 : 1, rank: 4 });
    for (const at of [1, 3, 5, 7, 8]) this.shot('tek', MIX.drum - 5, w, { delay: d + at * e, rank: 3 });
    const tune: [number, number, number][] = [[0, 4, 1.8], [2, 5, 1.8], [4, 4, 0.9], [5, 3, 0.9], [6, 2, 1], [7, 3, 0.9], [8, 4, 0.9]];
    this.blow(tune.map(([at, n, len]) => [at * e, n, len * e]), { ...w, delay: d });
    if (big >= 2) this.blow(tune.map(([at, n, len]) => [at * e + 0.008, n - 2, len * e]), { ...w, delay: d, gain: (w.gain ?? 0) - 5, x: (w.x ?? 960) + 300 });
    const end = d + 9 * e;
    this.blow([[0, 0, 0.8], [0.01, 2, 0.8], [0.02, 4, 0.8], [0.03, 7, 0.85]], { ...w, delay: end });
    this.shot('dum', MIX.drum + 1, w, { delay: end, rank: 4 });
    this.shot('lid', MIX.lid + 2, w, { delay: end, rank: 4 });
    this.shot('hey', MIX.hey, w, { delay: end + 0.03, i: 0, rank: 5 });
    if (big >= 3) {
      this.shot('hey', MIX.hey - 2, w, { delay: end + 0.06, i: 1, rate: 0.94, rank: 4 });
      for (let k = 0; k < 8; k++) this.ring(7 + ((k * 2) % 9), MIX.chime - 6, { ...w, delay: end + 0.1 + k * 0.06 });
    }
  }

  /** Ends everything that goes on by itself, for a new scene. */
  silence(fade = 0.2): void {
    for (const id of ['kettle', 'tremble', 'motor', 'crowd'] as const) for (let k = 0; k < this.on.length; k++) this.end(id, fade, k);
    for (const v of this.wails) v.stop(fade);
    this.wails.clear();
    this.hush(fade);
    for (const s of this.squeezes) s.release(false);
    this.letGo();
    this.rain({ force: 0 });
    for (const m of this.leaving) m.stop(fade);
    this.audio.hushAll(fade);
  }

  // Tools

  protected override alone(): void {
    this.silence(0.05);
  }

  private whole(k: number): boolean {
    return this.audio.on && this.audio.now >= this.broken[k]!;
  }

  private end(id: 'kettle' | 'tremble' | 'motor' | 'crowd', fade: number, k: number): void {
    (this.on[k]![id] as Loop | undefined)?.stop(fade);
    delete this.on[k]![id];
  }

  private ring(n: number, gain: number, w: Where): void {
    this.shot('chime', gain, w, { rate: note(this.audio.tuning, n) / 293.66, rank: 4, vary: 0.08, max: 10 });
  }

  /** Notes for the band: [seconds, degree, length]. */
  private blow(notes: readonly (readonly [number, number, number])[], w: Where): void {
    for (const [at, n, len] of notes) {
      const f = note(this.audio.tuning, n);
      this.shot(len > 0.2 ? 'brassLong' : 'brassShort', MIX.brass, { ...w, delay: (w.delay ?? 0) + at }, { rate: f / 293.66, cut: len, rank: 5, vary: 0.25, max: 10 });
    }
  }
}

const levelOf = (w: Where): number => clamp(Math.round(w.level ?? 0), 0, 2);

const TOP = 10;
/** Which notes the n-th coin rings, and how strongly: after the 11th, two an octave apart that hand over to each other. */
export function climb(step: number): { note: number; gain: number }[] {
  const s = Math.max(0, Math.floor(step));
  if (s <= TOP) return [{ note: s, gain: 1 }];
  const p = (s - TOP) % 7, a = (p / 7) * (Math.PI / 2);
  return [{ note: TOP - 7 + p, gain: Math.sin(a) }, { note: TOP + p, gain: Math.cos(a) }];
}
