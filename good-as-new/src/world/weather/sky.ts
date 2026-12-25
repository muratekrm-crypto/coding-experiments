/**
 * How one weather becomes another: never in one picture. What falls gets less until there is nothing, and
 * only then something else begins, while the ground stays wet long after the last drop.
 */
import type { Look } from '../../sim/index.ts';

export interface Weather {
  readonly look: Look;
  /** 0 is nothing of it, 1 all there is. */
  readonly much: number;
}

/** Seconds from nothing to all of it. */
const COMES = 14;
/** Seconds until ground under the open sky is soaked, and until it is dry again. */
const SOAKS = 16;
const DRIES = 420;
const DRIPS = 0.92;
/** Hours, played in seconds, until snow lies as high as it gets, and until it is gone. */
const SETTLES = 90;
const MELTS = 240;

const towards = (now: number, goal: number, most: number): number => now + Math.max(-most, Math.min(most, goal - now));

/** Clouds stay clouds when the rain stops: these two have the same light. */
const alike = (a: Look, b: Look): boolean => a === b || (a !== 'snow' && a !== 'fog' && b !== 'snow' && b !== 'fog' && a !== 'sun' && b !== 'sun');

export class Sky {
  /** What it is now, always the same object as long as nothing changes. */
  now: Weather = { look: 'sun', much: 0 };
  /** How much is falling, 0 to 1. */
  rain = 0;
  snow = 0;
  fog = 0;
  /** How wet the ground is, and how high snow lies on it, 0 to 1. */
  wet = 0;
  lies = 0;

  /** It has been like this for hours. */
  set(goal: Weather): void {
    this.now = goal;
    this.rain = goal.look === 'rain' ? goal.much : 0;
    this.snow = goal.look === 'snow' ? goal.much : 0;
    this.fog = goal.look === 'fog' ? goal.much : 0;
    this.wet = this.#soaked;
    this.lies = this.snow;
  }

  /** What the ground is on its way to. Above 0.92 the renderer has drops fall into the puddles. */
  get #soaked(): number {
    return Math.max(this.rain > 0 ? DRIPS + (1 - DRIPS) * Math.min(1, this.rain * 1.8) : 0, this.fog * 0.35, this.snow * 0.15);
  }

  step(dt: number, goal: Weather): void {
    const { look, much } = this.now, most = dt / COMES;
    if (look !== goal.look || much !== goal.much) {
      if (alike(look, goal.look)) this.now = { look: goal.look, much: towards(much, goal.much, most) };
      // It has to clear up first.
      else if (much > most) this.now = { look, much: much - most };
      else this.now = { look: goal.look, much: 0 };
    }
    const is = (one: Look): number => (this.now.look === one ? this.now.much : 0);
    this.rain = towards(this.rain, is('rain'), most);
    this.snow = towards(this.snow, is('snow'), most);
    this.fog = towards(this.fog, is('fog'), most);
    const soaked = this.#soaked;
    // The last drops are gone from the puddles long before the puddles are.
    this.wet = towards(this.wet, soaked, soaked > this.wet ? dt / SOAKS : this.wet > DRIPS ? dt * 0.04 : dt / DRIES);
    this.lies = towards(this.lies, this.snow, this.snow > this.lies ? dt / SETTLES : dt / MELTS);
  }
}
