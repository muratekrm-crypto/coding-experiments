/**
 * The way of one body, made smooth. The simulation says ten times a second where somebody is; this keeps the last few
 * places, guesses the next ones the way legs would go on (src/sim/nav/legs.ts), and gives place, direction and speed
 * for every moment between. Feet need the guess: they are put down where the body is going to be. No three.js here.
 */
import { turnBetween } from '../../shared/heading';

export interface Root {
  x: number;
  z: number;
  /** Radians. Not wrapped: it goes on beyond a full turn. */
  heading: number;
  /** Metres per second. */
  vx: number;
  vz: number;
  /** Radians per second. */
  spin: number;
}

/** What is known about somebody at a tick. */
export interface Step {
  x: number;
  z: number;
  heading: number;
  speed: number;
  course: number;
  pace: number;
}

/** Where legs are going: src/sim/state/walking.ts. */
export interface Plan {
  route: readonly number[];
  at: number;
  post: { x: number; z: number; heading: number | null } | null;
  there: boolean;
}

/** Seconds between two places: src/app.ts. */
export const TICK = 0.1;

export const newRoot = (): Root => ({ x: 0, z: 0, heading: 0, vx: 0, vz: 0, spin: 0 });

/** Ticks that are kept, and ticks that are guessed. */
const KEPT = 32;
const GUESSED = 14;
/** Metres in one tick that nobody walks: this one was put somewhere else. */
const JUMP = 0.6;
/** Metres per second squared, and radians per second, as in legs.ts. */
const SPEED_UP = 1.8;
const SLOW_DOWN = 2.6;
const TURN = 2.8;
/** Metres along the way that one looks ahead to steer. */
const LOOK = 0.4;
/** Seconds of turning that go on by themselves, and in which somebody who makes way for others comes back to the route. */
const ONWARDS = 0.12;
const DETOUR = 0.3;
/** Metres per second below which one stops to turn about. */
const SLOW = 0.35;

export class Track {
  /** Tick of the newest place. */
  tick = 0;
  private readonly x = new Float64Array(KEPT + GUESSED);
  private readonly z = new Float64Array(KEPT + GUESSED);
  private readonly heading = new Float64Array(KEPT + GUESSED);
  private filled = false;

  /** Puts it somewhere at once, standing still. */
  reset(tick: number, x: number, z: number, heading: number): void {
    this.tick = tick;
    this.x.fill(x);
    this.z.fill(z);
    this.heading.fill(heading);
    this.filled = true;
  }

  /** The state of this tick. False if it came here by no way that feet could go. */
  push(tick: number, now: Step, plan: Plan | null): boolean {
    const last = KEPT - 1;
    const far = Math.hypot(now.x - (this.x[last] as number), now.z - (this.z[last] as number));
    if (!this.filled || tick <= this.tick || tick - this.tick > 3 || far > JUMP * (tick - this.tick)) {
      this.reset(tick, now.x, now.z, now.heading);
      return false;
    }
    const heading = (this.heading[last] as number) + turnBetween(this.heading[last] as number, now.heading);
    // A tick that nobody told us about lies between its neighbours.
    for (let missing = tick - this.tick; missing > 0; missing--) {
      const part = 1 / missing;
      this.add((this.x[last] as number) * (1 - part) + now.x * part, (this.z[last] as number) * (1 - part) + now.z * part, (this.heading[last] as number) * (1 - part) + heading * part);
    }
    this.tick = tick;
    this.guess(now, plan);
    return true;
  }

  private add(x: number, z: number, heading: number): void {
    for (const [row, value] of [[this.x, x], [this.z, z], [this.heading, heading]] as const) {
      row.copyWithin(0, 1, KEPT);
      row[KEPT - 1] = value;
    }
  }

