/**
 * Whoever brings a car, as far as one sees it from in front of a shop: they start it, let the clutch
 * come, slow down for the bend, creep in between the posts and stop where the hook is. They do it with
 * the pedals of the game, so a car that pulls badly comes in badly. One that won't pull at all is pushed.
 */
import type { CarId, CarRun, Game } from '../../../sim/index.ts';
import type { Way } from './way.ts';

/** m/s along the road, in a bend, between the posts, by hand, and by hand along the street. */
const PACE = { road: 7.5, bend: 2.7, door: 1.5, back: 1.7, hands: 0.8, pushed: 1.5 } as const;
/** m/s² somebody brakes with who carries a glass of tea on the seat beside them. */
const BRAKES = 1.1;
/** Seconds on the key and off again, before somebody gets out and pushes. */
const PATIENCE = 14;

export interface Going {
  /** What the car does: 'hands' if it is pushed. */
  by: 'engine' | 'hands';
  /** Metres along the way. */
  at: number;
  /** m/s along it. */
  speed: number;
}

export class Driver {
  readonly #game: Game;
  readonly #car: CarId;
  /** Seconds in which it should have moved and hasn't. */
  #stuck = 0;
  #asked = false;
  /** Seconds since the last change of gear. */
  #shifted = 9;

  readonly #road: number;

  /** `road`: m/s where nothing is in the way. */
  constructor(game: Game, car: CarId, road: number = PACE.road) {
    this.#game = game;
    this.#car = car;
    this.#road = road;
  }

  /** `until`: metres along the way that one can go at most just now, because somebody stands there. True when it has arrived. */
  step(dt: number, going: Going, way: Way, run: CarRun, until: number): boolean {
    const left = Math.max(0, Math.min(way.long, until) - going.at);
    const wants = this.#pace(going, way, left);
    if (going.by === 'hands') going.speed += Math.min(dt * 0.5, Math.max(-dt * 1.2, wants - going.speed));
    else going.speed = this.#drives(dt, run, way.gear, way.at(going.at).bend, wants);
    going.at = Math.min(way.long, going.at + going.speed * dt);
    if (way.long - going.at > 0.03) return false;
    Object.assign(going, { at: way.long, speed: 0 });
    return true;
  }

  #pace({ at, by }: Going, way: Way, left: number): number {
    if (left < 0.02) return 0;
    if (by === 'hands') return Math.min(way.gear > 0 && way.at(at + 3).x < -6 ? PACE.pushed : PACE.hands, Math.sqrt(2 * 0.4 * left) + 0.05);
    let most: number = way.gear < 0 ? PACE.back : this.#road;
    // Whoever knows the way slows down before the bend and not in it.
    for (let ahead = 0; ahead < 24; ahead += 1) {
      const { bend, x, z } = way.at(at + ahead);
      const here = z < 7.6 && x > -3 && way.gear > 0 ? PACE.door : Math.abs(bend) > 0.09 ? PACE.bend : this.#road;
      most = Math.min(most, Math.sqrt(here * here + 2 * BRAKES * ahead));
    }
    return Math.min(most, Math.sqrt(2 * BRAKES * 0.8 * left) + 0.04);
  }

  #drives(dt: number, run: CarRun, gear: Way['gear'], bend: number, wants: number): number {
    const { live } = run;
    const speed = live.speed * gear;
    if (!live.running || live.controls.key === 'start') {
      if (!this.#asked) {
        this.#set({ gear: 0, clutch: 0, throttle: 0, brake: 0, handbrake: false });
        this.#wish('start');
      }
      this.#asked = true;
      this.#stuck += dt;
    } else {
      this.#asked = false;
      const off = wants - speed;
      const moves = wants > 0;
      const slow = speed < 2.2;
      const next = !moves && speed < 0.1 ? 0 : gear < 0 ? -1 : speed > (live.controls.gear === 2 ? 2.9 : 4.6) ? 2 : 1;
      this.#shifted = next === live.controls.gear ? this.#shifted + dt : 0;
      this.#set({
        gear: next,
        // On the clutch as long as it creeps, as everybody does it who has a wall on both sides.
        clutch: this.#shifted < 0.2 || (slow && (!moves || off < -0.25)) ? 1 : slow || this.#shifted < 0.6 ? 0.42 : 0,
        throttle: moves && off > -0.1 ? Math.min(0.42, 0.1 + 0.16 * Math.max(0, off)) : 0,
        brake: moves && off > -0.12 ? 0 : Math.min(0.5, 0.06 + (moves ? 0.12 : 0.3) * -off),
        handbrake: false, steer: Math.min(1, Math.max(-1, -bend * gear * run.spec.road.ride.circle)),
      });
      this.#stuck = moves && speed < 0.08 ? this.#stuck + dt : 0;
    }
    return Math.max(0, speed);
  }

  /** It won't, and the road is free: somebody has to get out. */
  get gives(): boolean {
    return this.#stuck > PATIENCE;
  }

  /** Stands there, and the hand brake is on. `runs`: they let the engine run, so that one can hear it. */
  stops(runs: boolean): void {
    this.#set({ gear: 0, clutch: 0, throttle: 0, brake: 0, handbrake: true, steer: 0 });
    this.#wish(runs ? 'idle' : 'stop');
  }

  #wish(wish: 'start' | 'idle' | 'stop'): void {
    this.#game.dispatch({ type: 'car.wish', car: this.#car, by: 'owner', wish });
  }

  #set(set: Partial<CarRun['live']['controls']>): void {
    this.#game.dispatch({ type: 'car.controls', car: this.#car, by: 'owner', set });
  }
}
