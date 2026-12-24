/**
 * The way home. Somebody gets in, backs the car out of the shop and drives off down the street, and
 * the rules say how the engine takes it: a nut that is only finger tight lets go at the first corner,
 * and a belt that was only wet dries. The shutter is down meanwhile, so all of it is there to be
 * heard. At the end of it one knows what was given back.
 */
import type { Foley } from '../../../audio/foley.ts';
import type { Spot } from '../../../audio/graph.ts';
import { loadGame, poseOf, runFor, signals } from '../../../sim/index.ts';
import type { Content, Game, Signals } from '../../../sim/index.ts';
import { CAR } from './car.ts';
import { Listener } from './listener.ts';

/** What is to be said about it. `chirps`: only when it pulled away. `bolt`: one of its bolts has stayed here. `belt`: it left without one. */
export type Farewell = 'quiet' | 'chirps' | 'squeals' | 'whines' | 'belt' | 'bolt' | 'still';

export interface LeavingHeard {
  readonly carDoor: Pick<Foley['carDoor'], 'shut'>;
  /** Two short ones on the horn: somebody is content. */
  toot(at: Spot): void;
}

/** Where the driver gets in, and where the hinge of the door is loudest. */
const DOOR: Spot = [-0.8, 0.9, -0.05];
/** Metres to the kerb, and from where on it swings round. */
const KERB = 10.5;
const SWINGS = 5.2;
/** Seconds until the door falls shut, until the key is turned, and how long somebody goes on turning it. */
const SITS = 0.9;
const TURNS = 1.7;
const TRIES = 7;
/** Seconds the engine gets to itself before somebody lets the clutch in. */
const LISTENS = 1.2;
/** Metres a second backwards, as people do it who can't see much. */
const BACKS = 2.3;
/** Metres down the road at which somebody who is content says so, at which a noise has told everything, and at which nothing is heard any more. */
const TOOTS = 21;
const TOLD = 34;
const GONE = 95;
/** So loud somebody in the shop still hears it from there. */
const LOUD = 0.12;
const FAINT = 0.05;
/** Seconds of it that make a noise, and seconds that make a chirp. */
const NOISE = 0.6;
const CHIRP = 0.1;
/** What a car is back for within the hour. A chirp isn't. */
const RETURNS: ReadonlySet<Farewell> = new Set(['squeals', 'whines', 'belt', 'bolt', 'still']);
/** Steps of somebody who can't wait, and the longest that can take. */
const HURRY = 1 / 30;
const LONGEST = 60;
/** Seconds the engine has been running when whoever has brought it back says "listen to that". */
const AGAIN = 3;
/** So much is in a battery that a neighbour has had on his charger for an hour. */
const LENT = 0.9;

export class Leaving {
  at: Spot = [0, 0, 0];
  turn = 0;
  signals: Signals;
  /** What is to be said about it, once that is clear. */
  told: Farewell | null = null;
  /** Nothing more will be heard of it. */
  gone = false;
  readonly ear = new Listener();
  readonly #game: Game;
  readonly #heard: LeavingHeard;
  #time = 0;
  #way: 'sits' | 'starts' | 'backs' | 'drives' | 'stands' = 'sits';
  #since = 0;
  #back = 0;
  /** Seconds of each so far: of a chirp since the key was turned, of the others since it has been on the road. */
  #loud = { chirp: 0, squeal: 0, whine: 0 };
  /** How loud the belt is at this moment. */
  #now = { squeal: 0, whine: 0 };
  /** Has come by the corner, and somebody was content there. */
  #tooted = false;
  #thanked = false;

  /** `state` is a game with the car in the shop. It is played on in here and nowhere else. */
  constructor(content: Content, state: string, heard: LeavingHeard) {
    this.#game = loadGame(content, state);
    this.#heard = heard;
    this.signals = signals(this.#run);
  }

  get #car() {
    return this.#game.state.cars[CAR]!;
  }

  get #run() {
    return runFor(this.#car, this.#game.content);
  }

  /** Metres from the shop door along the road. */
  get far(): number {
    return this.#way === 'drives' ? Math.hypot(this.at[0], this.at[2] - KERB) : 0;
  }

