/**
 * A heavy lump of iron on rubber. Every cylinder that fires twists it a little against the way the
 * crank turns, and where a push is missing the next one lands on an engine that is still swinging
 * back: that is the lurch of a dead cylinder, and it comes at the right moment by itself.
 *
 * Things of tin hang on it or on the body and answer late, each in its own rhythm.
 */
import type { CylinderSpec } from '../../sim/car/types.ts';
import { clamp, mix, wrap } from './sums.ts';

const TAU = 2 * Math.PI;
/** Seconds of one step of the sums. */
const STEP = 1 / 480;
/** Seconds after which nothing remembers how it began. */
export const FORGETS = 1.6;
/** Swings a second on good rubber, and how soon they die down. */
const GOOD = { hz: 9.6, dies: 0.27 };
const TORN = { hz: 6.2, dies: 0.12 };
/** rad/s² that a full push gives the engine. */
const KICK = 205;
/** Share of a push that air alone gives back after it has been squeezed. */
const AIR = 0.24;

/** What drives it. */
export interface Drive {
  /** Turns, 0 to 2. */
  crank: number;
  rpm: number;
  /** Of each cylinder, 0 dead, 1 healthy. */
  push: ArrayLike<number>;
  /** rpm per second. */
  surge: number;
  /** Nm from the starter. */
  starter: number;
  /** 0 good rubber, 1 torn. */
  soft: number;
}

export interface FollowerSpec {
  id: string;
  /** What it sits on. */
  on: 'engine' | 'body';
  hz: number;
  dies: number;
  /** How far it swings for the same shove. */
  gain: number;
}

export interface Follower extends FollowerSpec {
  angle: number;
  speed: number;
}

/** Radians: six thousandths of a millimetre at the edge of the engine. */
const CALM = 2e-5;

/** Something that swings: how far, and how fast. */
interface Swing { at: number; speed: number }

export class Rocking {
  readonly #fires: readonly number[];
  /** Where each cylinder sits between the front, -1, and the back, 1. */
  readonly #sits: readonly number[];
  readonly #roll: Swing = { at: 0, speed: 0 };
  readonly #pitch: Swing = { at: 0, speed: 0 };
  readonly followers: readonly Follower[];
  #crank = 0;
  /** What arrives in the body, rad/s² of the engine. */
  force = 0;

  constructor(cylinders: readonly CylinderSpec[], followers: readonly FollowerSpec[]) {
    this.#fires = cylinders.map(({ fires }) => fires);
    this.#sits = cylinders.map((_, i) => (cylinders.length < 2 ? 0 : (2 * i) / (cylinders.length - 1) - 1));
    this.followers = followers.map((one) => ({ ...one, angle: 0, speed: 0 }));
  }

  /** Radians round the crank, anticlockwise seen from behind. */
  get roll(): number {
    return this.#roll.at;
  }

  /** Radians, nose down. */
  get pitch(): number {
    return this.#pitch.at;
  }

  follower(id: string): Follower | undefined {
    return this.followers.find((one) => one.id === id);
  }

  /** As if it had always been running like this. */
  settle(drive: Drive): void {
    this.#rest(drive);
    this.#crank = drive.crank;
    if (stands(drive)) return;
    this.#crank = wrap(drive.crank - (drive.rpm / 60) * FORGETS, 2);
    this.#live(drive, FORGETS, (drive.rpm / 60) * FORGETS);
  }

