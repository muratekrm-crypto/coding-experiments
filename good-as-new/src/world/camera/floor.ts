/**
 * Where a person can walk, described by a few simple shapes in data: things that stand in the way,
 * and floors at other heights. Edges too high to step over are found by themselves, so a pit needs
 * no fence.
 */

/** Across the floor: x and z in metres. */
export type Spot = readonly [number, number];

/** `from` and `to` are heights. Default: from far below to far above, so nobody gets past. */
interface Height {
  readonly from?: number;
  readonly to?: number;
}
export type Solid = Height & (
  | { readonly kind: 'circle'; readonly at: Spot; readonly r: number }
  /** `size` is width (x) and depth (z), `turn` radians anticlockwise seen from above. */
  | { readonly kind: 'box'; readonly at: Spot; readonly size: Spot; readonly turn?: number }
  | { readonly kind: 'wall'; readonly a: Spot; readonly b: Spot; readonly thick?: number });

interface Area {
  readonly at: Spot;
  readonly size: Spot;
  readonly turn?: number;
}
export type Ground = Area & (
  | { readonly kind: 'level'; readonly y: number }
  /** Rises or falls evenly from its −z end to its +z end (before `turn`). */
  | { readonly kind: 'stairs'; readonly from: number; readonly to: number });

export interface FloorPlan {
  readonly solids: readonly Solid[];
  /** Where these overlap, the later one counts. Everywhere else the floor is at 0. */
  readonly ground: readonly Ground[];
}

/** As high as a person steps without thinking. */
export const STEP = 0.24;

/** Something round, a line or a turned box, as the nearest point of it. */
interface Obstacle {
  readonly low: number;
  readonly high: number;
  /** Writes the direction away from it and returns the distance, negative inside. */
  away(x: number, z: number, out: { x: number; z: number }): number;
}

function segment(a: Spot, b: Spot, thick: number, low: number, high: number): Obstacle {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  const length2 = dx * dx + dz * dz || 1;
  return {
    low, high,
    away(x, z, out) {
      const along = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / length2));
      out.x = x - a[0] - along * dx;
      out.z = z - a[1] - along * dz;
      const distance = Math.hypot(out.x, out.z) || 1e-9;
      out.x /= distance;
      out.z /= distance;
      return distance - thick / 2;
    },
  };
}

/** From the plan to the frame of a turned rectangle and back. */
function frame({ at, turn = 0 }: Area) {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  return {
    into: (x: number, z: number): [number, number] => {
      const [dx, dz] = [x - at[0], z - at[1]];
      return [dx * cos - dz * sin, dx * sin + dz * cos];
    },
    out: (u: number, v: number): [number, number] => [at[0] + u * cos + v * sin, at[1] - u * sin + v * cos],
  };
}

function box(area: Area, low: number, high: number): Obstacle {
  const { into } = frame(area);
  const { turn = 0 } = area;
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const [w, d] = [area.size[0] / 2, area.size[1] / 2];
  return {
    low, high,
    away(x, z, out) {
      const [u, v] = into(x, z);
      let [du, dv] = [u - Math.min(w, Math.max(-w, u)), v - Math.min(d, Math.max(-d, v))];
      let distance = Math.hypot(du, dv);
      if (distance === 0) {
        // Inside: out through the nearest side.
        const [gu, gv] = [w - Math.abs(u), d - Math.abs(v)];
        [du, dv] = gu < gv ? [Math.sign(u) || 1, 0] : [0, Math.sign(v) || 1];
        distance = -Math.min(gu, gv);
      } else {
        du /= distance;
        dv /= distance;
      }
      out.x = du * cos + dv * sin;
      out.z = -du * sin + dv * cos;
      return distance;
    },
  };
}

const FAR = 1e3;

function obstacle(solid: Solid): Obstacle {
  const [low, high] = [solid.from ?? -FAR, solid.to ?? FAR];
  if (solid.kind === 'box') return box(solid, low, high);
  if (solid.kind === 'wall') return segment(solid.a, solid.b, solid.thick ?? 0, low, high);
  return segment(solid.at, solid.at, solid.r * 2, low, high);
}

/** Contact within this distance is slowed down, so nobody stops dead at a wall. */
const SOFT = 0.12;
const SOFT_TIME = 0.05;

interface Contact {
  /** Away from the thing. */
  readonly x: number;
  readonly z: number;
  readonly gap: number;
}

/**
 * The movement nearest to (x, z) that goes no further into anything than `share` of the gap. Each
 * thing pushes only as much as the others leave to it, so in a corner there is one answer and not
 * two walls passing somebody back and forth.
 */
function held(x: number, z: number, contacts: readonly Contact[], share: number): [number, number] {
  const pushes = contacts.map(() => 0);
  for (let round = 0; round < 60; round++) {
    let change = 0;
    contacts.forEach((contact, i) => {
      const before = pushes[i]!;
      const push = Math.max(0, before - (x * contact.x + z * contact.z) - contact.gap * share);
      pushes[i] = push;
      x += contact.x * (push - before);
      z += contact.z * (push - before);
      change = Math.max(change, Math.abs(push - before));
    });
    if (change < 1e-10) break;
  }
  return [x, z];
}

