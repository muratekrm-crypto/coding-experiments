// What the interface says about Gold Stars and house rules (ui/perkdata.ts),
// checked against the rules and the tables: every rule written in both
// languages with its numbers taken from its row, the groups the board shows,
// what each button says and when it works, and where the stars came from.

import { afterEach, describe, expect, it } from 'vitest';
import { PERKS } from '../../src/content/perks.ts';
import { STAT_DEFAULTS, STAT_UNITS, type StatKey } from '../../src/content/stats.ts';
import { EN } from '../../src/content/strings/en.ts';
import { TR } from '../../src/content/strings/tr.ts';
import { perkKey, setLocale, type Locale } from '../../src/i18n/index.ts';
import { R_MAJOR } from '../../src/sim/geom.ts';
import { applyCommand, starsFree } from '../../src/sim/index.ts';
import { perkBoard, perkKeyOf, perkRule, perkRuleParams, perkView, starLines } from '../../src/ui/perkdata.ts';
import { fmtStat } from '../../src/ui/values.ts';
import { newSim, own } from './helpers.ts';

afterEach(() => setLocale('en'));

const P = (id: string): number => {
  const i = PERKS.findIndex((p) => p.id === id);
  if (i < 0) throw new Error('no perk ' + id);
  return i;
};

const LIVE = PERKS.map((_, i) => i).filter((i) => !PERKS[i].planned);

