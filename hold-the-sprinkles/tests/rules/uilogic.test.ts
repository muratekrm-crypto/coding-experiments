// The small rules the interface and the renderer follow (they decide nothing in
// the game, but a player reads them): which catalog rows show and how, the ants'
// march, the scraper's lane guide, and the interface memory kept in a save.

import { describe, expect, it } from 'vitest';
import { BRANCHES, CATALOG, CERT_ITEM, catalogIndex, groupsOf, levelCount, priceMc } from '../../src/content/catalog.ts';
import { readUi } from '../../src/app/save.ts';
import { LaneGuide, MIN_RUN, TURN } from '../../src/render/lanes.ts';
import { antMarch } from '../../src/render/placed.ts';
import { R_TUBE, ringAt } from '../../src/sim/geom.ts';
import { buy, requirementsMet } from '../../src/sim/index.ts';
import { NEAR_SHARE, branchOpen, rowState, visibleItems } from '../../src/ui/catalog.ts';
import { enqueue } from '../../src/ui/hintqueue.ts';
import { newSim } from './helpers.ts';

const idx = (id: string): number => catalogIndex(id);

describe('the Supply Locker rows', () => {
  it('shows short, nearly affordable from 70% of the price, then affordable; locked and maxed as such', () => {
    expect(NEAR_SHARE).toBe(0.7);
    const sim = newSim();
    const i = idx('tweezers.speed');
    const price = priceMc(CATALOG[i], 1);
    expect(rowState(sim, i)).toBe('short');
    sim.s.money = Math.ceil(NEAR_SHARE * price) - 1;
    expect(rowState(sim, i)).toBe('short');
    sim.s.money = Math.ceil(NEAR_SHARE * price);
    expect(rowState(sim, i)).toBe('near');
    sim.s.money = price;
    expect(rowState(sim, i)).toBe('affordable');
    // a requirement not met, or a row for a system not built yet: locked, whatever the wallet says
    sim.s.money = 1e12;
    expect(rowState(sim, idx('tweezers.multi'))).toBe('locked');
    const planned = CATALOG.findIndex((c) => c.planned);
    expect(planned).toBeGreaterThanOrEqual(0);
    expect(rowState(sim, planned)).toBe('locked');
    sim.s.levels[i] = levelCount(CATALOG[i]);
    expect(rowState(sim, i)).toBe('maxed');
  });

  it('lists every open row of a page in table order, and at most two locked ones per group', () => {
    const sim = newSim();
    for (const b of BRANCHES) {
      const rows = visibleItems(sim, b);
      // table order within the page, groups in their own order
      const groups = groupsOf(b);
      let lastGroup = -1;
      let lastIdx = -1;
      for (const r of rows) {
        const g = groups.indexOf(CATALOG[r].group);
        expect(g, CATALOG[r].id).toBeGreaterThanOrEqual(lastGroup);
        if (g === lastGroup) expect(r).toBeGreaterThan(lastIdx);
        lastGroup = g;
        lastIdx = r;
        expect(CATALOG[r].planned, CATALOG[r].id).toBeFalsy();
      }
      for (const g of groups) {
        const inGroup = Array.from(CATALOG.keys()).filter((k) => CATALOG[k].branch === b && CATALOG[k].group === g && !CATALOG[k].planned);
        const open = inGroup.filter((k) => requirementsMet(sim, CATALOG[k]));
        const shown = rows.filter((k) => CATALOG[k].group === g);
        for (const k of open) expect(shown, `${b}/${g}: ${CATALOG[k].id}`).toContain(k);
        expect(shown.length - open.filter((k) => shown.includes(k)).length).toBeLessThanOrEqual(2);
      }
    }
    // the crew page opens with the first certificate, and its first row shows
    expect(branchOpen(sim, 'hands')).toBe(true);
    expect(branchOpen(sim, 'crew')).toBe(false);
    sim.s.money = 1e12;
    expect(buy(sim, idx(CERT_ITEM))).toBe(true);
    expect(branchOpen(sim, 'crew')).toBe(true);
    expect(visibleItems(sim, 'crew')).toContain(idx('crew.ants'));
    expect(rowState(sim, idx('crew.ants'))).toBe('affordable');
  });
});

