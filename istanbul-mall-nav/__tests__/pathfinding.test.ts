import { buildGraph } from '../src/engine/graph';
import { shortestPath } from '../src/engine/pathfinding';
import type { Mall, NavEdge, NavNode } from '../src/engine/types';

/**
 * A tiny hand-built two-floor mall:
 *
 *   floor 0:   A ──10── B ──10── C          (top run)
 *              │                 │
 *             30                 10
 *              │                 │
 *              D ──10── E ──10── F          (bottom run)
 *   esc at C/F side connects floor 0 -> floor 1 (G)
 */
function tinyMall(): Mall {
  const nodes: NavNode[] = [
    { id: 'A', floor: 0, x: 0, y: 0, kind: 'junction' },
    { id: 'B', floor: 0, x: 10, y: 0, kind: 'junction' },
    { id: 'C', floor: 0, x: 20, y: 0, kind: 'junction' },
    { id: 'D', floor: 0, x: 0, y: 30, kind: 'junction' },
    { id: 'E', floor: 0, x: 10, y: 30, kind: 'junction' },
    { id: 'F', floor: 0, x: 20, y: 30, kind: 'junction' },
    { id: 'ESC0', floor: 0, x: 20, y: 15, kind: 'connector', connector: 'escalator' },
    { id: 'STAIRS0', floor: 0, x: 0, y: 15, kind: 'connector', connector: 'stairs' },
    { id: 'G', floor: 1, x: 20, y: 15, kind: 'junction' },
    { id: 'STAIRS1', floor: 1, x: 0, y: 15, kind: 'junction', connector: 'stairs' },
  ];
  const edges: NavEdge[] = [
    { a: 'A', b: 'B', w: 10, kind: 'walk' },
    { a: 'B', b: 'C', w: 10, kind: 'walk' },
    { a: 'A', b: 'STAIRS0', w: 15, kind: 'walk' },
    { a: 'STAIRS0', b: 'D', w: 15, kind: 'walk' },
    { a: 'D', b: 'E', w: 10, kind: 'walk' },
    { a: 'E', b: 'F', w: 10, kind: 'walk' },
    { a: 'C', b: 'ESC0', w: 5, kind: 'walk' },
    { a: 'ESC0', b: 'F', w: 5, kind: 'walk' },
    { a: 'ESC0', b: 'G', w: 14, kind: 'escalator' },
    { a: 'STAIRS0', b: 'STAIRS1', w: 22, kind: 'stairs' },
    { a: 'STAIRS1', b: 'G', w: 5, kind: 'walk' },
  ];
  return {
    id: 'tiny',
    name: 'Tiny',
    district: 'Test',
    side: 'european',
    blurb: '',
    floors: [],
    stores: [],
    nodes,
    edges,
  };
}

describe('shortestPath', () => {
  const graph = buildGraph(tinyMall());

  it('finds the shorter way around a loop', () => {
    // A -> E: clockwise via C/ESC0/F is 10+10+5+5+10 = 40,
    // counter-clockwise via STAIRS0/D is 15+15+10 = 40 -- tie;
    // A -> F: clockwise 10+10+5+5 = 30 beats 15+15+10+10 = 50.
    const res = shortestPath(graph, 'A', 'F');
    expect(res).not.toBeNull();
    expect(res!.cost).toBe(30);
    expect(res!.nodeIds).toEqual(['A', 'B', 'C', 'ESC0', 'F']);
  });

  it('routes across floors and prefers the cheaper connector', () => {
    // A -> G via escalator: 10+10+5+14 = 39; via stairs: 15+22+5 = 42.
    const res = shortestPath(graph, 'A', 'G');
    expect(res).not.toBeNull();
    expect(res!.cost).toBe(39);
    expect(res!.nodeIds).toContain('ESC0');
    expect(res!.nodeIds).not.toContain('STAIRS1');
  });

  it('prefers stairs when they are genuinely shorter', () => {
    // D -> G via stairs: 15+22+5 = 42; via escalator: 10+10+5+... no:
    // D -> E -> F -> ESC0 -> G = 10+10+5+14 = 39. Still escalator. From
    // STAIRS0 itself: stairs = 22+5 = 27 beats walking round = 15+30+5+14.
    const res = shortestPath(graph, 'STAIRS0', 'G');
    expect(res!.cost).toBe(27);
    expect(res!.nodeIds).toEqual(['STAIRS0', 'STAIRS1', 'G']);
  });

  it('returns a zero-cost path for identical endpoints', () => {
    const res = shortestPath(graph, 'B', 'B');
    expect(res!.cost).toBe(0);
    expect(res!.nodeIds).toEqual(['B']);
  });

  it('returns null for unknown nodes', () => {
    expect(shortestPath(graph, 'A', 'NOPE')).toBeNull();
  });

  it('returns null when the target is unreachable', () => {
    const mall = tinyMall();
    mall.nodes.push({ id: 'LONELY', floor: 0, x: 99, y: 99, kind: 'junction' });
    const g = buildGraph(mall);
    expect(shortestPath(g, 'A', 'LONELY')).toBeNull();
  });
});
