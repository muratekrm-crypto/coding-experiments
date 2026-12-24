import type { Rng } from '../../engine/rng.ts';
import type { AudioEngine } from '../engine.ts';
import { clamp, dB } from '../sfx/dsp.ts';
import type { Play } from './arrange.ts';
import { Clarinet, type Move } from './clarinet.ts';
import type { Cue } from './conductor.ts';
import { KIT, type Kit, type KitName } from './kit.ts';
import { REED_HZ } from './reeds.ts';
import { BELCH_COUNT, belchHz, BOX_HZ, FERRY_HZ, MANDOLIN_COUNT, mandolinHz, MANDOLIN_LOW, MANDOLIN_STEP, TUBA_COUNT, tubaHz, TUBA_LOW, TUBA_STEP } from './seaside.ts';
import { CHAIRS, CITY_CHAIRS, levelOf, type Chair, type Tone } from './song.ts';
import { BELL_HZ, type BellName, HORNS_COUNT, hornsHz, HORNS_LOW, HORNS_STEP, KANUN_COUNT, kanunHz, KANUN_LOW, KANUN_STEP } from './street.ts';
import { BASS_COUNT, bassHz, BASS_LOW, BASS_STEP, SAZ_COUNT, sazHz, SAZ_LOW, SAZ_STEP } from './strings.ts';
import { COMB_COUNT, combHz, COMB_LOW, COMB_STEP, PIN_COUNT, pinHz, PIN_LOW, PIN_STEP, UKE_COUNT, ukeHz, UKE_LOW, UKE_STEP } from './toys.ts';

/** Level in dB and place of every chair, all in one place. Takes come equally loud. */
export const MIX: Record<Chair, { gain: number; pan: number }> = {
  lute: { gain: -3.5, pan: -0.28 },
  reed: { gain: -12.5, pan: 0.26 },
  bass: { gain: -7, pan: 0 },
  pad: { gain: -14, pan: -0.1 },
  drum: { gain: -5, pan: 0.08 },
  jingle: { gain: -14, pan: 0.42 },
  hands: { gain: -13, pan: -0.45 },
  voices: { gain: -11, pan: 0 },
  box: { gain: -5, pan: -0.16 },
  mandolin: { gain: -6, pan: 0.36 },
  tuba: { gain: -8, pan: -0.06 },
  sea: { gain: -14.5, pan: 0.5 },
  comb: { gain: -6, pan: -0.14 },
  uke: { gain: -10, pan: 0.3 },
  felt: { gain: -6.5, pan: 0.06 },
  speck: { gain: -5, pan: 0.2 },
  brass: { gain: -10, pan: 0.2 },
  kanun: { gain: -7, pan: 0.32 },
  extra: { gain: -5.5, pan: -0.34 },
  bell: { gain: -10, pan: 0.46 },
};
const DRUMS: Record<string, { take: KitName; n: number; gain: number }> = {
  D: { take: 'dum', n: 3, gain: 2.5 }, T: { take: 'tek', n: 4, gain: -2 }, K: { take: 'ka', n: 4, gain: -4 }, P: { take: 'slap', n: 2, gain: -5 },
  J: { take: 'tap', n: 3, gain: 0 }, S: { take: 'shiver', n: 2, gain: 4 }, Z: { take: 'shake', n: 3, gain: -4 }, C: { take: 'clap', n: 4, gain: 0 },
  I: { take: 'zil', n: 2, gain: 5.8 },
};
const DARBUKA: typeof DRUMS = { ...DRUMS, D: { take: 'doum', n: 3, gain: 2.5 }, T: { take: 'rim', n: 4, gain: -2 }, K: { take: 'ring', n: 4, gain: -4 } };
/** The drums in the belly: felt, fingers, a cat's bell, a cog. */
const FELT: typeof DRUMS = {
  D: { take: 'pom', n: 3, gain: 4 }, T: { take: 'pat', n: 3, gain: -3 }, K: { take: 'finger', n: 3, gain: -6 }, I: { take: 'collar', n: 2, gain: -3 }, J: { take: 'cog', n: 4, gain: -8 },
};
const SPECK: typeof DRUMS = { D: { take: 'pea', n: 2, gain: 1 }, K: { take: 'cog', n: 4, gain: -9 } };
/** What the neighbours of Act IV have in their hands, in dB. */
const HANDY: Partial<Record<KitName, number>> = { spoon: -3.5, davul: 2, snapper: -1, drip: -3, stomp: 0, hiss: -6, typing: -1.5, thump: 0, wheels: -2.5, clap: -3.5, shake: -2, tap: -2 };
/** What the choir's "haa" is sung on. */
const HAA_HZ = 293.66;
/** Everybody together, in dB. The effects are what the game is played with; but the beat says when, and must be heard through all of them. */
const ALL = 1;
/** Notes that may sound at the same time; the oldest makes room. */
export const MAX_NOTES = 40;
/** The same for all toys together (Act III). They have their own, so that neither band takes the other's. */
export const MAX_TOYS = 22;