describe('the ants on their trail', () => {
  it('come home at exactly the colony rate, walking at ant speed until they would bunch up', () => {
    expect(antMarch(0).speed).toBe(0);
    for (const rate of [0.05, 0.5, 1, 3, 4.8, 5, 12, 40, 55]) {
      const m = antMarch(rate);
      expect(m.speed / m.gap, `rate ${rate}`).toBeCloseTo(rate, 9);
      expect(m.gap).toBeGreaterThanOrEqual(0.045);
    }
    // slow colonies walk at a steady ant pace, spaced out
    expect(antMarch(0.5).speed).toBeCloseTo(antMarch(2).speed, 12);
    expect(antMarch(0.5).gap).toBeGreaterThan(antMarch(2).gap);
    // past what a trail can show, the line is packed and fast but no faster than 2.5 m/s
    const fast = antMarch(1000);
    expect(fast.speed).toBe(2.5);
    expect(fast.gap).toBe(0.045);
  });
});

describe('the scraper lane guide', () => {
  const V0 = 0.11;
  const ring = ringAt(V0);
  /** Walk along +u (or another heading) for `metres`, one frame per 5 cm. */
  function walk(g: LaneGuide, from: { u: number; v: number }, metres: number, dir = 0, working = true): { u: number; v: number } {
    let { u, v } = from;
    for (let d = 0; d <= metres + 1e-9; d += 0.05) {
      g.update(u, v, dir, working, 0.45);
      u += (0.05 * Math.cos(dir)) / ring;
      v += (0.05 * Math.sin(dir)) / R_TUBE;
    }
    return { u, v };
  }

  it('remembers a straight run of three metres or more, and only while the blade works', () => {
    expect(MIN_RUN).toBe(3);
    const g = new LaneGuide();
    let at = walk(g, { u: 0.2, v: V0 }, 4, 0, false);
    expect(g.prev).toBeNull();
    at = walk(g, at, 2);
    g.update(at.u, at.v, 0, false, 0.45);
    expect(g.prev).toBeNull(); // two metres is a nudge, not a lane
    at = walk(g, at, 4);
    g.update(at.u, at.v, 0, false, 0.45);
    expect(g.prev).not.toBeNull();
    expect(g.prev!.len).toBeGreaterThan(3.9);
    expect(g.prev!.dir).toBeCloseTo(0, 6);
    // a short run afterwards leaves the last real lane in place
    const kept = g.prev;
    at = walk(g, at, 1.5, Math.PI / 2);
    g.update(at.u, at.v, 0, false, 0.45);
    expect(g.prev).toBe(kept);
    g.reset();
    expect(g.prev).toBeNull();
  });

  it('ends a run at a turn sharper than half a radian and starts a new one', () => {
    expect(TURN).toBe(0.5);
    const g = new LaneGuide();
    let at = walk(g, { u: 0.2, v: V0 }, 3.5);
    at = walk(g, at, 3.5, Math.PI / 2); // a right angle: the first lane is done
    expect(g.prev).not.toBeNull();
    expect(g.prev!.dir).toBeCloseTo(0, 6);
    g.update(at.u, at.v, Math.PI / 2, false, 0.45);
    expect(g.prev!.dir).toBeCloseTo(Math.PI / 2, 6);
  });

  it('points at the edge of the last lane on the side the player stands', () => {
    const g = new LaneGuide();
    const end = walk(g, { u: 0.2, v: V0 }, 5);
    g.update(end.u, end.v, 0, false, 0.45);
    const left = g.guide(end.u, V0 + 1 / R_TUBE)!;
    expect(left.cos).toBeCloseTo(1, 9);
    expect(left.sin).toBeCloseTo(0, 9);
    expect((left.v - V0) * R_TUBE).toBeCloseTo(0.45, 6);
    const right = g.guide(end.u, V0 - 1 / R_TUBE)!;
    expect((right.v - V0) * R_TUBE).toBeCloseTo(-0.45, 6);
  });
});

