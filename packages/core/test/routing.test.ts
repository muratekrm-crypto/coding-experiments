import { describe, expect, it } from 'vitest';
import { RoutingGraph, type Profile } from '../src/routing/astar';
import { buildInstructions, minutes, routeLinesByLevel, turnAngle } from '../src/routing/instructions';
import type { NetworkNode } from '../src/pack/types';
import { loadDemoPack, placeNamed } from './helpers';

const pack = loadDemoPack();
const graph = new RoutingGraph(pack.network);
const kinds = (profile: Profile, from: string, to: string, toLevel?: number) => {
  const route = graph.route(placeNamed(pack, from).nodes, placeNamed(pack, to, toLevel).nodes, profile);
  if (!route) throw new Error(`no ${profile} route ${from} → ${to}`);
  return { route, kinds: new Set(route.legs.map((l) => l.kind)) };
};

describe('profiles', () => {
  it('fastest route between floors may use escalators', () => {
    const { route, kinds: used } = kinds('fastest', 'Kapı 1', 'Sinema Demo');
    expect(route.levels[0]).toBe(0);
    expect(route.levels[route.levels.length - 1]).toBe(2);
    expect(used.has('escalator') || used.has('stairs') || used.has('elevator')).toBe(true);
  });

  it('step-free route uses lifts and ramps only', () => {
    const { route, kinds: used } = kinds('step_free', 'Kapı 1', 'Sinema Demo');
    expect(used.has('elevator')).toBe(true);
    for (const banned of ['escalator', 'stairs', 'steps', 'movingwalkway'] as const) expect(used.has(banned)).toBe(false);
    expect(route.duration).toBeGreaterThanOrEqual(kinds('fastest', 'Kapı 1', 'Sinema Demo').route.duration);
  });

  it('avoid-escalators route never rides an escalator, where the fastest route does', () => {
    const fast = kinds('fastest', 'Kapı 1', 'Demo Hipermarket');
    const avoid = kinds('no_escalator', 'Kapı 1', 'Demo Hipermarket');
    expect(fast.kinds.has('escalator')).toBe(true);
    expect(avoid.kinds.has('escalator')).toBe(false);
    // It still changes floor: by stairs or by lift, whichever is quicker.
    expect(avoid.kinds.has('stairs') || avoid.kinds.has('elevator')).toBe(true);
    expect(avoid.route.duration).toBeGreaterThanOrEqual(fast.route.duration);
  });

  it('at the sloped entrance the fastest route takes the steps and the step-free route the ramp', () => {
    const fast = kinds('fastest', 'Kapı 4', 'Papatya Çiçekçi');
    const free = kinds('step_free', 'Kapı 4', 'Papatya Çiçekçi');
    expect(fast.kinds.has('steps')).toBe(true);
    expect(free.kinds.has('ramp')).toBe(true);
    expect(free.kinds.has('steps')).toBe(false);
    expect(free.route.duration).toBeGreaterThan(fast.route.duration);
  });
});

describe('direction of travel', () => {
  it('escalators and travelators are one-way edges', () => {
    for (const edge of pack.network.edges) {
      if (edge.kind === 'escalator' || edge.kind === 'movingwalkway') expect(edge.both).toBe(false);
    }
  });

  it('an up escalator is not used to go down', () => {
    const down = graph.route(placeNamed(pack, 'Sinema Demo').nodes, placeNamed(pack, 'Kapı 1').nodes, 'fastest')!;
    const up = graph.route(placeNamed(pack, 'Kapı 1').nodes, placeNamed(pack, 'Sinema Demo').nodes, 'fastest')!;
    const escalators = (r: typeof up) => r.legs.filter((l) => l.kind === 'escalator').map((l) => l.connector);
    for (const connector of escalators(up)) expect(escalators(down)).not.toContain(connector);
  });

  it('the escalator with an unknown direction has no edge and is listed as excluded', () => {
    const excluded = pack.network.excluded_connectors.find((c) => c.connector === 'escalator-K2');
    expect(excluded?.reason).toMatch(/direction unknown/);
    const k2Units = new Set(excluded!.unit_ids);
    const k2Doors = new Set(
      pack.places.filter((p) => p.unit_id && k2Units.has(p.unit_id)).flatMap((p) => p.nodes),
    );
    expect(k2Doors.size).toBeGreaterThan(0);
    for (const edge of pack.network.edges) {
      if (edge.kind === 'escalator') {
        expect(k2Doors.has(edge.a)).toBe(false);
        expect(k2Doors.has(edge.b)).toBe(false);
      }
    }
  });
});

