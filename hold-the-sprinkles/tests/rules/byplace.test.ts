// What the presentation keeps by an inlet's, a post's or a colony's place in its list follows the list when one is
// picked up (job M7-16). The rules take a thing picked up out of its list (`pickup`, src/sim/place.ts), and each
// one after it moves down a place; the `pickup` event names the place it had, and what is kept by place moves down
// with them: each inlet's own counter (src/render/counters.ts; the feedback table's "Pouring at an inlet": "the
// inlet's own counter spins") and a colony's box being carried (src/render/placed.ts). Neither carries into another
// game, and a move keeps every place. The colonies' sound, kept by place too, is checked in tests/sound/heard.test.ts.
//
// The renderer's parts are driven as game.ts drives them: every event of the rules handed on after each command
// and tick, then a display frame.

import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { TOPPINGS } from '../../src/content/toppings.ts';
import { ZONES } from '../../src/content/zones.ts';
import type { Effects } from '../../src/render/fx.ts';
import { Juice } from '../../src/render/juice.ts';
import { Placed } from '../../src/render/placed.ts';
import type { Sheens } from '../../src/render/sheen.ts';
import type { GlossTrail } from '../../src/render/trail.ts';
import { R_TUBE, ringAt, surfDist, surfacePoint, tileAt, tileCenterU, tileCenterV } from '../../src/sim/geom.ts';
import { BTN_POUR, applyCommand, neutralInput, spotRefusal, step, type Command, type PlaceKind, type Sim } from '../../src/sim/index.ts';
import { PIPE, candyMay, coloursIn, said } from './candykit.ts';
import { aroundPass, eventsOf, goodSpot, newSim, own } from './helpers.ts';

/** The feedback table's sights in the world (juice.ts), the inlets' counters among them, watching one game. */
interface Screen {
  sim: Sim;
  juice: Juice;
}

function screen(sim: Sim): Screen {
  // nothing here finishes a tile or a zone: the sheens are not reached, the effects and the trail not at all
  const sheens = { tile: () => undefined, roll: () => undefined } as unknown as Sheens;
  return { sim, juice: new Juice({} as Effects, sheens, {} as GlossTrail, {}, false) };
}

/** The rules' events since the last look, handed on as game.ts does after every command and tick. */
function hand(v: Screen): void {
  for (const ev of v.sim.ev) v.juice.event(v.sim, ev);
  v.sim.ev.length = 0;
}

/** A display frame of `dt` seconds. */
function frame(v: Screen, dt = 1 / 60): void {
  const p = v.sim.s.p;
  v.juice.counters.update(v.sim, p.u, p.v, dt);
}

/** One tick with `buttons` held, then a frame. */
function tick(v: Screen, buttons = 0): void {
  step(v.sim, { ...neutralInput(v.sim.s.p.yaw), buttons });
  hand(v);
  frame(v);
}

function command(v: Screen, cmd: Command): void {
  expect(applyCommand(v.sim, cmd), JSON.stringify(cmd)).toBe(true);
  hand(v);
}

/** Stand at inlet `i` with `n` sprinkles in the pouch and pour them all; then a second for its counter to roll to the total. */
function pour(v: Screen, i: number, n: number): void {
  const s = v.sim.s;
  s.p.u = s.inlets[i].u;
  s.p.v = s.inlets[i].v;
  s.pouchN = n;
  s.pouchMc = n * 100;
  for (let k = 0; k < 900 && s.pouchN > 0; k++) tick(v, BTN_POUR);
  expect(s.pouchN, `poured into ${i}`).toBe(0);
  for (let k = 0; k < 60; k++) tick(v);
}

/** A spot `kind` number `self` may be moved to (the placement rules, no permit needed). */
function moveSpot(sim: Sim, kind: PlaceKind, self: number): { u: number; v: number } {
  for (let d = 6; d < 40; d += 0.5) {
    for (let a = 0; a < 6.28; a += 0.2) {
      const p = aroundPass(d, a);
      if (spotRefusal(sim, kind, p.u, p.v, self) === null) return p;
    }
  }
  throw new Error('no spot to move to');
}