  update(drive: Drive, dt: number): void {
    if (dt <= 0) return;
    // The frame may be longer than half a turn, so the speed says how many whole rounds there were.
    const about = (drive.rpm / 60) * dt;
    const over = wrap(drive.crank - this.#crank - about + 1, 2) - 1;
    this.#live(drive, dt, Math.max(0, about + over));
    if (stands(drive) && this.#calm(drive)) this.#rest(drive);
  }

  /** Where it hangs when nothing turns. */
  #rest({ surge, starter, soft }: Drive): void {
    const w = stiffness(soft);
    this.force = -KICK * leans(surge, starter);
    this.#roll.at = this.force / (w * w);
    this.#roll.speed = this.#pitch.at = this.#pitch.speed = 0;
    for (const one of this.followers) {
      one.angle = one.on === 'engine' ? 0 : (-0.05 * one.gain * this.force) / (TAU * one.hz) ** 2;
      one.speed = 0;
    }
  }

  /**
   * Whether nobody could see it move any more. By itself it would go on for ever, and light on flat
   * steel shows movements that are far too small for anything else.
   */
  #calm({ surge, starter, soft }: Drive): boolean {
    const w = stiffness(soft);
    const away = this.#roll.at + (KICK * leans(surge, starter)) / (w * w);
    if (Math.abs(away) > CALM || Math.abs(this.#roll.speed) > CALM * w) return false;
    if (Math.abs(this.#pitch.at) > CALM || Math.abs(this.#pitch.speed) > CALM * w) return false;
    for (let i = 0; i < this.followers.length; i++) {
      const { speed, hz } = this.followers[i] as Follower;
      if (Math.abs(speed) > 5 * CALM * TAU * hz) return false;
    }
    return true;
  }

  #live({ rpm, push, surge, starter, soft, crank }: Drive, time: number, turns: number): void {
    const steps = Math.max(1, Math.ceil(time / STEP));
    const h = time / steps;
    const w = stiffness(soft);
    const c = 2 * mix(GOOD.dies, TORN.dies, soft) * w;
    const breath = rpm > 5 ? AIR : 0;
    // What all pushes together give on average goes into the crank and doesn't shake anything.
    let mean = 0;
    for (let i = 0; i < this.#fires.length; i++) mean += clamp(push[i] as number, 0, 1.3) * 0.159;
    const lean = leans(surge, starter);
    const from = crank - turns;
    for (let k = 1; k <= steps; k++) {
      const now = from + (turns * k) / steps;
      let twist = lean - mean;
      let tilt = 0;
      if (turns > 0) {
        for (let i = 0; i < this.#fires.length; i++) {
          const x = wrap(now - (this.#fires[i] as number), 2);
          const force = x < 0.5 ? (breath + clamp(push[i] as number, 0, 1.3)) * Math.sin(TAU * x) : x >= 1.5 ? breath * Math.sin(TAU * x) : 0;
          twist += force;
          tilt += force * (this.#sits[i] as number);
        }
      } else twist = lean;
      const roll = -KICK * twist - w * w * this.#roll.at - c * this.#roll.speed;
      this.#roll.speed += roll * h;
      this.#roll.at += this.#roll.speed * h;
      const pitch = 0.3 * KICK * tilt - 1.4 * w * w * this.#pitch.at - 1.2 * c * this.#pitch.speed;
      this.#pitch.speed += pitch * h;
      this.#pitch.at += this.#pitch.speed * h;
      this.force = w * w * this.#roll.at + c * this.#roll.speed;
      for (let i = 0; i < this.followers.length; i++) {
        const one = this.followers[i] as Follower;
        const own = TAU * one.hz;
        const shove = one.on === 'engine' ? -roll : -0.05 * this.force;
        one.speed += (one.gain * shove - own * own * one.angle - 2 * one.dies * own * one.speed) * h;
        one.angle += one.speed * h;
      }
    }
    this.#crank = crank;
  }

  /** A blow from outside: a bolt that cracks free, a door that slams. Radians per second. */
  knock(engine: number, followers: number): void {
    this.#roll.speed += engine;
    for (let i = 0; i < this.followers.length; i++) (this.followers[i] as Follower).speed += followers * (i % 2 === 0 ? 1 : -0.7);
  }
}

/** What pulls at it steadily: the wheels, or the starter. */
const leans = (surge: number, starter: number): number => 0.32 * clamp(surge / 4000, -0.6, 1.4) + 0.0032 * starter;
const stiffness = (soft: number): number => TAU * mix(GOOD.hz, TORN.hz, soft);
const stands = ({ rpm, starter }: Drive): boolean => rpm < 1 && starter < 0.1;