  /** What somebody could draw of it who only hears it. */
  get going() {
    const { rpm, lamps } = this.signals;
    return { way: this.#way, back: this.#back, far: this.far, runs: rpm > 420, ...this.#now, lamp: lamps.charge > 0.3 && rpm > 420, toots: this.#thanked };
  }

  /** It will be in front of the door again before the glass is empty. */
  get returns(): boolean {
    return this.told !== null && RETURNS.has(this.told);
  }

  /** On to where one knows how it goes. `each`: after every step of it. */
  hurry(each: () => void): void {
    for (let t = 0; this.told === null && t < LONGEST; t += HURRY) {
      this.step(HURRY);
      each();
    }
  }

  /**
   * The same car so many minutes later, in the shop again. What the road has done to it stays done.
   * `runs`: whoever has brought it lets the engine run, so that everybody can hear what it is about.
   */
  comeBack(minutes: number, runs: boolean): Game {
    const [game, car] = [this.#game, this.#car];
    this.gone = true;
    if (car.live.road !== null) game.dispatch({ type: 'car.road', car: CAR, by: 'sabri', go: 'in' });
    this.#wish('stop');
    game.dispatch({ type: 'car.controls', car: CAR, by: 'sabri', set: { gear: 0, clutch: 0, throttle: 0, handbrake: true } });
    game.dispatch({ type: 'clock.wait', minutes });
    if (this.told === 'still') car.battery.charge = Math.max(car.battery.charge, LENT);
    if (runs && (this.told === 'squeals' || this.told === 'whines')) {
      this.#wish('start');
      for (let t = 0; t < AGAIN; t += HURRY) game.tick(HURRY);
    } else game.tick(HURRY);
    game.drain();
    return game;
  }

  step(dt: number): void {
    if (this.gone) return;
    const before = this.#time;
    this.#time += dt;
    const first = (at: number): boolean => before < at && this.#time >= at;
    if (first(SITS)) this.#heard.carDoor.shut(0.55, 0.6, DOOR);
    this.#drive(dt, first);
    this.#game.tick(dt);
    this.#game.drain();
    this.signals = signals(this.#run);
    this.ear.hear(dt, this.signals);
    this.#judge(dt);
  }

  #go(way: 'starts' | 'backs' | 'drives' | 'stands'): void {
    this.#way = way;
    this.#since = this.#time;
  }

  #wish(wish: 'start' | 'stop'): void {
    this.#game.dispatch({ type: 'car.wish', car: CAR, by: 'sabri', wish });
  }

  #drive(dt: number, first: (at: number) => boolean): void {
    const { live } = this.#car;
    const runs = this.signals.rpm > 420;
    const long = this.#time - this.#since;
    switch (this.#way) {
      case 'sits':
        if (!first(TURNS)) return;
        if (!runs) this.#wish('start');
        this.#go('starts');
        return;
      case 'starts':
        if (this.ear.runs > LISTENS && long > LISTENS) this.#go('backs');
        else if (!runs && long > TRIES) {
          this.#wish('stop');
          this.#go('stands');
        }
        return;
      case 'backs': {
        this.#back = Math.min(KERB, this.#back - live.speed * dt);
        const round = Math.min(1, Math.max(0, (this.#back - SWINGS) / (KERB - SWINGS)));
        this.at = [0, 0, this.#back];
        this.turn = (Math.PI / 2) * round * round * (3 - 2 * round);
        if (this.#back < KERB - 0.35) {
          // On the clutch, as everybody does it who has a wall on both sides.
          const slow = -live.speed < BACKS;
          this.#game.dispatch({ type: 'car.controls', car: CAR, by: 'sabri', set: { gear: -1, clutch: slow ? 0.42 : 0.9, throttle: slow ? 0.24 : 0.06, handbrake: false } });
          return;
        }
        this.#game.dispatch({ type: 'car.controls', car: CAR, by: 'sabri', set: { gear: 0, clutch: 1, throttle: 0 } });
        this.#game.dispatch({ type: 'car.road', car: CAR, by: 'sabri', go: 'out' });
        this.#game.dispatch({ type: 'car.hold', car: CAR, hold: { gas: 0.5 } });
        this.#go('drives');
        return;
      }
      case 'drives': {
        const { road } = live;
        if (road === null) return;
        const { at, turn } = poseOf(this.#run.kit.loop, road);
        this.at = [at[0], at[1], at[2]];
        this.turn = turn;
        if (this.far > GONE || long > 45) this.gone = true;
        return;
      }
      case 'stands':
        if (long > 1.5) this.gone = true;
    }
  }

  #judge(dt: number): void {
    const of = (kind: string): number => Math.max(0, ...this.signals.noises.filter((one) => one.kind === kind && one.at === 'belt').map(({ loud }) => loud));
    const { squeal, whine } = this.#now = { squeal: of('squeal'), whine: of('whine') };
    if (this.told !== null) return;
    if (this.#way === 'stands') {
      this.told = 'still';
      return;
    }
    if (squeal > FAINT) this.#loud.chirp += dt;
    if (this.#way !== 'drives') return;
    if (squeal > LOUD) this.#loud.squeal += dt;
    if (whine > FAINT) this.#loud.whine += dt;
    if (!this.#tooted && this.far > TOOTS) {
      this.#tooted = true;
      if (this.#sounds === 'quiet') {
        this.#thanked = true;
        this.#heard.toot(this.at);
      }
    }
    if (this.far > TOLD) this.told = this.#sounds;
  }

  get #sounds(): Farewell {
    const { bolts, parts } = this.#car;
    if (!parts.belt!.fitted) return 'belt';
    if (['alt_arm', 'alt_pivot'].some((id) => bolts[id]!.turn < 0.02)) return 'bolt';
    const { chirp, squeal, whine } = this.#loud;
    return squeal > NOISE ? 'squeals' : whine > NOISE ? 'whines' : chirp > CHIRP ? 'chirps' : 'quiet';
  }
}
