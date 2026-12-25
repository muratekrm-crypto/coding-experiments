// The mix (docs/SPEC.md, "Sound and music": Mix, Effects, Podcast preset; M6-10), the offline half. The
// engine (src/audio/engine.ts) runs here on a stand-in for Web Audio that keeps time, counts sources and
// ends them, so the voice cap, the merging, the wander, the podcast preset and the recovery of a stopped
// context are the engine's own code at work. The ceiling is checked as the WaveShaperNode applies it (the
// Web Audio specification's interpolation) against the worst input the mix can give it. The browser half
// (tests/e2e/audio.spec.ts) renders the real graph offline and measures its output.

import { afterEach, describe, expect, it } from 'vitest';
import { AudioEngine } from '../../src/audio/engine.ts';
import { CUES, cueOf, soundKind, vary } from '../../src/audio/cues.ts';
import {
  CEILING_KNEE,
  FOLD_MAX,
  LIMITER,
  MAX_VOICES,
  MERGE_GAP,
  PODCAST_EFFECTS,
  TRIM,
  busLevels,
  ceiling,
  ceilingCurve,
  fader,
  limiterMakeup,
  shapeSample,
} from '../../src/audio/mix.ts';
import { BURST_MERGE, CREW_SOURCES, Sfx, crackleLevel, crewLevel, engineLevel, swarmLevel, textureLevel } from '../../src/audio/sfx.ts';
import { PEAK_LIMIT, buildAll, type SoundName } from '../../src/audio/synth.ts';
import { renderBand } from '../../src/audio/band.ts';
import { buildKit } from '../../src/audio/kit.ts';
import { MOODS } from '../../src/content/music.ts';
import { ZONES } from '../../src/content/zones.ts';
import { DEFAULT_SETTINGS, SettingsStore, effectiveMusic, type KeyValueStore } from '../../src/platform/settings.ts';
import { SETTING_SECTIONS } from '../../src/ui/settings.ts';
import { SRC_BRUSH, SRC_FLIES, SRC_RIDE } from '../../src/sim/state.ts';
import { newSim } from '../rules/helpers.ts';

// ---------------------------------------------------------------- a stand-in for Web Audio

class Param {
  value: number;
  constructor(v: number) {
    this.value = v;
  }
  setTargetAtTime(v: number): void {
    this.value = v;
  }
  cancelScheduledValues(): void {}
}

class Node0 {
  connect<T>(n: T): T {
    return n;
  }
  disconnect(): void {}
}

class Gain extends Node0 {
  gain = new Param(1);
}

class Source extends Node0 {
  buffer: { duration: number } | null = null;
  loop = false;
  playbackRate = new Param(1);
  onended: (() => void) | null = null;
  startAt = -1;
  stopAt = Infinity;
  done = false;
  private readonly ctx: FakeContext;
  constructor(ctx: FakeContext) {
    super();
    this.ctx = ctx;
  }
  start(t = 0): void {
    this.startAt = t;
    this.ctx.sources.push(this);
    this.ctx.active.push(this);
  }
  stop(t = 0): void {
    this.stopAt = Math.min(this.stopAt, t);
  }
  get endsAt(): number {
    const natural = this.loop ? Infinity : this.startAt + this.buffer!.duration / this.playbackRate.value;
    return Math.min(natural, Math.max(this.stopAt, this.startAt));
  }
}

