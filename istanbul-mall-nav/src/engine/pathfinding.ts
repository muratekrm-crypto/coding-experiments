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
 * Dijkstra shortest path over the mall graph. Graphs are small (a few hundred
 * nodes), so plain Dijkstra with a binary heap is more than fast enough.
 */
export function shortestPath(graph: Graph, fromId: string, toId: string): RouteResult | null {
  if (!graph.nodes.has(fromId) || !graph.nodes.has(toId)) return null;
  if (fromId === toId) {
    const n = graph.nodes.get(fromId)!;
    return { nodeIds: [fromId], nodes: [n], cost: 0 };
  }

  const dist = new Map<string, number>();
  const prev = new Map<string, string>();
  const done = new Set<string>();
  const heap = new MinHeap();

  dist.set(fromId, 0);
  heap.push(fromId, 0);

  while (heap.size > 0) {
    const u = heap.pop()!;
    if (done.has(u)) continue;
    done.add(u);
    if (u === toId) break;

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

  if (!done.has(toId)) return null;

  const nodeIds: string[] = [];
  for (let cur: string | undefined = toId; cur !== undefined; cur = prev.get(cur)) {
    nodeIds.push(cur);
    if (cur === fromId) break;
  }
  nodeIds.reverse();

  return {
    nodeIds,
    nodes: nodeIds.map((id) => graph.nodes.get(id)!),
    cost: dist.get(toId)!,
  };
}

/** Route between two stores' door nodes. */
export function routeBetweenStores(
  mall: Mall,
  fromStoreId: string,
  toStoreId: string,
): RouteResult | null {
  const graph = getGraph(mall);
  const a = graph.storeNode.get(fromStoreId);
  const b = graph.storeNode.get(toStoreId);
  if (!a || !b) return null;
  return shortestPath(graph, a, b);
}