/** What inlet `inlet`'s counter shows and rolls toward, wherever it is in the list now. */
function counterOf(v: Screen, inlet: Sim['s']['inlets'][number]): { shown: number; target: number } {
  const i = v.sim.s.inlets.indexOf(inlet);
  expect(i, 'still placed').toBeGreaterThanOrEqual(0);
  const c = v.juice.counters.peek(i);
  return { shown: c.shown, target: c.target };
}

describe('the pickup event', () => {
  it('names the place in its list that the thing picked up had, after the pour into it has ended', () => {
    const sim = newSim();
    own(sim, { 'carry.apron': 4, 'legs.permits': 2 });
    for (let k = 0; k < 2; k++) {
      const at = goodSpot(sim, 'inlet');
      expect(applyCommand(sim, { t: 'place', kind: 'inlet', u: at.u, v: at.v })).toBe(true);
    }
    const second = sim.s.inlets[2];
    sim.s.pourInlet = 1; // pouring into the first placed
    sim.s.pourRunN = 5;
    sim.ev.length = 0;
    expect(applyCommand(sim, { t: 'pickup', kind: 'inlet', index: 1 })).toBe(true);
    // the run ends at the place it had, then it goes, and the one after it is at that place now
    expect(sim.ev.map((e) => e.t)).toEqual(['pourEnd', 'pickup']);
    expect(eventsOf(sim, 'pourEnd')[0]).toMatchObject({ inlet: 1, n: 5 });
    expect(eventsOf(sim, 'pickup')).toEqual([{ t: 'pickup', kind: 'inlet', index: 1 }]);
    expect(sim.s.inlets[1]).toBe(second);
  });
});

