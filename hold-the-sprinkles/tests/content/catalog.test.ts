// The catalog table against the brief ("The catalog" and "Tools"): the
// skeleton's rows and level counts, every level visibly stronger, and the tool
// numbers following the surface arithmetic.

import { describe, expect, it } from 'vitest';
import { CATALOG, catalogIndex, levelCount } from '../../src/content/catalog.ts';
import { STAT_LOWER_BETTER } from '../../src/content/stats.ts';
import { TOOL_BRUSH, TOOL_FAN, TOOL_RIDE, TOOL_SCRAPER, TOOL_TWEEZERS, TOOL_VAC } from '../../src/content/tools.ts';
import { DEG } from '../../src/sim/dmath.ts';
import { DENSITY } from '../../src/sim/geom.ts';
import { deriveStats, freshDerived, rawRate, workRate } from '../../src/sim/index.ts';
import { PLAN } from '../../tools/balance/design.ts';

/** The brief's starting skeleton: rows and their levels (planned rows included). */
const SKELETON: Record<string, number> = {
  // Hands
  'tweezers.speed': 6, 'tweezers.snap': 4, 'tweezers.multi': 3,
  'brush.unlock': 1, 'brush.radius': 6, 'brush.rate': 5,
  'scraper.unlock': 1, 'scraper.width': 6, 'scraper.push': 4,
  'vac.unlock': 1, 'vac.range': 5, 'vac.cone': 4, 'vac.suction': 6,
  'ride.unlock': 1, 'ride.deck': 3, 'ride.speed': 3, // re-counted round a faster start (D109), then into bigger steps (D159)
  'fan.unlock': 1, 'fan.length': 2, 'fan.width': 2, 'fan.cooldown': 2, // re-counted to fit 3,000 to 8,000 a second (D150, D161), then into steps of about a sixth (D166)
  'fork.unlock': 1, 'fork.range': 3, 'fork.needle': 1, 'fork.readout': 1,
  // Carry
  'carry.apron': 5, 'carry.tub': 5, 'carry.hopper': 5, 'carry.funnel': 5, 'carry.instant': 1,
  'carry.hookup': 1, 'carry.hookupRange': 5, 'carry.rideHopper': 6, 'carry.intake': 4,
  // Legs
  'legs.walk': 5, 'legs.skates': 4, 'legs.permits': 8, 'legs.tubePass': 1, 'legs.pager': 1, 'legs.zipline': 1,
  // Crew
  'crew.ants': 1, 'crew.colonies': 7, 'crew.antRate': 6, 'crew.antRange': 5,
  'crew.bots': 1, 'crew.fleet': 5, 'crew.botWidth': 3, 'crew.botSpeed': 3, 'crew.planner': 1, // fewer, bigger levels (D159, D161); speed in four (D166), then three (LG-7: the fourth's payback was 3 to 6 times its half hour's)
  'crew.posts': 1, 'crew.postCount': 4, 'crew.postRadius': 5, 'crew.postPull': 4, // posts two at a time (D161), pull in four (D166)
  'crew.flies': 1, 'crew.swarm': 6, 'crew.flag': 1, // the brief's six, all bought before the fan (D166)
  // Paperwork
  'paper.cert': 9, 'paper.raise': 13 /* five late raises, D159, D163 */, 'paper.seniority': 9 /* the late pay, D161, D163, D166 */, 'paper.tileBonus': 5, 'paper.zoneBonus': 3, 'paper.tips': 4, 'paper.premium': 5,
};

