// Which sound plays for which event, following the feedback table in the brief.
// One sound per event only for hand plucks; pouring is a rattle whose level
// follows the pour rate, tally ticks that speed up, and one register ring at
// the end, scaled to the amount.

import { SRC_BRUSH, SRC_SCRAPER, type Sim, type SimEvent } from '../sim/state.ts';
import type { AudioEngine, LoopHandle } from './engine.ts';
import { PENTATONIC, type SoundName } from './synth.ts';

/** Within this many seconds of the last pluck the tick climbs a step; after a longer pause it starts again. */
export const CLIMB_WINDOW = 0.6;

/** Purchases closer together than this many seconds climb in pitch. */
export const BUY_CLIMB_WINDOW = 3;
/** Above this many tiles a second the rising figures merge into one shimmer. */
export const SHIMMER_ABOVE = 4;

/** Playback rate of a purchase that is the n-th in a quick run (0 = the first). */
export function buyRate(streak: number): number {
  return 2 ** ((Math.min(streak, 10) * 0.7) / 12);
}

/** Gain and rate of a granular texture for a removal rate in sprinkles a second (0 gain = silent). */
export function textureLevel(perSec: number): { gain: number; rate: number } {
  if (perSec < 0.5) return { gain: 0, rate: 1 };
  const l = Math.log10(1 + perSec);
  return { gain: Math.min(0.85, 0.16 + 0.17 * l), rate: 0.85 + Math.min(0.5, 0.14 * l) };
}

/** The pentatonic step for the next pluck. Pure, so the rule can be tested. */
export function nextStep(prev: number, sinceLast: number): number {
  if (sinceLast > CLIMB_WINDOW || prev < 0) return 0;
  return (prev + 1) % PENTATONIC.length;
}

export class Sfx {
  private readonly audio: AudioEngine;
  private step = -1;
  private lastPluck = -1e9;
  private pour: LoopHandle | null = null;
  private pourTime = 0;
  private tallyIn = 0;
  private nearFull = false;
  private seed = 12345;
  /** Seconds since start, on the presentation clock. */
  private now = 0;
  private lastBuy = -1e9;
  private buyStreak = 0;
  /** Presentation times of recent finished tiles (the last second). */
  private readonly tiles: number[] = [];
  private shimmer: LoopHandle | null = null;
  private shimmerQuiet = 0;
  /** Removal rates of the area tools, smoothed, and their textures. */
  private readonly tex = [
    { src: SRC_BRUSH, name: 'brush' as SoundName, last: -1, rate: 0, loop: null as LoopHandle | null, quiet: 0 },
    { src: SRC_SCRAPER, name: 'scrape' as SoundName, last: -1, rate: 0, loop: null as LoopHandle | null, quiet: 0 },
  ];

  constructor(audio: AudioEngine) {
    this.audio = audio;
  }

  private rnd(): number {
    this.seed = (Math.imul(this.seed, 1103515245) + 12345) >>> 0;
    return this.seed / 4294967296;
  }