class FakeContext {
  currentTime = 0;
  state = 'running';
  readonly destination = new Node0();
  readonly sources: Source[] = [];
  /** The sources not yet ended. */
  active: Source[] = [];
  private readonly listeners: (() => void)[] = [];
  createGain(): Gain {
    return new Gain();
  }
  createBufferSource(): Source {
    return new Source(this);
  }
  createBuffer(_ch: number, length: number, sr: number): { length: number; duration: number; copyToChannel(): void } {
    return { length, duration: length / sr, copyToChannel: () => undefined };
  }
  createDynamicsCompressor(): Node0 & { threshold: Param; knee: Param; ratio: Param; attack: Param; release: Param } {
    return Object.assign(new Node0(), { threshold: new Param(0), knee: new Param(0), ratio: new Param(0), attack: new Param(0), release: new Param(0) });
  }
  createWaveShaper(): Node0 & { curve: Float32Array | null; oversample: string } {
    return Object.assign(new Node0(), { curve: null as Float32Array | null, oversample: 'none' });
  }
  addEventListener(_t: string, fn: () => void): void {
    this.listeners.push(fn);
  }
  private become(st: string): void {
    if (st === this.state) return;
    this.state = st;
    for (const fn of this.listeners) fn();
  }
  resume(): Promise<void> {
    this.become('running');
    return Promise.resolve();
  }
  suspend(): Promise<void> {
    this.become('suspended');
    return Promise.resolve();
  }
  /** The browser stops it on its own. */
  interrupt(): void {
    this.become('suspended');
  }
  /** Time passes (only while running, as the audio clock does); sources that have finished end. */
  advance(dt: number): void {
    if (this.state === 'running') this.currentTime += dt;
    const was = this.active;
    this.active = [];
    for (const s of was) {
      // (to a nanosecond: a source stopped at the moment another starts does not overlap it)
      if (s.endsAt <= this.currentTime + 1e-9) {
        s.done = true;
        s.onended?.();
      } else this.active.push(s);
    }
  }
  /** Sources sounding now. */
  get live(): number {
    return this.active.filter((s) => !s.done && s.startAt <= this.currentTime + 1e-9).length;
  }
}

const g = globalThis as unknown as { AudioContext?: unknown };
const realAudioContext = g.AudioContext;
let made: FakeContext[] = [];
afterEach(() => {
  g.AudioContext = realAudioContext;
  made = [];
});

/** An engine started on the stand-in, as the first gesture starts it. */
function started(): { engine: AudioEngine; ctx: FakeContext } {
  g.AudioContext = class extends FakeContext {
    constructor() {
      super();
      made.push(this);
    }
  };
  const engine = new AudioEngine();
  engine.setVolumes({ master: 1, music: 1, sfx: 1, ambience: 1, ui: 1 });
  engine.start();
  return { engine, ctx: made.at(-1)! };
}

const ONE_SHOTS = ['tick0', 'tick5', 'pop0', 'pop1', 'pop2', 'pop3', 'tally', 'beep', 'printer', 'register', 'land', 'dull', 'tile', 'stamp', 'drawer', 'set', 'pickup', 'chalk', 'splash', 'bell', 'chord', 'jingle', 'fanfare', 'sting', 'thump'] as const;

// ---------------------------------------------------------------- the ceiling

