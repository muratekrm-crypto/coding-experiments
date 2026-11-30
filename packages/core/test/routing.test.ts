import { describe, expect, it } from 'vitest';
import { PROFILE_EXCLUDES, RoutingGraph, isAlreadyThere, type Profile } from '../src/routing/astar';
import {
  MIN_STEP_M,
  buildInstructions,
  levelName,
  minutes,
  placeName,
  routeLinesByLevel,
  turnAngle,
  withArticle,
} from '../src/routing/instructions';
import type { EdgeKind, NetworkNode } from '../src/pack/types';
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

  it('the stroller route never rides an escalator, where the fastest route does', () => {
    const fast = kinds('fastest', 'Kapı 1', 'Demo Hipermarket');
    const avoid = kinds('no_escalator', 'Kapı 1', 'Demo Hipermarket');
    expect(fast.kinds.has('escalator')).toBe(true);
    expect(avoid.kinds.has('escalator')).toBe(false);
    // It still changes floor — by lift, never by stairs.
    expect(avoid.kinds.has('elevator')).toBe(true);
    expect(avoid.kinds.has('stairs')).toBe(false);
    expect(avoid.route.duration).toBeGreaterThanOrEqual(fast.route.duration);
  });

  it('the profiles leave out exactly what the brief says', () => {
    const sorted = (edgeKinds: EdgeKind[]) => [...edgeKinds].sort();
    expect(PROFILE_EXCLUDES.fastest).toEqual([]);
    // step-free: lifts and ramps only
    expect(sorted(PROFILE_EXCLUDES.step_free)).toEqual(['escalator', 'movingwalkway', 'stairs', 'steps']);
    // avoid escalators, for strollers: no stairs or steps either; travelators stay
    expect(sorted(PROFILE_EXCLUDES.no_escalator)).toEqual(['escalator', 'stairs', 'steps']);
  });

  it('a stroller is never sent down the stairs, however many floors', () => {
    // Four floors: the audit found "Merdivenle -2 Otopark'a inin" here.
    const { route, kinds: used } = kinds('no_escalator', 'Sinema Demo', 'P2 – A');
    expect(route.levels[0]).toBe(2);
    expect(route.levels[route.levels.length - 1]).toBe(-2);
    for (const banned of ['stairs', 'steps', 'escalator'] as const) expect(used.has(banned)).toBe(false);
    const from = placeNamed(pack, 'Sinema Demo');
    const to = placeNamed(pack, 'P2 – A');
    const text = buildInstructions(pack, route, { from, to }).map((s) => s.text.tr).join(' | ');
    expect(text).not.toMatch(/merdiven/i);
    expect(text).toMatch(/Asansör .* ile -2 Otopark'a inin/);
  });

  it('at the sloped entrance the stroller route takes the ramp, not the steps', () => {
    const { kinds: used } = kinds('no_escalator', 'Kapı 4', 'Papatya Çiçekçi');
    expect(used.has('ramp')).toBe(true);
    expect(used.has('steps')).toBe(false);
  });

  it('a stroller may ride a travelator, which the step-free route may not', () => {
    const stroller = kinds('no_escalator', 'Demo Hipermarket', 'P2 – B');
    const stepFree = kinds('step_free', 'Demo Hipermarket', 'P2 – B');
    expect(stroller.kinds.has('movingwalkway')).toBe(true);
    expect(stepFree.kinds.has('movingwalkway')).toBe(false);
    expect(stepFree.kinds.has('elevator')).toBe(true);
    expect(stroller.route.duration).toBeLessThan(stepFree.route.duration);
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

  it('finds a stroller route wherever there is a step-free one, with no stairs, steps or escalator in it', () => {
    let checked = 0;
    for (const entrance of entrances) {
      for (const place of destinations) {
        if (!graph.route(entrance.nodes, place.nodes, 'step_free')) continue;
        const route = graph.route(entrance.nodes, place.nodes, 'no_escalator');
        const label = `${entrance.gate_label} → ${place.name?.tr} (level ${place.level})`;
        expect(route, label).not.toBeNull();
        for (const leg of route!.legs) expect(['stairs', 'steps', 'escalator'], label).not.toContain(leg.kind);
        checked++;
      }
    }
    expect(checked).toBe(entrances.length * destinations.length);
  });

  it('says there is no route, rather than using the stairs, when a profile leaves no way through', () => {
    // Two floors joined by a staircase and nothing else.
    const node = (id: number, level: number, x: number): NetworkNode => ({ id, key: `n${id}`, level, x, y: 0, lon: 0, lat: 0, kind: 'walk' });
    const twoFloors = new RoutingGraph({
      walk_speed_mps: 1.25,
      profiles: {},
      excluded_connectors: [],
      nodes: [node(0, 0, 0), node(1, 0, 10), node(2, 1, 10), node(3, 1, 0)],
      edges: [
        { a: 0, b: 1, kind: 'walk', cost: 8, len: 10, both: true },
        { a: 1, b: 2, kind: 'stairs', cost: 20, len: 0, both: true },
        { a: 2, b: 3, kind: 'walk', cost: 8, len: 10, both: true },
      ],
    });
    expect(twoFloors.route([0], [3], 'fastest')).not.toBeNull();
    expect(twoFloors.route([0], [3], 'no_escalator')).toBeNull();
    expect(twoFloors.route([0], [3], 'step_free')).toBeNull();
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
    const from = placeNamed(pack, 'Kapı 1');
    const to = placeNamed(pack, 'Sinema Demo');
    const route = graph.route(from.nodes, to.nodes, 'fastest')!;
    const steps = buildInstructions(pack, route, { from, to });
    const turns = steps.filter((s) => s.kind === 'turn');
    expect(turns.length).toBeGreaterThan(0);
    expect(turns.some((s) => /Danışma hizasında/.test(s.text.tr))).toBe(true);
    expect(turns.some((s) => /at Information desk/.test(s.text.en))).toBe(true);
    expect(steps.every((s) => s.text.tr.length > 0 && s.text.en.length > 0)).toBe(true);
  });

  it('a jog round a kiosk is not announced as two turns two metres apart', () => {
    // The path from Kapı 3 swings 44° left and 50° right within 2 m at the
    // ice-cream kiosk; the audit read "2 m ilerleyin, … hafif sağa dönün" here.
    const from = placeNamed(pack, 'Kapı 3');
    const to = placeNamed(pack, 'Teknoloji Evi Demo');
    const route = graph.route(from.nodes, to.nodes, 'fastest')!;
    const steps = buildInstructions(pack, route, { from, to });
    expect(steps.map((s) => s.text.tr).join(' | ')).not.toMatch(/Demo Dondurma hizasında/);
    for (const step of steps) {
      if (step.kind === 'turn' || step.kind === 'straight') expect(step.distance).toBeGreaterThanOrEqual(MIN_STEP_M);
    }
  });

  it('never says "turn back" on the way into a lift whose door faces away (the audit\'s case)', () => {
    // Metro Bağlantısı → Demo Spor Salonu: the Panoramik Asansör is passed on
    // the right and entered from its far side. This used to read "30 m
    // ilerleyin, Demo Dondurma hizasında geri dönün".
    const from = placeNamed(pack, 'Metro Bağlantısı');
    const to = placeNamed(pack, 'Demo Spor Salonu');
    const route = graph.route(from.nodes, to.nodes, 'fastest')!;
    const steps = buildInstructions(pack, route, { from, to });
    const tr = steps.map((s) => s.text.tr);
    const en = steps.map((s) => s.text.en);
    expect(tr.join(' | ')).not.toMatch(/geri dön/);
    expect(en.join(' | ')).not.toMatch(/turn back/);
    const lift = steps.findIndex((s) => s.kind === 'connector' && s.icon === 'elevator');
    expect(lift).toBeGreaterThan(0);
    // One right turn at the kiosk, then the lift, named, with the side its door is on.
    expect(tr[lift - 1]).toBe('30 m ilerleyin, Demo Dondurma hizasında sağa dönün');
    expect(tr[lift]).toBe("Sağınızdaki Panoramik Asansör ile 2. Kat'a çıkın");
    expect(en[lift]).toBe('Take the Glass lift on your right up to 2. Kat');
    // Leaving the lift, the way to turn is part of the next step, not a step of its own.
    expect(tr[lift + 1]).toBe('Sola dönün ve 15 m ilerleyin');
    expect(en[lift + 1]).toBe('Turn left and go 15 m');
    expect(tr[tr.length - 1]).toBe('Varış: Demo Spor Salonu (2-03) · 2. Kat — sağınızda');
    expect(en[en.length - 1]).toBe('Arrive: Demo Spor Salonu (2-03) · 2. Kat — on your right');
  });

  it('names stairs, escalators and travelators as it names lifts', () => {
    const say = (profile: Profile, fromName: string, toName: string) => {
      const from = placeNamed(pack, fromName);
      const to = placeNamed(pack, toName);
      const route = graph.route(from.nodes, to.nodes, profile)!;
      return buildInstructions(pack, route, { from, to }).filter((s) => s.kind === 'connector');
    };
    const stairs = say('fastest', 'Kapı 1', 'Sinema Demo').find((s) => s.icon === 'stairs')!;
    expect(stairs.text.tr).toMatch(/Merdiven S2 ile 2\. Kat'a çıkın$/);
    expect(stairs.text.en).toMatch(/^Take Stairs S2 .*up to 2\. Kat$/);
    const escalator = say('fastest', 'Metro Bağlantısı', 'Demo Spor Salonu').find((s) => s.icon === 'escalator-up')!;
    expect(escalator.text.tr).toBe("Yürüyen Merdiven S (yukarı) ile Zemin Kat'a çıkın");
    // The name already says which way it goes: not "(up) up to".
    expect(escalator.text.en).toBe('Take Escalator S (up) to Zemin Kat');
    const travelator = say('no_escalator', 'Demo Hipermarket', 'P2 – B').find((s) => s.icon === 'travelator')!;
    expect(travelator.text.tr).toMatch(/Yürüyen Bant T2 ile -2 Otopark'a inin$/);
    expect(travelator.text.en).toMatch(/^Take Travelator T2 .*down to -2 Otopark$/);
  });

  it('puts "the" before a descriptive name and none before a code', () => {
    expect(withArticle('Glass lift')).toBe('the Glass lift');
    expect(withArticle('Panoramik Asansör')).toBe('the Panoramik Asansör');
    expect(withArticle('Lift A1')).toBe('Lift A1');
    expect(withArticle('Stairs S2')).toBe('Stairs S2');
    expect(withArticle('Escalator W (up)')).toBe('Escalator W (up)');
    expect(withArticle('The Atrium Lift')).toBe('The Atrium Lift');
  });

  it('words two turns the same way as two turns, with what follows in the same step', () => {
    // Off the travelator on -2 the way to zone B leads back alongside it.
    const from = placeNamed(pack, 'Demo Hipermarket');
    const to = placeNamed(pack, 'P2 – B');
    const route = graph.route(from.nodes, to.nodes, 'no_escalator')!;
    const steps = buildInstructions(pack, route, { from, to });
    const after = steps[steps.findIndex((s) => s.icon === 'travelator') + 1]!;
    expect(after.text.tr).toBe('Sağa, hemen ardından tekrar sağa dönün, 20 m ilerleyin, sonra sağa dönün');
    expect(after.text.en).toBe('Turn right, then right again, go 20 m, then turn right');
  });

  it('keeps its promises on every route from every entrance, in all three profiles', () => {
    const entrances = pack.places.filter((p) => p.kind === 'entrance' && p.nodes.length);
    const places = pack.places.filter((p) => p.nodes.length);
    let routes = 0;
    for (const profile of ['fastest', 'step_free', 'no_escalator'] as const) {
      for (const from of entrances) {
        for (const to of places) {
          if (from === to) continue;
          for (const [a, b] of [[from, to], [to, from]] as const) {
            const route = graph.route(a.nodes, b.nodes, profile);
            if (!route) continue;
            routes++;
            const label = `${a.name?.tr} → ${b.name?.tr} (${profile})`;
            const steps = buildInstructions(pack, route, { from: a, to: b });
            expect(steps[0]!.kind, label).toBe('start');
            expect(steps[steps.length - 1]!.kind, label).toBe('arrive');
            for (const step of steps) {
              expect(step.text.tr.length, label).toBeGreaterThan(0);
              expect(step.text.en.length, label).toBeGreaterThan(0);
              expect(step.text.tr, label).not.toMatch(/geri dön/i);
              expect(step.text.en, label).not.toMatch(/turn back/i);
              if (step.kind === 'turn' || step.kind === 'straight') {
                expect(step.distance, `${label}: ${step.text.tr}`).toBeGreaterThanOrEqual(MIN_STEP_M);
              }
              expect(step.nodeIndex, label).toBeLessThan(route.nodes.length);
            }
          }
        }
      }
    }
    expect(routes).toBeGreaterThan(5000);
  });

  it('uses one name for a place and one for a floor, in both languages', () => {
    const gate = placeNamed(pack, 'Kapı 1');
    const lift = placeNamed(pack, 'Panoramik Asansör');
    // The mall's own gate and floor names have no translation…
    expect(placeName(gate, 'en')).toBe('Kapı 1');
    expect(levelName(pack, 2, 'en')).toBe('2. Kat');
    expect(levelName(pack, 0, 'tr')).toBe('Zemin Kat');
    // …a facility the app names itself does.
    expect(placeName(lift, 'tr')).toBe('Panoramik Asansör');
    expect(placeName(lift, 'en')).toBe('Glass lift');
    expect(placeName(null, 'en')).toBeNull();

    const to = placeNamed(pack, 'Sinema Demo');
    const route = graph.route(gate.nodes, to.nodes, 'fastest')!;
    const steps = buildInstructions(pack, route, { from: gate, to });
    expect(steps[0]!.text.en).toBe('Start: Kapı 1 · Zemin Kat');
    expect(steps[0]!.text.tr).toBe('Başlangıç: Kapı 1 · Zemin Kat');
    expect(steps.filter((s) => s.kind === 'connector').pop()!.text.en).toMatch(/up to 2\. Kat$/);
    expect(steps[steps.length - 1]!.text.en).toMatch(/^Arrive: Sinema Demo \(2-01\) · 2\. Kat/);
    for (const step of steps) expect(step.text.en).not.toMatch(/Gate 1|Ground floor|2nd floor/);
  });

  it('has nothing to walk between a place and itself, and says so', () => {
    const gate = placeNamed(pack, 'Kapı 1');
    const route = graph.route(gate.nodes, gate.nodes, 'fastest')!;
    expect(isAlreadyThere(route)).toBe(true);
    expect(route.duration).toBe(0);
    expect(route.distance).toBe(0);
    expect(minutes(route.duration)).toBe(0);
    const steps = buildInstructions(pack, route, { from: gate, to: gate });
    expect(steps).toHaveLength(1);
    expect(steps[0]!.kind).toBe('arrive');
    expect(steps[0]!.text.tr).toBe('Zaten buradasınız: Kapı 1 · Zemin Kat');
    expect(steps[0]!.text.en).toBe('You are already here: Kapı 1 · Zemin Kat');
    expect(isAlreadyThere(graph.route(gate.nodes, placeNamed(pack, 'Sinema Demo').nodes, 'fastest')!)).toBe(false);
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

describe('emergency exits', () => {
  const exits = pack.places.filter((p) => p.facility === 'emergency_exit');
  const profiles: Profile[] = ['fastest', 'step_free', 'no_escalator'];

  it('can be neither the start nor the end of a route, in any profile', () => {
    expect(exits.length).toBe(2);
    const gate = placeNamed(pack, 'Kapı 1');
    const cinema = placeNamed(pack, 'Sinema Demo');
    for (const exit of exits) {
      for (const profile of profiles) {
        expect(graph.route(gate.nodes, exit.nodes, profile)).toBeNull();
        expect(graph.route(exit.nodes, cinema.nodes, profile)).toBeNull();
      }
    }
  });

  it('have no node of the network standing at them', () => {
    // The exits are on the west wall, where the ground floor has Kapı 3. On their
    // own floors no door node may sit there: nothing can be routed through an exit.
    const toMetres = (a: [number, number], b: [number, number]) => {
      const dLat = (a[1] - b[1]) * 111_320;
      const dLon = (a[0] - b[0]) * 111_320 * Math.cos((a[1] * Math.PI) / 180);
      return Math.hypot(dLat, dLon);
    };
    for (const exit of exits) {
      const near = pack.network.nodes.filter(
        (n) => n.level === exit.level && n.kind === 'door' && toMetres([n.lon, n.lat], exit.point) < 1,
      );
      expect(near).toEqual([]);
    }
  });
});
