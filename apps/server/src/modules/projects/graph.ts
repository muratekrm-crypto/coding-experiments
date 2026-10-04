/**
 * Project dependency graph walk. Edges point from a project to a project it depends on
 * ("A depends on B" is the edge A → B). Adding A → B creates a cycle exactly when A is already
 * reachable from B, so the cycle check is a reachability search from B.
 *
 * The search is breadth-first and loads one BFS level per `loadEdges` call, so its cost grows
 * with the reachable subgraph rather than with the whole organization, and the returned path
 * is a shortest one (useful in the error shown to the user).
 */
export interface Edge {
  from: string;
  to: string;
}

/** Return every edge whose `from` is one of `fromIds` (other edges are ignored). */
export type EdgeLoader = (fromIds: readonly string[]) => Promise<readonly Edge[]>;

export class GraphTooLargeError extends Error {
  constructor() {
    super('Dependency graph is too large to validate');
    this.name = 'GraphTooLargeError';
  }
}

/** Shortest path `[start, …, target]` along edges, or null when `target` is unreachable. */
export async function findPath(
  start: string,
  target: string,
  loadEdges: EdgeLoader,
  maxVisited = 50_000,
): Promise<string[] | null> {
  if (start === target) return [start];
  const parent = new Map<string, string | null>([[start, null]]);
  let frontier: string[] = [start];
  while (frontier.length > 0) {
    const inFrontier = new Set(frontier);
    const next: string[] = [];
    for (const { from, to } of await loadEdges(frontier)) {
      if (!inFrontier.has(from) || parent.has(to)) continue;
      parent.set(to, from);
      if (to === target) return pathTo(parent, target);
      next.push(to);
    }
    if (parent.size > maxVisited) throw new GraphTooLargeError();
    frontier = next;
  }
  return null;
}

function pathTo(parent: ReadonlyMap<string, string | null>, target: string): string[] {
  const path: string[] = [];
  for (let node: string | null | undefined = target; node; node = parent.get(node)) {
    path.push(node);
  }
  return path.reverse();
}

/**
 * The cycle that adding `from → to` would close, as `[from, to, …, from]`, or null if the edge
 * keeps the graph acyclic. A self edge is the cycle `[from, from]`.
 */
export async function cycleIfAdded(
  from: string,
  to: string,
  loadEdges: EdgeLoader,
): Promise<string[] | null> {
  const back = await findPath(to, from, loadEdges);
  return back ? [from, ...back] : null;
}