describe('the ceiling after the limiter', () => {
  const curve = ceilingCurve();

  it('passes everything below its knee untouched and never gives out more than -1 dBFS, whatever comes in', () => {
    expect(curve.length % 2).toBe(1);
    expect(curve[(curve.length - 1) / 2]).toBe(0); // silence stays silence: no constant offset
    let top = 0;
    for (let i = 0; i < curve.length; i++) {
      top = Math.max(top, Math.abs(curve[i]));
      if (i > 0) expect(curve[i]).toBeGreaterThanOrEqual(curve[i - 1]); // it never folds back
      expect(curve[i]).toBeCloseTo(-curve[curve.length - 1 - i], 6); // the same both ways
    }
    expect(top).toBeLessThanOrEqual(PEAK_LIMIT);
    for (let x = -CEILING_KNEE; x <= CEILING_KNEE; x += 0.001) expect(Math.abs(shapeSample(curve, x) - x)).toBeLessThan(1e-6);
    // as the node applies it, from silence to far past full scale (a mix may sum to several times it)
    let out = 0;
    for (let x = -8; x <= 8; x += 1 / 4096) out = Math.max(out, Math.abs(shapeSample(curve, x)));
    expect(out).toBeLessThanOrEqual(PEAK_LIMIT);
    expect(20 * Math.log10(out)).toBeLessThan(-1);
    // the bend is smooth: no corner at the knee
    const d = 1e-4;
    expect((ceiling(CEILING_KNEE + d) - ceiling(CEILING_KNEE)) / d).toBeCloseTo(1, 2);
  });

  it('holds the busiest mix the game can make under -1 dBFS, even with the limiter adding its full make-up gain and doing nothing else', () => {
    // the limiter's settings and the most it can raise a signal (its make-up gain, about +3.4 dB)
    expect(LIMITER).toMatchObject({ threshold: -6, ratio: 20 });
    const makeup = limiterMakeup();
    expect(20 * Math.log10(makeup)).toBeCloseTo(3.42, 1);
    // the busiest input: the whole band at its full layers, every loop at its ceiling, and the loudest
    // one-shots that fit under the cap all at their peaks at the same instant, every slider at 100%
    const bank = buildAll();
    const peakOf = (b: Float32Array): number => b.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
    const row = MOODS[0];
    const band = renderBand(row, buildKit(), 7, 48000, 6, () => ({ zones: ZONES.length, records: true })).samples;
    const loops: [SoundName, number][] = [
      ['brush', textureLevel(1e6).gain],
      ['scrape', textureLevel(1e6).gain],
      ['vac', textureLevel(1e6).gain],
      ['deck', textureLevel(1e6).gain],
      ['engine', engineLevel(9, 6).gain],
      ['vacMotor', 0.5],
      ['crackle', crackleLevel(1e6).gain],
      ['shimmer', 0.9],
      ['swarm', swarmLevel(1e6).gain],
      ['crew', crewLevel(1e6).gain],
      ['buzz', 0.9],
      ['rattle', 1],
      ['rattle', 1],
      ['room', 0.6],
    ];
    const oneShotPeaks = [...bank.entries()]
      .filter(([n]) => !loops.some(([l]) => l === n))
      .map(([, b]) => peakOf(b))
      .sort((a, b) => b - a)
      .slice(0, MAX_VOICES - loops.length - 1);
    const worst = peakOf(band) + loops.reduce((a, [n, gn]) => a + peakOf(bank.get(n)!) * gn, 0) + oneShotPeaks.reduce((a, x) => a + x, 0);
    expect(worst).toBeGreaterThan(3); // far past full scale before the master
    const out = Math.abs(shapeSample(curve, worst * fader(1) * makeup * TRIM));
    expect(out).toBeLessThanOrEqual(PEAK_LIMIT);
    // and the band with every loop, sample by sample
    let peak = 0;
    for (let i = 0; i < band.length; i++) {
      let x = band[i];
      for (const [n, gn] of loops) {
        const b = bank.get(n)!;
        x += b[i % b.length] * gn;
      }
      peak = Math.max(peak, Math.abs(shapeSample(curve, x * makeup * TRIM)));
    }
    expect(peak).toBeLessThanOrEqual(PEAK_LIMIT);
    console.log(`busiest input ${(20 * Math.log10(worst)).toFixed(1)} dBFS at the master (every voice at its peak at once); out of the ceiling ${(20 * Math.log10(out)).toFixed(2)} dBFS; band and loops sample by sample ${(20 * Math.log10(peak)).toFixed(2)} dBFS`);
  });
});

// ---------------------------------------------------------------- the five sliders and the podcast preset

