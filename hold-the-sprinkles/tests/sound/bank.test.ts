// Verification layer 10, offline half: every sound is rendered in Node and
// checked for clipping, silence, constant offset and length. The pluck tick's
// pitch rule is checked here too.

import { describe, expect, it } from 'vitest';
import type { AudioEngine, LoopHandle } from '../../src/audio/engine.ts';
import {
  BUY_CLIMB_WINDOW,
  CLIMB_WINDOW,
  CRACKLE_ABOVE,
  ENGINE_IDLE_AFTER,
  ENGINE_IDLE_FLOOR,
  POPS_PER_FRAME,
  RUN_HEARD,
  SHIMMER_ABOVE,
  Sfx,
  buyRate,
  crackleLevel,
  engineLevel,
  nextStep,
  popGain,
  swarmLevel,
  textureLevel,
  zipLevel,
} from '../../src/audio/sfx.ts';
import { TOOL_RIDE, TOOL_VAC } from '../../src/content/tools.ts';
import { BTN_USE, SRC_FLIES } from '../../src/sim/state.ts';
import { newSim } from '../rules/helpers.ts';
import { CANDY_POPS, PEAK_LIMIT, PENTATONIC, SAMPLE_RATE, buildAll, type SoundName } from '../../src/audio/synth.ts';
import { GU_SHIFT } from '../../src/sim/geom.ts';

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
  shutter: [0.04, 0.2],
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
  pop: [0.03, 0.12],
  crackle: [1, 1],
  buzz: [1, 1],
  mug: [1.2, 2],
  dripFall: [0.8, 1.3],
  splash: [1, 2],
  gust: [1.2, 2],
  swarm: [1, 1],
  plaque: [0.6, 1.2],
  horn: [0.4, 0.9],
  room: [4, 4],
  crew: [1, 1],
};

/** Sounds that loop (a texture or a hum): their seam is checked instead of a fade. */
const LOOPS = new Set(['rattle', 'shimmer', 'brush', 'scrape', 'vac', 'vacMotor', 'engine', 'deck', 'zip', 'crackle', 'buzz', 'swarm', 'room', 'crew']);

