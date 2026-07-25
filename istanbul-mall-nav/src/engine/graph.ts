import type { EdgeKind, Mall, NavNode } from './types';

export interface AdjacentEdge {
  to: string;
  w: number;
  kind: EdgeKind;
}

/**
 * Adjacency-list view of a mall's navigation network plus fast lookups.
 * Built once per mall and reused across route queries.
 */
export interface Graph {
  nodes: Map<string, NavNode>;
  adj: Map<string, AdjacentEdge[]>;
  /** storeId -> nav node id of that store's door node. */
  storeNode: Map<string, string>;
}

export function buildGraph(mall: Mall): Graph {
  const nodes = new Map<string, NavNode>();
  const adj = new Map<string, AdjacentEdge[]>();
  const storeNode = new Map<string, string>();

  for (const n of mall.nodes) {
    nodes.set(n.id, n);
    adj.set(n.id, []);
    if (n.kind === 'store' && n.storeId) storeNode.set(n.storeId, n.id);
  }

  for (const e of mall.edges) {
    if (!nodes.has(e.a) || !nodes.has(e.b)) {
      throw new Error(`Edge references unknown node: ${e.a} <-> ${e.b}`);
    }
    adj.get(e.a)!.push({ to: e.b, w: e.w, kind: e.kind });
    adj.get(e.b)!.push({ to: e.a, w: e.w, kind: e.kind });
  }

  return { nodes, adj, storeNode };
}

const graphCache = new Map<string, Graph>();

/** Memoized graph per mall id — building is cheap but hot paths reuse it. */
export function getGraph(mall: Mall): Graph {
  let g = graphCache.get(mall.id);
  if (!g) {
    g = buildGraph(mall);
    graphCache.set(mall.id, g);
  }
  return g;
}