describe('the five sliders and the podcast preset', () => {
  const mem = (): KeyValueStore => {
    const m = new Map<string, string>();
    return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
  };

  it('lets each slider move its own bus only', () => {
    const base = { master: 0.8, music: 0.6, sfx: 0.8, ambience: 0.6, ui: 0.7 };
    const at = busLevels(base, false);
    for (const k of ['master', 'music', 'sfx', 'ambience', 'ui'] as const) {
      const moved = busLevels({ ...base, [k]: 0.3 }, false);
      expect(moved[k]).toBeCloseTo(fader(0.3), 9);
      for (const o of ['master', 'music', 'sfx', 'ambience', 'ui'] as const) if (o !== k) expect(moved[o]).toBe(at[o]);
    }
    // and the settings offer all five in the sound section, with the preset and the music
    const sound = SETTING_SECTIONS.find((s) => s.title === 'set.sec.sound')!;
    expect(sound.rows.map((r) => r.key)).toEqual(['volMaster', 'volMusic', 'volSfx', 'volAmbience', 'volUi', 'podcast', 'music']);
  });

  it('turns the music off, lowers the effects and the ambience by 6 dB, leaves the interface and the master, and changes no stored value', () => {
    const v = { master: 0.8, music: 0.6, sfx: 0.8, ambience: 0.6, ui: 0.7 };
    const off = busLevels(v, false);
    const on = busLevels(v, true);
    expect(PODCAST_EFFECTS).toBe(0.5);
    expect(on.music).toBe(0);
    expect(on.sfx).toBeCloseTo(off.sfx * 0.5, 12);
    expect(20 * Math.log10(on.sfx / off.sfx)).toBeCloseTo(-6.02, 2);
    expect(on.ambience).toBeCloseTo(off.ambience * 0.5, 12);
    expect(on.ui).toBe(off.ui);
    expect(on.master).toBe(off.master);
    // in the store: the preset is one value; the sliders and the mood stay as the player set them
    const store = new SettingsStore(mem());
    store.set('music', 'closing');
    store.set('volSfx', 55);
    store.set('podcast', true);
    expect(effectiveMusic(store.s)).toBe('off');
    expect(store.s.music).toBe('closing');
    expect(store.s.volSfx).toBe(55);
    store.set('podcast', false);
    expect(effectiveMusic(store.s)).toBe('closing');
    expect({ ...store.s, bindings: {} }).toEqual({ ...DEFAULT_SETTINGS, music: 'closing', volSfx: 55, bindings: {} });
  });

  it('leaves the preset when a mood is chosen in the settings, and shows Off while it is on', () => {
    const store = new SettingsStore(mem());
    const row = SETTING_SECTIONS.flatMap((s) => s.rows).find((r) => r.key === 'music')!;
    if (row.kind !== 'choice' || !row.pick || !row.shown) throw new Error('the music row picks and shows for itself');
    store.set('podcast', true);
    expect(row.shown(store.s)).toBe('off');
    row.pick(store, 'off');
    expect(store.s.podcast).toBe(true);
    row.pick(store, 'lunch');
    expect(store.s.podcast).toBe(false);
    expect(effectiveMusic(store.s)).toBe('lunch');
    expect(row.shown(store.s)).toBe('lunch');
  });

  it('keeps only the cues that carry information: the table says which, and the engine plays no others', () => {
    // every sound in the bank has a row, on the bus its kind belongs to
    const kinds = new Set([...buildAll().keys()].map(soundKind));
    expect([...kinds].sort()).toEqual(Object.keys(CUES).sort());
    const info = Object.keys(CUES).filter((k) => CUES[k].info).sort();
    expect(info).toEqual(['beep', 'bell', 'buzz', 'chord', 'dowse', 'dull', 'fanfare', 'fill', 'jingle', 'plaque', 'printer', 'register', 'shutter', 'stamp', 'sting', 'thump', 'ui']);
    expect(Object.keys(CUES).filter((k) => CUES[k].bus === 'ambience').sort()).toEqual(['buzz', 'crew', 'room', 'swarm']);
    expect(Object.keys(CUES).filter((k) => CUES[k].bus === 'ui').sort()).toEqual(['shutter', 'ui']);
    // the engine: with the preset on, decoration is counted and not played, information is played
    const { engine, ctx } = started();
    engine.setPodcast(true);
    for (const n of ['tick0', 'tile', 'drawer', 'pop2', 'land', 'chalk'] as SoundName[]) engine.play(n);
    expect(ctx.sources.length).toBe(0);
    expect(engine.quieted).toBe(6);
    for (const n of ['register', 'bell', 'printer', 'dull', 'thump', 'stamp'] as SoundName[]) engine.play(n);
    expect(ctx.sources.length).toBe(6);
    // an event may say otherwise: the bell rung for nothing is decoration, the ending's plate is information
    engine.play('bell', { info: false });
    engine.play('set', { info: true });
    expect(ctx.sources.length).toBe(7);
    // decoration's loops wait while the preset is on, and come in when it is turned off; information's run
    const brush = engine.loop('brush');
    const buzz = engine.loop('buzz');
    brush.setGain(0.5);
    buzz.setGain(0.5);
    expect(engine.probe().loops).toEqual({ brush: 0, buzz: 1 });
    engine.setPodcast(false);
    expect(engine.probe().loops).toEqual({ brush: 1, buzz: 1 });
    engine.setPodcast(true);
    expect(engine.probe().loops).toEqual({ brush: 0, buzz: 1 });
  });
});

