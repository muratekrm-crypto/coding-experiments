import { buildOf } from '../render/busrig.ts';
import { PeopleView, restRing, type Arms, type Look, type Mood, type PersonDraw } from '../render/people.ts';
import type { Bean } from '../squeeze/index.ts';

// People who have nothing more to do with the bus: they get off and run home, tumble out at the back, are left behind, or have had
// enough after a burst. They touch nobody, so the squeeze engine need not know them. Same room, same units; the street is y = 0.

type Way =
  /** Hops out in front of the bus and runs off. */
  | 'off'
  /** Stood in the queue when the bus left. */
  | 'missed'
  /** Fell out at the back. */
  | 'spilled'
  /** Lies in the street, sits up, complains, goes. */
  | 'risen';

interface Walker {
  way: Way;
  pose: { id: number; x: number; y: number; vx: number; vy: number; tilt: number; rest: number; ray: Float32Array; squeeze: number; wall: number; midX: number; midY: number };
  draw: PersonDraw;
  /** Outline when free, and at the moment they came to us. */
  free: Float32Array;
  from: Float32Array;
  /** Height of the middle above the place where they stand, and how far in front of the kerb that is. */
  stand: number;
  lane: number;
  t: number;
  wait: number;
  dir: number;
  pace: number;
  stride: number;
  spin: number;
  /** Flattened by a landing, springs back. */
  squash: number;
  landed: boolean;
}

const G = 2700;
const MOST = 200;

export class Walkers {
  readonly people = new PeopleView({ max: MOST });
  /** Somebody hits the street: x, how fast. */
  onLand: (x: number, speed: number, id: number) => void = () => {};
  private readonly list: Walker[] = [];
  private readonly draws: PersonDraw[] = [];

  get count(): number {
    return this.list.length;
  }

  /**
   * Take somebody over as they are. `dir` = where they go: 1 = past the cab, -1 = to the rear. `lane` 0..1 = how far they come towards us.
   * `wait` = seconds until they move.
   */
  add(way: Way, bean: Bean, look: Look, mood: Mood, from: PeopleView | null, o: { dir?: number; lane?: number; wait?: number; vx?: number; vy?: number; x?: number; y?: number } = {}): void {
    if (this.list.length >= MOST) this.list.shift();
    const { legs, tall, pear } = buildOf(look, bean.rest);
    const free = restRing(look, bean.rest);
    const ray = Float32Array.from(bean.ray);
    const pose = { id: bean.id, x: o.x ?? bean.x, y: o.y ?? bean.y, vx: o.vx ?? bean.vx, vy: o.vy ?? bean.vy, tilt: bean.tilt, rest: bean.rest, ray, squeeze: 0, wall: 0, midX: 0, midY: 0 };
    const lane = 10 + 46 * (o.lane ?? 0.5);
    this.list.push({
      way, pose, free, from: Float32Array.from(ray), stand: legs + bean.rest * (1 + tall - pear), lane,
      draw: { pose, look, mood, crowd: false, legs: 1, arms: 'auto', lookAt: null },
      t: 0, wait: o.wait ?? 0, dir: o.dir ?? 1, pace: 900, stride: (bean.id * 0.381966) % 1, spin: bean.spin, squash: 0, landed: way === 'missed' || way === 'risen',
    });
    if (from) this.people.adopt(from, bean.id);
  }

  clear(): void {
    this.list.length = 0;
  }

  /** Whoever sits in the street and sees stars has had enough: they get up and go, one after another. */
  rise(): void {
    for (const w of this.list) {
      if (w.way !== 'spilled') continue;
      w.way = 'risen';
      w.wait = 0.45 * w.stride;
      if (w.landed) w.t = 0;
      w.dir = w.pose.x < -400 ? -1 : 1;
      w.draw.legs = 1;
    }
  }

  /** `slide` = how far the street has run to the left in this time. Whoever leaves `left`..`right` is forgotten. */
  update(dt: number, slide: number, left: number, right: number): void {
    const { list, draws } = this;
    let kept = 0;
    for (const w of list) {
      this.move(w, dt, slide);
      const { x, rest } = w.pose;
      if (x < left - rest * 2 || x > right + rest * 2) continue;
      list[kept++] = w;
    }
    list.length = kept;
    // Whoever is further from the houses stands before the others.
    list.sort((a, b) => a.lane - b.lane);
    draws.length = 0;
    for (const w of list) draws.push(w.draw);
    this.people.update(draws, dt);
  }

