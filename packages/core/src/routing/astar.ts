/**
 * A* over a mall's walking network. Runs on the device, offline.
 *
 * The network arrives pre-built in the mall pack (see the pipeline's
 * network/build.py). Profiles are applied here by leaving out edge kinds:
 *
 *   fastest       every edge
 *   step_free     no stairs, steps, escalators or travelators (lifts and ramps only)
 *   no_escalator  the brief's "avoid escalators (for strollers)": no escalators,
 *                 and no stairs or steps either — a route that sends a stroller
 *                 down four flights of stairs is not a stroller route. Lifts,
 *                 ramps and travelators remain.
 *
 * Where a profile leaves no way through there is no route: the caller gets
 * null, never the nearest thing that almost fits.
 *
 * Escalators and travelators are one-way edges in their verified direction.
 * A connector whose direction is unknown has no edge at all, so no profile can
 * ever route over it.
 */

import type { EdgeKind, Network, NetworkEdge, NetworkNode } from '../pack/types';

export type Profile = 'fastest' | 'step_free' | 'no_escalator';

export const PROFILE_EXCLUDES: Record<Profile, EdgeKind[]> = {
  fastest: [],
  step_free: ['stairs', 'steps', 'escalator', 'movingwalkway'],
  no_escalator: ['escalator', 'stairs', 'steps'],
};

/** A route between a place and itself, or two places behind the same door: nothing to walk. */
export function isAlreadyThere(route: Route): boolean {
  return route.legs.length === 0;
}

interface Arc {
  to: number;
  cost: number;
  edge: number;
  /** True when the arc runs b→a of its edge. */
  reverse: boolean;
}

export interface RouteLeg {
  from: number;
  to: number;
  kind: EdgeKind;
  cost: number;
  len: number;
  connector?: string;
}

export interface Route {
  nodes: number[];
  legs: RouteLeg[];
  /** Seconds. */
  duration: number;
  /** Metres walked (connectors add time, not distance). */
  distance: number;
  profile: Profile;
  levels: number[];
}

class MinHeap {
  private keys: number[] = [];
  private values: number[] = [];

  get size(): number {
    return this.keys.length;
  }

  push(key: number, value: number): void {
    let i = this.keys.length;
    this.keys.push(key);
    this.values.push(value);
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this.keys[parent]! <= key) break;
      this.keys[i] = this.keys[parent]!;
      this.values[i] = this.values[parent]!;
      i = parent;
    }
    this.keys[i] = key;
    this.values[i] = value;
  }

  pop(): [number, number] {
    const topKey = this.keys[0]!;
    const topValue = this.values[0]!;
    const lastKey = this.keys.pop()!;
    const lastValue = this.values.pop()!;
    const n = this.keys.length;
    if (n > 0) {
      let i = 0;
      for (;;) {
        let child = 2 * i + 1;
        if (child >= n) break;
        if (child + 1 < n && this.keys[child + 1]! < this.keys[child]!) child++;
        if (this.keys[child]! >= lastKey) break;
        this.keys[i] = this.keys[child]!;
        this.values[i] = this.values[child]!;
        i = child;
      }
      this.keys[i] = lastKey;
      this.values[i] = lastValue;
    }
    return [topKey, topValue];
  }
}

export class RoutingGraph {
  readonly nodes: NetworkNode[];
  readonly edges: NetworkEdge[];
  private readonly adjacency: Arc[][];
  private readonly speed: number;

  constructor(network: Network) {
    this.nodes = network.nodes;
    this.edges = network.edges;
    this.speed = network.walk_speed_mps || 1.25;
    this.adjacency = Array.from({ length: network.nodes.length }, () => [] as Arc[]);
    network.edges.forEach((edge, index) => {
      this.adjacency[edge.a]!.push({ to: edge.b, cost: edge.cost, edge: index, reverse: false });
      if (edge.both) {
        this.adjacency[edge.b]!.push({ to: edge.a, cost: edge.cost_back ?? edge.cost, edge: index, reverse: true });
      }
    });
  }

