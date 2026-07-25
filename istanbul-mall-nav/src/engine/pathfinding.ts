import type { Graph } from './graph';
import type { Mall, NavNode } from './types';
import { getGraph } from './graph';

export interface RouteResult {
  /** Node ids from origin to destination, inclusive. */
  nodeIds: string[];
  nodes: NavNode[];
  /** Total traversal cost in meter-equivalents (incl. connector penalties). */
  cost: number;
}

/** Simple binary min-heap keyed on numeric priority. */
class MinHeap {
  private ids: string[] = [];
  private prio: number[] = [];

  get size() {
    return this.ids.length;
  }

  push(id: string, p: number) {
    this.ids.push(id);
    this.prio.push(p);
    let i = this.ids.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this.prio[parent] <= this.prio[i]) break;
      this.swap(i, parent);
      i = parent;
    }
  }

  pop(): string | undefined {
    const n = this.ids.length;
    if (n === 0) return undefined;
    const top = this.ids[0];
    this.swap(0, n - 1);
    this.ids.pop();
    this.prio.pop();
    let i = 0;
    const m = this.ids.length;
    for (;;) {
      const l = 2 * i + 1;
      const r = l + 1;
      let smallest = i;
      if (l < m && this.prio[l] < this.prio[smallest]) smallest = l;
      if (r < m && this.prio[r] < this.prio[smallest]) smallest = r;
      if (smallest === i) break;
      this.swap(i, smallest);
      i = smallest;
    }
    return top;
  }

  private swap(i: number, j: number) {
    [this.ids[i], this.ids[j]] = [this.ids[j], this.ids[i]];
    [this.prio[i], this.prio[j]] = [this.prio[j], this.prio[i]];
  }
}

/**
 * Multi-source / multi-target Dijkstra over the mall graph. Graphs are
 * small (a few hundred nodes), so plain Dijkstra with a binary heap is
 * more than fast enough. Multiple sources/targets exist because a store
 * spanning several floors has one door per floor — the route naturally
 * uses the nearest pair.
 */
export function shortestPath(
  graph: Graph,
  fromIds: string | string[],
  toIds: string | string[],
): RouteResult | null {
  const sources = (Array.isArray(fromIds) ? fromIds : [fromIds]).filter((id) => graph.nodes.has(id));
  const targets = new Set((Array.isArray(toIds) ? toIds : [toIds]).filter((id) => graph.nodes.has(id)));
  if (sources.length === 0 || targets.size === 0) return null;
  const trivial = sources.find((s) => targets.has(s));
  if (trivial !== undefined) {
    const n = graph.nodes.get(trivial)!;
    return { nodeIds: [trivial], nodes: [n], cost: 0 };
  }

  const dist = new Map<string, number>();
  const prev = new Map<string, string>();
  const done = new Set<string>();
  const heap = new MinHeap();

  for (const s of sources) {
    dist.set(s, 0);
    heap.push(s, 0);
  }

  let reached: string | null = null;
  while (heap.size > 0) {
    const u = heap.pop()!;
    if (done.has(u)) continue;
    done.add(u);
    if (targets.has(u)) {
      reached = u;
      break;
    }

    const du = dist.get(u)!;
    for (const e of graph.adj.get(u) ?? []) {
      if (done.has(e.to)) continue;
      const nd = du + e.w;
      const old = dist.get(e.to);
      if (old === undefined || nd < old) {
        dist.set(e.to, nd);
        prev.set(e.to, u);
        heap.push(e.to, nd);
      }
    }
  }

  if (reached === null) return null;

  const sourceSet = new Set(sources);
  const nodeIds: string[] = [];
  for (let cur: string | undefined = reached; cur !== undefined; cur = prev.get(cur)) {
    nodeIds.push(cur);
    if (sourceSet.has(cur)) break;
  }
  nodeIds.reverse();

  return {
    nodeIds,
    nodes: nodeIds.map((id) => graph.nodes.get(id)!),
    cost: dist.get(reached)!,
  };
}

/** All door node ids of a store, including its other-floor group units. */
function groupDoors(mall: Mall, graph: Graph, storeId: string): string[] {
  const store = mall.stores.find((s) => s.id === storeId);
  if (!store) return [];
  const units = store.groupId ? mall.stores.filter((s) => s.groupId === store.groupId) : [store];
  return units.map((u) => graph.storeNode.get(u.id)).filter((n): n is string => Boolean(n));
}

/**
 * Route between two stores' doors. Stores spanning several floors route
 * from/to their nearest unit.
 */
export function routeBetweenStores(
  mall: Mall,
  fromStoreId: string,
  toStoreId: string,
): RouteResult | null {
  const graph = getGraph(mall);
  const a = groupDoors(mall, graph, fromStoreId);
  const b = groupDoors(mall, graph, toStoreId);
  if (a.length === 0 || b.length === 0) return null;
  return shortestPath(graph, a, b);
}