// ---------------------------------------------------------------- the voice cap

describe('the voice cap', () => {
  it('never counts more than 24 voices under a burst, merges what is past the cap, and drops nothing', () => {
    const { engine, ctx } = started();
    expect(MAX_VOICES).toBe(24);
    // 400 plays of 25 different short sounds in one instant
    for (let i = 0; i < 400; i++) engine.play(ONE_SHOTS[i % ONE_SHOTS.length]);
    const p = engine.probe();
    expect(p.peakVoices).toBeLessThanOrEqual(MAX_VOICES);
    expect(p.voices).toBeLessThanOrEqual(MAX_VOICES);
    expect(p.dropped).toBe(0);
    // each play is a source of its own or folded into another: none lost; in one instant nothing has been
    // heard long enough to give way, so all past the cap are folded in
    expect(ctx.sources.length + p.merged).toBe(400);
    expect(ctx.sources.length).toBeLessThanOrEqual(MAX_VOICES);
    expect(p.merged).toBeGreaterThanOrEqual(400 - MAX_VOICES);
    for (let i = 0; i < 100; i++) {
      ctx.advance(0.002);
      expect(ctx.live).toBeLessThanOrEqual(MAX_VOICES);
    }
  });

  it('holds one voice for the band, so the effects get 23, and stays under the cap at late-game rates for a minute', () => {
    const { engine, ctx } = started();
    engine.holdVoice(1);
    let most = 0;
    let plays = 0;
    // a minute at 120 plays a second (the busiest the game gets is far fewer once merged), 50 frames a second
    for (let f = 0; f < 3000; f++) {
      for (let k = 0; k < 2; k++, plays++) engine.play(ONE_SHOTS[(f * 7 + k * 3) % ONE_SHOTS.length]);
      if (f % 3 === 0) {
        engine.play(ONE_SHOTS[f % ONE_SHOTS.length], { delay: 0.01 });
        plays++;
      }
      // the sources sounding, looked at every 5 ms: never past the effects' 23
      for (let q = 0; q < 4; q++) {
        ctx.advance(0.005);
        most = Math.max(most, ctx.live);
      }
      expect(engine.voicesNow).toBeLessThanOrEqual(MAX_VOICES);
    }
    const p = engine.probe();
    expect(most).toBeLessThanOrEqual(MAX_VOICES - 1); // the band's voice is not a source here: the effects had 23
    expect(p.peakVoices).toBeLessThanOrEqual(MAX_VOICES);
    expect(p.held).toBe(1);
    expect(p.dropped).toBe(0);
    expect(ctx.sources.length + p.merged).toBe(plays);
    console.log(`a minute at 120 plays a second with the band holding its voice: ${ctx.sources.length} sources, ${p.merged} folded into another, ${p.gaveWay} gave way, at most ${most} effects at once (cap ${MAX_VOICES}, the band 1)`);
  });

  it('folds the same sound starting within 40 ms into one voice, a little louder, and no louder than 1.6 times', () => {
    const { engine, ctx } = started();
    expect(MERGE_GAP).toBe(0.04);
    engine.play('beep', { gain: 0.5 });
    for (let i = 0; i < 6; i++) engine.play('beep', { gain: 0.5 });
    expect(ctx.sources.length).toBe(1);
    expect(engine.merged).toBe(6);
    // the voice's gain node: the first play's, raised by the six folded in, to its ceiling
    const gains = (engine as unknown as { voices: { level: number; base: number }[] }).voices;
    expect(gains[0].level).toBeCloseTo(0.5 * FOLD_MAX, 9);
    // a busbot's burst merges over half a second, even once the beep that carried it has finished
    ctx.advance(0.3);
    engine.play('beep', { merge: BURST_MERGE });
    expect(ctx.sources.length).toBe(1);
    expect(engine.merged).toBe(7);
    ctx.advance(0.6);
    engine.play('beep', { merge: BURST_MERGE });
    expect(ctx.sources.length).toBe(2);
  });

  it('at the cap, lets the oldest decoration give way to a new sound, keeps the information, and starts a loop', () => {
    const { engine, ctx } = started();
    engine.play('bell'); // information, first
    const names = ['jingle', 'chord', 'fanfare', 'tile', 'register', 'printer', 'splash', 'chalk', 'erase', 'land', 'hop', 'set', 'pickup', 'mug', 'thump', 'drawer', 'stamp', 'horn', 'tick0', 'tick3', 'tick6', 'tick9', 'dripFall'] as SoundName[];
    for (const n of names) engine.play(n);
    expect(engine.voicesNow).toBe(24);
    ctx.advance(0.06); // all of them heard by now, none finished
    expect(ctx.live).toBe(24);
    engine.play('sting'); // a new kind: something gives way, and the sting starts as it stops
    expect(engine.gaveWay).toBe(1);
    expect(ctx.sources[0].stopAt).toBe(Infinity); // the bell rings on
    const gave = ctx.sources.find((x) => x.stopAt < Infinity)!;
    expect(gave.stopAt).toBeCloseTo(0.06 + 0.015, 9);
    expect(['bell', 'chord', 'fanfare', 'register', 'printer', 'dull', 'thump', 'stamp', 'jingle']).not.toContain(names[ctx.sources.indexOf(gave) - 1]);
    expect(ctx.sources.at(-1)!.startAt).toBeGreaterThanOrEqual(gave.stopAt - 1e-9);
    const loop = engine.loop('brush');
    loop.setGain(0.4);
    expect(engine.probe().loops.brush).toBe(1);
    expect(engine.voicesNow).toBe(24);
    expect(engine.dropped).toBe(0);
    for (let i = 0; i < 20; i++) {
      ctx.advance(0.005);
      expect(ctx.live).toBeLessThanOrEqual(24);
    }
  });
});

