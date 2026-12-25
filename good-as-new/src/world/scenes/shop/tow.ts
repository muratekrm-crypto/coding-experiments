/**
 * The tow truck with somebody's car on its hook: out of the side street, along the kerb to the door, down
 * with the car, up with the crane, and away by the arch. It has an engine of its own, under the same rules
 * as every other here, but nobody ever gets to mend it.
 */
import { createGame, loadGame, runFor, signals } from '../../../sim/index.ts';
import type { CarId, Content, Game, Signals } from '../../../sim/index.ts';
import { Driver } from './driver.ts';
import type { Going } from './driver.ts';
import type { Rolling } from './traffic.ts';
import { AXLE, HOOK, wayTowed, waysOut } from './way.ts';
import type { Pose, Way } from './way.ts';

const TRUCK = 'truck';
/** m/s with somebody's car behind it, and without. */
const PACE = { full: 5, empty: 6.5 } as const;
/** How far to the right it waits until the way is free. */
const WAITS = 15;
/** Seconds for: down with it, hook off, up with the crane. */
const TAKES = { down: 4, off: 1.6, up: 2.2 } as const;
/** Metres the front axle of what hangs on it is off the ground. */
const NOSE = 0.39;

type Stage = 'comes' | 'down' | 'off' | 'up' | 'goes';

export interface KeptTow extends Going {
  readonly car: CarId | null;
  readonly stage: Stage;
  readonly left: number;
  /** Where the back axle of the car on the hook is. */
  readonly rear: readonly [number, number];
  /** Its own engine. */
  readonly game: string;
}

const eased = (share: number): number => share * share * (3 - 2 * share);

export class Tow {
  /** What hangs on it. */
  get car(): CarId | null {
    return this.#car?.id ?? null;
  }

  pose: Pose;
  rolled = 0;
  steer = 0;
  signals: Signals;
  /** The crane: 1 is let down as far as the car stands on its wheels, 0 is how it drives with one, −1 all the way up. */
  crane = 0;
  gone = false;
  readonly #game: Game;
  readonly #going: Going;
  #driver: Driver;
  #way: Way;
  #stage: Stage;
  #left = 0;
  #car: Rolling | null = null;
  #rear: [number, number] = [0, 0];