describe('the catalog table', () => {
  it('holds the brief\'s skeleton: about 240 purchases in five branches', () => {
    for (const [id, n] of Object.entries(SKELETON)) {
      const i = catalogIndex(id);
      expect(i, id).toBeGreaterThanOrEqual(0);
      expect(levelCount(CATALOG[i]), id).toBe(n);
    }
    expect(CATALOG.map((c) => c.id).sort()).toEqual(Object.keys(SKELETON).sort());
    const levels = CATALOG.reduce((n, c) => n + levelCount(c), 0);
    expect(levels).toBeGreaterThanOrEqual(220);
    expect(levels).toBeLessThanOrEqual(260);
    expect(new Set(CATALOG.map((c) => c.branch))).toEqual(new Set(['hands', 'carry', 'legs', 'crew', 'paperwork']));
  });

  it('gives every row a price for every level, and a value for every level of a stat', () => {
    for (const c of CATALOG) {
      const n = levelCount(c);
      expect(c.price.length, c.id).toBe(n);
      for (const p of c.price) expect(p > 0 && Number.isFinite(p), `${c.id} price ${p}`).toBe(true);
      if (c.stat) expect(c.values?.length, c.id).toBe(n);
      if (c.kind === 'cert') expect(c.zones, c.id).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10]);
      for (const [req, lv] of c.requires ?? []) {
        const r = catalogIndex(req);
        expect(r, `${c.id} requires ${req}`).toBeGreaterThanOrEqual(0);
        expect(lv, `${c.id} requires ${req} ${lv}`).toBeLessThanOrEqual(levelCount(CATALOG[r]));
      }
      for (const [from, [req, lv]] of c.needsFrom ?? []) {
        const r = catalogIndex(req);
        expect(from > 1 && from <= n, `${c.id} from level ${from}`).toBe(true);
        expect(r, `${c.id} ${from} needs ${req}`).toBeGreaterThanOrEqual(0);
        expect(lv, `${c.id} ${from} needs ${req} ${lv}`).toBeLessThanOrEqual(levelCount(CATALOG[r]));
      }
    }
  });

  it('ties a row to the progress only at a share its card prints exactly (LG-7)', () => {
    const tied = CATALOG.filter((c) => c.opensAt !== undefined);
    expect(tied.length).toBeGreaterThan(0);
    for (const c of tied) {
      const p = c.opensAt! * 100;
      expect(p > 0 && p < 100, c.id).toBe(true);
      // "Arrives when 16% of the donut is clear": whole percents from 10%, tenths below (fmtShare)
      const printed = p >= 10 ? Math.round(p) : Math.round(p * 10) / 10;
      expect(Math.abs(p - printed), `${c.id} at ${p}%`).toBeLessThan(1e-9);
    }
  });

  it('makes every built level change what the player sees by at least 10%, or add something new', () => {
    // judge each level at the moment the plan buys it, with everything planned before it owned
    const order: { id: string; level: number; t: number }[] = [];
    for (const row of PLAN) row.t.forEach((t, k) => order.push({ id: row.id, level: k + 1, t }));
    order.sort((a, b) => a.t - b.t);
    const levels = new Uint8Array(CATALOG.length);
    const before = freshDerived();
    const after = freshDerived();
    const weak: string[] = [];
    for (const o of order) {
      const i = catalogIndex(o.id);
      const item = CATALOG[i];
      if (item.planned || !item.stat) {
        levels[i] = o.level;
        continue;
      }
      deriveStats(levels, before);
      levels[i] = o.level;
      deriveStats(levels, after);
      const a = before[item.stat];
      const b = after[item.stat];
      // a cooldown is better lower: its number has to fall by a tenth
      const gain = STAT_LOWER_BETTER[item.stat] === true ? a - b : b - a;
      const change = a === 0 ? (b > 0 ? Infinity : 0) : gain / Math.abs(a);
      if (!(change >= 0.1 - 1e-9)) weak.push(`${o.id} ${o.level}: ${a} -> ${b}`);
    }
    expect(weak).toEqual([]);
    // and nothing in the plan is missing
    for (const c of CATALOG) if (!c.planned) expect(PLAN.some((r) => r.id === c.id && r.t.length === levelCount(c)), c.id).toBe(true);
  });

  it('follows the surface arithmetic and the tool table\'s raw rates', () => {
    const owned = (ids: string[], full: boolean): ReturnType<typeof freshDerived> => {
      const lv = new Uint8Array(CATALOG.length);
      for (const id of ids) lv[catalogIndex(id)] = full ? levelCount(CATALOG[catalogIndex(id)]) : 1;
      const d = freshDerived();
      deriveStats(lv, d);
      return d;
    };
    expect(DENSITY).toBeGreaterThan(130);
    expect(DENSITY).toBeLessThan(138);
    const within = (x: number, lo: number, hi: number): boolean => x >= lo * 0.8 && x <= hi * 1.2;
    // tweezers 3 to 25 a second, new to fully upgraded
    const t0 = rawRate(TOOL_TWEEZERS, owned([], false));
    const t1 = rawRate(TOOL_TWEEZERS, owned(['tweezers.speed', 'tweezers.snap', 'tweezers.multi'], true));
    expect(within(t0, 3, 3), `tweezers new ${t0}`).toBe(true);
    expect(within(t1, 25, 25), `tweezers full ${t1}`).toBe(true);
    // brush: a disc of 0.2 m about once a second to start; the disc's area x strokes x density, 17 to 100
    const b0 = owned(['brush.unlock'], false);
    const b1 = owned(['brush.unlock', 'brush.radius', 'brush.rate'], true);
    expect(b0.brushRadius).toBe(0.2);
    expect(b0.brushRate).toBe(1);
    const disc = (d: typeof b0): number => d.brushRate * Math.PI * d.brushRadius * d.brushRadius * DENSITY;
    expect(within(disc(b0), 17, 17), `brush new ${disc(b0)}`).toBe(true);
    expect(within(disc(b1), 100, 100), `brush full ${disc(b1)}`).toBe(true);
    expect(rawRate(TOOL_BRUSH, b0)).toBeLessThan(disc(b0)); // strokes overlap a little
    // scraper: width x push speed x density, 150 to 500; a loaded blade walks at about a quarter
    const s0 = owned(['scraper.unlock'], false);
    const s1 = owned(['scraper.unlock', 'scraper.width', 'scraper.push'], true);
    expect(s0.bladeWidth).toBe(0.9);
    expect(s0.pushSpeed / s0.walkSpeed).toBeCloseTo(0.25, 6);
    expect(rawRate(TOOL_SCRAPER, s0)).toBeCloseTo(s0.bladeWidth * s0.pushSpeed * DENSITY, 9);
    expect(within(rawRate(TOOL_SCRAPER, s0), 150, 150)).toBe(true);
    expect(within(rawRate(TOOL_SCRAPER, s1), 500, 500)).toBe(true);
    expect(s1.pushSpeed).toBeGreaterThan(s0.pushSpeed);
    // crumb vac: its suction, 650 (the brief's 500 is raised so that it opens about 1.5 times
    // ahead of a fully upgraded scraper, D106) to 1,500; swept at walking pace the cone (as
    // wide as it is at the far end) passes over more than that, so suction is the limit
    const v0 = owned(['vac.unlock'], false);
    const v1 = owned(['vac.unlock', 'vac.range', 'vac.cone', 'vac.suction'], true);
    expect(rawRate(TOOL_VAC, v0)).toBe(v0.vacSuction);
    expect(within(rawRate(TOOL_VAC, v0), 650, 650), `vac new ${rawRate(TOOL_VAC, v0)}`).toBe(true);
    expect(within(rawRate(TOOL_VAC, v1), 1500, 1500), `vac full ${rawRate(TOOL_VAC, v1)}`).toBe(true);
    const swept = (d: typeof v0): number => 2 * d.vacRange * Math.sin(d.vacCone * DEG) * d.walkSpeed * DENSITY;
    expect(swept(v0)).toBeGreaterThan(v0.vacSuction);
    expect(swept(v1)).toBeGreaterThan(v1.vacSuction);
    // the Glazier: width x speed x density. The brief starts it at a deck about 2.5 m wide at
    // 4.5 m/s, 1,500 to 4,000; that is no faster than a full vac (1,500), so it starts at 3.3 m
    // and 5.6 m/s, about 2,500 (D109), and ends near the brief's 4,000, about three times a full
    // vac: its levels are a tenth each, and the fan beside it makes the rest of the jump (D187)
    const r0 = owned(['ride.unlock'], false);
    const r1 = owned(['ride.unlock', 'ride.deck', 'ride.speed'], true);
    expect(r0.deckWidth).toBe(3.3);
    expect(r0.rideSpeed).toBe(5.6);
    expect(rawRate(TOOL_RIDE, r0)).toBeCloseTo(r0.deckWidth * r0.rideSpeed * DENSITY, 9);
    expect(within(rawRate(TOOL_RIDE, r0), 2500, 2500), `ride new ${rawRate(TOOL_RIDE, r0)}`).toBe(true);
    expect(within(rawRate(TOOL_RIDE, r1), 4000, 4000), `ride full ${rawRate(TOOL_RIDE, r1)}`).toBe(true);
    // the fan: a gust's swath, length x width x density, once a cooldown; the brief's 3,000 to 8,000
    // averaged over the cooldown, and fully upgraded no more than "about" 8,000 (D150, D163)
    const f0 = owned(['fan.unlock'], false);
    const f1 = owned(['fan.unlock', 'fan.length', 'fan.width', 'fan.cooldown'], true);
    expect(rawRate(TOOL_FAN, f0)).toBeCloseTo((f0.gustLength * f0.gustWidth * DENSITY) / f0.fanCooldown, 9);
    expect(within(rawRate(TOOL_FAN, f0), 3000, 3000), `fan new ${rawRate(TOOL_FAN, f0)}`).toBe(true);
    expect(within(rawRate(TOOL_FAN, f1), 8000, 8000), `fan full ${rawRate(TOOL_FAN, f1)}`).toBe(true);
    expect(rawRate(TOOL_FAN, f1), 'fan full').toBeLessThanOrEqual(8000 * 1.05);
    expect(rawRate(TOOL_RIDE, r1) / rawRate(TOOL_VAC, v1)).toBeGreaterThan(2.8);
    expect(rawRate(TOOL_RIDE, r1) / rawRate(TOOL_VAC, v1)).toBeLessThan(4.8);
  });

  it('opens each new tool about 1.5 times ahead of the tool in use when it arrives', () => {
    // the stats of the plan's purchases before (or up to) a minute (tools/balance/design.ts)
    const at = (mins: number, upTo: boolean): ReturnType<typeof freshDerived> => {
      const lv = new Uint8Array(CATALOG.length);
      for (const row of PLAN) lv[catalogIndex(row.id)] = row.t.filter((t) => (upTo ? t <= mins : t < mins)).length;
      const d = freshDerived();
      deriveStats(lv, d);
      return d;
    };
    const steps: [number, number, string][] = [
      [TOOL_TWEEZERS, TOOL_BRUSH, 'brush.unlock'],
      [TOOL_BRUSH, TOOL_SCRAPER, 'scraper.unlock'],
      [TOOL_SCRAPER, TOOL_VAC, 'vac.unlock'],
      [TOOL_VAC, TOOL_RIDE, 'ride.unlock'],
    ];
    for (const [old, tool, id] of steps) {
      const t = PLAN.find((r) => r.id === id)!.t[0];
      // compared at the width each really clears (lane tools lose their overlap)
      const ratio = workRate(tool, at(t, true)) / workRate(old, at(t, false));
      expect(ratio, `${id} at ${t} min: ${ratio.toFixed(2)} times the tool in use`).toBeGreaterThanOrEqual(1.35);
    }
  });
});
