// Verification layer 10, offline half: every sound is rendered in Node and
// checked for clipping, silence, constant offset and length. The pluck tick's
// pitch rule is checked here too.

import { describe, expect, it } from 'vitest';
import type { AudioEngine, LoopHandle } from '../../src/audio/engine.ts';
import {
  BUY_CLIMB_WINDOW,
  CLIMB_WINDOW,
  ENGINE_IDLE_AFTER,
  ENGINE_IDLE_FLOOR,
  SHIMMER_ABOVE,
  Sfx,
  buyRate,
  engineLevel,
  nextStep,
  textureLevel,
  zipLevel,
} from '../../src/audio/sfx.ts';
import { TOOL_RIDE, TOOL_VAC } from '../../src/content/tools.ts';
import { BTN_USE } from '../../src/sim/state.ts';
import { newSim } from '../rules/helpers.ts';
import { PEAK_LIMIT, PENTATONIC, SAMPLE_RATE, buildAll, type SoundName } from '../../src/audio/synth.ts';

/** Intended length of each sound, seconds: [min, max]. */
const LENGTH: Record<string, [number, number]> = {
  tick: [0.04, 0.3],
  thump: [0.08, 0.5],
  fill: [0.15, 1.2],
  dull: [0.04, 0.4],
  rattle: [1, 1],
  tally: [0.02, 0.25],
  register: [0.3, 1.6],
  hop: [0.04, 0.5],
  land: [0.04, 0.5],
  ui: [0.01, 0.2],
  stamp: [0.08, 0.3],
  drawer: [0.15, 0.5],
  tile: [0.25, 0.8],
  shimmer: [2, 2],
  chord: [1.2, 2.6],
  jingle: [2, 4],
  brush: [1, 1],
  scrape: [1, 1],
  set: [0.08, 0.4],
  pickup: [0.05, 0.25],
  vac: [1, 1],
  vacMotor: [1, 1],
  engine: [1, 1],
  deck: [1, 1],
  whoosh: [0.4, 1.2],
  zip: [1, 1],
  beep: [0.08, 0.3],
  printer: [0.25, 0.5],
  bell: [0.8, 2],
  fanfare: [0.8, 1.6],
  ratchet: [0.25, 0.6],
  chalk: [0.2, 0.6],
  erase: [0.2, 0.6],
  sting: [0.6, 1.6],
  dowse: [0.05, 0.2],
};

/** Sounds that loop (a texture or a hum): their seam is checked instead of a fade. */
const LOOPS = new Set(['rattle', 'shimmer', 'brush', 'scrape', 'vac', 'vacMotor', 'engine', 'deck', 'zip']);

/** The one-shots that must stay short: everything that can repeat while the player works. */
const ONE_SHOTS = Object.keys(LENGTH).filter((k) => !LOOPS.has(k));

/** Fundamental frequency by autocorrelation over the first 40 ms after the attack. */
function pitch(buf: Float32Array): number {
  const start = Math.floor(0.004 * SAMPLE_RATE);
  const n = Math.floor(0.04 * SAMPLE_RATE);
  let best = 0;
  let bestLag = 0;
  for (let lag = Math.floor(SAMPLE_RATE / 3000); lag < SAMPLE_RATE / 150; lag++) {
    let s = 0;
    for (let i = start; i < start + n; i++) s += buf[i] * buf[i + lag];
    if (s > best) {
      best = s;
      bestLag = lag;
    }
  }
  return SAMPLE_RATE / bestLag;
}