  event(ev: SimEvent, sim: Sim): void {
    const a = this.audio;
    switch (ev.t) {
      case 'pluck': {
        if (ev.index > 0) break; // a multi-pluck is one gesture: one tick
        this.step = nextStep(this.step, this.now - this.lastPluck);
        this.lastPluck = this.now;
        a.play(`tick${this.step}` as SoundName, { rate: 1 + (this.rnd() - 0.5) * 0.03, delay: this.rnd() * 0.006 });
        break;
      }
      case 'pouchFull':
        a.play('thump');
        break;
      case 'blocked':
        a.play('dull', { rate: 1 + (this.rnd() - 0.5) * 0.06 });
        break;
      case 'pourStart':
        this.pour?.stop();
        this.pour = a.loop('rattle');
        this.pour.setGain(Math.min(1, 0.45 + sim.d.pourRate / 60));
        this.pourTime = 0;
        this.tallyIn = 0;
        break;
      case 'pourEnd': {
        this.pour?.stop();
        this.pour = null;
        const dollars = ev.mc / 100_000;
        const g = Math.min(1, 0.55 + 0.12 * Math.log10(1 + dollars * 10));
        a.play('register', { gain: g, rate: 1 + (this.rnd() - 0.5) * 0.02 });
        break;
      }
      case 'buy': {
        this.buyStreak = this.now - this.lastBuy <= BUY_CLIMB_WINDOW ? this.buyStreak + 1 : 0;
        this.lastBuy = this.now;
        const r = buyRate(this.buyStreak);
        a.play('stamp', { rate: r });
        a.play('drawer', { rate: r, delay: 0.05, gain: 0.8 });
        break;
      }
      case 'cert':
        a.play('chord');
        if (ev.credit) a.play('stamp');
        break;
      case 'tileDone':
        this.tiles.push(this.now);
        if (this.tilesPerSec() <= SHIMMER_ABOVE && !this.shimmer) a.play('tile', { rate: 1 + (this.rnd() - 0.5) * 0.02 });
        break;
      case 'zoneDone':
        a.play('jingle');
        break;
      case 'place':
        a.play('set');
        break;
      case 'pickup':
        a.play('pickup');
        break;
      case 'refused':
        a.play('dull');
        break;
      case 'hop':
        a.play('hop');
        break;
      case 'land':
        a.play('land', { rate: 1 + (this.rnd() - 0.5) * 0.08 });
        break;
      default:
        break;
    }
  }

  /** A placement the rules would refuse: the same dull note as a blocked tool. */
  refused(): void {
    this.audio.play('dull');
  }

  private tilesPerSec(): number {
    while (this.tiles.length > 0 && this.now - this.tiles[0] > 1) this.tiles.shift();
    return this.tiles.length;
  }

  /** Once per display frame: the pour's tally ticks, and the pouch's fill warning. */
  frame(sim: Sim, dt: number): void {
    this.now += dt;
    const s = sim.s;
    // Many tiles a second: one shimmer whose brightness follows the rate.
    const tps = this.tilesPerSec();
    if (tps > SHIMMER_ABOVE) {
      if (!this.shimmer) this.shimmer = this.audio.loop('shimmer');
      const over = Math.log2(tps / SHIMMER_ABOVE);
      this.shimmer.setGain(Math.min(0.9, 0.35 + 0.18 * over));
      this.shimmer.setRate(1 + Math.min(0.3, 0.08 * over));
      this.shimmerQuiet = 0;
    } else if (this.shimmer) {
      this.shimmerQuiet += dt;
      if (this.shimmerQuiet > 0.5) {
        this.shimmer.stop();
        this.shimmer = null;
      }
    }
    // The brush and the scraper: a texture whose density follows sprinkles a second.
    for (const x of this.tex) {
      const total = s.removedBy[x.src];
      const step = x.last < 0 ? 0 : total - x.last;
      x.last = total;
      // a loaded save or a new shift resets the counts: skip that frame
      const inst = step < 0 || step > 1e5 ? 0 : step / Math.max(dt, 1e-3);
      x.rate += (inst - x.rate) * Math.min(1, dt * 6);
      const lv = textureLevel(x.rate);
      if (lv.gain > 0) {
        if (!x.loop) x.loop = this.audio.loop(x.name);
        x.loop.setGain(lv.gain);
        x.loop.setRate(lv.rate);
        x.quiet = 0;
      } else if (x.loop) {
        x.quiet += dt;
        x.loop.setGain(0);
        if (x.quiet > 0.4) {
          x.loop.stop();
          x.loop = null;
        }
      }
    }
    if (this.pour && s.pourInlet >= 0) {
      this.pourTime += dt;
      this.tallyIn -= dt;
      if (this.tallyIn <= 0) {
        this.audio.play('tally', { gain: 0.7, rate: 1 + (this.rnd() - 0.5) * 0.05 });
        // speeds up from about 6 to 16 ticks a second over two seconds of pouring
        this.tallyIn = 0.16 - Math.min(1, this.pourTime / 2) * 0.1;
      }
    }
    const fill = s.pouchN / Math.max(1, sim.d.pouchCap);
    if (!this.nearFull && fill >= 0.8 && fill < 1) {
      this.nearFull = true;
      this.audio.play('fill');
    } else if (this.nearFull && fill < 0.5) {
      this.nearFull = false;
    }
  }
}
