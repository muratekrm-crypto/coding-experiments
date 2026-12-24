/**
 * One person's mouth, from the lungs to the lips. Whatever anybody in the street says, hums, clicks
 * or does an impression of comes out of here, and so does what the player does with the mouse.
 *
 * A score (or a hand) moves lungs, folds, tongue, lips and nose. The rest is plumbing: air is
 * pressed through the narrowest place and hisses there, pressure builds up behind closed lips and
 * bursts out, and the folds stop when nothing can flow. Nobody switches a hiss or a burst on.
 */
import { Rand, clamp, lowpass, mix, pole, sane, step } from './core.ts';
import type { Voice } from './core.ts';
import { Folds } from './mouth-folds.ts';
import type { FoldsState } from './mouth-folds.ts';
import { Muscles } from './mouth-muscles.ts';
import { POINTS } from './mouth-shapes.ts';
import { PART, handTime } from './mouth-score.ts';
import type { Part, Score } from './mouth-score.ts';
import { Tract } from './mouth-tract.ts';

/** What makes a throat somebody's. None of it changes while they speak. */
export interface Throat {
  /** From the folds to the lips, in centimetres. Men have 16 to 18, women 14 to 15.5. */
  size: number;
  /** Where the voice lies when nothing is the matter, in Hz. */
  pitch: number;
  /** Air that slips through beside the voice, 0 to 1. */
  breath: number;
  /** Tight (1) or slack (-1) folds. */
  press: number;
  /** Gravel, 0 to 1. */
  rough: number;
  /** Some of it always goes through the nose, 0 to 1. */
  nasal: number;
  /** The tremble of age, 0 to 1. */
  shake: number;
  /** Semitones to either side, for those who sing whatever they say. */
  vibrato: number;
  /** What hisses at the teeth: 0 dull or hardly any teeth, 1 sharp, more whistles. */
  teeth: number;
  /** Decibels, so that everybody is as loud as they should be. */
  level: number;
}

export interface MouthParams extends Throat {
  /** What to do. The same `id` again changes nothing, null shuts up within a syllable. */
  score: Score | null;
  /** How fast time runs in the score, 1 as written: a foot on an imaginary pedal. */
  pace: number;
  /** Semitones on top of whatever is being done. */
  lift: number;
  /** Moves parts directly, for a mouth that is played by hand. */
  live: Partial<Record<Part, number>> | null;
  /** A click of the tongue or the lips by hand: once for every new `id`, `at` a place between folds and lips. */
  snap: { id: number; loud: number; at: number } | null;
}

export const MOUTH_OUTPUTS = ['mouth'] as const;

/** Samples between two looks at where everything is: two thirds of a millisecond. */
const CHUNK = 32;
const { pitch: PITCH, voice: VOICE, apart: APART, press: PRESS, rough: ROUGH, creak: CREAK, air: AIR, nose: NOSE, lips: LIPS, tip: TIP,
  back: BACK, tipAt: TIP_AT, backAt: BACK_AT, round: ROUND, jaw: JAW, flapLips: FLAP_LIPS, flapTip: FLAP_TIP, flapBack: FLAP_BACK,
  flapRate: FLAP_RATE, teeth: TEETH, popAt: POP_AT, gain: GAIN } = PART;

/** Pressure below the folds in ordinary talking, in centimetres of water. */
const LUNGS = 8;
/**
 * What the folds have too little of above 800 and above 2000 Hz. With it a sentence has roughly the
 * balance of recorded speech, about 13 dB less at 2 kHz than at 500 Hz. Without it, it is a pillow.
 */
const BRIGHT = 1.2;
/** Keeps the voice as loud as it was, beside breath and teeth. */
const CHEST = 0.68;
/** How much of the voice still gets into a mouth that is shut. */
const FLESH = 0.25;
/** How much of an s is made outside, at the edge of the teeth, when they meet. */
const TEETH_SPRAY = 0.6;

const THROAT: Throat = { size: 17, pitch: 125, breath: 0.2, press: 0, rough: 0, nasal: 0, shake: 0, vibrato: 0, teeth: 1, level: 0 };

export class Mouth implements Voice<MouthParams> {
  readonly outputs = MOUTH_OUTPUTS;

  /** Machines that run at 96 or 192 kHz don't need a mouth that does. */
  readonly #skip: number;
  readonly #rate: number;
  readonly #rand = new Rand(0x5eed);
  #throat: Throat = { ...THROAT };
  #tract: Tract;
  readonly #folds: Folds;
  readonly #state: FoldsState = { hz: 120, loose: 1, loud: 0, jitter: 0, shimmer: 0, rough: 0, creak: 0 };

