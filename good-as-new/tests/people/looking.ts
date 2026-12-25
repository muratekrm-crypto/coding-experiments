/**
 * Somebody who takes a customer at their word: they look for what was said, when it was said to be there,
 * with a key, a foot, a light switch, their nose, and the road round the hill. Nothing is asked for that a
 * player couldn't do.
 */
import { byEar } from '../../src/sim/car/observe/ears.ts';
import type { Heard, Smells } from '../../src/sim/car/observe/types.ts';
import { crank, hold, live, running, warmUp } from '../../src/sim/car/observe/trials.ts';
import { cruise, rest, signals, stop } from '../../src/sim/car/machine/index.ts';
import { fork } from '../../src/sim/car/run.ts';
import type { CarRun } from '../../src/sim/car/run.ts';
import { lap } from '../../src/sim/drive/lap.ts';
import type { Lap } from '../../src/sim/drive/lap.ts';
import type { Sign, When } from '../../src/sim/people/notice.ts';

/** What one is left with after having looked in one way. `out`: it went out meanwhile. */
interface Seen {
  heard: Heard[];
  smells: Smells;
  uneven: number;
  lamp: number;
  steam: number;
  out: boolean;
}

const ON_THE_WAY: readonly When[] = ['always', 'bends', 'bumps', 'stopping', 'speed', 'hill', 'road', 'revs', 'warm', 'lifting', 'rolling'];
/** Where on the loop one goes for it. Everything else is listened for all the way round. */
const PLACES: Partial<Record<When, readonly string[]>> = {
  bends: ['bends', 'quince'], bumps: ['grating', 'cobbles'], stopping: ['light', 'home', 'bends'],
};
/** m/s² on the straight that every healthy one has. */
const PULLS = 1.35;

export class Looking {
  private readonly run: CarRun;
  private kept = new Map<string, unknown>();

  constructor(run: CarRun) {
    this.run = run;
  }

  private once<T>(name: string, make: () => T): T {
    if (!this.kept.has(name)) this.kept.set(name, make());
    return this.kept.get(name) as T;
  }

  /** As it stands there in the morning. */
  private cold(): CarRun {
    return this.once('cold', () => {
      const copy = fork(this.run);
      stop(copy);
      rest(copy, 9 * 3600);
      return copy;
    });
  }

  private hot(): CarRun {
    return this.once('hot', () => {
      const copy = running(this.run);
      warmUp(copy, true);
      return copy;
    });
  }

  /** The same engine after two times round the loop: the pipe is as hot as it gets on the way to work. */
  private driven(): CarRun {
    return this.once('driven', () => {
      const copy = fork(this.hot());
      for (let minute = 0; minute < 6 && copy.live.running; minute++) cruise(copy, 60, 13, 0, 0.4);
      cruise(copy, 5, 0, 0, 0);
      return copy;
    });
  }

  /** Up to the market and a bit further, for whoever sits through it: a quarter of an hour in which it has to work. */
  private climbs = (): Seen => this.once('climbs', () => this.onTheRoad(fork(this.hot()), 15, 10.5, 0.075));

  /** Through the town with an engine that was cold when they set off. */
  private setsOff = (): Seen => this.once('sets off', () => this.onTheRoad(running(this.cold()), 8, 9, 0));

  private onTheRoad(run: CarRun, minutes: number, speed: number, slope: number): Seen {
    const all = this.sampled(run, 0);
    for (let minute = 0; minute < minutes && cruise(run, 60, speed, slope, 0.5).runs; minute++) {
      const now = this.sampled(run, 0);
      all.heard.push(...now.heard);
      for (const smell of Object.keys(all.smells) as (keyof Smells)[]) all.smells[smell] = Math.max(all.smells[smell], now.smells[smell]);
      for (const key of ['uneven', 'lamp', 'steam'] as const) all[key] = Math.max(all[key], now[key]);
    }
    return all;
  }

  /** The seconds after it has caught, for whoever turned the key and has the window down. */
  private caught(): Seen {
    return this.once('caught', () => {
      const copy = fork(this.cold());
      Object.assign(copy.live.wheel, { wish: 'start', time: 0, tries: 0, foot: 0 });
      live(copy, 28, () => copy.live.wheel.wish !== 'start');
      return this.sampled(copy, 3);
    });
  }

