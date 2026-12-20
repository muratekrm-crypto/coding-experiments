// Offline renders of the whole mix, through the engine's own graph (buses,
// master, limiter, trim, ceiling) on an OfflineAudioContext: what the speakers
// would get, sample by sample, measured rather than assumed. Used by the test
// hooks (test builds only) for the ceiling test and for the demo renders.
//
// The render is stepped: the context stops every STEP seconds of audio, the
// scene sends its events and frames to an Sfx playing through the engine (so
// the cap, the merging, the wander and the podcast preset all work as they do
// live), and it goes on. A second channel carries the master before the
// limiter, to show how hard the limiter and the ceiling had to work.

import { AudioEngine, type Volumes } from './engine.ts';
import { Sfx } from './sfx.ts';
import { TOOL_RIDE } from '../content/tools.ts';
import { DU, DV, GU_MASK, GU_SHIFT, V_MAX } from '../sim/geom.ts';
import { SRC_BRUSH, SRC_FLIES, SRC_RIDE, SRC_SCRAPER, SRC_VAC, type Sim, type SimEvent } from '../sim/state.ts';
import { CREW_SOURCES } from './sfx.ts';
import type { FlyPose } from '../render/moments.ts';

export const RENDER_RATE = 48000;
/** Seconds of audio between the scene's turns (2,400 frames: 18.75 render quanta). */
export const STEP = 0.05;

/** A scene: called at the start and then every STEP seconds of audio, with the time and the Sfx to drive. */
export type Scene = (sfx: Sfx, t: number, dt: number) => void;

export interface RenderResult {
  seconds: number;
  /** At the output: the loudest sample (and in dBFS), the RMS and the mean (a constant offset). */
  peak: number;
  peakDb: number;
  rms: number;
  mean: number;
  /** The master before the limiter: its loudest sample (and in dBFS). */
  prePeak: number;
  prePeakDb: number;
  /** Share of output samples past the ceiling's knee (where the ceiling bent the wave). */
  bent: number;
  /** The engine's counts over the render. */
  peakVoices: number;
  merged: number;
  gaveWay: number;
  dropped: number;
  quieted: number;
  played: Record<string, number>;
  /** The output itself, when asked for. */
  samples?: Float32Array;
}

const db = (x: number): number => (x > 0 ? 20 * Math.log10(x) : -Infinity);

/**
 * Render `seconds` of a scene with these sliders and the podcast preset on or
 * off; `band`, if given, is the band's mix (at the jukebox's level) played on
 * the music bus from the start, holding its voice under the cap.
 */
export async function renderMix(seconds: number, volumes: Volumes, podcast: boolean, scene: Scene, band?: Float32Array, keep = false): Promise<RenderResult> {
  const frames = Math.round(seconds * RENDER_RATE);
  const ctx = new OfflineAudioContext(2, frames, RENDER_RATE);
  const merger = ctx.createChannelMerger(2);
  merger.connect(ctx.destination);
  const out = ctx.createGain();
  const tap = ctx.createGain();
  out.connect(merger, 0, 0);
  tap.connect(merger, 0, 1);
  const engine = new AudioEngine();
  engine.attachOffline(ctx, out, tap);
  engine.setVolumes(volumes);
  engine.setPodcast(podcast);
  const sfx = new Sfx(engine);
  if (band && !podcast) {
    const buf = ctx.createBuffer(1, band.length, RENDER_RATE);
    buf.copyToChannel(band as Float32Array<ArrayBuffer>, 0);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(engine.busNode('music')!);
    src.start(0);
    engine.holdVoice(1);
  }
  const steps = Math.floor(seconds / STEP);
  let k = 0;
  const turn = (): void => {
    scene(sfx, k * STEP, STEP);
    k++;
    if (k < steps) {
      void ctx.suspend(k * STEP).then(() => {
        turn();
        void ctx.resume();
      });
    }
  };
  turn();
  const rendered = await ctx.startRendering();
  const y = rendered.getChannelData(0);
  const pre = rendered.getChannelData(1);
  let peak = 0;
  let sq = 0;
  let sum = 0;
  let prePeak = 0;
  let bent = 0;
  for (let i = 0; i < y.length; i++) {
    const a = Math.abs(y[i]);
    if (a > peak) peak = a;
    if (a > 0.7) bent++;
    sq += y[i] * y[i];
    sum += y[i];
    const b = Math.abs(pre[i]);
    if (b > prePeak) prePeak = b;
  }
  const p = engine.probe();
  return {
    seconds,
    peak,
    peakDb: db(peak),
    rms: Math.sqrt(sq / y.length),
    mean: sum / y.length,
    prePeak,
    prePeakDb: db(prePeak),
    bent: bent / y.length,
    peakVoices: p.peakVoices,
    merged: p.merged,
    gaveWay: p.gaveWay,
    dropped: p.dropped,
    quieted: p.quieted,
    played: Object.fromEntries(engine.played),
    samples: keep ? y.slice() : undefined,
  };
}

