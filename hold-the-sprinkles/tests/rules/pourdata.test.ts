// The line that says an inlet's intake is taking all it can (docs/SPEC.md, "The core loop and the friction chain":
// "the heads-up display says so when one is saturated"; LOOP-019; src/ui/pourdata.ts): it is up through a pour that
// takes a while, from its first tick to its last, as long as a bigger intake or a wider funnel is for sale, and at no
// other time; and the pour it speaks of really is as long as it says.

import { describe, expect, it } from 'vitest';
import { CATALOG, catalogIndex, levelCount } from '../../src/content/catalog.ts';
import { EN } from '../../src/content/strings/en.ts';
import { TR } from '../../src/content/strings/tr.ts';
import { BTN_POUR, type Sim } from '../../src/sim/index.ts';
import { pourSpeed } from '../../src/sim/inlets.ts';
import { POUR_HELD_SECS, intakeHolds } from '../../src/ui/pourdata.ts';
import { newSim, own, run } from './helpers.ts';

/** At the Pass's chute with `n` sprinkles in the pouch. */
function atChute(levels: Record<string, number>, n: number): Sim {
  const sim = newSim();
  own(sim, levels);
  const s = sim.s;
  const c = s.inlets[0];
  s.p.u = c.u;
  s.p.v = c.v + 0.012;
  s.pouchN = n;
  s.pouchMc = n * 100;
  return sim;
}

/** Pour the pouch out: at each tick with the pour under way, whether the line is up. */
function pour(sim: Sim): boolean[] {
  const seen: boolean[] = [];
  for (let i = 0; i < 3600 && sim.s.pouchN > 0; i++) {
    run(sim, 1, { buttons: BTN_POUR });
    if (sim.s.pourInlet >= 0) seen.push(intakeHolds(sim));
  }
  expect(sim.s.pouchN).toBe(0);
  return seen;
}

const FUNNEL = levelCount(CATALOG[catalogIndex('carry.funnel')]);
const INTAKE = levelCount(CATALOG[catalogIndex('carry.intake')]);

describe('the inlet is taking all it can (LOOP-019)', () => {
  it('is up from the first tick of a long pour to its last, and gone with it', () => {
    const sim = atChute({ 'carry.apron': 2 }, 70);
    expect(intakeHolds(sim), 'nothing pours yet').toBe(false);
    const seen = pour(sim);
    expect(seen.length / 60).toBeGreaterThanOrEqual(POUR_HELD_SECS);
    expect(new Set(seen)).toEqual(new Set([true]));
    expect(intakeHolds(sim), 'the pour is over').toBe(false);
  });

  it('is up exactly on the pours that take that long at the rate the inlet takes them', () => {
    for (const levels of [{ 'carry.apron': 1 }, { 'carry.apron': 1, 'carry.funnel': 2 }, { 'carry.apron': 1, 'carry.funnel': 3, 'carry.intake': 2 }] as Record<string, number>[]) {
      const least = Math.ceil(pourSpeed(atChute(levels, 1)) * POUR_HELD_SECS);
      for (const n of [least, least - 1]) {
        const seen = pour(atChute(levels, n));
        expect(new Set(seen), `${n} sprinkles, ${JSON.stringify(levels)}`).toEqual(new Set([n === least]));
      }
    }
  });

  it('is gone as soon as the pour stops, with the pouch still full', () => {
    const sim = atChute({ 'carry.apron': 2 }, 70);
    run(sim, 20, { buttons: BTN_POUR });
    expect(intakeHolds(sim)).toBe(true);
    run(sim, 1, { buttons: 0 });
    expect(sim.s.pouchN).toBeGreaterThan(0);
    expect(intakeHolds(sim)).toBe(false);
  });

  it('is never up with nothing left to buy against it, nor with instant deposit', () => {
    const up = (levels: Record<string, number>): boolean => {
      const sim = atChute(levels, 50_000);
      run(sim, 1, { buttons: BTN_POUR });
      return intakeHolds(sim);
    };
    const all = { 'carry.apron': 4, 'carry.funnel': FUNNEL, 'carry.intake': INTAKE };
    expect(up(all), 'both bought out').toBe(false);
    expect(up({ ...all, 'carry.intake': INTAKE - 1 }), 'an intake level left').toBe(true);
    expect(up({ ...all, 'carry.funnel': FUNNEL - 1 }), 'a funnel level left').toBe(true);
    expect(up({ ...all, 'carry.intake': 0, 'carry.instant': 1 }), 'instant deposit').toBe(false);
    // no level is on offer yet: before the bigger pouch the funnel is locked
    expect(up({}), 'nothing on offer').toBe(false);
  });

  it('says it in the words the game has for the inlet and the pour, in both languages', () => {
    expect(EN['hud.pouringSlow'].startsWith(EN['hud.pouring'])).toBe(true);
    expect(TR['hud.pouringSlow'].startsWith(TR['hud.pouring'])).toBe(true);
    expect(EN['hud.pouringSlow']).toContain('intake');
    expect(EN['cat.carry.intake.name'].toLowerCase()).toContain('intake');
    expect(TR['hud.pouringSlow'].toLocaleLowerCase('tr')).toContain('ağzı');
    expect(TR['cat.carry.intake.name'].toLocaleLowerCase('tr')).toContain('ağız');
  });
});