/** Bells ring in the octave they were cast for. */
const fold = (rate: number): number => rate * 2 ** -Math.round(Math.log2(rate) * 0.999);

/** Who is told to stop, and how fast (seconds) it dies away then. The others end by themselves. */
const FADE: Partial<Record<Chair, number>> = { lute: 0.045, bass: 0.05, pad: 0.035, box: 0.022, mandolin: 0.03, tuba: 0.045, brass: 0.04, kanun: 0.05 };

interface Strip {
  input: GainNode;
  dull: BiquadFilterNode | null;
  pan: StereoPannerNode;
}

/** One sound that is on its way or in the air. */
interface Sound {
  chair: Chair;
  src: AudioBufferSourceNode[];
  /** Speed of each source when it plays its note. */
  rate: number[];
  amp: GainNode;
  extra: AudioNode[];
  start: number;
  end: number;
}

export interface Pace {
  /** Seconds of an eighth */
  eighth: number;
  /** Position in bars of an eighth of this bar */
  at(eighth: number): number;
}

/** The players: turns the arranger's wishes into sounds, and into cues that can be taken back. */
export class Band {
  /** The scene's own volume. */
  readonly out: GainNode;
  private readonly door: GainNode;
  /** The toys' own ways out, by level less one, once a song has any. */
  private readonly insides: GainNode[] = [];
  private readonly strips: Partial<Record<Chair, Strip>> = {};
  private readonly sounds = new Set<Sound>();
  private reed: Clarinet | null = null;
  private counted = 0;
  private city = false;
  private readonly ctx: BaseAudioContext;
  tonic = 293.66;

  constructor(private readonly audio: AudioEngine, private readonly kit: Kit, private readonly rng: Rng) {
    const ctx = (this.ctx = audio.ctx!);
    this.out = new GainNode(ctx, { gain: 1 });
    this.door = new GainNode(ctx, { gain: dB(ALL) });
    this.out.connect(this.door).connect(audio.input('music'));
    for (const c of CHAIRS) if (levelOf(c) === 0 && !CITY_CHAIRS.has(c)) this.sit(c, this.out);
  }

  private sit(c: Chair, out: AudioNode): void {
    const s: Strip = { input: new GainNode(this.ctx, { gain: dB(MIX[c].gain) }), dull: null, pan: new StereoPannerNode(this.ctx, { pan: MIX[c].pan }) };
    s.input.connect(s.pan).connect(out);
    this.strips[c] = s;
  }

  /** Where a chair's sound goes. */
  private wayOut(c: Chair): AudioNode {
    return this.insides[levelOf(c) - 1] ?? this.out;
  }

  /** Volume of everybody, or of the toys on `level` and deeper alone. */
  volume(gain: number, t: number, tau: number, level = 0): void {
    if (level === 0) this.out.gain.setTargetAtTime(gain, t, tau);
    for (const g of this.insides.slice(Math.max(0, level - 1))) g.gain.setTargetAtTime(gain * dB(ALL), t, tau);
  }