describe('the interface memory in a save', () => {
  it('reads what it can and ignores the rest', () => {
    expect(readUi(undefined)).toBeUndefined();
    expect(readUi(null)).toBeUndefined();
    expect(readUi(7)).toBeUndefined();
    expect(readUi({})).toEqual({ seenLocker: false, visited: [] });
    expect(readUi({ seenLocker: true, visited: ['hands', 3, 'crew', null] })).toEqual({ seenLocker: true, visited: ['hands', 'crew'] });
    expect(readUi({ seenLocker: 'yes', visited: 'hands' })).toEqual({ seenLocker: false, visited: [] });
    // the map's waypoint comes back only when it is a real spot on the frosting
    expect(readUi({ visited: [], waypoint: [1.5, -0.4] })).toEqual({ seenLocker: false, visited: [], waypoint: [1.5, -0.4] });
    expect(readUi({ visited: [], waypoint: [1.5, 9] })).toEqual({ seenLocker: false, visited: [] });
    expect(readUi({ visited: [], waypoint: [NaN, 0] })).toEqual({ seenLocker: false, visited: [] });
    expect(readUi({ visited: [], waypoint: ['1', 0] })).toEqual({ seenLocker: false, visited: [] });
    expect(readUi({ visited: [], waypoint: [1, 0, 2] })).toEqual({ seenLocker: false, visited: [] });
    expect(readUi({ visited: Array.from({ length: 40 }, (_, k) => `p${k}`) })!.visited).toHaveLength(16);
    // the Employee Handbook pages opened: strings only, and a save from before the handbook has none
    expect(readUi({ visited: [], read: ['brush', 4, 'ants', null] })).toEqual({ seenLocker: false, visited: [], read: ['brush', 'ants'] });
    expect(readUi({ visited: [], read: 'brush' })).toEqual({ seenLocker: false, visited: [] });
    expect(readUi({ visited: [], read: ['x'.repeat(33), 'fork'] })!.read).toEqual(['fork']);
    expect(readUi({ visited: [], read: Array.from({ length: 90 }, (_, k) => `p${k}`) })!.read).toHaveLength(64);
  });
});

describe('the hints waiting under the counter', () => {
  const ids = (q: { id: string }[]): string[] => q.map((w) => w.id);

  it('show in the order they came, a notice that can wait behind every hint queued before or after it, nothing twice', () => {
    const q: { id: string; low: boolean }[] = [];
    expect(enqueue(q, { id: 'hint.firstStar', low: false })).toBe(true);
    expect(enqueue(q, { id: 'handbook', low: true })).toBe(true);
    // the first find's hint, queued after the notice, still goes before it
    expect(enqueue(q, { id: 'hint.firstFind', low: false })).toBe(true);
    expect(enqueue(q, { id: 'hint.fork', low: false })).toBe(true);
    expect(ids(q)).toEqual(['hint.firstStar', 'hint.firstFind', 'hint.fork', 'handbook']);
    // one already waiting is not queued again: the notice waiting covers the pages issued meanwhile
    expect(enqueue(q, { id: 'handbook', low: true })).toBe(false);
    expect(enqueue(q, { id: 'hint.fork', low: false })).toBe(false);
    expect(ids(q)).toEqual(['hint.firstStar', 'hint.firstFind', 'hint.fork', 'handbook']);
    // two notices keep their own order, behind the hints
    expect(enqueue(q, { id: 'other', low: true })).toBe(true);
    expect(enqueue(q, { id: 'hint.colonyMoved', low: false })).toBe(true);
    expect(ids(q)).toEqual(['hint.firstStar', 'hint.firstFind', 'hint.fork', 'hint.colonyMoved', 'handbook', 'other']);
  });
});