  readonly #muscles = new Muscles(THROAT.size);
  /** Section above the tip of the tongue. */
  #tipAt = 0;
  #lift = 0;
  #liftGoal = 0;
  /** The score that was begun last. */
  #last = NaN;
  #snapped = NaN;
  #asleep = true;
  #quiet = 0;

  /** Pressure behind the tongue, flow through the gap, its last change; flutter; tremble, vibrato; noise filters; clicks. */
  readonly #s = new Float64Array(25);
  #diameters: Float64Array;
  readonly #flow = new Float64Array(CHUNK);
  readonly #open = new Float64Array(CHUNK);
  readonly #seal = new Float64Array(CHUNK);
  readonly #hiss = new Float64Array(CHUNK);
  readonly #sound = new Float64Array(CHUNK);
  #ready = 0;
  #level = 1;

  constructor(sampleRate: number) {
    this.#skip = Math.max(1, Math.round(sampleRate / 48000));
    this.#rate = sampleRate / this.#skip;
    this.#folds = new Folds(this.#rate, 0x70a7);
    this.#tract = new Tract(this.#rate, THROAT.size);
    this.#diameters = new Float64Array(this.#tract.count);
  }

  set(params: Partial<MouthParams>): void {
    this.#become(params);
    const muscles = this.#muscles;
    muscles.pace = sane(params.pace, 0.1, 8, muscles.pace);
    this.#liftGoal = sane(params.lift, -36, 36, this.#liftGoal);
    const { score, live, snap } = params;
    if (score === null) muscles.play(null);
    else if (score && score.id !== this.#last) {
      this.#last = score.id;
      muscles.play(score);
      this.#asleep = false;
    }
    if (live) {
      for (const part of Object.keys(live) as Part[]) {
        const value = live[part];
        if (part in PART && value !== undefined && Number.isFinite(value)) muscles.move(PART[part], clamp(value, -60, 60), handTime(part));
      }
      this.#asleep = false;
    }
    if (snap && snap.id !== this.#snapped) {
      this.#snapped = snap.id;
      muscles.move(PART.popAt, sane(snap.at, 0.3, 1, 0.85), 0);
      muscles.move(PART.pop, sane(snap.loud, 0, 3, 0), 0);
      this.#asleep = false;
    }
  }