  constructor(content: Content, game: Game | null = null, going: Going = { by: 'engine', at: 0, speed: 0 }, stage: Stage = 'comes') {
    this.#game = game ?? createGame(content, 1);
    if (game === null) {
      this.#game.dispatch({ type: 'car.arrive', car: { id: TRUCK, model: 'keklik', owner: 'bayram', odo: 411_000, colour: 'cream' } });
      this.#game.dispatch({ type: 'car.wake', car: TRUCK, awake: true });
    }
    this.#going = going;
    this.#stage = stage;
    this.#way = wayTowed();
    if (stage === 'goes') [this.#way] = waysOut(this.#way.at(Infinity)) as [Way];
    this.#driver = this.#drives();
    this.pose = this.#way.at(going.at);
    this.signals = signals(this.run);
  }

  static from(content: Content, { game, by, at, speed, stage, left, rear, car }: KeptTow, hangs: Rolling | null): Tow {
    const tow = new Tow(content, loadGame(content, game), { by, at, speed }, car !== null && hangs === null ? 'goes' : stage);
    tow.#left = left;
    tow.#rear = [...rear];
    tow.#car = hangs;
    tow.#cranes();
    tow.#hangs();
    return tow;
  }

  get kept(): KeptTow {
    return { ...this.#going, car: this.car, stage: this.#stage, left: this.#left, rear: this.#rear, game: this.#game.save() };
  }

  get run() {
    return runFor(this.#game.state.cars[TRUCK]!, this.#game.content);
  }

  #drives(): Driver {
    return new Driver(this.#game, TRUCK, this.#stage === 'comes' ? PACE.full : PACE.empty);
  }

  takes(car: Rolling): void {
    this.#car = car;
    const { x, z } = this.#hook();
    const { turn } = this.pose;
    this.#rear = [x + Math.sin(turn) * (HOOK.car + AXLE), z + Math.cos(turn) * (HOOK.car + AXLE)];
    this.#hangs();
  }

  /** Still behind the corner. */
  get hidden(): boolean {
    return this.#stage === 'comes' && this.#going.at < 1;
  }

  /** In the way of whoever goes to where it comes from. */
  get comes(): boolean {
    return this.#stage === 'comes';
  }

  /** Is near enough to ask for the yard. */
  get wants(): boolean {
    return this.#stage === 'comes' && this.pose.x < WAITS + 9;
  }

  /** Nobody has to mind it any more. */
  get past(): boolean {
    return this.#stage === 'goes' && this.pose.x < -11;
  }

  /** `free`: it may drive up to the door. */
  step(dt: number, free: boolean): void {
    this.#left = Math.max(0, this.#left - dt);
    if (this.#stage === 'comes' || this.#stage === 'goes') this.#rolls(dt, free);
    else if (this.#left === 0) this.#on();
    this.#game.tick(dt);
    this.#game.drain();
    this.signals = signals(this.run);
    this.#cranes();
    this.#hangs();
  }

  #rolls(dt: number, free: boolean): void {
    const [going, way] = [this.#going, this.#way];
    const before = going.at;
    const there = this.#driver.step(dt, going, way, this.run, free || this.#stage === 'goes' ? Infinity : way.where(({ x }) => x <= WAITS));
    const here = way.at(going.at);
    this.pose = here;
    this.rolled += going.at - before;
    this.steer += (Math.atan(2 * AXLE * here.bend) - this.steer) * Math.min(1, dt * 6);
    if (!there) return;
    if (this.#stage === 'goes') this.gone = true;
    else {
      this.#driver.stops(true);
      this.#on();
    }
  }

  /** The next thing whoever drives it does. */
  #on(): void {
    switch (this.#stage) {
      case 'comes': [this.#stage, this.#left] = ['down', TAKES.down]; return;
      case 'down': {
        [this.#stage, this.#left] = ['off', TAKES.off];
        return;
      }
      case 'off': {
        [this.#stage, this.#left] = ['up', TAKES.up];
        this.#car = null;
        return;
      }
      case 'up': {
        this.#stage = 'goes';
        [this.#way] = waysOut(this.pose) as [Way];
        Object.assign(this.#going, { at: 0, speed: 0 });
        this.#driver = this.#drives();
      }
    }
  }

  #cranes(): void {
    const share = (all: number): number => eased(1 - this.#left / all);
    this.crane = { comes: 0, goes: -1, off: 1, down: share(TAKES.down), up: 1 - 2 * share(TAKES.up) }[this.#stage];
  }

  /** Where the hook is on the ground. Let down it is a bit further back. */
  #hook(): { x: number; z: number } {
    const { x, z, turn } = this.pose;
    const far = HOOK.far + 0.25 * Math.max(0, this.crane);
    return { x: x + Math.sin(turn) * far, z: z + Math.cos(turn) * far };
  }

  /** What hangs on it is drawn along by its nose, and rolls on its back wheels. */
  #hangs(): void {
    const car = this.#car;
    if (car === null) return;
    const { x, z } = this.#hook();
    const [dx, dz] = [x - this.#rear[0], z - this.#rear[1]];
    const far = Math.hypot(dx, dz);
    const [ax, az] = [dx / far, dz / far];
    const drawn = far - (HOOK.car + AXLE);
    this.#rear = [this.#rear[0] + ax * drawn, this.#rear[1] + az * drawn];
    car.pose = { x: this.#rear[0] + ax * AXLE, z: this.#rear[1] + az * AXLE, turn: Math.atan2(-ax, -az) };
    car.rolled += drawn;
    car.nose = NOSE * (1 - Math.max(0, this.crane));
  }
}