/** The kind of a sound: the numbered ones (the pluck ticks, the candy pops) share one. */
const kindOf = (name: string): string => (name.startsWith('tick') ? 'tick' : /^pop\d+$/.test(name) ? 'pop' : name);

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
    const kinds = new Set([...bank.keys()].map(kindOf));
    expect([...kinds].sort()).toEqual(Object.keys(LENGTH).sort());
    expect(bank.size).toBe(PENTATONIC.length + CANDY_POPS + Object.keys(LENGTH).length - 2);
    for (const [name, buf] of bank) {
      const kind = kindOf(name);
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
      if (k === 'jingle' || k === 'tick' || k === 'pop') continue;
      expect(bank.get(k as SoundName)!.length, k).toBeLessThan(jingle);
    }
    expect(bank.get('tick0')!.length).toBeLessThan(jingle);
    for (let i = 0; i < CANDY_POPS; i++) expect(bank.get(`pop${i}` as SoundName)!.length).toBeLessThan(jingle);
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

  it('hears out a pour that began and ended between two frames (instant deposit): its rattle and racing tally for RUN_HEARD, then the register (job M6-16b)', () => {
    const played: { name: string; at: number }[] = [];
    const loops: { name: string; stopped: boolean; gain: number }[] = [];
    let now = 0;
    const fake = {
      play: (name: string) => void played.push({ name, at: now }),
      loop: (name: string): LoopHandle => {
        const l = { name, stopped: false, gain: 0 };
        loops.push(l);
        return { setGain: (g) => void (l.gain = g), setRate: () => undefined, stop: () => void (l.stopped = true) };
      },
    } as unknown as AudioEngine;
    const sfx = new Sfx(fake);
    const sim = newSim();
    const dt = 1 / 60;
    const frame = (live = true): void => {
      now += dt;
      sfx.frame(sim, dt, live);
    };
    const rattling = (): boolean => loops.some((l) => l.name === 'rattle' && !l.stopped && l.gain > 0);
    const times = (name: string): number[] => played.filter((p) => p.name === name).map((p) => p.at);
    // the late game's pour: the whole pouch in one tick, its start and its end among one frame's events
    sfx.event({ t: 'pourStart', inlet: 0 }, sim);
    sfx.event({ t: 'pourEnd', inlet: 0, n: 14_852, mc: 1_500_000_000 }, sim);
    expect(times('register'), 'no register before the run is heard').toEqual([]);
    let heard = 0;
    for (let i = 0; i < 60 && times('register').length === 0; i++) {
      frame();
      if (rattling()) heard++;
    }
    // heard for RUN_HEARD: the rattle, the tally racing up (closer and closer), then the register, after the ticks
    expect(heard * dt).toBeGreaterThanOrEqual(RUN_HEARD - dt);
    expect(heard * dt).toBeLessThanOrEqual(RUN_HEARD + dt);
    const ticks = times('tally');
    expect(ticks.length).toBeGreaterThanOrEqual(5);
    const gaps = ticks.slice(1).map((t, i) => t - ticks[i]);
    expect(gaps[gaps.length - 1]).toBeLessThan(gaps[0]);
    expect(times('register')).toHaveLength(1);
    expect(times('register')[0]).toBeGreaterThanOrEqual(ticks[ticks.length - 1]);
    expect(rattling()).toBe(false);
    for (let i = 0; i < 30; i++) frame();
    expect(times('tally')).toHaveLength(ticks.length);
    expect(times('register')).toHaveLength(1);

    // heard out only while the world runs: stopped, it waits silent
    played.length = 0;
    sfx.event({ t: 'pourStart', inlet: 0 }, sim);
    sfx.event({ t: 'pourEnd', inlet: 0, n: 900, mc: 90_000_000 }, sim);
    for (let i = 0; i < 60; i++) frame(false);
    expect(rattling()).toBe(false);
    expect(times('tally')).toEqual([]);
    expect(times('register')).toEqual([]);
    for (let i = 0; i < 60 && times('register').length === 0; i++) frame();
    expect(times('tally').length).toBeGreaterThanOrEqual(5);
    expect(times('register')).toHaveLength(1);

    // a new pour while one is heard out: the first is closed with its register at once, the second rattles on
    played.length = 0;
    sfx.event({ t: 'pourStart', inlet: 0 }, sim);
    sfx.event({ t: 'pourEnd', inlet: 0, n: 900, mc: 90_000_000 }, sim);
    frame();
    sim.s.pourInlet = 1;
    sfx.event({ t: 'pourStart', inlet: 1 }, sim);
    expect(times('register')).toHaveLength(1);
    frame();
    expect(rattling()).toBe(true);

    // a pour a frame saw going ends as it always has: the rattle stops and the register rings with the end
    played.length = 0;
    sim.s.pourInlet = -1;
    sfx.event({ t: 'pourEnd', inlet: 1, n: 40, mc: 400 }, sim);
    expect(times('register')).toHaveLength(1);
    expect(loops.filter((l) => l.name === 'rattle' && !l.stopped)).toHaveLength(0);
  });

  it('pops each piece of a chain on its own, then merges them into a crackle that follows the pops a second', () => {
    const played: { name: string; gain: number }[] = [];
    const loops: { name: string; stopped: boolean; gain: number; rate: number }[] = [];
    const fake = {
      play: (name: string, o?: { gain?: number }) => void played.push({ name, gain: o?.gain ?? 1 }),
      loop: (name: string): LoopHandle => {
        const l = { name, stopped: false, gain: 0, rate: 1 };
        loops.push(l);
        return { setGain: (g) => void (l.gain = g), setRate: (r) => void (l.rate = r), stop: () => void (l.stopped = true) };
      },
    } as unknown as AudioEngine;
    const sfx = new Sfx(fake);
    const sim = newSim();
    const p = sim.s.p;
    // a cell under the player's feet, and one 60 m round the ring
    const cellAt = (du: number): number => (Math.floor(p.v / ((220 * Math.PI) / 180 / 1024) + 512) << GU_SHIFT) | ((Math.floor(p.u / ((2 * Math.PI) / 4096)) + du) & 4095);
    const near = cellAt(0);
    const far = cellAt(1200);
    const pops = (): number => played.filter((x) => /^pop\d$/.test(x.name)).length;
    const crackle = (): (typeof loops)[number] | undefined => loops.find((l) => l.name === 'crackle' && !l.stopped);

    // a short chain, a few pops a frame: each its own pop, at most two a frame, in turn through the variants
    for (let f = 0; f < 3; f++) {
      for (let i = 0; i < 3; i++) sfx.event({ t: 'pop', cell: near, chain: 0, n: 20 }, sim);
      sfx.frame(sim, 0.1, true);
    }
    expect(POPS_PER_FRAME).toBe(2);
    expect(pops()).toBe(6);
    expect(new Set(played.map((x) => x.name)).size).toBe(Math.min(CANDY_POPS, 6));
    expect(crackle()).toBeUndefined();
    // far away it is quieter
    expect(popGain(0)).toBe(1);
    expect(popGain(60)).toBeLessThan(0.5);
    expect(popGain(1e4)).toBe(0.2);
    played.length = 0;
    for (let f = 0; f < 12; f++) sfx.frame(sim, 0.1, true); // the last second's pops are forgotten
    sfx.event({ t: 'pop', cell: far, chain: 1, n: 20 }, sim);
    expect(played[0].gain).toBeLessThan(0.5);

    // a long chain: past twelve a second the single pops stop and one crackle carries them
    expect(CRACKLE_ABOVE).toBe(12);
    played.length = 0;
    for (let f = 0; f < 10; f++) {
      for (let i = 0; i < 4; i++) sfx.event({ t: 'pop', cell: near, chain: 2, n: 20 }, sim);
      sfx.frame(sim, 0.05, true);
    }
    expect(crackle()).toBeDefined();
    expect(crackle()!.gain).toBeGreaterThan(0);
    const fewer = pops();
    expect(fewer).toBeLessThan(10); // forty pops, most of them in the crackle
    // its level and rate rise with the rate, to a ceiling
    let prev = crackleLevel(CRACKLE_ABOVE + 1);
    for (const r of [20, 40, 80, 160, 1000]) {
      const l = crackleLevel(r);
      expect(l.gain).toBeGreaterThanOrEqual(prev.gain);
      expect(l.rate).toBeGreaterThanOrEqual(prev.rate);
      expect(l.gain).toBeLessThanOrEqual(0.85);
      expect(l.rate).toBeLessThanOrEqual(1.4);
      prev = l;
    }
    expect(crackleLevel(CRACKLE_ABOVE).gain).toBe(0);
    // silent while the world stands still, and gone soon after the chain ends
    sfx.frame(sim, 0.05, false);
    expect(crackle()!.gain).toBe(0);
    for (let f = 0; f < 30; f++) sfx.frame(sim, 0.1, true);
    expect(crackle()).toBeUndefined();
  });

  it('rushes for a gust and for its bounce, and buzzes the swarm only while it takes, quietly', () => {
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
    const s = sim.s;
    sfx.event({ t: 'gust', u: 0, v: 0, yaw: 0, len: 30, wid: 6, run: 30 }, sim);
    sfx.event({ t: 'gustBounce', u: 0, v: 0, yaw: Math.PI }, sim);
    sfx.event({ t: 'gustEnd', n: 10, mc: 100, why: 'edge' }, sim);
    expect(played).toEqual(['gust', 'whoosh']);

    const swarm = (): { stopped: boolean; gain: number } | undefined => (loops.get('swarm')?.stopped ? undefined : loops.get('swarm'));
    sfx.frame(sim, 0.1, true);
    expect(swarm()).toBeUndefined();
    // the flies take 300 a second for two seconds: the buzz comes up, below the textures' ceiling
    for (let f = 0; f < 20; f++) {
      s.removedBy[SRC_FLIES] += 30;
      sfx.frame(sim, 0.1, true);
    }
    expect(swarm()).toBeDefined();
    expect(swarm()!.gain).toBeGreaterThan(0.1);
    expect(swarm()!.gain).toBeLessThanOrEqual(0.32);
    expect(sfx.swarmLevel).toBe(swarm()!.gain);
    // silent while the world stands still, gone soon after the flies stop
    sfx.frame(sim, 0.1, false);
    expect(swarm()!.gain).toBe(0);
    for (let f = 0; f < 30; f++) sfx.frame(sim, 0.1, true);
    expect(swarm()).toBeUndefined();
    // its level rises with the rate, to a low ceiling (it can run for hours)
    expect(swarmLevel(0.5).gain).toBe(0);
    let prev = swarmLevel(1);
    for (const r of [10, 100, 1000, 1e4, 1e6]) {
      const l = swarmLevel(r);
      expect(l.gain).toBeGreaterThanOrEqual(prev.gain);
      expect(l.gain).toBeLessThanOrEqual(0.32);
      prev = l;
    }
  });
});
