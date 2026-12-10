// Walking around the furniture of the Pass. The bots see the same capsules the
// rules collide with (content/pass.ts, sim/player.ts), inflated by the body's
// radius and a small margin, and find a way around them on a visibility graph:
// the start, the goal and a ring of points just outside the furniture.
// Everywhere else on the donut the way is straight.

import { PASS_PROPS, PLAYER_RADIUS } from '../../src/content/pass.ts';
import { TAU, dcos, dsin } from '../../src/sim/dmath.ts';

const MARGIN = 0.1;
interface Capsule {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  r: number;
}
function capsules(margin: number): Capsule[] {
  return PASS_PROPS.map((pr) => {
    const ax = -dsin(pr.facing);
    const ay = dcos(pr.facing);
    return { x0: pr.x - ax * pr.half, y0: pr.y - ay * pr.half, x1: pr.x + ax * pr.half, y1: pr.y + ay * pr.half, r: pr.radius + PLAYER_RADIUS + margin };
  });
}
const CAPS = capsules(MARGIN);
/** The furniture as the body meets it (a hair over): for the gaps narrower than the margin. */
const TIGHT = capsules(0.01);

/** Beyond this distance from the centre of the Pass there is nothing to walk around. */
export const NAV_RADIUS = 12;

function segPointDist2(ax: number, ay: number, bx: number, by: number, px: number, py: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy;
  let t = l2 > 0 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  const x = ax + t * dx - px;
  const y = ay + t * dy - py;
  return x * x + y * y;
}

function segSegDist2(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, ex: number, ey: number): number {
  // segments AB and CE: if they cross, 0; otherwise the least endpoint-to-segment distance
  const d1 = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  const d2 = (bx - ax) * (ey - ay) - (by - ay) * (ex - ax);
  const d3 = (ex - cx) * (ay - cy) - (ey - cy) * (ax - cx);
  const d4 = (ex - cx) * (by - cy) - (ey - cy) * (bx - cx);
  if (d1 * d2 < 0 && d3 * d4 < 0) return 0;
  return Math.min(segPointDist2(ax, ay, bx, by, cx, cy), segPointDist2(ax, ay, bx, by, ex, ey), segPointDist2(cx, cy, ex, ey, ax, ay), segPointDist2(cx, cy, ex, ey, bx, by));
}

/** Can the body walk straight from A to B without touching the furniture? */
export function clearPath(ax: number, ay: number, bx: number, by: number): boolean {
  for (const c of CAPS) if (segSegDist2(ax, ay, bx, by, c.x0, c.y0, c.x1, c.y1) < c.r * c.r) return false;
  return true;
}

/** Does the way from A towards B start by drawing away from capsule c (or along it)? */
function leaves(c: Capsule, ax: number, ay: number, bx: number, by: number): boolean {
  const l = Math.hypot(bx - ax, by - ay);
  if (l < 1e-9) return true;
  const h = Math.min(0.05, l) / l;
  return segPointDist2(c.x0, c.y0, c.x1, c.y1, ax + (bx - ax) * h, ay + (by - ay) * h) >= segPointDist2(c.x0, c.y0, c.x1, c.y1, ax, ay);
}

/**
 * clearPath for a way whose ends may stand within the margin around a piece of
 * furniture (pouring at the chute, say, wedged beside the shelf): a capsule that
 * holds an end does not block a way that leads away from it at that end. The
 * distance to a capsule along a straight line is convex, so a way that starts
 * by drawing away from it never comes back; without this, a start inside the
 * margin had no way out at all, and the body walked straight into a corner
 * between two pieces and stayed there.
 */
export function clearWay(ax: number, ay: number, bx: number, by: number, caps: readonly Capsule[] = CAPS): boolean {
  for (const c of caps) {
    const r2 = c.r * c.r;
    const inA = segPointDist2(c.x0, c.y0, c.x1, c.y1, ax, ay) < r2;
    const inB = segPointDist2(c.x0, c.y0, c.x1, c.y1, bx, by) < r2;
    if (inA || inB) {
      // an end inside: clear of this one if the way leads away from it at each end inside
      if ((inA && !leaves(c, ax, ay, bx, by)) || (inB && !leaves(c, bx, by, ax, ay))) return false;
      continue;
    }
    if (segSegDist2(ax, ay, bx, by, c.x0, c.y0, c.x1, c.y1) < r2) return false;
  }
  return true;
}