describe('the sound bank', () => {
  const bank = buildAll();

  it('builds every sound: no clipping above -1 dBFS, not silent, no constant offset, the intended length', () => {
    // every sound in the bank has an intended length here, and every length here a sound
    const kinds = new Set([...bank.keys()].map((n) => (n.startsWith('tick') ? 'tick' : n)));
    expect([...kinds].sort()).toEqual(Object.keys(LENGTH).sort());
    expect(bank.size).toBe(PENTATONIC.length + Object.keys(LENGTH).length - 1);
    for (const [name, buf] of bank) {
      const kind = name.startsWith('tick') ? 'tick' : name;
      let peak = 0;
      let sum = 0;
      let sq = 0;
      for (let i = 0; i < buf.length; i++) {
        const x = buf[i];
        expect(Number.isFinite(x), `${name}[${i}]`).toBe(true);
        peak = Math.max(peak, Math.abs(x));
        sum += x;
        sq += x * x;
      }
      const rms = Math.sqrt(sq / buf.length);
      expect(peak, `${name} peak`).toBeLessThanOrEqual(PEAK_LIMIT);
      expect(peak, `${name} peak`).toBeGreaterThan(0.05);
      expect(rms, `${name} rms`).toBeGreaterThan(0.005);
      expect(Math.abs(sum / buf.length), `${name} offset`).toBeLessThan(0.01);
      const [lo, hi] = LENGTH[kind];
      const sec = buf.length / SAMPLE_RATE;
      expect(sec, `${name} length`).toBeGreaterThanOrEqual(lo - 1e-9);
      expect(sec, `${name} length`).toBeLessThanOrEqual(hi + 1e-9);
      if (LOOPS.has(kind)) {
        // a loop: the seam must not click
        expect(Math.abs(buf[0] - buf[buf.length - 1]), `${name} seam`).toBeLessThan(0.05);
      } else {
        // one-shots fade to silence and start from it: no step at either end
        const tail = buf.subarray(buf.length - Math.floor(0.001 * SAMPLE_RATE));
        expect(Math.max(...Array.from(tail, Math.abs)), `${name} last millisecond`).toBeLessThan(0.005);
        expect(Math.abs(buf[buf.length - 1]), `${name} last sample`).toBeLessThan(1e-3);
        expect(Math.abs(buf[0]), `${name} first sample`).toBeLessThan(1e-3);
      }
    }
  });

  it('keeps the zone jingle the longest one-shot in the game (the feedback table)', () => {
    const jingle = bank.get('jingle')!.length;
    for (const k of ONE_SHOTS) {
      if (k === 'jingle' || k === 'tick') continue;
      expect(bank.get(k as SoundName)!.length, k).toBeLessThan(jingle);
    }
    expect(bank.get('tick0')!.length).toBeLessThan(jingle);
  });

  it('tunes the twelve pluck ticks one pentatonic step apart, rising', () => {
    const f0 = pitch(bank.get('tick0' as SoundName)!);
    for (let i = 0; i < PENTATONIC.length; i++) {
      const f = pitch(bank.get(`tick${i}` as SoundName)!);
      const want = f0 * 2 ** (PENTATONIC[i] / 12);
      expect(Math.abs(f / want - 1), `tick${i}: ${f.toFixed(1)} Hz, want ${want.toFixed(1)}`).toBeLessThan(0.03);
    }
  });

  it('climbs a step per pluck inside 0.6 s, starts again after a pause, and wraps after twelve', () => {
    expect(CLIMB_WINDOW).toBe(0.6);
    let step = -1;
    const seen: number[] = [];
    for (let i = 0; i < 13; i++) {
      step = nextStep(step, 0.35);
      seen.push(step);
    }
    expect(seen).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 0]);
    expect(nextStep(5, 0.61)).toBe(0);
    expect(nextStep(5, 0.59)).toBe(6);
  });

  it('raises a run of purchases in pitch, a little each time, up to a ceiling', () => {
    expect(BUY_CLIMB_WINDOW).toBe(3);
    expect(buyRate(0)).toBe(1);
    let prev = 1;
    for (let k = 1; k <= 10; k++) {
      const r = buyRate(k);
      expect(r).toBeGreaterThan(prev);
      prev = r;
    }
    // ten steps of 0.7 semitones: seven semitones at most, held there
    expect(buyRate(10)).toBeCloseTo(2 ** (7 / 12), 9);
    expect(buyRate(40)).toBe(buyRate(10));
  });

  it('plays the brush and scraper textures only while they remove, louder and brighter as the rate rises', () => {
    expect(SHIMMER_ABOVE).toBe(4);
    expect(textureLevel(0).gain).toBe(0);
    expect(textureLevel(0.4).gain).toBe(0);
    let prev = textureLevel(0.5);
    expect(prev.gain).toBeGreaterThan(0);
    for (const r of [1, 3, 10, 30, 100, 1000, 1e5]) {
      const l = textureLevel(r);
      expect(l.gain).toBeGreaterThanOrEqual(prev.gain);
      expect(l.rate).toBeGreaterThanOrEqual(prev.rate);
      expect(l.gain).toBeLessThanOrEqual(0.85);
      expect(l.rate).toBeLessThanOrEqual(1.35);
      prev = l;
    }
  });

  it('raises the Glazier engine with its speed, and lets it settle when it stands', () => {
    const top = 6;
    let prev = engineLevel(0, top);
    for (const v of [1, 2, 4, 6, 9]) {
      const l = engineLevel(v, top);
      expect(l.gain).toBeGreaterThanOrEqual(prev.gain);
      expect(l.rate).toBeGreaterThanOrEqual(prev.rate);
      prev = l;
    }
    expect(engineLevel(-3, top)).toEqual(engineLevel(3, top)); // reversing sounds the same
    expect(engineLevel(0, top, ENGINE_IDLE_AFTER)).toEqual(engineLevel(0, top)); // not yet
    const settled = engineLevel(0, top, ENGINE_IDLE_AFTER + 60);
    expect(settled.gain).toBeCloseTo(engineLevel(0, top).gain * ENGINE_IDLE_FLOOR, 9);
    expect(settled.rate).toBe(engineLevel(0, top).rate);
    expect(settled.gain).toBeGreaterThan(0); // a murmur, not silence: the engine is still on
  });

  it('runs the zipline pulley up and down over the ride', () => {
    const start = zipLevel(0);
    const mid = zipLevel(0.5);
    expect(zipLevel(1).gain).toBeCloseTo(start.gain, 9);
    expect(mid.gain).toBeGreaterThan(start.gain);
    expect(mid.rate).toBeGreaterThan(start.rate);
    expect(zipLevel(0.25).rate).toBeCloseTo(zipLevel(0.75).rate, 9);
    expect(zipLevel(-1)).toEqual(start);
    expect(zipLevel(2)).toEqual(zipLevel(1));
  });

  it('plays each M3 cue for its event, and keeps a hum only while its machine runs and the world is live', () => {
    const played: string[] = [];
    const loops = new Map<string, { stopped: boolean; gain: number }>();
    const fake = {
      play: (name: string) => void played.push(name),
      loop: (name: string): LoopHandle => {
        const l = { stopped: false, gain: 0 };
        loops.set(name, l);
        return { setGain: (g) => void (l.gain = g), setRate: () => undefined, stop: () => void (l.stopped = true) };
      },
    } as unknown as AudioEngine;
    const sfx = new Sfx(fake);
    const sim = newSim();
    const p = sim.s.p;
    const running = (name: string): boolean => loops.has(name) && !loops.get(name)!.stopped;
    const frames = (n: number, live = true): void => {
      for (let i = 0; i < n; i++) sfx.frame(sim, 0.1, live);
    };

    sfx.event({ t: 'travelStart', kind: 'tube', fromU: 0, fromV: 0, toU: 1, toV: 0, ticks: 120 }, sim);
    sfx.event({ t: 'travelEnd', kind: 'tube' }, sim);
    sfx.event({ t: 'assign', bot: 0, block: 3, planner: false }, sim);
    sfx.event({ t: 'botDone', bot: 0, block: 3 }, sim);
    sfx.event({ t: 'hopperFull' }, sim);
    expect(played).toEqual(['whoosh', 'land', 'beep', 'beep', 'thump']);

    // the vac's motor: while it pulls, not after
    p.tool = TOOL_VAC;
    p.prevButtons = BTN_USE;
    frames(2);
    expect(running('vacMotor')).toBe(true);
    p.prevButtons = 0;
    frames(5);
    expect(running('vacMotor')).toBe(false);

    // the Glazier's engine: on while it is the tool, off when the world stops
    p.tool = TOOL_RIDE;
    frames(2);
    expect(running('engine')).toBe(true);
    frames(5, false);
    expect(running('engine')).toBe(false);

    // the zipline's pulley: for the ride, then gone
    p.tool = 0;
    sfx.event({ t: 'travelStart', kind: 'zip', fromU: 0, fromV: 0, toU: 1, toV: 0, ticks: 240 }, sim);
    p.travelT = 200;
    p.travelKind = 1;
    frames(2);
    expect(running('zip')).toBe(true);
    p.travelT = 0;
    sfx.event({ t: 'travelEnd', kind: 'zip' }, sim);
    frames(5);
    expect(running('zip')).toBe(false);

    // unloading the hopper rattles like a pour and rings the register; the rattle is silent while the world stops
    sfx.event({ t: 'unloadStart', inlet: 0 }, sim);
    expect(running('rattle')).toBe(true);
    frames(1, false);
    expect(loops.get('rattle')!.gain).toBe(0);
    frames(1);
    expect(loops.get('rattle')!.gain).toBeGreaterThan(0);
    sfx.event({ t: 'unloadEnd', inlet: 0, n: 500, mc: 5000 }, sim);
    expect(running('rattle')).toBe(false);
    expect(played.at(-1)).toBe('register');
  });

  it('gives the pour and the hopper a rattle each: either ends while the other goes on, with its tally', () => {
    const played: string[] = [];
    const loops: { name: string; stopped: boolean; gain: number }[] = [];
    const fake = {
      play: (name: string) => void played.push(name),
      loop: (name: string): LoopHandle => {
        const l = { name, stopped: false, gain: 0 };
        loops.push(l);
        return { setGain: (g) => void (l.gain = g), setRate: () => undefined, stop: () => void (l.stopped = true) };
      },
    } as unknown as AudioEngine;
    const sfx = new Sfx(fake);
    const sim = newSim();
    const s = sim.s;
    const rattles = (): number => loops.filter((l) => l.name === 'rattle' && !l.stopped).length;
    const tallies = (): number => played.filter((n) => n === 'tally').length;
    // on the Glazier at an inlet with a part-full pouch: the pouch pours and the hopper unloads at once
    s.pourInlet = 0;
    s.unloadInlet = 0;
    sfx.event({ t: 'pourStart', inlet: 0 }, sim);
    sfx.event({ t: 'unloadStart', inlet: 0 }, sim);
    expect(rattles()).toBe(2);
    sfx.frame(sim, 0.1, true);
    // the pouch empties first: its rattle stops and the register rings; the hopper's goes on
    s.pourInlet = -1;
    sfx.event({ t: 'pourEnd', inlet: 0, n: 40, mc: 400 }, sim);
    expect(played.at(-1)).toBe('register');
    expect(rattles()).toBe(1);
    const before = tallies();
    for (let i = 0; i < 10; i++) sfx.frame(sim, 0.1, true);
    expect(tallies()).toBeGreaterThan(before);
    expect(loops.find((l) => l.name === 'rattle' && !l.stopped)!.gain).toBeGreaterThan(0);
    // no tally while the world stands still
    const still = tallies();
    for (let i = 0; i < 10; i++) sfx.frame(sim, 0.1, false);
    expect(tallies()).toBe(still);
    // and the hopper's ends with its own register
    s.unloadInlet = -1;
    sfx.event({ t: 'unloadEnd', inlet: 0, n: 500, mc: 5000 }, sim);
    expect(rattles()).toBe(0);
    expect(played.filter((n) => n === 'register').length).toBe(2);
  });
});