  private sampled(run: CarRun, seconds: number): Seen {
    const all: Seen = { heard: [], smells: { ...signals(run).smells }, uneven: 0, lamp: 0, steam: 0, out: false };
    for (let looks = 0; looks < 6; looks++) {
      const out = signals(run);
      all.heard.push(...(['front', 'right', 'rear'] as const).flatMap((from) => byEar(run, out, from)));
      for (const smell of Object.keys(all.smells) as (keyof Smells)[]) all.smells[smell] = Math.max(all.smells[smell], out.smells[smell]);
      all.uneven = Math.max(all.uneven, out.shake.uneven);
      all.lamp = Math.max(all.lamp, run.live.running ? out.lamps.charge : 0);
      all.steam = Math.max(all.steam, ...out.smoke.steam.map(({ amount }) => amount));
      live(run, seconds / 6);
      all.out ||= !run.live.running;
    }
    return all;
  }

  /** Beside it: as it idles, with the lights on, and with somebody's foot down. */
  private beside(name: 'cold' | 'hot' | 'driven', how: 'idle' | 'lights' | 'revs' | 'lets go'): Seen {
    return this.once(`${name} ${how}`, () => {
      const copy = running(this[name]());
      copy.live.controls.lights = how === 'lights';
      if (how === 'revs' || how === 'lets go') hold(copy, 3200, 1.5);
      if (how === 'lets go') copy.live.wheel.wish = 'idle';
      return this.sampled(copy, how === 'idle' ? 5 : 2);
    });
  }

  private round(): Lap {
    return this.once('round', () => lap(this.hot(), null, true));
  }

  /** Whether the starter does what they say it does. */
  private key(sign: Sign): boolean {
    const { starts, seconds, clicks, rpm, dims } = this.once('key', () => crank(this.cold()));
    switch (sign.key) {
      case 'clicks': return clicks > 0;
      case 'nothing': return rpm < 25;
      case 'slow': return rpm < 160 && dims > 0.5;
      default: return !starts || seconds > 3.5;
    }
  }

  /** Everywhere one would look for something that is there "when …". */
  private *looks(when: When): Generator<Seen> {
    switch (when) {
      case 'start': yield this.caught(); break;
      case 'cold': yield this.caught(); yield this.beside('cold', 'idle'); yield this.beside('cold', 'lights'); yield this.beside('cold', 'revs'); yield this.setsOff(); break;
      case 'lights': yield this.beside('cold', 'lights'); yield this.beside('hot', 'lights'); break;
      case 'warm': case 'road': yield this.setsOff(); yield this.beside('hot', 'idle'); yield this.beside('driven', 'idle'); yield this.beside('driven', 'revs'); yield this.climbs(); break;
      case 'hill': yield this.climbs(); break;
      case 'standing': yield this.beside('cold', 'idle'); yield this.beside('hot', 'idle'); yield this.beside('driven', 'idle'); break;
      case 'revs': yield this.beside('cold', 'revs'); yield this.beside('hot', 'revs'); break;
      case 'lifting': yield this.beside('hot', 'lets go'); yield this.beside('driven', 'lets go'); break;
      default: for (const name of ['cold', 'hot'] as const) for (const how of ['idle', 'revs', 'lights'] as const) yield this.beside(name, how);
        yield this.setsOff(); yield this.climbs();
    }
  }

  private shows(sign: Sign, seen: Seen): boolean {
    switch (sign.what) {
      case 'noise': return seen.heard.some(({ kind, beat }) => kind === sign.noise!.kind && beat === sign.noise!.beat);
      case 'steam': return seen.steam > 0.05;
      case 'smell': return seen.smells[sign.smell!] > 0.15;
      case 'limp': return seen.uneven > 0.3;
      case 'lamp': return seen.lamp > 0.2;
      case 'died': return seen.out;
      default: return false;
    }
  }

  private onTheLoop({ noise }: Sign, when: When): boolean {
    const places = PLACES[when];
    return Object.entries(this.round().places).some(([place, all]) =>
      (places === undefined || places.includes(place)) && all.some(({ kind, beat }) => kind === noise!.kind && beat === noise!.beat));
  }

  /** Whether there is what they say, when they say it. */
  finds(sign: Sign, when: When = sign.when[0]!): boolean {
    if (sign.what === 'start') return this.key(sign);
    if (sign.what === 'thirst') return this.run.car.fluids.coolant.level < 1;
    if (sign.what === 'flat') return this.round().pulls < PULLS;
    for (const seen of this.looks(when)) if (this.shows(sign, seen)) return true;
    return sign.what === 'noise' && ON_THE_WAY.includes(when) && this.onTheLoop(sign, when);
  }
}