  /** The network node nearest to a point on a level, for "start from where I tapped". */
  nearestNode(level: number, x: number, y: number, kinds: Array<NetworkNode['kind']> = ['walk', 'door', 'poi']): number | null {
    let best: number | null = null;
    let bestDistance = Infinity;
    for (const node of this.nodes) {
      if (node.level !== level || !kinds.includes(node.kind)) continue;
      const d = (node.x - x) ** 2 + (node.y - y) ** 2;
      if (d < bestDistance) {
        bestDistance = d;
        best = node.id;
      }
    }
    return best;
  }

  /**
   * Cheapest route from any start node to any goal node, or null when the
   * profile leaves no way through.
   */
  route(starts: number[], goals: number[], profile: Profile = 'fastest'): Route | null {
    if (!starts.length || !goals.length) return null;
    const excluded = new Set<EdgeKind>(PROFILE_EXCLUDES[profile]);
    const goalSet = new Set(goals);
    const goalNodes = goals.map((g) => this.nodes[g]!);
    const n = this.nodes.length;
    const best = new Float64Array(n).fill(Infinity);
    const cameFrom = new Int32Array(n).fill(-1);
    const cameEdge = new Int32Array(n).fill(-1);
    const cameReverse = new Uint8Array(n);
    const closed = new Uint8Array(n);

    // Nothing in the network moves a person across the plan faster than
    // walking, so straight-line distance over walking speed never
    // overestimates — floors apart or not.
    const heuristic = (id: number): number => {
      const node = this.nodes[id]!;
      let min = Infinity;
      for (const goal of goalNodes) {
        const d = Math.hypot(node.x - goal.x, node.y - goal.y);
        if (d < min) min = d;
      }
      return min / this.speed;
    };

    const open = new MinHeap();
    for (const start of starts) {
      best[start] = 0;
      open.push(heuristic(start), start);
    }
    let found = -1;
    while (open.size) {
      const [, current] = open.pop();
      if (closed[current]) continue;
      closed[current] = 1;
      if (goalSet.has(current)) {
        found = current;
        break;
      }
      const base = best[current]!;
      for (const arc of this.adjacency[current]!) {
        const edge = this.edges[arc.edge]!;
        if (excluded.has(edge.kind) || closed[arc.to]) continue;
        const cost = base + arc.cost;
        if (cost < best[arc.to]!) {
          best[arc.to] = cost;
          cameFrom[arc.to] = current;
          cameEdge[arc.to] = arc.edge;
          cameReverse[arc.to] = arc.reverse ? 1 : 0;
          open.push(cost + heuristic(arc.to), arc.to);
        }
      }
    }
    if (found < 0) return null;

    const nodes: number[] = [];
    const legs: RouteLeg[] = [];
    let cursor = found;
    while (cursor >= 0) {
      nodes.push(cursor);
      const previous = cameFrom[cursor]!;
      if (previous >= 0) {
        const edge = this.edges[cameEdge[cursor]!]!;
        legs.push({
          from: previous,
          to: cursor,
          kind: edge.kind,
          cost: cameReverse[cursor] ? edge.cost_back ?? edge.cost : edge.cost,
          len: edge.len,
          connector: edge.connector,
        });
      }
      cursor = previous;
    }
    nodes.reverse();
    legs.reverse();
    // Floors the person actually walks on. A stairwell or lift passing through
    // a floor without leaving it does not count.
    const levels: number[] = [this.nodes[nodes[0]!]!.level];
    for (const leg of legs) {
      if (leg.kind !== 'walk' && leg.kind !== 'door') continue;
      const level = this.nodes[leg.to]!.level;
      if (levels[levels.length - 1] !== level) levels.push(level);
    }
    const lastLevel = this.nodes[nodes[nodes.length - 1]!]!.level;
    if (levels[levels.length - 1] !== lastLevel) levels.push(lastLevel);
    return {
      nodes,
      legs,
      duration: best[found]!,
      distance: legs.reduce((sum, leg) => sum + leg.len, 0),
      profile,
      levels,
    };
  }
}