  /** Sits down for a song. `toys`: it has parts for the bands inside. They stay from then on. */
  dress(tonic: number, tone: Partial<Record<Chair, Tone>> = {}, toys = false, city = false): void {
    this.tonic = tonic;
    this.city = city;
    if (city && !this.strips.brass) for (const c of CITY_CHAIRS) this.sit(c, this.out);
    if (toys && !this.insides.length) {
      for (const level of [1, 2]) {
        const g = new GainNode(this.ctx, { gain: dB(ALL) });
        g.connect(this.audio.input('music', false, level));
        this.insides.push(g);
      }
      for (const c of CHAIRS) if (levelOf(c) > 0) this.sit(c, this.wayOut(c));
    }
    for (const c of CHAIRS) {
      const s = this.strips[c], t = tone[c] ?? {}, now = this.audio.now;
      if (!s) continue;
      this.shift[c] = (t.shift ?? 0) * 100;
      if (c === 'drum') this.skins = t.as === 'darbuka' ? DARBUKA : DRUMS;
      s.input.gain.setTargetAtTime(dB(MIX[c].gain + (t.gain ?? 0)), now, 0.05);
      s.pan.pan.setTargetAtTime(t.pan ?? MIX[c].pan, now, 0.05);
      s.dull?.disconnect();
      s.input.disconnect();
      s.dull = t.dull === undefined ? null : new BiquadFilterNode(this.ctx, { type: 'lowpass', frequency: t.dull, Q: -3 });
      if (s.dull) s.input.connect(s.dull).connect(s.pan);
      else s.input.connect(s.pan);
    }
  }
  private skins = DRUMS;
  private readonly shift = Object.fromEntries(CHAIRS.map((c) => [c, 0])) as Record<Chair, number>;

  get notes(): number {
    return this.sounds.size;
  }

  private get toys(): number {
    let n = 0;
    for (const s of this.sounds) if (levelOf(s.chair) > 0) n++;
    return n;
  }

  /** Mutes all but these, for listening to one player. */
  solo(chairs: readonly Chair[] | null): void {
    for (const c of CHAIRS) this.strips[c]?.pan.disconnect();
    for (const c of CHAIRS) if (!chairs || chairs.includes(c)) this.strips[c]?.pan.connect(this.wayOut(c));
  }

  /** What is needed to play this. `next`: when the same player starts again, in eighths. */
  cues(p: Play, pace: Pace, next: number, nervous: number): Cue[] {
    const hz = (c: number): number => this.tonic * 2 ** ((c + this.shift[p.chair]) / 1200);
    const level = levelOf(p.chair);
    const at = (e: number, late: number, run: (t: number) => void, undo?: () => void): Cue => ({ pos: pace.at(e), late, run, undo, ...(level > 0 && { level }) });
    if (p.chair === 'reed') {
      const voice = this.wind();
      if (!voice) return [];
      const moves = voice.note({
        hz: hz(p.pitch[0]!), upper: hz(p.upper ?? p.pitch[0]!), len: p.len, eighth: pace.eighth, vel: p.vel, slide: p.slide ?? false, fall: p.fall ?? false,
        trill: p.trill ?? false, mordent: p.mordent ?? false, short: p.short ?? false, tied: p.tied ?? false, nervous,
      }, next - (p.at + p.len) < 0.06);
      return moves.map((m: Move) => at(p.at + m.at, p.late + m.late, m.run));
    }
    // Everything else: a sound that starts, and mostly also one moment at which it is told to stop.
    // Its end may be sent off first: a short note that is late, in a bar that is suddenly quick. So each of the two asks if the other has been.
    let s: Sound | null = null, off = Infinity;
    const fade = p.what === 'belch' ? undefined : FADE[p.chair], tau = p.short ? Math.min(0.018, fade ?? 0) : (fade ?? 0);
    const starts = at(p.at, p.late, (t) => {
      s = this.begin(p, t, hz, pace);
      if (s && off < Infinity) this.end(s, Math.max(t, off), tau);
    }, () => {
      if (s) this.forget(s);
      s = null;
    });
    if (fade === undefined) return [starts];
    const len = p.short ? p.len * 0.5 : p.len;
    return [starts, at(p.at + len, p.chair === 'pad' || p.chair === 'box' ? -0.012 : 0, (t) => {
      off = t;
      if (s) this.end(s, t, tau);
    }, () => {
      const was = off;
      off = Infinity;
      if (!s || was === Infinity) return;
      s.amp.gain.cancelScheduledValues(Math.max(was, s.start));
      // It rings on, until told otherwise. (`stop` counts as often as it is called; the last call holds.)
      s.end = s.src.reduce((e, x) => Math.max(e, x.loop ? Infinity : s!.start + x.buffer!.duration / x.playbackRate.value), 0);
      for (const x of s.src) x.stop(s.start + 60);
    })];
  }