// ---------------------------------------------------------------- start and recover

describe('starting and recovering the context', () => {
  it('builds the sounds a few milliseconds at a time once the title answers, and the rest at once if the first gesture comes before the last of them', async () => {
    const built: string[] = [];
    g.AudioContext = class extends FakeContext {
      constructor() {
        super();
        made.push(this);
      }
      override createBuffer(channels: number, length: number, rate: number): ReturnType<FakeContext['createBuffer']> {
        built.push(String(length));
        return super.createBuffer(channels, length, rate);
      }
    };
    const lengths = [...buildAll().values()].map((b) => String(b.length));
    const engine = new AudioEngine();
    let turns = 0;
    const counting = setInterval(() => turns++, 0);
    const all = engine.prepare();
    // it gives way: others get their turn long before it is done
    await new Promise((resolve) => setTimeout(resolve, 0));
    await new Promise((resolve) => setTimeout(resolve, 0));
    engine.start();
    expect(built.slice(0, lengths.length), 'every sound has its buffer the moment the context is made').toEqual(lengths);
    await all;
    expect(turns).toBeGreaterThan(1);
    // and a page whose player takes their time has them all before the first gesture
    const later = new AudioEngine();
    built.length = 0;
    const t0 = performance.now();
    await later.prepare();
    const t1 = performance.now();
    later.start();
    expect(built.slice(0, lengths.length)).toEqual(lengths);
    expect(performance.now() - t1, 'nothing left to build').toBeLessThan((t1 - t0) / 2);
    clearInterval(counting);
  });

  it('makes it on the first gesture only, resumes it after the page is shown again, and asks back a context the browser stopped', () => {
    g.AudioContext = class extends FakeContext {
      constructor() {
        super();
        made.push(this);
      }
    };
    const engine = new AudioEngine();
    expect(engine.probe().state).toBe('none');
    // a texture asked for before there is any sound: it waits, and starts with the context
    const tex = engine.loop('vac');
    tex.setGain(0.3);
    engine.start();
    expect(made.length).toBe(1);
    const ctx = made[0];
    tex.setGain(0.3);
    expect(engine.probe().loops.vac).toBe(1);
    engine.start(); // a later gesture makes no second context
    expect(made.length).toBe(1);
    // hidden: suspended, and not asked back while hidden; shown: running again
    engine.suspend(true);
    expect(ctx.state).toBe('suspended');
    engine.start();
    expect(ctx.state).toBe('suspended');
    engine.suspend(false);
    expect(ctx.state).toBe('running');
    // the browser stops it while the page is in view: asked back at once
    const before = engine.recovered;
    ctx.interrupt();
    expect(ctx.state).toBe('running');
    expect(engine.recovered).toBe(before + 1);
    // a loop asked for while the context could not sound starts when it runs again
    engine.suspend(true);
    const motor = engine.loop('vacMotor');
    motor.setGain(0.5);
    expect(engine.probe().loops.vacMotor).toBe(0);
    engine.suspend(false);
    expect(engine.probe().loops.vacMotor).toBe(1);
    // a closed context is replaced at the next gesture, on a new generation the jukebox follows
    const gen = engine.generation;
    ctx.state = 'closed';
    engine.start();
    expect(made.length).toBe(2);
    expect(engine.generation).toBe(gen + 1);
    expect(engine.probe().contexts).toBe(2);
  });
});

