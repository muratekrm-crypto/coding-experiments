import type { ConnectorKind, Mall, Point, Store } from './types';
import { routeBetweenStores } from './pathfinding';

/**
 * Turn-by-turn direction planning on top of a raw shortest path.
 *
 * All geometry is y-down (screen coordinates): with travel direction d and
 * offset v, cross(d, v) > 0 means v is to the RIGHT of d.
 */

export type StepKind = 'depart' | 'walk' | 'turn' | 'connector' | 'arrive';

export interface RouteStep {
  kind: StepKind;
  text: string;
  /** Floor the step happens on (for connector steps: the departure floor). */
  floor: number;
  turn?: 'left' | 'right';
  connector?: ConnectorKind;
  up?: boolean;
  toFloor?: number;
  /** Walk distance in meters (walk steps only). */
  distance?: number;
  /** Anchor point on the floor plan, for map focus. */
  at: Point;
}

export interface RouteFloorSegment {
  floor: number;
  points: Point[];
}

export interface RoutePlan {
  from: Store;
  to: Store;
  steps: RouteStep[];
  /** Route polylines, one per contiguous on-floor stretch, in travel order. */
  segments: RouteFloorSegment[];
  /** Horizontal walking distance in meters. */
  walkDistance: number;
  etaMinutes: number;
  /** Distinct floors visited, in travel order. */
  floors: number[];
  connectorRides: number;
}

// --- small vector helpers -------------------------------------------------

const sub = (a: Point, b: Point): Point => ({ x: a.x - b.x, y: a.y - b.y });
const len = (v: Point) => Math.hypot(v.x, v.y);
const norm = (v: Point): Point => {
  const l = len(v) || 1;
  return { x: v.x / l, y: v.y / l };
};
const cross = (a: Point, b: Point) => a.x * b.y - a.y * b.x;
const dot = (a: Point, b: Point) => a.x * b.x + a.y * b.y;

export type Side = 'left' | 'right' | 'ahead' | 'behind';

/** Which side of travel direction `d` does offset `v` fall on? (y-down) */
export function sideOf(d: Point, v: Point): Side {
  const dn = norm(d);
  const vn = norm(v);
  const c = cross(dn, vn);
  const dt = dot(dn, vn);
  if (Math.abs(c) < 0.35) return dt >= 0 ? 'ahead' : 'behind';
  return c > 0 ? 'right' : 'left';
}

/** Turn direction at a corner: incoming d1, outgoing d2. (y-down) */
export function turnOf(d1: Point, d2: Point): 'left' | 'right' | 'straight' {
  const c = cross(norm(d1), norm(d2));
  if (Math.abs(c) < 0.35) return 'straight';
  return c > 0 ? 'right' : 'left';
}

/** Drop consecutive duplicates and near-collinear interior points. */
export function simplifyPolyline(points: Point[]): Point[] {
  const pts: Point[] = [];
  for (const p of points) {
    const last = pts[pts.length - 1];
    if (!last || len(sub(p, last)) > 0.01) pts.push(p);
  }
  if (pts.length <= 2) return pts;
  const out: Point[] = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const v1 = norm(sub(pts[i], out[out.length - 1]));
    const v2 = norm(sub(pts[i + 1], pts[i]));
    // Keep the point only if the direction meaningfully changes (> ~25 deg).
    if (dot(v1, v2) < 0.906) out.push(pts[i]);
  }
  out.push(pts[pts.length - 1]);
  return out;
}

// --- plan building --------------------------------------------------------

const WALK_SPEED = 1.4; // m/s
const RIDE_SECONDS: Record<ConnectorKind, { flat: number; perFloor: number }> = {
  escalator: { flat: 5, perFloor: 30 },
  elevator: { flat: 45, perFloor: 6 },
  stairs: { flat: 0, perFloor: 25 },
};

const CONNECTOR_LABEL: Record<ConnectorKind, string> = {
  escalator: 'escalator',
  elevator: 'elevator',
  stairs: 'stairs',
};

function floorName(mall: Mall, level: number): string {
  return mall.floors.find((f) => f.level === level)?.name ?? `Level ${level}`;
}

