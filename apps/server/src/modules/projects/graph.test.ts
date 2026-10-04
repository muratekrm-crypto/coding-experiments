import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { cycleIfAdded, findPath, GraphTooLargeError, type Edge, type EdgeLoader } from './graph';

function loaderOf(edges: readonly Edge[], calls: string[][] = []): EdgeLoader {
  return async (fromIds) => {
    calls.push([...fromIds]);
    const set = new Set(fromIds);
    return edges.filter((e) => set.has(e.from));
  };
}

const e = (from: string, to: string): Edge => ({ from, to });

/** Reference all-pairs shortest path lengths (Floyd–Warshall) over node names "0".."n-1". */
function distances(n: number, edges: readonly Edge[]): number[][] {
  const d = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (i === j ? 0 : Infinity)),
  );
  for (const { from, to } of edges)
    d[Number(from)]![Number(to)] = Math.min(d[Number(from)]![Number(to)]!, 1);
  for (let k = 0; k < n; k++)
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++)
        if (d[i]![k]! + d[k]![j]! < d[i]![j]!) d[i]![j] = d[i]![k]! + d[k]![j]!;
  return d;
}

const graphArb = fc.integer({ min: 1, max: 9 }).chain((n) =>
  fc.record({
    n: fc.constant(n),
    edges: fc.uniqueArray(
      fc
        .tuple(fc.integer({ min: 0, max: n - 1 }), fc.integer({ min: 0, max: n - 1 }))
        .map(([a, b]) => e(String(a), String(b))),
      { maxLength: n * 3, selector: (x) => `${x.from}>${x.to}` },
    ),
    start: fc.integer({ min: 0, max: n - 1 }).map(String),
    target: fc.integer({ min: 0, max: n - 1 }).map(String),
  }),
);

describe('findPath', () => {
  it('finds a shortest path along edges', async () => {
    const edges = [e('a', 'b'), e('b', 'c'), e('c', 'd'), e('a', 'd')];
    expect(await findPath('a', 'd', loaderOf(edges))).toEqual(['a', 'd']);
    expect(await findPath('b', 'd', loaderOf(edges))).toEqual(['b', 'c', 'd']);
    expect(await findPath('d', 'a', loaderOf(edges))).toBeNull();
  });

  it('terminates on graphs that already contain cycles', async () => {
    const edges = [e('a', 'b'), e('b', 'a'), e('b', 'c')];
    expect(await findPath('a', 'z', loaderOf(edges))).toBeNull();
    expect(await findPath('a', 'c', loaderOf(edges))).toEqual(['a', 'b', 'c']);
  });

  it('loads one BFS level per call and ignores edges outside the frontier', async () => {
    const calls: string[][] = [];
    const noisy: EdgeLoader = async (ids) => [
      ...(await loaderOf([e('a', 'b'), e('b', 'c')], calls)(ids)),
      e('stranger', 'c'), // a misbehaving loader must not create phantom paths
    ];
    expect(await findPath('a', 'x', noisy)).toBeNull();
    expect(calls).toEqual([['a'], ['b'], ['c']]);
  });

  it('refuses to walk unbounded graphs', async () => {
    const wide: EdgeLoader = async (ids) =>
      ids.flatMap((id) => [e(id, `${id}.0`), e(id, `${id}.1`)]);
    await expect(findPath('r', 'never', wide, 100)).rejects.toBeInstanceOf(GraphTooLargeError);
  });

  it('agrees with a reference shortest-path computation (property)', async () => {
    await fc.assert(
      fc.asyncProperty(graphArb, async ({ n, edges, start, target }) => {
        const path = await findPath(start, target, loaderOf(edges));
        const d = distances(n, edges)[Number(start)]![Number(target)]!;
        if (d === Infinity) {
          expect(path).toBeNull();
          return;
        }
        expect(path).not.toBeNull();
        expect(path!.length - 1).toBe(d);
        expect(path![0]).toBe(start);
        expect(path!.at(-1)).toBe(target);
        const edgeSet = new Set(edges.map((x) => `${x.from}>${x.to}`));
        for (let i = 0; i + 1 < path!.length; i++) {
          expect(edgeSet.has(`${path![i]}>${path![i + 1]}`)).toBe(true);
        }
      }),
      { numRuns: 300 },
    );
  });
});

describe('cycleIfAdded', () => {
  it('reports self edges and closing edges as cycles', async () => {
    const edges = [e('a', 'b'), e('b', 'c')];
    expect(await cycleIfAdded('a', 'a', loaderOf(edges))).toEqual(['a', 'a']);
    expect(await cycleIfAdded('c', 'a', loaderOf(edges))).toEqual(['c', 'a', 'b', 'c']);
    expect(await cycleIfAdded('a', 'c', loaderOf(edges))).toBeNull();
  });

  it('accepting only acyclic additions keeps every graph acyclic (property)', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.tuple(fc.integer({ min: 0, max: 7 }), fc.integer({ min: 0, max: 7 })), {
          maxLength: 40,
        }),
        async (attempts) => {
          const accepted: Edge[] = [];
          for (const [a, b] of attempts) {
            const edge = e(String(a), String(b));
            if (!(await cycleIfAdded(edge.from, edge.to, loaderOf(accepted)))) accepted.push(edge);
          }
          const d = distances(8, accepted);
          for (const { from, to } of accepted) {
            // No accepted edge may be closable back to its origin.
            expect(d[Number(to)]![Number(from)]).toBe(Infinity);
          }
        },
      ),
      { numRuns: 200 },
    );
  });
});