  private move(w: Walker, dt: number, slide: number): void {
    const p = w.pose;
    const d = w.draw;
    w.t += dt;
    p.x -= slide;
    const floor = w.lane - w.stand;
    const age = w.t - w.wait;
    let mood: Mood = 'calm';
    let arms: Arms = 'auto';
    let stretch = 0;
    let along = 0;
    if (!w.landed) {
      p.vy += G * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.tilt += w.spin * dt;
      const v = Math.hypot(p.vx, p.vy);
      stretch = Math.min(0.16, v / 9000);
      along = Math.atan2(p.vy, p.vx);
      mood = 'flying';
      const low = w.way === 'spilled' ? floor + 0.3 * w.stand : floor;
      if (p.y >= low && p.vy > 0) {
        p.y = low;
        w.squash = Math.min(0.24, p.vy / 4200);
        this.onLand(p.x, p.vy, p.id);
        if (w.way === 'spilled' && p.vy > 420) {
          p.vy *= -0.38;
          p.vx *= 0.6;
          w.spin *= 0.5;
        } else {
          w.landed = true;
          w.t = w.wait;
          p.vy = 0;
        }
      }
    } else if (w.way === 'missed') {
      // They have seen buses leave before.
      p.vx = 0;
      p.y = floor + (p.y - floor) * Math.pow(2, -dt / 0.05);
      mood = 'annoyed';
      arms = w.stride > 0.5 ? 'hips' : 'pay';
      d.look.kind === 'cat' && (mood = 'calm');
      d.lookAt = { x: 2000, y: -300 };
    } else if (w.way === 'spilled') {
      // Sits where they fell, seeing stars; the street takes them away.
      p.vx *= Math.pow(2, -dt / 0.08);
      p.x += p.vx * dt;
      const low = floor + 0.3 * w.stand;
      p.y += (low - p.y) * (1 - Math.pow(2, -dt / 0.04));
      p.tilt += (Math.sin(w.t * 5) * 0.12 - p.tilt) * (1 - Math.pow(2, -dt / 0.09));
      mood = 'dazed';
      d.legs = 0.5;
    } else {
      const up = w.way === 'risen' ? 0.2 : 0;
      p.tilt += (0 - p.tilt) * (1 - Math.pow(2, -dt / 0.045));
      if (age < up) {
        p.vx = 0;
        p.y += (floor - p.y) * (1 - Math.pow(2, -dt / 0.05));
        mood = 'annoyed';
        arms = 'hips';
      } else {
        const go = Math.min(1, (age - up) / 0.22);
        p.vx = w.dir * w.pace * go * (0.85 + 0.3 * w.stride);
        p.x += p.vx * dt;
        w.stride += (dt * w.pace) / 210;
        p.y += (floor - Math.abs(Math.sin(w.stride * Math.PI)) * 15 * go - p.y) * (1 - Math.pow(2, -dt / 0.02));
        p.tilt = w.dir * 0.13 * go + 0.07 * Math.sin(w.stride * Math.PI);
        mood = w.way === 'risen' ? 'annoyed' : 'calm';
        if (w.way === 'off' && p.id % 5 === 0) arms = 'flail';
        else arms = 'hang';
        d.lookAt = { x: p.x + w.dir * 900, y: p.y };
      }
    }
    // From the shape they had in the crowd back to their own.
    const own = 1 - Math.pow(2, -w.t / 0.05);
    w.squash *= Math.pow(2, -dt / 0.05);
    const n = p.ray.length;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const at = Math.cos(a - along);
      const down = Math.sin(a);
      // The free outline is upright; turned by the tilt it is good enough for a moment in the air.
      const j = (i - (p.tilt / (Math.PI * 2)) * n + n * 8) % n;
      const j0 = Math.floor(j);
      const f = j - j0;
      const r = w.free[j0 % n]! * (1 - f) + w.free[(j0 + 1) % n]! * f;
      p.ray[i] = (w.from[i]! + (r - w.from[i]!) * own) * (1 + stretch * (2 * at * at - 1) - w.squash * (2 * down * down - 1));
    }
    d.mood = mood;
    d.arms = arms;
  }
}