describe("the inlets' own counters", () => {
  it('each keeps its own total when one is picked up: the ones after it move down a place with their counters, and one put down later starts at 0', () => {
    const sim = newSim();
    own(sim, { 'carry.apron': 4, 'legs.permits': 3 });
    const v = screen(sim);
    // three tube inlets round the Pass, at places 1, 2 and 3 after the chute
    for (let k = 0; k < 3; k++) {
      const at = goodSpot(sim, 'inlet');
      command(v, { t: 'place', kind: 'inlet', u: at.u, v: at.v });
    }
    const [a, b, c] = sim.s.inlets.slice(1);
    pour(v, 1, 11);
    pour(v, 2, 22);
    pour(v, 3, 33);
    expect([a, b, c].map((x) => counterOf(v, x))).toEqual([11, 22, 33].map((n) => ({ shown: n, target: n })));
    // the first picked up: the other two move down to places 1 and 2, each with its own total
    command(v, { t: 'pickup', kind: 'inlet', index: 1 });
    expect(sim.s.inlets[1]).toBe(b);
    expect(sim.s.inlets[2]).toBe(c);
    frame(v);
    expect([b, c].map((x) => counterOf(v, x))).toEqual([22, 33].map((n) => ({ shown: n, target: n })));
    // put down again it is at place 3 and has a counter of its own, at 0, until its first pour
    const at = goodSpot(sim, 'inlet');
    command(v, { t: 'place', kind: 'inlet', u: at.u, v: at.v });
    const d = sim.s.inlets[3];
    for (let k = 0; k < 60; k++) frame(v);
    expect(counterOf(v, d)).toEqual({ shown: 0, target: 0 });
    pour(v, 3, 7);
    expect([b, c, d].map((x) => counterOf(v, x))).toEqual([22, 33, 7].map((n) => ({ shown: n, target: n })));
  });

  it("follows a suction post's pickup too (a post is in the inlets' list), a pour cut short by picking up its own inlet, and keeps every counter on a move", () => {
    const sim = newSim();
    own(sim, { 'carry.apron': 4, 'legs.permits': 3, 'crew.posts': 1 });
    const v = screen(sim);
    // an inlet, a post, then two inlets: places 1 to 4
    for (const kind of ['inlet', 'post', 'inlet', 'inlet'] as const) {
      const at = goodSpot(sim, kind);
      command(v, { t: 'place', kind, u: at.u, v: at.v });
    }
    expect(sim.s.inlets.map((x) => x.kind)).toEqual([0, 1, 2, 1, 1]);
    const [a, post, b, c] = sim.s.inlets.slice(1);
    pour(v, 1, 5);
    pour(v, 2, 6);
    pour(v, 3, 8);
    pour(v, 4, 9);
    // the post picked up: the two inlets after it move down to places 2 and 3
    command(v, { t: 'pickup', kind: 'post', index: 2 });
    frame(v);
    expect([a, b, c].map((x) => counterOf(v, x))).toEqual([5, 8, 9].map((n) => ({ shown: n, target: n })));
    expect(sim.s.inlets.includes(post)).toBe(false);
    // a pour into b cut short by picking b up: the run ends with b and its counter goes with it; c keeps its own
    sim.s.p.u = b.u;
    sim.s.p.v = b.v;
    sim.s.pouchN = 40;
    sim.s.pouchMc = 4000;
    for (let k = 0; k < 40; k++) tick(v, BTN_POUR);
    const cut = sim.s.pourRunN;
    expect(cut).toBeGreaterThan(5);
    expect(sim.s.pourInlet).toBe(2);
    command(v, { t: 'pickup', kind: 'inlet', index: 2 });
    for (let k = 0; k < 60; k++) tick(v, BTN_POUR);
    expect(sim.s.pouchN, 'nothing to pour into where b stood').toBe(40 - cut);
    expect([a, c].map((x) => counterOf(v, x))).toEqual([5, 9].map((n) => ({ shown: n, target: n })));
    // moving keeps every place: each counter stays on its own inlet, the one moved too
    const to = moveSpot(sim, 'inlet', 1);
    command(v, { t: 'move', kind: 'inlet', index: 1, u: to.u, v: to.v });
    expect(surfDist(a.u, a.v, to.u, to.v)).toBeLessThan(1e-9);
    for (let k = 0; k < 60; k++) frame(v);
    expect([a, c].map((x) => counterOf(v, x))).toEqual([5, 9].map((n) => ({ shown: n, target: n })));
  });

  it("start at 0 in another game: a new shift or a save loaded does not show the last game's totals", () => {
    const first = newSim();
    own(first, { 'carry.apron': 4, 'legs.permits': 1 });
    const v = screen(first);
    const at = goodSpot(first, 'inlet');
    command(v, { t: 'place', kind: 'inlet', u: at.u, v: at.v });
    pour(v, 1, 12);
    expect(v.juice.counters.peek(1)).toMatchObject({ shown: 12, target: 12 });
    // another game on the same screen, with an inlet at the same place in its list
    const next = newSim();
    own(next, { 'carry.apron': 4, 'legs.permits': 1 });
    v.sim = next;
    command(v, { t: 'place', kind: 'inlet', u: at.u, v: at.v });
    for (let k = 0; k < 60; k++) frame(v);
    expect(v.juice.counters.peek(0)).toMatchObject({ shown: 0, target: 0 });
    expect(v.juice.counters.peek(1)).toMatchObject({ shown: 0, target: 0 });
    pour(v, 1, 4);
    expect(v.juice.counters.peek(1)).toMatchObject({ shown: 4, target: 4 });
  });
});