  /** The next ticks: along the way if there is one, otherwise on as before. */
  private guess({ speed: begin, course: way, pace }: Step, plan: Plan | null): void {
    const { x: xs, z: zs, heading: headings } = this;
    const last = KEPT - 1;
    let x = xs[last] as number;
    let z = zs[last] as number;
    let heading = headings[last] as number;
    const before = Math.hypot(x - (xs[last - 1] as number), z - (zs[last - 1] as number)) / TICK;
    const earlier = Math.hypot((xs[last - 1] as number) - (xs[last - 2] as number), (zs[last - 1] as number) - (zs[last - 2] as number)) / TICK;
    let spin = (heading - (headings[last - 1] as number)) / TICK;
    let course = way;
    // A body that is turned away from its course, as in a squeeze, stays so.
    const twist = Math.max(begin, before) > 0.05 ? turnBetween(course, heading) : 0;
    let speed = Math.min(begin, before + SPEED_UP * TICK);
    const isSlowing = before < earlier - 0.05;
    // How the way has bent just now: whoever walks round somebody does not turn to the route at once.
    const [oldX, oldZ] = [(xs[last - 1] as number) - (xs[last - 2] as number), (zs[last - 1] as number) - (zs[last - 2] as number)];
    const bends = before > 0.2 && earlier > 0.2 ? Math.max(-TURN, Math.min(TURN, turnBetween(Math.atan2(oldX, oldZ), Math.atan2(x - (xs[last - 1] as number), z - (zs[last - 1] as number))) / TICK)) : 0;
    const route = plan && !plan.there && plan.route.length >= 4 ? plan.route : null;
    let left = route ? leftOf(route, plan?.at ?? 0, x, z) : 0;
    let at = plan?.at ?? 0;
    for (let k = 1; k <= GUESSED; k++) {
      if (route && left > 0.03) {
        const wanted = Math.min(pace, Math.sqrt(2 * SLOW_DOWN * left));
        speed = wanted > speed ? Math.min(wanted, speed + SPEED_UP * TICK) : Math.max(wanted, speed - SLOW_DOWN * TICK);
        const aim = Math.min(route.length / 2 - 1, at + LOOK / 0.25);
        const from = Math.floor(aim);
        const to = Math.min(from + 1, route.length / 2 - 1);
        const goalX = (route[from * 2] as number) * (1 - aim + from) + (route[to * 2] as number) * (aim - from);
        const goalZ = (route[from * 2 + 1] as number) * (1 - aim + from) + (route[to * 2 + 1] as number) * (aim - from);
        const error = Math.hypot(goalX - x, goalZ - z) > 0.05 ? turnBetween(course, Math.atan2(goalX - x, goalZ - z)) : 0;
        const own = speed > SLOW ? Math.exp((-k * TICK) / DETOUR) : 0;
        course += own * bends * TICK + (1 - own) * Math.max(-TURN * TICK, Math.min(TURN * TICK, error));
        // Who has to turn about does that first, unless there is some speed left.
        if (Math.abs(error) > 1 && begin < SLOW) speed = Math.min(speed, 0.1);
        const far = Math.min(speed * TICK, left);
        x += Math.sin(course) * far;
        z += Math.cos(course) * far;
        left -= far;
        at += far / 0.25;
        heading += Math.max(-0.34, Math.min(0.34, turnBetween(heading, course + twist)));
      } else {
        const wants = plan?.post?.heading ?? null;
        if (route) speed = 0;
        else if (isSlowing) speed = Math.max(0, speed - SLOW_DOWN * TICK);
        x += Math.sin(course) * speed * TICK;
        z += Math.cos(course) * speed * TICK;
        if (wants !== null && speed < 0.3) {
          const error = turnBetween(heading, wants);
          heading += Math.max(-TURN * TICK, Math.min(TURN * TICK, error * 0.36));
        } else {
          spin *= Math.exp(-TICK / ONWARDS);
          heading += spin * TICK;
          course += speed > 0.1 ? spin * TICK : 0;
        }
      }
      xs[last + k] = x;
      zs[last + k] = z;
      headings[last + k] = heading;
    }
  }

  /**
   * Where the body is `ago` seconds before the newest tick; below 0 that is a guess. A smooth curve that passes close by
   * all the places: without corners, and without the little hurry that a straight line has at each of them.
   */
  read(ago: number, target: Root): Root {
    const { x, z, heading } = this;
    const time = Math.min(KEPT + GUESSED - 1.51, Math.max(0.51, KEPT - 1 - ago / TICK));
    const middle = Math.floor(time + 0.5);
    const a = time - middle + 0.5;
    const first = 0.5 * (1 - a) * (1 - a);
    const second = 0.5 + a * (1 - a);
    const third = 0.5 * a * a;
    target.x = first * (x[middle - 1] as number) + second * (x[middle] as number) + third * (x[middle + 1] as number);
    target.z = first * (z[middle - 1] as number) + second * (z[middle] as number) + third * (z[middle + 1] as number);
    target.heading = first * (heading[middle - 1] as number) + second * (heading[middle] as number) + third * (heading[middle + 1] as number);
    target.vx = ((1 - a) * ((x[middle] as number) - (x[middle - 1] as number)) + a * ((x[middle + 1] as number) - (x[middle] as number))) / TICK;
    target.vz = ((1 - a) * ((z[middle] as number) - (z[middle - 1] as number)) + a * ((z[middle + 1] as number) - (z[middle] as number))) / TICK;
    target.spin = ((1 - a) * ((heading[middle] as number) - (heading[middle - 1] as number)) + a * ((heading[middle + 1] as number) - (heading[middle] as number))) / TICK;
    return target;
  }
}

/** Metres that are left of a way, from here. */
function leftOf(route: readonly number[], at: number, x: number, z: number): number {
  const points = route.length / 2;
  const next = Math.min(points - 1, Math.ceil(at));
  return Math.hypot((route[next * 2] as number) - x, (route[next * 2 + 1] as number) - z) + (points - 1 - next) * 0.25;
}