// ---------------------------------------------------------------- variation

describe('variation in pitch and timing', () => {
  it('lets each frequent sound wander as its row says, and no further; the rare and the tuned ones not at all', () => {
    const { engine, ctx } = started();
    const varied = Object.keys(CUES).filter((k) => (CUES[k].cents ?? 0) > 0 || (CUES[k].ms ?? 0) > 0);
    expect(varied.sort()).toEqual(['chalk', 'dull', 'erase', 'gust', 'hop', 'land', 'pickup', 'pop', 'printer', 'register', 'set', 'splash', 'tally', 'thump', 'tick', 'tile', 'whoosh', 'beep'].sort());
    // tuned or rare: no wander (the bell's figures, the purchase climb, the fork's heat)
    for (const k of ['bell', 'stamp', 'drawer', 'dowse', 'chord', 'jingle', 'fanfare', 'sting', 'fill']) expect(CUES[k].cents ?? 0, k).toBe(0);
    const lines: string[] = [];
    for (const kind of varied) {
      const name = (kind === 'tick' ? 'tick4' : kind === 'pop' ? 'pop1' : kind) as SoundName;
      const cue = cueOf(name);
      const cents: number[] = [];
      const ms: number[] = [];
      for (let i = 0; i < 4000; i++) {
        ctx.advance(10); // far apart: no merging, no cap
        const t0 = ctx.currentTime;
        engine.play(name, { rate: 1 });
        const src = ctx.sources.at(-1)!;
        cents.push(1200 * Math.log2(src.playbackRate.value));
        ms.push((src.startAt - t0) * 1000);
      }
      const mean = (a: number[]): number => a.reduce((x, y) => x + y, 0) / a.length;
      const sd = (a: number[]): number => Math.sqrt(mean(a.map((x) => (x - mean(a)) ** 2)));
      const c = cue.cents ?? 0;
      const m = cue.ms ?? 0;
      expect(Math.max(...cents.map(Math.abs)), kind).toBeLessThanOrEqual(c + 1e-6);
      expect(Math.min(...ms), kind).toBeGreaterThanOrEqual(-1e-6);
      expect(Math.max(...ms), kind).toBeLessThanOrEqual(m + 1e-6);
      if (c > 0) {
        // a triangular spread: centred, its standard deviation c / sqrt(6), reaching most of the way out
        expect(Math.abs(mean(cents)), kind).toBeLessThan(c * 0.05);
        expect(sd(cents) / (c / Math.sqrt(6)), kind).toBeGreaterThan(0.9);
        expect(sd(cents) / (c / Math.sqrt(6)), kind).toBeLessThan(1.1);
        expect(Math.max(...cents.map(Math.abs)), kind).toBeGreaterThan(c * 0.8);
      } else expect(Math.max(...cents.map(Math.abs)), kind).toBeLessThan(1e-6);
      if (m > 0) {
        expect(Math.abs(mean(ms) - m / 2), kind).toBeLessThan(m * 0.05);
        expect(Math.max(...ms), kind).toBeGreaterThan(m * 0.95);
      }
      lines.push(`${kind} ±${c} cents (sd ${sd(cents).toFixed(1)}), 0-${m} ms (mean ${mean(ms).toFixed(1)})`);
    }
    // the draws themselves: a rate of 1 and no delay with no row
    expect(vary({ bus: 'sfx', info: false }, 0.9, 0.9, 0.9)).toEqual({ rate: 1, delay: 0 });
    console.log(`wander: ${lines.join('; ')}`);
  });
});