function roundDist(d: number): number {
  return Math.max(5, Math.round(d / 5) * 5);
}

/**
 * Find a store door near a corner to use as a spoken landmark,
 * e.g. `Turn left at Starbucks`.
 */
function landmarkNear(mall: Mall, floor: number, p: Point, excludeIds: string[]): Store | null {
  let best: Store | null = null;
  let bestD = 12; // meters
  for (const s of mall.stores) {
    if (s.floor !== floor || excludeIds.includes(s.id)) continue;
    const d = len(sub(s.entrance, p));
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}

interface FloorRun {
  floor: number;
  points: Point[];
}

interface Ride {
  kind: ConnectorKind;
  fromFloor: number;
  toFloor: number;
  at: Point;
}

/**
 * Plan a store-to-store route with human-readable steps.
 * Returns null when either store is unknown or no path exists.
 */
export function planRoute(mall: Mall, fromStoreId: string, toStoreId: string): RoutePlan | null {
  let from = mall.stores.find((s) => s.id === fromStoreId);
  let to = mall.stores.find((s) => s.id === toStoreId);
  if (!from || !to || from.id === to.id) return null;
  if (from.groupId && from.groupId === to.groupId) return null;

  const route = routeBetweenStores(mall, fromStoreId, toStoreId);
  if (!route) return null;

  // Multi-floor stores route via their nearest unit — rebind the plan's
  // endpoints to the units the path actually starts and ends at.
  const first = route.nodes[0];
  const last = route.nodes[route.nodes.length - 1];
  if (first.storeId && first.storeId !== from.id) {
    from = mall.stores.find((s) => s.id === first.storeId) ?? from;
  }
  if (last.storeId && last.storeId !== to.id) {
    to = mall.stores.find((s) => s.id === last.storeId) ?? to;
  }

  // Edge kind lookup for consecutive path nodes.
  const edgeKind = new Map<string, ConnectorKind | 'walk'>();
  for (const e of mall.edges) {
    edgeKind.set(`${e.a}|${e.b}`, e.kind);
    edgeKind.set(`${e.b}|${e.a}`, e.kind);
  }

  // 1) Split the node path into on-floor runs separated by connector rides.
  const runs: FloorRun[] = [];
  const rides: Ride[] = [];
  const nodes = route.nodes;
  let cur: FloorRun = { floor: nodes[0].floor, points: [{ x: nodes[0].x, y: nodes[0].y }] };
  let i = 1;
  while (i < nodes.length) {
    const kind = edgeKind.get(`${nodes[i - 1].id}|${nodes[i].id}`) ?? 'walk';
    if (kind === 'walk') {
      cur.points.push({ x: nodes[i].x, y: nodes[i].y });
      i++;
    } else {
      // Collapse a chain of same-kind connector edges (multi-floor ride).
      const ride: Ride = {
        kind,
        fromFloor: nodes[i - 1].floor,
        toFloor: nodes[i].floor,
        at: { x: nodes[i - 1].x, y: nodes[i - 1].y },
      };
      while (i < nodes.length && edgeKind.get(`${nodes[i - 1].id}|${nodes[i].id}`) === kind) {
        ride.toFloor = nodes[i].floor;
        i++;
      }
      runs.push(cur);
      rides.push(ride);
      const at = nodes[i - 1];
      cur = { floor: at.floor, points: [{ x: at.x, y: at.y }] };
    }
  }
  runs.push(cur);

  // 2) Walk distance from raw polylines.
  let walkDistance = 0;
  for (const run of runs) {
    for (let k = 1; k < run.points.length; k++) {
      walkDistance += len(sub(run.points[k], run.points[k - 1]));
    }
  }

  // 3) Build steps.
  const steps: RouteStep[] = [];
  const exclude = [from.id, to.id];

  for (let r = 0; r < runs.length; r++) {
    const run = runs[r];
    const poly = simplifyPolyline(run.points);
    const isFirst = r === 0;
    const isLast = r === runs.length - 1;

    // Index of the first point that starts a corridor walk in this run.
    // On the first run, the store door hop is folded into the depart step.
    let start = 0;

    if (isFirst) {
      // Direction of the first corridor stretch after leaving the door.
      const dirRef =
        poly.length >= 3 ? sub(poly[2], poly[1]) : poly.length === 2 ? sub(poly[1], poly[0]) : from.facing;
      const side = sideOf(from.facing, dirRef);
      const turnTxt =
        side === 'ahead' || side === 'behind'
          ? 'head straight along the corridor'
          : `turn ${side} onto the corridor`;
      steps.push({
        kind: 'depart',
        text: `Exit ${from.name} and ${turnTxt}`,
        floor: run.floor,
        at: poly[0],
      });
      start = poly.length >= 3 ? 1 : 0;
    }

    // The final door hop is folded into the arrive step.
    const end = isLast && poly.length >= 3 ? poly.length - 1 : poly.length;

    for (let k = start; k < end - 1; k++) {
      const a = poly[k];
      const b = poly[k + 1];
      const d = len(sub(b, a));
      if (d > 2) {
        steps.push({
          kind: 'walk',
          text: `Walk ${roundDist(d)} m`,
          floor: run.floor,
          distance: roundDist(d),
          at: a,
        });
      }
      // Turn at b, unless b ends the corridor part of this run.
      if (k + 1 < end - 1) {
        const t = turnOf(sub(b, a), sub(poly[k + 2], b));
        if (t !== 'straight') {
          const lm = landmarkNear(mall, run.floor, b, exclude);
          steps.push({
            kind: 'turn',
            turn: t,
            text: lm ? `Turn ${t} at ${lm.name}` : `Turn ${t}`,
            floor: run.floor,
            at: b,
          });
        }
      }
    }

    if (!isLast) {
      const ride = rides[r];
      const up = ride.toFloor > ride.fromFloor;
      const label = CONNECTOR_LABEL[ride.kind];
      steps.push({
        kind: 'connector',
        connector: ride.kind,
        up,
        toFloor: ride.toFloor,
        text: `Take the ${label} ${up ? 'up' : 'down'} to ${floorName(mall, ride.toFloor)}`,
        floor: ride.fromFloor,
        at: ride.at,
      });
    } else {
      // Arrival side: approach direction vs. offset to the destination door.
      let text: string;
      if (poly.length >= 3) {
        const approachDir = sub(poly[poly.length - 2], poly[poly.length - 3]);
        const side = sideOf(approachDir, sub(poly[poly.length - 1], poly[poly.length - 2]));
        text =
          side === 'ahead'
            ? `You have arrived — ${to.name} is straight ahead`
            : side === 'behind'
              ? `You have arrived at ${to.name}`
              : `You have arrived — ${to.name} is on your ${side}`;
      } else if (isFirst) {
        // Neighbouring stores: barely any corridor in between.
        const side = sideOf(from.facing, sub(to.entrance, from.entrance));
        text =
          side === 'ahead'
            ? `${to.name} is right across the corridor`
            : side === 'behind'
              ? `${to.name} is right next to ${from.name}`
              : `${to.name} is just a few steps to your ${side}`;
      } else {
        text = `You have arrived at ${to.name}`;
      }
      steps.push({ kind: 'arrive', text, floor: run.floor, at: poly[poly.length - 1] });
    }
  }

  // 4) ETA.
  let seconds = walkDistance / WALK_SPEED;
  for (const ride of rides) {
    const t = RIDE_SECONDS[ride.kind];
    seconds += t.flat + t.perFloor * Math.abs(ride.toFloor - ride.fromFloor);
  }

  const floors: number[] = [];
  for (const run of runs) {
    if (floors[floors.length - 1] !== run.floor) floors.push(run.floor);
  }

  return {
    from,
    to,
    steps,
    segments: runs.filter((r) => r.points.length >= 2).map((r) => ({ floor: r.floor, points: r.points })),
    walkDistance: Math.round(walkDistance),
    etaMinutes: Math.max(1, Math.ceil(seconds / 60)),
    floors,
    connectorRides: rides.length,
  };
}