describe('house rules text', () => {
  it('writes every rule that is not planned in both languages, every placeholder filled', () => {
    const sim = newSim();
    for (const loc of ['en', 'tr'] as Locale[]) {
      setLocale(loc);
      for (const i of LIVE) {
        const v = perkView(sim, i);
        for (const text of [v.name, v.rule, v.flavour, v.button]) {
          expect(text.length, `${loc} ${PERKS[i].id}`).toBeGreaterThan(2);
          expect(text, `${loc} ${PERKS[i].id}`).not.toMatch(/[{}]/);
        }
      }
    }
  });

  it('takes the numbers in a rule from the perk row, so retuning the table changes the text', () => {
    setLocale('en');
    expect(perkRule(P('earlySweep'))).toContain('6% left instead of 3%');
    expect(perkRule(P('nightShift'))).toContain('60 min while you are away, instead of 30 min');
    expect(perkRule(P('glintRange'))).toContain('from 30 m away instead of 4 m');
    expect(perkRule(P('sweepSpread'))).toContain('10% or less');
    expect(perkRule(P('chainSweep'))).toContain('10% or less');
    expect(perkRule(P('candyJump'))).toContain('up to 3 cells');
    expect(perkRule(P('wideChute'))).toContain('2 times as far away');
    expect(perkRule(P('glazeSkate'))).toContain('1.5 times as fast');
    expect(perkRule(P('luckyMug'))).toContain('2 times as often');
    setLocale('tr');
    expect(perkRule(P('earlySweep'))).toContain('%3 yerine %6');
    expect(perkRule(P('nightShift'))).toContain('30 dk yerine 60 dk');
    expect(perkRule(P('glazeSkate'))).toContain('1,5 katı');
    // the parameters are the row's value and the usual one, printed with the stat's unit
    for (const i of LIVE) {
      const sets = PERKS[i].sets;
      if (!sets) continue;
      const stat = Object.keys(sets)[0] as StatKey;
      const p = perkRuleParams(i);
      expect(p.to, PERKS[i].id).toBe(fmtStat(stat, sets[stat]!));
      expect(p.from, PERKS[i].id).toBe(fmtStat(stat, STAT_DEFAULTS[stat]));
    }
  });

  it('uses only the placeholders a rule can fill, each fitting the unit of the stat its row sets', () => {
    for (const table of [EN, TR] as Record<string, string>[]) {
      for (const i of LIVE) {
        const text = table[perkKey(i, 'rule')];
        const used = [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
        if (used.length === 0) continue;
        const sets = PERKS[i].sets;
        expect(sets, PERKS[i].id).toBeDefined();
        const stat = Object.keys(sets!)[0] as StatKey;
        const unit = STAT_UNITS[stat];
        for (const name of used) {
          expect(['to', 'from', 'x', 'n'], `${PERKS[i].id} {${name}}`).toContain(name);
          // a multiplier is written as a bare number ("2 times"), a count as a whole number
          if (name === 'x') expect(unit, `${PERKS[i].id} {x}`).toBe('mult');
          if (name === 'n') expect(unit, `${PERKS[i].id} {n}`).toBe('count');
          if (name === 'to' || name === 'from') expect(['mult', 'count'], `${PERKS[i].id} {${name}}`).not.toContain(unit);
        }
      }
    }
  });
});

describe('the house rules board', () => {
  it('shows what is in force, then what is on offer, then what is still to come, each in the table order', () => {
    const sim = newSim();
    sim.s.starsBy[0] = 30;
    expect(applyCommand(sim, { t: 'perk', id: 'luckyMug', on: true })).toBe(true);
    expect(applyCommand(sim, { t: 'perk', id: 'colourChain', on: true })).toBe(true);
    const board = perkBoard(sim);
    expect(board.map((v) => v.idx).sort((a, b) => a - b)).toEqual(LIVE);
    const groups = board.map((v) => v.group);
    expect(groups.slice(0, 2)).toEqual(['held', 'held']);
    expect(board.slice(0, 2).map((v) => PERKS[v.idx].id)).toEqual(['colourChain', 'luckyMug']);
    const order = { held: 0, open: 1, locked: 2 } as const;
    for (let k = 1; k < board.length; k++) {
      const a = board[k - 1];
      const b = board[k];
      expect(order[a.group] < order[b.group] || (a.group === b.group && a.idx < b.idx), `${PERKS[a.idx].id} before ${PERKS[b.idx].id}`).toBe(true);
    }
  });

  it('says on each button what pressing it would do, or why it would not work', () => {
    const sim = newSim();
    setLocale('en');
    // no stars: on offer but short; a rule whose system is not there says what it comes with
    expect(perkView(sim, P('swapAnytime'))).toMatchObject({ group: 'open', ok: false, button: 'Not enough Gold Stars', on: true });
    expect(perkView(sim, P('nightShift'))).toMatchObject({ group: 'locked', ok: false, button: 'Comes with Ant Colony' });
    expect(perkView(sim, P('candyJump'))).toMatchObject({ group: 'locked', ok: false, button: 'Comes with Confetti Row' });
    expect(perkView(sim, P('forkCandy')).button).toBe('Comes with Dowsing Fork');
    setLocale('tr');
    expect(perkView(sim, P('nightShift')).button).toBe('Karınca Kolonisi ile gelir');
    setLocale('en');
    // with the ants bought the night shift is on offer
    own(sim, { 'crew.ants': 1 });
    expect(perkView(sim, P('nightShift')).group).toBe('open');
    // stars enough for one: Take; once taken, Put back, and the stars are spent
    const price = PERKS[P('thirdHand')].price;
    sim.s.starsBy[2] = price;
    expect(perkView(sim, P('thirdHand'))).toMatchObject({ ok: true, button: 'Take', on: true });
    expect(applyCommand(sim, { t: 'perk', id: 'thirdHand', on: true })).toBe(true);
    expect(starsFree(sim.s)).toBe(0);
    expect(perkView(sim, P('thirdHand'))).toMatchObject({ group: 'held', ok: true, button: 'Put back', on: false });
    // away from the Pass nothing can be taken or put back
    sim.s.p.u = 20 / R_MAJOR;
    expect(perkView(sim, P('thirdHand'))).toMatchObject({ group: 'held', ok: false, button: 'At the Pass only' });
    sim.s.p.u = 0;
    // putting it back gives every star back
    expect(applyCommand(sim, { t: 'perk', id: 'thirdHand', on: false })).toBe(true);
    expect(starsFree(sim.s)).toBe(price);
    expect(perkView(sim, P('thirdHand')).button).toBe('Take');
  });

  it('counts the stars free to spend and where every star earned came from', () => {
    const sim = newSim();
    setLocale('en');
    expect(starLines(sim)).toEqual({ free: '0 to spend', earned: 'No Gold Stars yet. Milestones on the counter, finished zones, order tickets and finds pay them.' });
    sim.s.starsBy.set([3, 4, 2, 1]);
    expect(starLines(sim)).toEqual({ free: '10 to spend', earned: '10 earned: 3 from milestones, 4 from zones, 2 from tickets, 1 from finds' });
    expect(applyCommand(sim, { t: 'perk', id: 'luckyMug', on: true })).toBe(true);
    const left = 10 - PERKS[P('luckyMug')].price;
    expect(starLines(sim).free).toBe(`${left} to spend`);
    setLocale('tr');
    expect(starLines(sim)).toEqual({ free: `Harcanacak ${left}`, earned: 'Kazanılan 10: kilometre taşlarından 3, bölgelerden 4, fişlerden 2, buluntulardan 1' });
  });

  it('changes its drawing key when a star is earned or a rule taken, and only then', () => {
    const sim = newSim();
    const k0 = perkKeyOf(sim);
    expect(perkKeyOf(sim)).toBe(k0);
    sim.s.starsBy[1] = PERKS[P('luckyMug')].price;
    const k1 = perkKeyOf(sim);
    expect(k1).not.toBe(k0);
    expect(applyCommand(sim, { t: 'perk', id: 'luckyMug', on: true })).toBe(true);
    expect(perkKeyOf(sim)).not.toBe(k1);
  });
});