  /** Somebody else's throat. */
  #become(params: Partial<MouthParams>): void {
    const old = this.#throat;
    const size = sane(params.size, 9, 22, old.size);
    this.#throat = {
      size,
      pitch: sane(params.pitch, 40, 600, old.pitch),
      breath: sane(params.breath, 0, 1, old.breath),
      press: sane(params.press, -1, 1, old.press),
      rough: sane(params.rough, 0, 1, old.rough),
      nasal: sane(params.nasal, 0, 1, old.nasal),
      shake: sane(params.shake, 0, 1, old.shake),
      vibrato: sane(params.vibrato, 0, 3, old.vibrato),
      teeth: sane(params.teeth, 0, 2, old.teeth),
      level: sane(params.level, -30, 30, old.level),
    };
    this.#level = 10 ** (this.#throat.level / 20);
    if (size === old.size) return;
    // Another person, not another note: this happens in silence.
    this.#tract = new Tract(this.#rate, size);
    this.#diameters = new Float64Array(this.#tract.count);
    this.#muscles.size(size);
  }

  render(out: readonly Float32Array[], n: number): void {
    const target = out[0]!;
    if (this.#asleep) return;
    const sound = this.#sound;
    const skip = this.#skip;
    const s = this.#s;
    for (let i = 0; i < n; i++) {
      if (this.#ready >= CHUNK * skip) this.#ready = 0;
      if (this.#ready === 0) this.#chunk();
      const k = this.#ready;
      if (skip === 1) target[i] = target[i]! + sound[k]!;
      else {
        const whole = (k / skip) | 0;
        if (whole * skip === k) {
          s[20] = s[21]!;
          s[21] = sound[whole]!;
        }
        target[i] = target[i]! + s[20]! + ((s[21]! - s[20]!) * (k - whole * skip)) / skip;
      }
      this.#ready++;
    }
  }

  #chunk(): void {
    const rate = this.#rate;
    const dt = CHUNK / rate;
    const s = this.#s;
    const rand = this.#rand;
    const muscles = this.#muscles;
    muscles.step(dt);
    this.#lift += pole(0.05, rate / CHUNK) * (this.#liftGoal - this.#lift);
    const { at } = muscles;
    const throat = this.#throat;

    // The air does the fluttering, so it is never quite even, and it needs air.
    const lungs = at[AIR]!;
    s[4] = s[4]! + dt * at[FLAP_RATE]! * (1 + 0.12 * s[5]!) * clamp(0.6 + 0.4 * Math.abs(lungs), 0.5, 1.4);
    s[5] = s[5]! + pole(0.04, rate / CHUNK) * (rand.white() * 4 - s[5]!);
    if (s[4]! > 1) s[4] = s[4]! % 1;
    const beat = 0.5 + 0.5 * Math.cos(2 * Math.PI * s[4]!);
    // Shut for a third of the time, wide for the rest.
    const flap = beat * beat;

    const nose = 1.1 * clamp(at[NOSE]! + 0.18 * throat.nasal * at[VOICE]!, 0, 1);
    const where = this.#walls(flap);
    const gap = Math.max(1e-4, this.#tract.area(where));
    if (muscles.popped > 0) {
      s[13] = muscles.popped;
      s[17] = 0;
      muscles.popped = 0;
    }

    // Lungs, folds, tongue: three valves in a row, and the pressure between the last two.
    const below = LUNGS * Math.abs(lungs);
    const apart = clamp(at[APART]!, 0, 1.2);
    const leak = 0.012 + 0.035 * throat.breath + 0.36 * apart ** 1.3;
    const past = gap + nose;
    const share = (leak * leak) / (leak * leak + past * past);
    // It fills as fast as the folds let air through and empties as fast as the gap does.
    s[0] = s[0]! + pole(0.0016 + 0.011 * (leak / (leak + 3 * past)), rate / CHUNK) * (below * share - s[0]!);
    const behind = s[0]!;
    const across = Math.max(0, below - behind);

    const swing = at[VOICE]! * (1 - step(0.2, 0.75, apart)) * step(1.2, 3.2, across);
    // Old hands shake five times a second, singers six. And nobody holds a note like an organ.
    s[6] = s[6]! + dt * 5.7 * (1 + 0.05 * s[8]!);
    s[7] = s[7]! + dt * 4.6 * (1 + 0.25 * s[8]!);
    s[8] = s[8]! + pole(0.12, rate / CHUNK) * (rand.white() * 5 - s[8]!);
    s[9] = s[9]! + pole(0.03, rate / CHUNK) * (rand.white() * 6 - s[9]!);
    const old = throat.shake * (Math.sin(2 * Math.PI * s[7]!) + 0.6 * s[8]!);
    const semis = at[PITCH]! + this.#lift + throat.vibrato * Math.sin(2 * Math.PI * s[6]!) + 0.55 * old + 0.75 * s[8]! + 0.2 * s[9]!;
    const state = this.#state;
    const effort = across / LUNGS;
    // Louder also means tighter and a little higher, whether one wants to or not.
    state.hz = throat.pitch * 2 ** ((semis + 1.2 * (effort - 1) * step(0, 1, effort)) / 12);
    state.loose = 0.95 * 2 ** (-1.1 * (at[PRESS]! + throat.press) + 0.7 * throat.breath + 1.6 * apart - 0.45 * (effort - 1));
    state.loud = swing * effort ** 1.25 * (1 + 0.12 * old + 0.3 * s[8]!);
    state.jitter = 0.004 + 0.012 * throat.rough + 0.006 * throat.shake;
    state.shimmer = 0.02 + 0.05 * throat.rough + 0.02 * throat.shake;
    state.rough = clamp(at[ROUGH]! + 0.55 * throat.rough, 0, 1);
    state.creak = clamp(at[CREAK]!, 0, 1);
    this.#folds.run(this.#flow, this.#open, CHUNK, state);

    // Noise at the folds, and at the narrowest place. Both grow with pressure faster than the voice does.
    const sigh = 0.27 * (across / LUNGS) ** 1.5 * Math.sqrt(Math.max(0, leak - 0.012));
    const sharp = where >= this.#tract.at(0.8) ? at[TEETH]! * throat.teeth : 0.6;
    const spit = 1.9 * (behind / LUNGS) ** 1.5 * Math.sqrt(gap) * (1 - step(0.35, 0.9, gap)) * (0.15 + 0.85 * sharp);
    const sweep = 1 / CHUNK;
    const sighing = (sigh - s[1]!) * sweep;
    const spitting = (spit - s[2]!) * sweep;
    // What rushes out when a closure opens is a push of its own: the thump of a p.
    const rush = Math.min(gap, 1.2) * Math.sqrt(Math.max(0, behind)) * 0.16;
    // Shutting it is much gentler than opening it.
    const push = Math.max(rush - s[3]!, 0.12 * (rush - s[3]!));
    s[3] = rush;
    const pushing = (push - s[10]!) * sweep;
    const roof = lowpass(500, rate);
    const ceiling = lowpass(6000, rate);
    const edge = lowpass(where > 0.8 * this.#tract.count ? 6500 : 3800, rate);
    const flow = this.#flow;
    const open = this.#open;
    const seal = this.#seal;
    const hiss = this.#hiss;
    const thump = 1 / Math.max(0.2, gap + 0.4);
    // The tip of the tongue snaps behind itself, wherever that is in this mouth.
    const tip = at[POP_AT]! > 0.8 && at[POP_AT]! < 0.94;
    const popping = tip ? this.#tipAt - 1 : this.#hollow(this.#tract.at(at[POP_AT]!));
    // The same snap is as loud in a big hollow as in a small one.
    const snappy = (tip ? 0.5 : 0.8) / Math.sqrt(Math.max(0.4, this.#tract.area(popping)));
    // The even part of the stream is `behind`'s business. In a closed tube it would pile up, and go off
    // with a bang at every r.
    const steady = lowpass(45, rate);
    const chest = lowpass(800, rate);
    const head = lowpass(2000, rate);
    const wide = 0.99 - 0.42 * clamp(apart, 0, 1);
    // Cheeks and throat give way when little can get out. Stiff walls would keep the voice until the
    // tongue lets go, and then every r is a bang.
    const kept = mix(FLESH, 1, step(0.02, 0.12, past));
    for (let i = 0; i < CHUNK; i++) {
      const white = rand.white();
      s[1] = s[1]! + sighing;
      s[2] = s[2]! + spitting;
      s[10] = s[10]! + pushing;
      s[11] = s[11]! + roof * (white - s[11]!);
      // Breath is a band of noise: no rumble, and nothing much above 6 kHz.
      s[18] = s[18]! + ceiling * (white - 0.72 * s[11]! - s[18]!);
      const breath = 1.25 * s[18]!;
      const o = open[i]!;
      s[23] = s[23]! + chest * (flow[i]! - s[23]!);
      const clearer = CHEST * (flow[i]! + BRIGHT * (flow[i]! - s[23]!));
      s[24] = s[24]! + head * (clearer - s[24]!);
      const blown = clearer + BRIGHT * (clearer - s[24]!) + breath * s[1]! * (0.45 + 1.1 * o);
      s[19] = s[19]! + steady * (blown - s[19]!);
      flow[i] = (blown - s[19]!) * kept;
      seal[i] = wide - (0.1 + 0.14 * throat.breath) * o;
      const other = rand.white();
      s[12] = s[12]! + edge * (other - s[12]!);
      let noise = (s[12]! * s[2]! * (0.7 + 0.6 * o) + s[10]! * thump) * 0.5;
      if (s[13]! > 1e-5) noise += snappy * this.#click(other);
      hiss[i] = noise;
    }
    const sound = this.#sound;
    sound.fill(0);
    // What hisses or bursts between the lips is already outside. The tube only hears it from behind.
    const outside = where >= this.#tract.count - 2;
    if (outside) for (let i = 0; i < CHUNK; i++) sound[i] = hiss[i]! * 1.1;
    // An s is made at the teeth as much as behind them. Without that it is a whistle.
    else if (where >= this.#tract.count - 5) {
      const spray = TEETH_SPRAY * step(0.7, 0.4, at[JAW]!);
      for (let i = 0; i < CHUNK; i++) {
        sound[i] = spray * (hiss[i]! - s[22]!);
        s[22] = hiss[i]!;
      }
    }
    const spot = s[13]! > 1e-5 ? popping : Math.min(where + 1, this.#tract.count - 1);
    this.#tract.run(flow, seal, hiss, spot, sound, CHUNK, tip && s[13]! > 1e-5);

    // Behind closed lips the voice goes on, through the cheeks and the neck.
    const muffle = lowpass(260, rate);
    const floor = pole(1 / (2 * Math.PI * 55), rate);
    const gain = this.#level * 0.07 * Math.max(0, at[GAIN]!);
    const fading = (gain - s[14]!) * sweep;
    let loudest = 0;
    for (let i = 0; i < CHUNK; i++) {
      s[14] = s[14]! + fading;
      s[15] = s[15]! + muffle * (flow[i]! / kept - s[15]!);
      const y = sound[i]! + 0.35 * s[15]!;
      s[16] = s[16]! + floor * (y - s[16]!);
      const clean = (y - s[16]!) * s[14]!;
      sound[i] = clean;
      if (clean > loudest) loudest = clean;
    }
    this.#quiet = loudest < 1e-6 ? this.#quiet + 1 : 0;
    if (this.#quiet > 200 && muscles.playing === null) this.#sleep();
  }

  /** The roomiest section near this one. A bang inside a gap that is just opening would grow with it. */
  #hollow(section: number): number {
    const tract = this.#tract;
    let best = section;
    for (let k = Math.max(0, section - 2); k <= Math.min(tract.count - 1, section + 3); k++) if (tract.area(k) > tract.area(best)) best = k;
    return best;
  }

  /** The tongue lets go of the palate, or the lips of each other, with a vacuum behind them. */
  #click(white: number): number {
    const s = this.#s;
    const t = s[17]! / this.#rate;
    s[17] = s[17]! + 1;
    if (t > 0.012) {
      s[13] = 0;
      return 0;
    }
    // One quick push and a pull, then a little spit.
    const push = Math.sin(2 * Math.PI * Math.min(1, t / 0.0011)) * Math.exp(-t / 0.0006);
    return s[13]! * (1.05 * push + 0.5 * white * Math.exp(-t / 0.0022));
  }

  #sleep(): void {
    this.#asleep = true;
    this.#tract.clear();
    this.#folds.clear();
    this.#s.fill(0);
    this.#muscles.rest();
    this.#sound.fill(0);
  }

  /** Puts vowel, tongue and lips together into one tube. Says in which section it is narrowest. */
  #walls(flap: number): number {
    const { at, shape } = this.#muscles;
    const d = this.#diameters;
    const count = this.#tract.count;
    const size = this.#throat.size;
    const cell = size / count;
    const round = clamp(at[ROUND]!, -1, 1);
    const jaw = clamp(at[JAW]!, 0, 1.6);
    // The room in front of the tongue is only three sections long, and what an s sounds like hangs on
    // its length. The tongue takes the nearest section, and the lips make up for the rest.
    const front = Math.max(3, (1 - clamp(at[TIP_AT]!, 0.6, 0.98)) * this.#tract.long * 1.03 + 0.5);
    const section = Math.min(count - 3, Math.round(this.#tract.long - 1 - front));
    this.#tipAt = section;
    const spare = (front - (this.#tract.long - 1 - section)) * step(0.8, 0.4, at[TIP]!);
    const tipAt = (section + 0.5) * cell;
    const backAt = (Math.floor(clamp(at[BACK_AT]!, 0.3, 0.85) * count) + 0.5) * cell;
    const tip = at[TIP]! * (1 - 0.95 * at[FLAP_TIP]! * flap);
    const back = at[BACK]! * (1 - 0.92 * at[FLAP_BACK]! * flap);
    const lips = at[LIPS]! * (1 - 0.97 * at[FLAP_LIPS]! * flap);
    let where = count - 1;
    let least = Infinity;
    for (let i = 0; i < count; i++) {
      const x = ((i + 0.5) / count) * POINTS - 0.5;
      const k = clamp(Math.floor(x), 0, POINTS - 2);
      const f = clamp(x - k, 0, 1);
      let wide = shape[k]! * (1 - f) + shape[k + 1]! * f;
      const place = (i + 0.5) * cell;
      const ahead = step(0.72, 0.95, (i + 0.5) / count);
      // The jaw carries the front of the tongue and the lower lip. Teeth that meet still leave gaps.
      wide *= 1 + (Math.max(0.6, jaw) - 1) * 0.75 * ahead;
      const mouth = step(0.87, 0.97, (i + 0.5) / count);
      wide *= 1 + mouth * (round > 0 ? -0.5 * round : -0.18 * round);
      const a = Math.abs(place - tipAt);
      wide = Math.min(wide, tip + a * a * 0.9);
      const b = Math.abs(place - backAt);
      wide = Math.min(wide, back + b * b * 0.28);
      const c = Math.max(0, size - place - cell);
      wide = Math.min(wide, lips + c * c * 1.1);
      d[i] = Math.max(0, wide);
      if (i > count * 0.35 && d[i]! <= least) {
        least = d[i]!;
        where = i;
      }
    }
    this.#tract.reach(d, clamp(at[NOSE]! + 0.18 * this.#throat.nasal * at[VOICE]!, 0, 1) ** 1.5 * 1.1, 1.3 * Math.max(0, round) - 0.7 * Math.max(0, -round) + spare, CHUNK);
    return where;
  }
}