describe("the ants' trails, of which only those that changed are written again (job M7-10)", () => {
  /** What is drawn of them: the corners, what is known at each, and the triangles within the draw range. */
  function drawn(placed: Placed): { corners: number[]; ways: number[]; triangles: number[] } {
    const g = placed['trailMesh'].geometry;
    const ni = placed['trailMesh'].visible ? g.drawRange.count : 0;
    const triangles = Array.from(placed['trailIdx'].subarray(0, ni));
    const nv = triangles.reduce((most, i) => Math.max(most, i + 1), 0);
    return { corners: Array.from(placed['trailPos'].subarray(0, 3 * nv)), ways: Array.from(placed['trailAt'].subarray(0, 4 * nv)), triangles };
  }

  it('leaves in the buffers what writing every one of them would, whatever changed: works begun, moved on and left, boxes lifted and set down', () => {
    const sim = newSim();
    own(sim, { 'paper.cert': 1, 'crew.ants': 1, 'crew.colonies': 5 });
    for (let k = 0; k < 6; k++) expect(applyCommand(sim, { t: 'place', kind: 'colony', ...goodSpot(sim, 'colony') })).toBe(true);
    const cols = sim.s.colonies;
    const [quick, full] = [new Placed({}, false), new Placed({}, false)];
    let seed = 11;
    const rnd = (n: number): number => Math.floor(((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 2 ** 32) * n);
    let shifted = 0;
    let cornersOnly = 0;
    let was: { from: number; at: number }[] = [];
    for (let step = 0; step < 3000; step++) {
      // one or two colonies at once: another tile up to two metres off, none, or the box lifted or set down
      for (let n = 1 + rnd(2); n > 0; n--) {
        const i = rnd(cols.length);
        const what = rnd(4);
        if (what === 0) sim.colonyTarget[i] = -1;
        else if (what === 1) {
          const t = quick['carries'][i]?.t === 0 ? -1 : 0;
          for (const p of [quick, full]) p['carries'][i] = { fromU: 0, fromV: 0, t, dur: 1 };
        } else sim.colonyTarget[i] = tileAt(cols[i].u + (rnd(9) - 4) / 2 / ringAt(cols[i].v), cols[i].v + (rnd(9) - 4) / 2 / R_TUBE);
      }
      quick['buildTrails'](sim, false);
      full['buildTrails'](sim, true);
      expect(drawn(quick), `step ${step}`).toEqual(drawn(full));
      const now = quick['keys'].map(({ from, at }) => ({ from, at }));
      now.forEach((k, i) => {
        if (k.from < 0 || (was[i]?.from ?? -1) < 0) return;
        if (k.from !== was[i].from) shifted++;
        else if (k.at !== was[i].at) cornersOnly++;
      });
      was = now;
    }
    // it came to trails pushed along the buffers, and to some whose corners stayed in place while their triangles did not
    expect(shifted).toBeGreaterThan(50);
    expect(cornersOnly).toBeGreaterThan(5);
  });

  it('have the topping of the zone the ants work in on them, its colours and its pieces, whichever zone it is', () => {
    const sim = newSim();
    own(sim, { 'paper.cert': 1, 'crew.ants': 1 });
    expect(applyCommand(sim, { t: 'place', kind: 'colony', ...goodSpot(sim, 'colony') })).toBe(true);
    const eye = new Vector3();
    const placed = new Placed({ uCamPos: { value: eye }, uTime: { value: 3 } }, false);
    const { tilesByZone, zoneTileOffset, zoneTileCount } = sim.world;
    const c = sim.s.colonies[0];
    const p = [0, 0, 0];
    for (let z = 1; z <= ZONES.length; z++) {
      // the box is stood beside a tile in the middle of the zone, and that tile is what its ants work
      const tile = tilesByZone[zoneTileOffset[z] + (zoneTileCount[z] >> 1)];
      c.v = tileCenterV(tile);
      c.u = tileCenterU(tile) + 2.4 / ringAt(c.v);
      sim.colonyTarget[0] = tile;
      surfacePoint(c.u, c.v, 1, p);
      eye.set(p[0], p[1], p[2]);
      placed.update(sim, 1 / 60);
      const colours = TOPPINGS[ZONES[z - 1].topping].variants.length;
      const { fine, plain } = placed['ants'];
      for (const f of [fine, plain]) expect(f.pieces.map((m, k) => (m.visible ? k : -1)).filter((k) => k >= 0), `zone ${z}: whose pieces`).toEqual([z]);
      const carried = [fine, plain].flatMap((f) => Array.from({ length: f.n }, (_, i) => f.ahead[i * 4 + 3])).filter((k) => k >= 0);
      expect(carried.length, `zone ${z}: ants on their way home`).toBeGreaterThan(12);
      const kinds = new Set(carried);
      for (const k of kinds) expect(k >= z * 8 && k < z * 8 + colours, `zone ${z}: ${k}`).toBe(true);
      // every colour it has, but for one or two that chance leaves out
      expect(kinds.size, `zone ${z}`).toBeGreaterThanOrEqual(Math.min(colours, 3));
    }
  });
});

describe("the candy in the inlets' tubes and the posts' domes", () => {
  it('is what lies round each of them, close by and farther off, and follows the colour-blind palette', () => {
    const sim = newSim();
    const eye = new Vector3();
    const placed = new Placed({ uCamPos: { value: eye }, uTime: { value: 0 } }, false);
    const { tilesByZone, zoneTileOffset, zoneTileCount } = sim.world;
    /** The colours of the candy of a machine shown in full, and of copy `i` of those that are not. */
    const near = (kind: 'inlet' | 'post'): string[] => {
      const mesh = placed[kind].meshes[1];
      expect(mesh.visible, `the ${kind} close by is shown in full`).toBe(true);
      return [...coloursIn(mesh.geometry.getAttribute('color').array)].filter((c) => c !== PIPE);
    };
    const far = (kind: 'inlets' | 'posts', i: number): string[] => {
      const { painted, corners, mesh } = { painted: placed[kind]['painted']!, corners: placed[kind]['corners'], mesh: placed[kind].mesh };
      const col = mesh.geometry.getAttribute('color').array;
      return [...new Set(Array.from(painted.keys()).filter((k) => painted[k] >= 0).map((k) => said(col, (i * corners + k) * 4)))];
    };
    for (let z = 1; z <= ZONES.length; z++) {
      // an inlet and a post by the player in the middle of a zone, and one of each in the next zone: only the nearest is shown in full
      const next = (z % ZONES.length) + 1;
      const [here, there] = [z, next].map((id) => tilesByZone[zoneTileOffset[id] + (zoneTileCount[id] >> 1)]);
      const [u, v] = [tileCenterU(here), tileCenterV(here)];
      const [u2, v2] = [tileCenterU(there), tileCenterV(there)];
      expect(surfDist(u, v, u2, v2)).toBeGreaterThan(6);
      sim.s.inlets.length = 1;
      for (const [a, b] of [[u, v], [u2, v2]]) for (const kind of [1, 2]) sim.s.inlets.push({ u: a + (kind === 1 ? 0.4 : -0.4) / ringAt(b), v: b, kind, acc: 0 });
      sim.s.p.u = u;
      sim.s.p.v = v;
      const p = [0, 0, 0];
      surfacePoint(u, v, 1.7, p);
      eye.set(p[0], p[1], p[2]);
      for (const safe of [false, true]) {
        placed.safe = safe;
        placed.update(sim, 1 / 60);
        for (const kind of ['inlet', 'post'] as const) {
          for (const [zone, seen] of [[z, near(kind)], [next, far(`${kind}s`, 1)]] as const) {
            const topping = ZONES[zone - 1].topping;
            const name = `${kind} in zone ${zone}, ${zone === z ? 'close by' : 'farther off'}${safe ? ', colour-blind' : ''}`;
            expect(seen.filter((c) => !candyMay(topping, safe).has(c)), name).toEqual([]);
            expect(seen.length, name).toBeGreaterThanOrEqual(Math.min(3, TOPPINGS[topping].variants.length));
          }
        }
      }
    }
    placed.dispose();
  });
});

describe("a colony's box being carried", () => {
  /** Two colonies placed and drawn; the second moves itself 8 m and its box is carried there (the first never moved). */
  function carrying(): { sim: Sim; placed: Placed; hand: () => void; second: Sim['s']['colonies'][number]; from: { u: number; v: number } } {
    const sim = newSim();
    own(sim, { 'paper.cert': 1, 'crew.ants': 1, 'crew.colonies': 2 });
    const placed = new Placed({}, false);
    const hand = (): void => {
      for (const ev of sim.ev) placed.event(sim, ev);
      sim.ev.length = 0;
    };
    for (let k = 0; k < 2; k++) {
      const at = goodSpot(sim, 'colony');
      expect(applyCommand(sim, { t: 'place', kind: 'colony', u: at.u, v: at.v })).toBe(true);
    }
    hand();
    placed.update(sim, 1 / 60);
    const second = sim.s.colonies[1];
    const from = { u: second.u, v: second.v };
    // the rules put it at its new place at once and say so (the colonyMove house rule)
    second.u += 8 / ringAt(second.v);
    sim.ev.push({ t: 'colonyMoved', index: 1 });
    hand();
    placed.update(sim, 1 / 60);
    expect(placed.carried).toBe(1);
    // the ants that file behind it have pieces of the zone they come from
    expect(placed['carryOf'][0]).toBe(sim.world.tileZone[tileAt(from.u, from.v)]);
    return { sim, placed, hand, second, from };
  }

  /** Where the boxes are drawn, by the shadows of what is placed (only colonies are, here): how far off (u, v) the nearest is. */
  function nearestBox(sim: Sim, placed: Placed, u: number, v: number): number {
    let best = Infinity;
    const at = (bu: number, bv: number): void => {
      best = Math.min(best, surfDist(bu, bv, u, v));
    };
    placed.casts(sim, { shape: at, box: at });
    return best;
  }

  /** Whether a box is drawn within 1 cm of (u, v). */
  const boxAt = (sim: Sim, placed: Placed, u: number, v: number): boolean => nearestBox(sim, placed, u, v) < 0.01;

  it('is carried on when a colony before it in the list is picked up, and set down where the rules put it', () => {
    const { sim, placed, hand, second, from } = carrying();
    expect(applyCommand(sim, { t: 'pickup', kind: 'colony', index: 0 })).toBe(true);
    hand();
    expect(sim.s.colonies).toHaveLength(1);
    expect(sim.s.colonies[0]).toBe(second);
    placed.update(sim, 1 / 60);
    expect(placed.carried, 'still carried').toBe(1);
    expect(boxAt(sim, placed, second.u, second.v), 'not at its new place yet').toBe(false);
    expect(nearestBox(sim, placed, from.u, from.v), 'near where it was').toBeLessThan(0.5);
    // the carry takes 0.5 s a metre: set down in about 4 s
    for (let k = 0; k < 4.2 * 60; k++) placed.update(sim, 1 / 60);
    expect(placed.carried).toBe(0);
    expect(boxAt(sim, placed, second.u, second.v), 'set down at its new place').toBe(true);
  });

  it('is carried on, and only it, when a colony is picked up and another put down within one frame', () => {
    const { sim, placed, hand, second } = carrying();
    expect(applyCommand(sim, { t: 'pickup', kind: 'colony', index: 0 })).toBe(true);
    const at = goodSpot(sim, 'colony');
    expect(applyCommand(sim, { t: 'place', kind: 'colony', u: at.u, v: at.v })).toBe(true);
    hand();
    expect(sim.s.colonies[0]).toBe(second);
    placed.update(sim, 1 / 60);
    // the new one stands where it was put; the carried one is still on its way
    expect(placed.carried).toBe(1);
    expect(boxAt(sim, placed, at.u, at.v), 'the new one stands at its place').toBe(true);
    expect(boxAt(sim, placed, second.u, second.v), 'the carried one is not there yet').toBe(false);
  });

  it('starts again in another game, also after a colony other than the first moved itself', () => {
    const { placed } = carrying();
    // a new shift (or a save loaded): its colony stands where it was put
    const next = newSim();
    own(next, { 'paper.cert': 1, 'crew.ants': 1, 'crew.colonies': 2 });
    const at = goodSpot(next, 'colony');
    expect(applyCommand(next, { t: 'place', kind: 'colony', u: at.u, v: at.v })).toBe(true);
    for (const ev of next.ev) placed.event(next, ev);
    next.ev.length = 0;
    placed.update(next, 1 / 60);
    expect(placed.carried).toBe(0);
    expect(boxAt(next, placed, at.u, at.v)).toBe(true);
  });
});