describe('coverage', () => {
  const entrances = pack.places.filter((p) => p.kind === 'entrance' && p.nodes.length);
  const destinations = pack.places.filter((p) => p.kind !== 'entrance' && p.nodes.length);

  it('finds a route from every entrance to every place', () => {
    expect(entrances.length).toBe(5);
    for (const entrance of entrances) {
      for (const place of destinations) {
        const route = graph.route(entrance.nodes, place.nodes, 'fastest');
        expect(route, `${entrance.gate_label} → ${place.name?.tr} (level ${place.level})`).not.toBeNull();
      }
    }
  });

  it('finds a step-free route from every entrance to every place', () => {
    for (const entrance of entrances) {
      for (const place of destinations) {
        const route = graph.route(entrance.nodes, place.nodes, 'step_free');
        expect(route, `${entrance.gate_label} → ${place.name?.tr} (level ${place.level})`).not.toBeNull();
      }
    }
  });

  it('computes a cross-floor route well inside the 200 ms budget', () => {
    const from = placeNamed(pack, 'Kapı 4').nodes;
    const to = placeNamed(pack, 'Sinema Demo').nodes;
    const started = performance.now();
    const runs = 50;
    for (let i = 0; i < runs; i++) graph.route(from, to, i % 2 ? 'fastest' : 'step_free');
    const perRoute = (performance.now() - started) / runs;
    expect(perRoute).toBeLessThan(50);
  });

  it('returns null rather than a guess when there is no way through', () => {
    expect(graph.route([], placeNamed(pack, 'Kapı 1').nodes)).toBeNull();
    expect(graph.route(placeNamed(pack, 'Kapı 1').nodes, [])).toBeNull();
  });
});

describe('instructions', () => {
  it('describes a multi-floor route with floor changes in the mall\'s own floor names', () => {
    const from = placeNamed(pack, 'Kapı 1');
    const to = placeNamed(pack, 'Sinema Demo');
    const route = graph.route(from.nodes, to.nodes, 'fastest')!;
    const steps = buildInstructions(pack, route, { from, to });
    expect(steps[0]!.kind).toBe('start');
    expect(steps[0]!.text.tr).toContain('Kapı 1');
    expect(steps[0]!.text.tr).toContain('Zemin Kat');
    const last = steps[steps.length - 1]!;
    expect(last.kind).toBe('arrive');
    expect(last.text.tr).toContain('Sinema Demo');
    expect(last.text.tr).toContain('2-01');
    expect(last.text.tr).toContain('2. Kat');
    const connectors = steps.filter((s) => s.kind === 'connector');
    expect(connectors.length).toBeGreaterThanOrEqual(1);
    expect(connectors[connectors.length - 1]!.text.tr).toMatch(/2\. Kat'a çıkın/);
    // English keeps the mall's own floor name: the sign on site says "2. Kat".
    expect(connectors[connectors.length - 1]!.text.en).toMatch(/up to 2\. Kat/);
  });

  it('names the lift and the floor on a step-free route', () => {
    const from = placeNamed(pack, 'Kapı 1');
    const to = placeNamed(pack, 'Demo Hipermarket');
    const route = graph.route(from.nodes, to.nodes, 'step_free')!;
    const steps = buildInstructions(pack, route, { from, to });
    const lift = steps.find((s) => s.kind === 'connector')!;
    expect(lift.text.tr).toMatch(/Asansör .* ile Alt Zemin'e inin/);
    expect(lift.text.en).toMatch(/Take .* down to Alt Zemin/);
  });

  it('uses landmarks at turns', () => {
    const from = placeNamed(pack, 'Kapı 3');
    const to = placeNamed(pack, 'Teknoloji Evi Demo');
    const route = graph.route(from.nodes, to.nodes, 'fastest')!;
    const steps = buildInstructions(pack, route, { from, to });
    const turns = steps.filter((s) => s.kind === 'turn');
    expect(turns.length).toBeGreaterThan(0);
    expect(turns.some((s) => /hizasında/.test(s.text.tr))).toBe(true);
    expect(steps.every((s) => s.text.tr.length > 0 && s.text.en.length > 0)).toBe(true);
  });

  it('draws the route floor by floor and never through a lift car', () => {
    const route = graph.route(placeNamed(pack, 'Kapı 1').nodes, placeNamed(pack, 'Sinema Demo').nodes, 'step_free')!;
    const lines = routeLinesByLevel(pack, route);
    expect([...lines.keys()].sort()).toEqual([0, 2]);
    for (const parts of lines.values()) for (const line of parts) expect(line.length).toBeGreaterThanOrEqual(2);
  });

  it('rounds walking time up to at least one minute', () => {
    expect(minutes(10)).toBe(1);
    expect(minutes(150)).toBe(3);
  });

  it('measures turns with the right sign', () => {
    const n = (x: number, y: number): NetworkNode => ({ id: 0, key: '', level: 0, x, y, lon: 0, lat: 0, kind: 'walk' });
    expect(turnAngle(n(0, 0), n(10, 0), n(10, 10))).toBeCloseTo(90); // left
    expect(turnAngle(n(0, 0), n(10, 0), n(10, -10))).toBeCloseTo(-90); // right
    expect(turnAngle(n(0, 0), n(10, 0), n(20, 0))).toBeCloseTo(0);
  });
});
