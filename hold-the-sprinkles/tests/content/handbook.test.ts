// The Employee Handbook's table (content/handbook.ts): a few lines a page in
// both languages, every condition naming something real, and every control on
// the controls page.

import { describe, expect, it } from 'vitest';
import { CATALOG } from '../../src/content/catalog.ts';
import { CONTROL_ROWS, CONTROLS_UNLISTED, HANDBOOK } from '../../src/content/handbook.ts';
import { MOMENTS } from '../../src/content/moments.ts';
import { STAT_DEFAULTS } from '../../src/content/stats.ts';
import { EN } from '../../src/content/strings/en.ts';
import { TR } from '../../src/content/strings/tr.ts';
import { WORLD_GEN, ZONES } from '../../src/content/zones.ts';
import { hbControlKey, hbLineKey, hbTitleKey } from '../../src/i18n/index.ts';
import { ACTIONS } from '../../src/platform/input.ts';

describe('the Employee Handbook table', () => {
  it('has a page for every system so far, each issued by something real, in a few short lines in both languages', () => {
    const ids = HANDBOOK.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    // a controls page from the start is the part of the handbook that is core
    expect(HANDBOOK[0]).toMatchObject({ id: 'controls', opens: [{ always: true }] });
    for (const id of ['brush', 'scraper', 'vac', 'glazier', 'fork', 'inlets', 'hookup', 'tubes', 'pager', 'zipline', 'ants', 'bots', 'posts', 'away', 'tiles', 'zones', 'tickets', 'stars', 'finds', 'candy', 'map', 'clock', 'locker']) {
      expect(ids, id).toContain(id);
    }
    // management speaks through the tickets, the handbook and the employment contract, which is
    // stapled in from the start (docs/SPEC.md, "Fiction and tone")
    expect(HANDBOOK.find((p) => p.id === 'contract')).toMatchObject({ opens: [{ always: true }], rule: true });
    for (const p of HANDBOOK) {
      expect(p.opens.length, p.id).toBeGreaterThan(0);
      expect(p.lines, p.id).toBeGreaterThanOrEqual(1);
      expect(p.lines, p.id).toBeLessThanOrEqual(5);
      for (const o of p.opens) {
        if ('stat' in o) expect(Object.keys(STAT_DEFAULTS), p.id).toContain(o.stat);
        if ('cert' in o) expect(o.cert >= 2 && o.cert <= ZONES.length, p.id).toBe(true);
        if ('moment' in o) expect(MOMENTS.map((m) => m.id), p.id).toContain(o.moment);
      }
      const i = HANDBOOK.indexOf(p);
      for (const table of [EN, TR] as Record<string, string>[]) {
        expect(table[hbTitleKey(i)].length, p.id).toBeLessThanOrEqual(22);
        for (let l = 1; l <= p.lines; l++) expect(table[hbLineKey(i, l)].length, `${p.id} line ${l}`).toBeLessThanOrEqual(180);
        // and no line past the last one the table counts
        expect(table[`hb.${p.id}.l${p.lines + 1}`], p.id).toBeUndefined();
      }
    }
    // the candy page comes with the zone the candy starts in
    expect(HANDBOOK.find((p) => p.id === 'candy')!.opens).toEqual([{ cert: WORLD_GEN.candyFirstZone }]);
  });

  it('has a page for every unlock that is built and every small moment, so a system built later cannot come without one', () => {
    const named = (pred: (o: (typeof HANDBOOK)[number]['opens'][number]) => boolean): boolean => HANDBOOK.some((p) => p.opens.some(pred));
    for (const row of CATALOG) {
      if (row.kind !== 'unlock' || row.planned) continue;
      expect(named((o) => 'stat' in o && o.stat === row.stat), `${row.id} (${row.stat})`).toBe(true);
    }
    for (const m of MOMENTS) {
      if (m.planned) continue;
      expect(named((o) => 'moment' in o && o.moment === m.id), m.id).toBe(true);
    }
  });

  it('puts every control on the controls page once, but the one that does nothing yet', () => {
    const listed = CONTROL_ROWS.flatMap((r) => r.actions);
    expect(new Set(listed).size).toBe(listed.length);
    for (const a of listed) expect(ACTIONS as readonly string[], a).toContain(a);
    for (const a of ACTIONS) expect(listed.includes(a) !== CONTROLS_UNLISTED.includes(a), a).toBe(true);
    expect(CONTROLS_UNLISTED).toEqual(['perf']);
    for (let i = 0; i < CONTROL_ROWS.length; i++) {
      for (const table of [EN, TR] as Record<string, string>[]) expect(table[hbControlKey(i)].length, CONTROL_ROWS[i].id).toBeLessThanOrEqual(30);
    }
  });
});