  private begin(p: Play, t: number, hz: (c: number) => number, pace: Pace): Sound | null {
    const { ctx, kit, rng } = this, amp = new GainNode(ctx, { gain: 0 });
    const s: Sound = { chair: p.chair, src: [], rate: [], amp, extra: [], start: t, end: t };
    const add = (buffer: AudioBuffer | null, rate: number, when: number, offset = 0, loop = false): AudioBufferSourceNode | null => {
      if (!buffer) return null;
      const src = new AudioBufferSourceNode(ctx, { buffer, playbackRate: rate, loop });
      src.start(when, offset);
      s.src.push(src);
      s.rate.push(rate);
      s.end = Math.max(s.end, loop ? Infinity : when + buffer.duration / rate);
      return src;
    };
    const vel = clamp(p.vel);
    const to = this.strips[p.chair]?.input;
    if (!to) return null;
    if (p.chair === 'lute') {
      const hard: KitName = vel > 0.63 ? 'sazHard' : 'sazSoft';
      const order = p.up ? [...p.pitch].reverse() : p.pitch;
      order.forEach((c, k) => {
        const f = hz(c), i = Math.round(clamp((12 * Math.log2(f / SAZ_LOW)) / SAZ_STEP, 0, SAZ_COUNT - 1)), rate = f / sazHz(i);
        // The pick crosses the strings in a hundredth of a second; the first of them is on the beat.
        const when = t + k * (p.up ? 0.007 : 0.011);
        const src = add(kit.ready(hard, i) ?? kit.ready('sazHard', i), rate, when);
        if (!src) return;
        src.connect(amp);
        if (p.pitch.length > 1) return;
        const r = src.playbackRate;
        if (p.slide) {
          r.setValueAtTime(rate * 2 ** (-2 / 12), when);
          r.setTargetAtTime(rate, when + 0.05, 0.035);
        }
        if (p.mordent) {
          // Hammered on and pulled off: the pick does not move.
          r.setValueAtTime(hz(p.upper!) / sazHz(i), when + 0.06);
          r.setValueAtTime(rate, when + 0.12);
        } else if (p.trill) for (let x = 0.07, k2 = 1; x < p.len * pace.eighth - 0.06; x += 0.07, k2++) r.setValueAtTime(k2 % 2 ? hz(p.upper!) / sazHz(i) : rate, when + x);
        if (p.fall) r.setTargetAtTime(rate * 0.7, when + p.len * pace.eighth * 0.5, 0.15);
      });
      amp.gain.value = vel ** 1.25 * (p.pitch.length > 1 ? 0.62 : 1);
    } else if (p.chair === 'bass') {
      const f = hz(p.pitch[0]! - 2400), i = Math.round(clamp((12 * Math.log2(f / BASS_LOW)) / BASS_STEP, 0, BASS_COUNT - 1));
      const src = add(kit.ready('bass', i), f / bassHz(i), t);
      src?.connect(amp);
      amp.gain.value = vel ** 1.3;
    } else if (p.chair === 'pad') {
      const tone = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 900, Q: -1 }), g = amp.gain, f = tone.frequency, secs = p.len * pace.eighth;
      for (const c of p.pitch) add(kit.ready('reed'), hz(c) / REED_HZ, t, rng.range(0, 1.9), true)?.connect(tone);
      tone.connect(amp);
      s.extra.push(tone);
      if (p.vel > 0.8) {
        g.setTargetAtTime(1, t, 0.012);
        g.setTargetAtTime(0.42, t + 0.14, secs * 0.35);
        f.setValueAtTime(3400, t);
        f.setTargetAtTime(1300, t + 0.1, secs * 0.3);
      } else {
        g.setTargetAtTime(0.16, t, 0.06);
        g.setTargetAtTime(0.62, t + secs * 0.3, secs * 0.3);
        f.setTargetAtTime(2000, t + secs * 0.3, secs * 0.35);
      }
    } else if (p.chair === 'box') {
      // The bellows are pulled at the start of a note and let go after it. Both registers hang on the same air.
      const tone = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 1300 + 2300 * vel, Q: -2 }), g = amp.gain, secs = p.len * pace.eighth, up = p.upper! - p.pitch[0]!;
      for (const c of p.pitch) {
        const rate = hz(c) / BOX_HZ, src = add(kit.ready('musette'), rate, t, rng.range(0, 1.9), true);
        if (!src) continue;
        src.connect(tone);
        const r = src.playbackRate, to = (v: number, when: number): unknown => r.setValueAtTime(v, t + when);
        if (p.slide) {
          to(rate * 2 ** (-1.6 / 12), 0);
          r.setTargetAtTime(rate, t + 0.03, 0.03);
        }
        if (p.mordent) (to(rate * 2 ** (up / 1200), 0.055), to(rate, 0.115));
        else if (p.trill) for (let x = 0.075, k = 1; x < secs - 0.05; x += 0.075, k++) to(k % 2 ? rate * 2 ** (up / 1200) : rate, x);
        // Runs out of air, and of pitch.
        if (p.fall) r.setTargetAtTime(rate * 2 ** (-2.6 / 12), t + secs * 0.5, secs * 0.3);
      }
      tone.connect(amp);
      s.extra.push(tone);
      const level = vel ** 1.3 * (p.pitch.length > 1 ? 0.72 : 1);
      g.setTargetAtTime(level, t, 0.005);
      g.setTargetAtTime(level * 0.72, t + 0.07, 0.12);
      if (p.fall) {
        g.setTargetAtTime(level * 0.2, t + secs * 0.5, secs * 0.25);
        tone.frequency.setTargetAtTime(900, t + secs * 0.4, secs * 0.3);
      } else if (secs > 0.5) g.setTargetAtTime(level * 0.95, t + 0.2, secs * 0.3);
    } else if (p.chair === 'mandolin') {
      const f = hz(p.pitch[0]!), i = Math.round(clamp((12 * Math.log2(f / MANDOLIN_LOW)) / MANDOLIN_STEP, 0, MANDOLIN_COUNT - 1));
      const src = add(kit.ready('mandolin', i), f / mandolinHz(i), t);
      src?.connect(amp);
      if (src && p.mordent) (src.playbackRate.setValueAtTime(hz(p.upper!) / mandolinHz(i), t + 0.05), src.playbackRate.setValueAtTime(f / mandolinHz(i), t + 0.1));
      amp.gain.value = vel ** 1.25;
    } else if (p.chair === 'tuba') {
      const f = hz(p.pitch[0]! - 1200), rude = p.what === 'belch';
      if (rude) {
        // Whichever of the two pitches lies nearer, any of its takes.
        const side = Math.abs(Math.log(f / belchHz(0))) < Math.abs(Math.log(f / belchHz(1))) ? 0 : 1, i = side + 2 * rng.int(BELCH_COUNT / 2);
        add(kit.ready('belch', i), f / belchHz(i), t)?.connect(amp);
      } else {
        const i = Math.round(clamp((12 * Math.log2(f / TUBA_LOW)) / TUBA_STEP, 0, TUBA_COUNT - 1));
        add(kit.ready('tuba', i), f / tubaHz(i), t)?.connect(amp);
      }
      amp.gain.value = vel ** 1.3;
    } else if (p.chair === 'sea') {
      add(p.what === 'ferry' ? kit.ready('ferry') : kit.ready('gull', rng.int(2)), p.what === 'ferry' ? (this.tonic / 2 / FERRY_HZ) : rng.range(0.92, 1.08), t)?.connect(amp);
      amp.gain.value = vel;
    } else if (p.chair === 'comb' || (p.chair === 'speck' && p.pitch.length > 0)) {
      // An octave above where it is written; the smallest one two, wherever that falls on its five teeth.
      const small = p.chair === 'speck', [low, step, n] = small ? [PIN_LOW, PIN_STEP, PIN_COUNT] : [COMB_LOW, COMB_STEP, COMB_COUNT];
      let f = hz(p.pitch[0]! + (small ? 2400 : 1200));
      while (small && f > 3000) f /= 2;
      const i = Math.round(clamp((12 * Math.log2(f / low)) / step, 0, n - 1));
      add(kit.ready(small ? 'pin' : 'comb', i), f / (small ? pinHz(i) : combHz(i)), t)?.connect(amp);
      amp.gain.value = vel ** 1.2;
    } else if (p.chair === 'brass') {
      for (const c of p.pitch) {
        const f = hz(c), i = Math.round(clamp((12 * Math.log2(f / HORNS_LOW)) / HORNS_STEP, 0, HORNS_COUNT - 1));
        add(kit.ready('horns', i), f / hornsHz(i), t)?.connect(amp);
      }
      amp.gain.value = vel ** 1.3 * (p.pitch.length > 1 ? 0.62 : 1.1);
    } else if (p.chair === 'kanun') {
      const f = hz(p.pitch[0]!), i = Math.round(clamp((12 * Math.log2(f / KANUN_LOW)) / KANUN_STEP, 0, KANUN_COUNT - 1)), rate = f / kanunHz(i), src = add(kit.ready('kanun', i), rate, t);
      src?.connect(amp);
      if (src && p.mordent) (src.playbackRate.setValueAtTime(hz(p.upper!) / kanunHz(i), t + 0.05), src.playbackRate.setValueAtTime(rate, t + 0.1));
      amp.gain.value = vel ** 1.25;
    } else if (p.chair === 'bell') {
      const name = p.what as KitName;
      if (name === 'comb') {
        const f = hz(p.pitch[0]! + 1200), i = Math.round(clamp((12 * Math.log2(f / COMB_LOW)) / COMB_STEP, 0, COMB_COUNT - 1));
        add(kit.ready('comb', i), f / combHz(i), t)?.connect(amp);
      } else add(kit.ready(name), fold(hz(p.pitch[0]!) / BELL_HZ[name as BellName]), t)?.connect(amp);
      amp.gain.value = vel ** 1.2;
    } else if (p.chair === 'extra') {
      const name = p.what as KitName;
      add(kit.ready(name, rng.int(KIT[name].n)), rng.range(0.98, 1.02), t)?.connect(amp);
      amp.gain.value = vel ** 1.3 * dB(HANDY[name] ?? 0);
    } else if (p.chair === 'uke') {
      (p.up ? [...p.pitch].reverse() : p.pitch).forEach((c, k) => {
        const f = hz(c), i = Math.round(clamp((12 * Math.log2(f / UKE_LOW)) / UKE_STEP, 0, UKE_COUNT - 1));
        add(kit.ready('uke', i), f / ukeHz(i), t + k * (p.up ? 0.006 : 0.012))?.connect(amp);
      });
      amp.gain.value = vel ** 1.25 * 0.62;
    } else if (p.what === 'haa' || p.what === 'hey') {
      const k = rng.int(2);
      add(p.what === 'haa' ? kit.ready('haa', k) : this.audio.bank.buffer('hey', k), rng.range(0.985, 1.015) * (p.what === 'haa' ? this.tonic / HAA_HZ : 1), t)?.connect(amp);
      amp.gain.value = vel * (p.what === 'haa' ? 1 : 0.9);
    } else {
      const d = (p.chair === 'felt' ? FELT : p.chair === 'speck' ? SPECK : this.skins)[p.what!];
      const k = d ? rng.int(d.n) : 0;
      if (d) add(kit.ready(d.take, k), rng.range(0.985, 1.015), t)?.connect(amp);
      amp.gain.value = d ? vel ** 1.4 * dB(d.gain) : 0;
    }
    if (!s.src.length) return null;
    amp.connect(to);
    this.sounds.add(s);
    const toy = levelOf(p.chair) > 0, kin = toy ? this.toys : this.sounds.size - this.toys;
    if (kin > (toy ? MAX_TOYS : MAX_NOTES)) this.steal(t, toy);
    return s;
  }

  /**
   * The oldest gives way. In the big band of the city, where it happens in every other bar: not one that is on its way out anyway, and rather a string that only
   * rings by then than a note that is held, which would leave a hole.
   */
  private steal(now: number, toy: boolean): void {
    let old: Sound | null = null;
    const held = (s: Sound): boolean => this.city && (s.chair === 'box' || s.chair === 'pad');
    for (const s of this.sounds) {
      if (levelOf(s.chair) > 0 !== toy || s.start >= now || (this.city && s.end <= now + 0.1)) continue;
      if (!old || (held(old) === held(s) ? s.start < old.start : held(old))) old = s;
    }
    if (old) this.end(old, Math.max(now, old.start), 0.01);
  }

  private end(s: Sound, t: number, tau: number): void {
    s.amp.gain.setTargetAtTime(0, t, tau);
    s.end = Math.min(s.end, t + tau * 8);
    for (const x of s.src) x.stop(t + tau * 8);
  }

  /** Never sounded: as if it had not been. */
  private forget(s: Sound): void {
    for (const x of s.src) {
      x.stop(0);
      x.disconnect();
    }
    s.amp.disconnect();
    for (const n of s.extra) n.disconnect();
    this.sounds.delete(s);
  }

  private wind(): Clarinet | null {
    if (!this.reed && this.kit.ready('wind') && this.kit.ready('sway')) this.reed = new Clarinet(this.ctx, this.kit, this.strips.reed!.input);
    return this.reed;
  }

  /** Forget the clarinet's movements from `t` on. */
  retract(t: number): void {
    this.reed?.retract(t);
  }

  /** Hands flat on the strings. */
  damp(t: number, tau = 0.03, spare: readonly Chair[] = []): void {
    for (const s of this.sounds) if (!spare.includes(s.chair) && s.end > t) this.end(s, t, tau);
    this.reed?.hush(t, tau);
  }

  /** A spring runs down: the toys on `level` and deeper sink off their notes, the box coughs up a last few, and is wound up again. Until `back` seconds from now. */
  runDown(t: number, level: number, back: number): void {
    const { kit, rng } = this;
    for (const s of this.sounds) {
      if (levelOf(s.chair) < level || s.end <= t) continue;
      s.src.forEach((x, i) => x.playbackRate.setTargetAtTime(s.rate[i]! * 0.35, t, 0.22));
      this.end(s, t + 0.12, 0.09);
    }
    const chair: Chair = level === 1 ? 'felt' : 'speck', strip = this.strips[chair];
    if (!strip) return;
    const fling = (name: KitName, i: number, at: number, gain: number, rate: number): void => {
      const buffer = kit.ready(name, i);
      if (!buffer) return;
      const src = new AudioBufferSourceNode(this.ctx, { buffer, playbackRate: rate }), amp = new GainNode(this.ctx, { gain: dB(gain) });
      src.connect(amp).connect(strip.input);
      src.start(t + at);
      this.sounds.add({ chair, src: [src], rate: [rate], amp, extra: [], start: t + at, end: t + at + buffer.duration / rate });
    };
    // The last teeth, ever slower and lower.
    for (let k = 0, at = 0.1; k < 5; k++, at += 0.09 + 0.05 * k) fling(level === 1 ? 'comb' : 'pin', 4 - k, at, -3 - 2.5 * k, 0.94 - 0.05 * k);
    // And then somebody finds the key: three turns, a click for every tooth.
    for (let turn = 0; turn < 3; turn++) for (let k = 0; k < 6; k++) fling('cog', rng.int(4), back - 1.05 + turn * 0.33 + k * 0.036, -5 + turn, (level === 1 ? 0.9 : 1.3) + 0.05 * turn + 0.02 * k);
  }

  /** The band falls over: every note that sounds slides off its string. */
  collapse(t: number): void {
    const { kit, rng } = this;
    for (const s of this.sounds) {
      if (s.end <= t) continue;
      s.src.forEach((x, i) => x.playbackRate.setTargetAtTime(s.rate[i]! * 0.12, t, 0.3));
      s.amp.gain.setTargetAtTime(0, t + 0.35, 0.18);
      // Slower means longer.
      s.end = Math.max(s.end, t + 1.6);
      for (const x of s.src) x.stop(t + 1.6);
    }
    this.reed?.collapse(t);
    // Then the things themselves.
    const fling = (name: KitName, i: number, at: number, gain: number, chair: Chair, rate = 1): void => {
      const buffer = kit.ready(name, i);
      if (!buffer) return;
      const src = new AudioBufferSourceNode(this.ctx, { buffer, playbackRate: rate }), amp = new GainNode(this.ctx, { gain: dB(gain) });
      src.connect(amp).connect(this.strips[chair]!.input);
      src.start(t + at);
      this.sounds.add({ chair, src: [src], rate: [rate], amp, extra: [], start: t + at, end: t + at + buffer.duration / rate });
    };
    fling('snap', 0, 0.1, 6, 'lute');
    for (let k = 0, at = 0.18; k < 6; k++, at += 0.2 - k * 0.026) fling(k % 2 ? 'dum' : 'slap', k % 2, at, 5 - k * 1.5, 'drum', rng.range(0.75, 1.3) - k * 0.03);
    fling('drop', 0, 0.62, 9, 'jingle');
    fling('squeak', 0, 1.62, 6, 'reed', 0.8);
  }

  /** Takes apart what has ended. Call once per frame. */
  sweep(now: number): void {
    for (const s of this.sounds) {
      if (s.end + 0.05 > now) continue;
      for (const x of s.src) x.disconnect();
      for (const n of s.extra) n.disconnect();
      s.amp.disconnect();
      this.sounds.delete(s);
    }
    // For the engine's count.
    let nodes = 2 + Object.keys(this.strips).length * 2 + this.insides.length + (this.reed?.nodes.length ?? 0);
    for (const s of this.sounds) nodes += s.src.length + 1 + s.extra.length;
    this.audio.loopNodes += nodes - this.counted;
    this.counted = nodes;
  }

  dispose(): void {
    for (const s of this.sounds) this.forget(s);
    this.reed?.dispose();
    for (const c of CHAIRS) {
      this.strips[c]?.input.disconnect();
      this.strips[c]?.pan.disconnect();
    }
    for (const g of this.insides) g.disconnect();
    this.out.disconnect();
    this.door.disconnect();
    this.audio.loopNodes -= this.counted;
    this.counted = 0;
  }
}
