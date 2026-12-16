// The board of commendations at the Pass (src/ui/plaquedata.ts): every plaque
// in the table's order, the badges apart; how each is earned, shown whatever
// its state; its line once it is up, with when it went up or that it came from
// an earlier shift; how many are done of one that asks for all of a table; and,
// on a No Crew shift, the crew plaques that cannot come.

import { afterEach, describe, expect, it } from 'vitest';
import { ACHIEVEMENTS } from '../../src/content/achievements.ts';
import { CATALOG, catalogIndex } from '../../src/content/catalog.ts';
import { achKey, setLocale, t } from '../../src/i18n/index.ts';
import { ACH_KEPT, MODE_NO_CREW, MODE_SECONDS, TICKET_DONE, TICK_HZ } from '../../src/sim/index.ts';
import { plaqueKeyOf, plaqueState, plaqueView } from '../../src/ui/plaquedata.ts';
import { newSim } from './helpers.ts';

afterEach(() => setLocale('en'));

const A = (id: string): number => {
  const i = ACHIEVEMENTS.findIndex((a) => a.id === id);
  if (i < 0) throw new Error('no achievement ' + id);
  return i;
};

/** The plaques whose condition names a crew row of the catalog. */
const CREW = ACHIEVEMENTS.flatMap((a, i) => (a.when.kind === 'item' && CATALOG[catalogIndex(a.when.item)].branch === 'crew' ? [i] : []));

describe('the board of commendations', () => {
  it('lists every plaque in the table order, the badges apart, all still to come on a fresh shift', () => {
    const v = plaqueView(newSim());
    const plaques = ACHIEVEMENTS.flatMap((a, i) => (a.badge ? [] : [i]));
    const badges = ACHIEVEMENTS.flatMap((a, i) => (a.badge ? [i] : []));
    expect(v.plaques.map((p) => p.index)).toEqual(plaques);
    expect(v.badges.map((p) => p.index)).toEqual(badges);
    expect(badges.length).toBe(2);
    expect([v.held, v.total]).toEqual([0, plaques.length]);
    expect(v.count).toBe(`0 of ${plaques.length} on the board`);
    for (const p of [...v.plaques, ...v.badges]) {
      expect(p.state, ACHIEVEMENTS[p.index].id).toBe('open');
      expect(p.badge).toBe(ACHIEVEMENTS[p.index].badge === true);
      // how it is earned is there from the start; the joke waits until it is up
      expect(p.name).toBe(t(achKey(p.index, 'name')));
      expect(p.how).toBe(t(achKey(p.index, 'how')));
      expect(p.line).toBe(null);
      const w = ACHIEVEMENTS[p.index].when;
      expect(p.note, ACHIEVEMENTS[p.index].id).toBe(w.kind === 'zones' || w.kind === 'finds' || w.kind === 'tickets' ? `Not yet: 0 of ${w.n}` : 'Not yet');
    }
  });

  it('shows a plaque earned on this shift with its line and when it went up on the shift clock', () => {
    const sim = newSim();
    const i = A('firstPour');
    // earned on the tick one hour, two minutes and three seconds in (stored as the tick plus one)
    sim.s.ach[i] = (3600 + 120 + 3) * TICK_HZ + 1;
    const v = plaqueView(sim);
    const p = v.plaques.find((x) => x.index === i)!;
    expect(p.state).toBe('earned');
    expect(p.line).toBe(t(achKey(i, 'line')));
    expect(p.note).toBe('Earned 1:02:03 into the shift');
    expect([v.held, v.count]).toEqual([1, `1 of ${v.total} on the board`]);
    // the first tick of a shift reads as nought
    sim.s.ach[i] = 1;
    expect(plaqueView(sim).plaques.find((x) => x.index === i)!.note).toBe('Earned 0:00 into the shift');
  });

  it('shows one brought along from an earlier shift as up, and says so', () => {
    const sim = newSim(undefined, MODE_SECONDS);
    const i = A('theHair');
    sim.s.ach[i] = ACH_KEPT;
    const p = plaqueView(sim).plaques.find((x) => x.index === i)!;
    expect(p.state).toBe('kept');
    expect(p.line).toBe(t(achKey(i, 'line')));
    expect(p.note).toBe('Earned on an earlier shift');
    expect(plaqueView(sim).held).toBe(1);
  });

  it('on a No Crew shift says the crew plaques cannot come, unless they were already up', () => {
    expect(CREW.map((i) => ACHIEVEMENTS[i].id).sort()).toEqual(['ants', 'bots', 'flies', 'posts']);
    const sim = newSim(undefined, MODE_NO_CREW);
    sim.s.ach[CREW[0]] = ACH_KEPT;
    const v = plaqueView(sim);
    for (const p of v.plaques) {
      const want = p.index === CREW[0] ? 'kept' : CREW.includes(p.index) ? 'closed' : 'open';
      expect(p.state, ACHIEVEMENTS[p.index].id).toBe(want);
      expect(plaqueState(sim, p.index)).toBe(want);
      if (want === 'closed') expect(p.note).toBe('No crew on this shift');
    }
    // the badges are open on any shift that follows another
    for (const p of v.badges) expect(p.state).toBe('open');
  });

  it('says how many are done of a plaque that asks for all of a table, while it is still to come', () => {
    const sim = newSim();
    for (let k = 0; k < 33; k++) sim.s.ticketState[k] = TICKET_DONE;
    const note = (id: string): string => plaqueView(sim).plaques.find((x) => x.index === A(id))!.note;
    expect(note('allOrders')).toBe('Not yet: 33 of 40');
    sim.s.ach[A('firstOrder')] = 61;
    expect(note('firstOrder')).toBe('Earned 0:01 into the shift');
    sim.s.zoneRem[1] = 0;
    expect(note('allZones')).toBe('Not yet: 1 of 10');
    expect(note('firstPluck')).toBe('Not yet');
    setLocale('tr');
    expect(note('allOrders')).toBe('Henüz değil: 40 içinden 33');
  });

  it('is drawn again when a plaque goes up, a table it counts moves on, or the kind of shift changes, and not otherwise', () => {
    const sim = newSim();
    const k0 = plaqueKeyOf(sim);
    sim.s.money += 1000;
    sim.s.tick += 60;
    expect(plaqueKeyOf(sim)).toBe(k0);
    sim.s.ach[A('firstPluck')] = 61;
    const k1 = plaqueKeyOf(sim);
    expect(k1).not.toBe(k0);
    sim.s.ticketState[0] = TICKET_DONE;
    const k2 = plaqueKeyOf(sim);
    expect(k2).not.toBe(k1);
    sim.s.mode = MODE_NO_CREW;
    expect(plaqueKeyOf(sim)).not.toBe(k2);
  });

  it('speaks Turkish', () => {
    setLocale('tr');
    const sim = newSim();
    sim.s.ach[A('bell')] = 2 * TICK_HZ + 1;
    const v = plaqueView(sim);
    expect(v.count).toBe(`${v.total} plaketten 1 tanesi panoda`);
    expect(v.plaques.find((x) => x.index === A('bell'))!.note).toBe('Vardiyanın 0:02 anında kazanıldı');
    expect(v.plaques.find((x) => x.index === A('firstPluck'))!.note).toBe('Henüz değil');
    expect(v.plaques.find((x) => x.index === A('theHair'))!.name).toBe('Samanlıkta İğne');
  });
});
