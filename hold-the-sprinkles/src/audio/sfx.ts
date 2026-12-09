// Which sound plays for which event, following the feedback table in the brief.
// One sound per event only for hand plucks; pouring is a rattle whose level
// follows the pour rate, tally ticks that speed up, and one register ring at
// the end, scaled to the amount.

import type { Sim, SimEvent } from '../sim/state.ts';
import type { AudioEngine, LoopHandle } from './engine.ts';
import { PENTATONIC, type SoundName } from './synth.ts';

/** Within this many seconds of the last pluck the tick climbs a step; after a longer pause it starts again. */
export const CLIMB_WINDOW = 0.6;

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

  /** Once per display frame: the pour's tally ticks, and the pouch's fill warning. */
  frame(sim: Sim, dt: number): void {
    this.now += dt;
    const s = sim.s;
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