export class Floor {
  readonly plan: FloorPlan;
  readonly #areas: readonly { area: Ground; into: (x: number, z: number) => [number, number] }[];
  readonly #obstacles: readonly Obstacle[];
  readonly #edges: readonly Obstacle[];

  constructor(plan: FloorPlan) {
    this.plan = plan;
    this.#areas = plan.ground.map((area) => ({ area, into: frame(area).into })).reverse();
    this.#obstacles = plan.solids.map(obstacle);
    this.#edges = plan.ground.flatMap((area) => this.#drops(area));
  }

  height(x: number, z: number): number {
    const found = this.#area(x, z);
    if (found === null) return 0;
    const { area, v } = found;
    if (area.kind === 'level') return area.y;
    const share = v / area.size[1] + 0.5;
    return area.from + (area.to - area.from) * Math.min(1, Math.max(0, share));
  }

  onStairs(x: number, z: number): boolean {
    return this.#area(x, z)?.area.kind === 'stairs';
  }

  #area(x: number, z: number): { area: Ground; v: number } | null {
    for (const { area, into } of this.#areas) {
      const [u, v] = into(x, z);
      if (Math.abs(u) <= area.size[0] / 2 && Math.abs(v) <= area.size[1] / 2) return { area, v };
    }
    return null;
  }

  /** The parts of a floor's outline where the next floor is too far up or down. */
  #drops(area: Ground): Obstacle[] {
    const { out } = frame(area);
    const [w, d] = [area.size[0] / 2, area.size[1] / 2];
    const sides: [Spot, Spot, Spot][] = [
      [[-w, -d], [w, -d], [0, -1]], [[w, -d], [w, d], [1, 0]], [[w, d], [-w, d], [0, 1]], [[-w, d], [-w, -d], [-1, 0]],
    ];
    const found: Obstacle[] = [];
    for (const [from, to, outward] of sides) {
      const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
      const pieces = Math.max(1, Math.round(length / 0.02));
      const place = (i: number, off: number): [number, number] => {
        const share = i / pieces;
        return out(from[0] + (to[0] - from[0]) * share + outward[0] * off, from[1] + (to[1] - from[1]) * share + outward[1] * off);
      };
      let start: number | null = null;
      let [low, high] = [FAR, -FAR];
      for (let i = 0; i <= pieces; i++) {
        const middle = i + 0.5;
        const heights = [this.height(...place(middle, 0.004)), this.height(...place(middle, -0.004))];
        const blocked = i < pieces && Math.abs(heights[0]! - heights[1]!) > STEP;
        if (blocked) {
          start ??= i;
          low = Math.min(low, ...heights);
          high = Math.max(high, ...heights);
        } else if (start !== null) {
          // Whoever stands on either side is stopped; somebody a floor above is not.
          found.push(segment(place(start, 0), place(i, 0), 0, low - STEP, high + STEP));
          start = null;
          [low, high] = [FAR, -FAR];
        }
      }
    }
    return found;
  }

  #near(feet: number, tall: number): Obstacle[] {
    return [
      // What is lower than a step is stepped over, what is higher than the head is passed under.
      ...this.#obstacles.filter(({ low, high }) => high > feet + STEP && low < feet + tall),
      ...this.#edges.filter(({ low, high }) => high > feet && low < feet),
    ];
  }

  /**
   * Makes a small step possible: slows it down in front of things, lets it slide along them, and
   * pushes out whoever is inside. `body` is changed. Steps have to be much shorter than `radius`.
   */
  move(body: { x: number; z: number; vx: number; vz: number }, dx: number, dz: number, dt: number,
    { radius, feet, tall }: { radius: number; feet: number; tall: number }): void {
    const near = this.#near(feet, tall);
    const n = { x: 0, z: 0 };
    const contacts: Contact[] = [];
    for (const thing of near) {
      const gap = Math.max(0, thing.away(body.x, body.z, n) - radius);
      if (gap <= SOFT) contacts.push({ x: n.x, z: n.z, gap });
    }
    if (contacts.length > 0) {
      [dx, dz] = held(dx, dz, contacts, 1 - Math.exp(-dt / SOFT_TIME));
      [body.vx, body.vz] = held(body.vx, body.vz, contacts, 1 / SOFT_TIME);
    }
    body.x += dx;
    body.z += dz;
    for (let round = 0; round < 4; round++) {
      let inside = false;
      for (const thing of near) {
        const deep = radius - thing.away(body.x, body.z, n);
        if (deep <= 1e-9) continue;
        body.x += n.x * deep;
        body.z += n.z * deep;
        inside = true;
      }
      if (!inside) break;
    }
  }
}