/** A copy of the simulation's state that a scene may change without touching the game's own. */
function sketch(sim: Sim): Sim {
  const s = sim.s;
  return { ...sim, s: { ...s, removedBy: s.removedBy.slice(), p: { ...s.p }, colonies: s.colonies.slice() } } as Sim;
}

/**
 * The busiest moment the game has, and then some, from a late shift's state:
 * on the Glazier at its top speed with the brush, the scraper and the vac's
 * textures all running at once (one tool at a time in play), the swarm and the
 * crew at the late-game rates and beyond, a pour and an unload at once with
 * their tallies and registers, a popping-candy chain at 300 pops a second,
 * finished tiles at 60 a second, the planner's busbots and the colonies in
 * bursts, a fan gust and its bounce every two seconds, purchases in a run,
 * tickets printing and spiked, plucks, a fly beside the player, and the
 * fanfare, the zone's jingle, the certificate's chord, a find, a plaque, the
 * lunch rush and Last Call's bells, all within a few seconds.
 */
export function busiestScene(from: Sim): Scene {
  const sim = sketch(from);
  const s = sim.s;
  const p = s.p;
  const cell = (Math.floor((p.v + V_MAX) / DV) << GU_SHIFT) | (Math.floor(p.u / DU) & GU_MASK);
  const fly: FlyPose = { on: 1, u: p.u + 0.002, v: p.v, h: 0.3, heading: 0, flying: 1, buzz: 1, rub: 0, tilt: 0 };
  let streak = 0;
  return (sfx, t, dt) => {
    const ev = (e: SimEvent): void => sfx.event(e, sim);
    const at = (x: number): boolean => t <= x && x < t + dt;
    const every = (period: number, phase = 0): boolean => Math.floor((t + dt - phase) / period) > Math.floor((t - phase) / period) || (t === 0 && phase === 0);
    p.tool = TOOL_RIDE;
    p.rideV = sim.d.rideSpeed;
    s.pourInlet = 0;
    s.unloadInlet = 0;
    for (const src of [SRC_BRUSH, SRC_SCRAPER, SRC_VAC, SRC_RIDE]) s.removedBy[src] += Math.round(3000 * dt);
    s.removedBy[SRC_FLIES] += Math.round(1500 * dt);
    for (const src of CREW_SOURCES) s.removedBy[src] += Math.round(1500 * dt);
    if (t === 0) {
      ev({ t: 'pourStart', inlet: 0 });
      ev({ t: 'unloadStart', inlet: 0 });
    }
    if (every(1, 0.5)) {
      // a pour ends with its register and the next begins
      ev({ t: 'pourEnd', inlet: 0, n: 4000, mc: 4_000_000 });
      ev({ t: 'pourStart', inlet: 0 });
    }
    for (let i = 0; i < Math.round(300 * dt); i++) ev({ t: 'pop', cell, chain: 0, n: 30 });
    for (let i = 0; i < Math.round(60 * dt); i++) ev({ t: 'tileDone', tile: 0, src: SRC_RIDE, n: 400, bonus: 0 });
    if (every(0.25)) ev({ t: 'assign', bot: 0, block: 1, planner: true });
    if (every(0.5, 0.1)) ev({ t: 'botDone', bot: 1, block: 2 });
    if (every(0.25, 0.05) && s.colonies.length > 0) ev({ t: 'colonyMoved', index: 0 });
    if (every(2, 0.2)) ev({ t: 'gust', u: p.u, v: p.v, yaw: 0, len: 30, wid: 6, run: 30 });
    if (every(2, 1.2)) ev({ t: 'gustBounce', u: p.u, v: p.v, yaw: Math.PI });
    if (every(0.3, 0.15)) {
      ev({ t: 'buy', item: 'x', level: ++streak, mc: 1000 });
    }
    if (every(0.125)) ev({ t: 'pluck', cell, slot: 0, u: p.u, v: p.v, zone: 1, variant: 0, index: 0, toPouch: true });
    if (every(1.5, 0.3)) ev({ t: 'ticketDone', ticket: 0, slot: 0, stars: 1, mc: 1000 });
    if (every(2, 0.7)) ev({ t: 'ticketPrinted', ticket: 1, slot: 1, tip: 1000 });
    if (at(1) || at(5)) sfx.milestone('full');
    if (at(2)) ev({ t: 'zoneDone', zone: 3, bonus: 0 });
    if (at(3)) ev({ t: 'cert', zone: 4, credit: true, mc: 0 });
    if (at(3.5)) ev({ t: 'find', find: 0, stars: 1, mc: 0 });
    if (at(4)) ev({ t: 'achievement', index: 0 });
    if (at(4.5)) ev({ t: 'lunchRush' });
    if (at(6)) ev({ t: 'lastCall', left: 1000 });
    if (at(6.5)) ev({ t: 'pouchFull' });
    sfx.frame(sim, dt, true);
    sfx.fly(fly, p.u, p.v, dt, true);
  };
}