/** Is a standing point clear of the furniture? */
export function clearSpot(x: number, y: number): boolean {
  for (const c of CAPS) if (segPointDist2(c.x0, c.y0, c.x1, c.y1, x, y) < c.r * c.r) return false;
  return true;
}

/** Push a standing point out of the furniture (along the line from the nearest capsule). */
export function freeSpot(x: number, y: number, out: number[]): void {
  let px = x;
  let py = y;
  for (let pass = 0; pass < 4; pass++) {
    let moved = false;
    for (const c of CAPS) {
      const dx = c.x1 - c.x0;
      const dy = c.y1 - c.y0;
      const l2 = dx * dx + dy * dy;
      let t = l2 > 0 ? ((px - c.x0) * dx + (py - c.y0) * dy) / l2 : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = c.x0 + t * dx;
      const qy = c.y0 + t * dy;
      const ox = px - qx;
      const oy = py - qy;
      const o = Math.sqrt(ox * ox + oy * oy);
      const r = c.r + 0.05;
      if (o < r) {
        moved = true;
        if (o > 1e-9) {
          px = qx + (ox / o) * r;
          py = qy + (oy / o) * r;
        } else py = qy + r;
      }
    }
    if (!moved) break;
  }
  out[0] = px;
  out[1] = py;
}

const RING_N = 24;
const RING_R = 4.1;
const RING: number[] = [];
for (let k = 0; k < RING_N; k++) {
  const a = (k / RING_N) * TAU;
  RING.push(RING_R * dcos(a), RING_R * dsin(a));
}

/**
 * The next point to head for on the way from A to B (metres around the Pass).
 * Straight to B when the way is clear; otherwise the first corner of the
 * shortest way through the ring. The ways keep the margin from the furniture
 * where they can; from a spot that pieces close in with gaps narrower than the
 * margin (between the bell, the plaques and the locker, say), they take the
 * gaps the body itself fits through.
 */
export function nextWaypoint(ax: number, ay: number, bx: number, by: number, out: number[]): void {
  out[0] = bx;
  out[1] = by;
  if (route(ax, ay, bx, by, CAPS, out)) return;
  route(ax, ay, bx, by, TIGHT, out);
  // no way found at all: head straight and let the furniture slide us
}

/** Set `out` to the next point on the shortest way from A to B past `caps`; false (and `out` untouched) when there is none. */
function route(ax: number, ay: number, bx: number, by: number, caps: readonly Capsule[], out: number[]): boolean {
  if (clearWay(ax, ay, bx, by, caps)) {
    out[0] = bx;
    out[1] = by;
    return true;
  }
  // Dijkstra over [start, ring..., goal]
  const n = RING_N + 2;
  const xs = new Float64Array(n);
  const ys = new Float64Array(n);
  xs[0] = ax;
  ys[0] = ay;
  for (let k = 0; k < RING_N; k++) {
    xs[k + 1] = RING[2 * k];
    ys[k + 1] = RING[2 * k + 1];
  }
  xs[n - 1] = bx;
  ys[n - 1] = by;
  const dist = new Float64Array(n).fill(Infinity);
  const prev = new Int32Array(n).fill(-1);
  const done = new Uint8Array(n);
  dist[0] = 0;
  for (;;) {
    let u = -1;
    for (let i = 0; i < n; i++) if (!done[i] && dist[i] < Infinity && (u < 0 || dist[i] < dist[u])) u = i;
    if (u < 0 || u === n - 1) break;
    done[u] = 1;
    for (let v = 0; v < n; v++) {
      if (done[v] || v === u) continue;
      const ring = u > 0 && u < n - 1 && v > 0 && v < n - 1;
      // neighbouring ring points are always joined; others only when the way is clear
      if (ring) {
        const k = Math.abs(u - v);
        if (k !== 1 && k !== RING_N - 1) continue;
      } else if (!clearWay(xs[u], ys[u], xs[v], ys[v], caps)) continue;
      const d = dist[u] + Math.hypot(xs[v] - xs[u], ys[v] - ys[u]);
      if (d < dist[v]) {
        dist[v] = d;
        prev[v] = u;
      }
    }
  }
  if (prev[n - 1] < 0) return false;
  let v = n - 1;
  while (prev[v] !== 0 && prev[v] >= 0) v = prev[v];
  out[0] = xs[v];
  out[1] = ys[v];
  return true;
}