// ---------------------------------------------------------------- the effects at late-game rates

describe('the effects at late-game rates', () => {
  it('plays textures tied to rates and merges bursts: a minute of the 4h rates asks for few one-shots and drops none', () => {
    const { engine, ctx } = started();
    const sfx = new Sfx(engine);
    const sim = newSim();
    const s = sim.s;
    const plays = new Map<string, number>();
    const real = engine.play.bind(engine);
    engine.play = (name, o) => {
      plays.set(soundKind(name), (plays.get(soundKind(name)) ?? 0) + 1);
      real(name, o);
    };
    engine.holdVoice(1);
    // the late shift's rates (measured on the 4h fixture: the deck 1,104 a second, the fan 1,061, the swarm
    // 1,041, the crew 2,000), with the bursty events at the most a second seen there: 327 pops, 58 tiles,
    // 4 busbots taking work, 2 done
    const dt = 1 / 60;
    for (let f = 0; f < 3600; f++) {
      s.removedBy[SRC_RIDE] += 18;
      s.removedBy[SRC_FLIES] += 17;
      for (const k of CREW_SOURCES) s.removedBy[k] += 8;
      for (let i = 0; i < (f % 60 < 27 ? 12 : 0); i++) sfx.event({ t: 'pop', cell: 0, chain: 0, n: 20 }, sim);
      if (f % 60 < 29) sfx.event({ t: 'tileDone', tile: 0, src: SRC_RIDE, n: 300, bonus: 0 }, sim);
      if (f % 15 === 0) sfx.event({ t: 'assign', bot: f % 8, block: 1, planner: true }, sim);
      if (f % 30 === 7) sfx.event({ t: 'botDone', bot: f % 8, block: 1 }, sim);
      sfx.frame(sim, dt, true);
      ctx.advance(dt);
    }
    const perSec = (k: string): number => (plays.get(k) ?? 0) / 60;
    // the textures carry the rates: one loop each, not a sound per sprinkle
    const p = engine.probe();
    expect(p.loops).toMatchObject({ deck: 1, swarm: 1, crew: 1, crackle: 1, shimmer: 1, room: 1 });
    expect(s.removedBy[SRC_BRUSH]).toBe(0);
    // the one-shots that remain: a few pops before the crackle takes over each burst, tiles below the
    // shimmer's threshold, the busbots' beeps merged
    expect(perSec('pop')).toBeLessThan(4);
    expect(perSec('tile')).toBeLessThan(5);
    const sources = ctx.sources.filter((x) => !x.loop).length / 60;
    expect(sources).toBeLessThan(10);
    expect(p.peakVoices).toBeLessThanOrEqual(MAX_VOICES);
    expect(p.dropped).toBe(0);
    console.log(
      `a minute at the 4h rates: ${[...plays].map(([k, v]) => `${k} ${(v / 60).toFixed(2)}/s`).join(', ')}; ${sources.toFixed(2)} one-shot sources a second, ${p.merged} merged, at most ${p.peakVoices} voices with the band's`,
    );
  });
});
