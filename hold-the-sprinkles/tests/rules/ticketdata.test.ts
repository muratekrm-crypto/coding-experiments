// What the interface prints about order tickets (ui/ticketdata.ts), checked
// against the rules: the text of every ticket in both languages, the
// tutorial's one-line prompts and when they go, where the compass points for
// a ticket, and the words on the swap button.

import { afterEach, describe, expect, it } from 'vitest';
import { EN } from '../../src/content/strings/en.ts';
import { TR } from '../../src/content/strings/tr.ts';
import { TICKETS } from '../../src/content/tickets.ts';
import { fmtDuration, fmtInt, fmtMoney, setLocale, t, ticketNoteKey, ticketOrderKey, zoneNameKey } from '../../src/i18n/index.ts';
import { GU_SHIFT, TOTAL_SPRINKLES, surfDist, tileCenterU, tileCenterV } from '../../src/sim/geom.ts';
import { tileOriginCell } from '../../src/sim/removal.ts';
import {
  BTN_POUR,
  FIND_BURIED,
  FIND_OUT,
  MARK_NONE,
  MARK_SEEN,
  SRC_ANTS,
  TICKET_DONE,
  applyCommand,
  removeBits,
  step,
  ticketProgress,
  type RailTicket,
  type Sim,
} from '../../src/sim/index.ts';
import { findDist, findU, findV } from '../../src/sim/finds.ts';
import { filledTickets, progressText, swapState, ticketTarget, ticketText, tutorialPrompt } from '../../src/ui/ticketdata.ts';
import { aimAtNearest, newSim, run } from './helpers.ts';

afterEach(() => setLocale('en'));

const T = (id: string): number => {
  const k = TICKETS.findIndex((d) => d.id === id);
  if (k < 0) throw new Error('no ticket ' + id);
  return k;
};

/** Ticket `k` as if it had just printed: its counter starts from where the game stands. */
function fresh(sim: Sim, k: number, tip = 0): RailTicket {
  const rt: RailTicket = { k, at: sim.s.tick, tip, base: 0, got: 0 };
  rt.base = ticketProgress(sim, rt);
  return rt;
}

/** Pluck `n` sprinkles with the tweezers beside the Pass, pouring nothing. */
function pluck(sim: Sim, n: number): void {
  const want = sim.s.plucked + n;
  sim.d.pouchCap = Math.max(sim.d.pouchCap, sim.s.pouchN + n);
  for (let i = 0; i < 60 * 120 && sim.s.plucked < want; i++) {
    const inp = aimAtNearest(sim, i * 0.05);
    if (!inp) continue;
    inp.buttons &= ~BTN_POUR;
    step(sim, inp);
  }
  expect(sim.s.plucked).toBe(want);
}

/** The tutorial done (its tickets filled), nothing on the rail. */
function pastTutorial(sim: Sim): void {
  const s = sim.s;
  for (let k = 0; k < TICKETS.length; k++) if (TICKETS[k].tutorial) s.ticketState[k] = TICKET_DONE;
  s.deck = s.deck.filter((k) => !TICKETS[k].tutorial);
  s.rail = [];
  sim.watchStale = true;
}

/** Remove whole cells of zone 1 as the ants, farthest tiles first, until `n` have gone in all. */
function removeUntil(sim: Sim, n: number): void {
  const w = sim.world;
  const count = w.zoneTileCount[1];
  for (let i = count - 1; i >= 0 && TOTAL_SPRINKLES - sim.s.remaining < n; i--) {
    const c0 = tileOriginCell(w.tilesByZone[w.zoneTileOffset[1] + i]);
    for (let q = 0; q < 64; q++) {
      const cell = c0 + ((q >> 3) << GU_SHIFT) + (q & 7);
      if (sim.s.rem[cell] !== 0) removeBits(sim, cell, 0xffff, SRC_ANTS);
    }
  }
  expect(TOTAL_SPRINKLES - sim.s.remaining).toBeGreaterThanOrEqual(n);
}

describe('order ticket text', () => {
  it('prints every ticket in both languages: its table, the order with its count, the zone, the note, a tip or none', () => {
    const sim = newSim();
    for (const loc of ['en', 'tr'] as const) {
      setLocale(loc);
      const table = (loc === 'en' ? EN : TR) as Record<string, string>;
      for (let k = 0; k < TICKETS.length; k++) {
        const def = TICKETS[k];
        for (const tip of [0, 4_270]) {
          const rt = fresh(sim, k, tip);
          const x = ticketText(sim, rt);
          expect(x.table, def.id).toBe(def.table === 0 ? t('ticket.mgmt') : t('ticket.table', { n: def.table }));
          expect(x.order.length, def.id).toBeGreaterThan(0);
          if (table[ticketOrderKey(k)].includes('{n}')) expect(x.order, def.id).toContain(fmtInt(def.count));
          expect(x.where, def.id).toBe(def.kind === 'colour' ? t(zoneNameKey(def.zone ?? 0)) : '');
          if (def.kind === 'colour') expect(x.where.length, def.id).toBeGreaterThan(0);
          expect(x.note, def.id).toBe(table[ticketNoteKey(k)]);
          expect(x.need, def.id).toBe(def.count);
          expect(x.got, def.id).toBe(0);
          expect(x.frac, def.id).toBe(0);
          expect(x.progress, def.id).toBe(t(def.kind === 'chain' ? 'ticket.chainBest' : 'ticket.progress', { got: '0', need: fmtInt(def.count) }));
          expect(x.stars, def.id).toBe(def.stars);
          expect(x.tip, def.id).toBe(tip > 0 ? t('ticket.tip', { tip: fmtMoney(tip) }) : t('ticket.noTip'));
          for (const v of [x.table, x.order, x.where, x.note, x.progress, x.tip]) expect(v, def.id).not.toMatch(/[{}\n]/);
        }
      }
    }
  });

  it('counts progress from the moment the ticket printed, and never past what it asks for', () => {
    const sim = newSim();
    run(sim, 1);
    expect(sim.s.rail.map((rt) => TICKETS[rt.k].id)).toEqual(['tut.pluck']);
    pluck(sim, 4);
    const x = ticketText(sim, sim.s.rail[0]);
    expect([x.got, x.need, x.frac]).toEqual([4, 10, 0.4]);
    expect(x.progress).toBe('4 / 10');
    // a copy that printed now has done nothing yet; one that printed before the shift opened is full, not over
    expect(ticketText(sim, fresh(sim, T('tut.pluck'))).got).toBe(0);
    const early = { ...sim.s.rail[0], base: sim.s.rail[0].base - 50 };
    expect(ticketText(sim, early).got).toBe(10);
    expect(ticketText(sim, early).frac).toBe(1);
  });

  it('prints a full count the way it prints a count in progress: with its separators, and a chain as the longest yet', () => {
    for (const loc of ['en', 'tr'] as const) {
      setLocale(loc);
      expect(progressText(T('dark2k'), 2_000)).toBe(t('ticket.progress', { got: fmtInt(2_000), need: fmtInt(2_000) }));
      expect(progressText(T('dark2k'), 2_000)).toContain(fmtInt(2_000));
      expect(fmtInt(2_000)).not.toBe('2000');
      expect(progressText(T('chain30'), 30)).toBe(t('ticket.chainBest', { got: '30', need: '30' }));
    }
  });
});

describe('tutorial prompts', () => {
  it('prompts each tutorial ticket in one line, naming the binding its action is on', () => {
    // the three that go after one action come before the Pass's reminder of the locker; the tile's comes last
    const want: Record<string, ReturnType<typeof tutorialPrompt>> = {
      'tut.pluck': { key: 'ticket.tut.pluck.prompt', glyph: 'use', lead: true },
      'tut.pour': { key: 'ticket.tut.pour.prompt', glyph: 'interact', lead: true },
      'tut.buy': { key: 'ticket.tut.buy.prompt', glyph: 'catalog', lead: true },
      'tut.tile': { key: 'ticket.tut.tile.prompt', glyph: null, lead: false },
    };
    const tutorial = TICKETS.filter((d) => d.tutorial).map((d) => d.id);
    expect(tutorial).toEqual(Object.keys(want));
    const sim = newSim();
    for (const id of tutorial) {
      sim.s.rail = [fresh(sim, T(id))];
      const p = tutorialPrompt(sim, false);
      expect(p, id).toEqual(want[id]);
      // the prompt has a place for the binding exactly when it names one, in both languages
      for (const table of [EN, TR] as Record<string, string>[]) {
        expect(table[p?.key ?? ''].includes('{key}'), id).toBe(p?.glyph !== null);
        expect(table[p?.key ?? ''].includes('\n'), id).toBe(false);
      }
    }
    // each goes once its counter has moved since the ticket printed, though the ticket is still on the rail
    for (const id of tutorial) {
      const rt = fresh(sim, T(id));
      sim.s.rail = [{ ...rt, base: rt.base - 1 }];
      expect(tutorialPrompt(sim, false), id).toBeNull();
      expect(tutorialPrompt(sim, true), id).toBeNull();
    }
    // with pouring on arrival, the pour prompt says so and names no binding
    sim.s.rail = [fresh(sim, T('tut.pour'))];
    expect(tutorialPrompt(sim, true)).toEqual({ key: 'ticket.tut.pour.auto', glyph: null, lead: true });
    expect(EN['ticket.tut.pour.auto']).not.toContain('{key}');
    // no tutorial ticket on the rail, no prompt
    sim.s.rail = [fresh(sim, T('hand50'))];
    expect(tutorialPrompt(sim, false)).toBeNull();
    sim.s.rail = [];
    expect(tutorialPrompt(sim, false)).toBeNull();
  });

  it('drops the prompt once the action has been done once, while the ticket stays on the rail', () => {
    const sim = newSim();
    run(sim, 1);
    expect(tutorialPrompt(sim, false)?.key).toBe('ticket.tut.pluck.prompt');
    pluck(sim, 1);
    expect(sim.s.rail.map((rt) => TICKETS[rt.k].id)).toEqual(['tut.pluck']);
    expect(tutorialPrompt(sim, false)).toBeNull();
    pluck(sim, 9);
    expect(filledTickets(sim)).toEqual([T('tut.pluck')]);
  });
});

describe('ticket targets on the compass', () => {
  it('points a colour ticket at the nearest unfinished tile of its zone, once the zone is certified', () => {
    const sim = newSim();
    const s = sim.s;
    const w = sim.world;
    const out = { u: 0, v: 0 };
    const rt = fresh(sim, T('red200'));
    expect(s.zoneCert[1]).toBe(1);
    const nearest = (): number => {
      let best = -1;
      let bestD = Infinity;
      for (let i = 0; i < w.zoneTileCount[1]; i++) {
        const tile = w.tilesByZone[w.zoneTileOffset[1] + i];
        if (s.tileDone[tile] !== 0) continue;
        const d = surfDist(s.p.u, s.p.v, tileCenterU(tile), tileCenterV(tile));
        if (d < bestD) {
          bestD = d;
          best = tile;
        }
      }
      return best;
    };
    for (let round = 0; round < 3; round++) {
      const tile = nearest();
      expect(ticketTarget(sim, rt, out)).toBe(true);
      expect(out).toEqual({ u: tileCenterU(tile), v: tileCenterV(tile) });
      expect(w.tileZone[tile]).toBe(1);
      s.tileDone[tile] = 1; // finished: the compass moves on to the next
    }
    // a zone not yet certified has no target, and neither has a ticket that can be done anywhere
    expect(s.zoneCert[2]).toBe(0);
    expect(ticketTarget(sim, fresh(sim, T('dark2k')), out)).toBe(false);
    for (const id of ['tut.pluck', 'hand50', 'chain30']) expect(ticketTarget(sim, fresh(sim, T(id)), out), id).toBe(false);
  });

  it('points a find ticket at the nearest find that lies uncovered with a marker, and nowhere when none does', () => {
    const sim = newSim();
    const s = sim.s;
    const out = { u: 0, v: 0 };
    const rt = fresh(sim, T('find1'));
    expect(ticketTarget(sim, rt, out)).toBe(false);
    const ks = [0, 1, 2].filter((k) => k < s.finds.length);
    expect(ks.length).toBe(3);
    for (const k of ks) {
      s.finds[k] = FIND_OUT;
      s.findMark[k] = MARK_SEEN;
    }
    const near = (cands: number[]): number => cands.reduce((a, b) => (findDist(sim, b) < findDist(sim, a) ? b : a));
    const k = near(ks);
    expect(ticketTarget(sim, rt, out)).toBe(true);
    expect(out).toEqual({ u: findU(sim, k), v: findV(sim, k) });
    // without its marker it is not pointed at; buried, neither
    s.findMark[k] = MARK_NONE;
    const rest = ks.filter((x) => x !== k);
    const k2 = near(rest);
    s.finds[rest.find((x) => x !== k2) ?? -1] = FIND_BURIED;
    expect(ticketTarget(sim, rt, out)).toBe(true);
    expect(out).toEqual({ u: findU(sim, k2), v: findV(sim, k2) });
    s.findMark[k2] = MARK_NONE;
    expect(ticketTarget(sim, rt, out)).toBe(false);
  });
});

describe('the swap button', () => {
  it('reads locked on a tutorial ticket, nothing to swap for, swap, then the wait in whole seconds', () => {
    const sim = newSim();
    run(sim, 1);
    expect(swapState(sim, 0)).toEqual({ ok: false, text: t('tickets.swap.locked') });
    pastTutorial(sim);
    sim.s.rail = [fresh(sim, T('hand50'))];
    sim.s.deck = sim.s.deck.filter((k) => k !== T('hand50'));
    // the deck deals by progress: early on, nothing else can be dealt yet
    expect(swapState(sim, 0)).toEqual({ ok: false, text: t('tickets.swap.noOther') });
    removeUntil(sim, 5_000);
    expect(swapState(sim, 0)).toEqual({ ok: true, text: t('tickets.swap') });
    expect(applyCommand(sim, { t: 'swapTicket', slot: 0 })).toBe(true);
    expect(swapState(sim, 0)).toEqual({ ok: false, text: t('tickets.swapIn', { t: fmtDuration(60) }) });
    run(sim, 60 * 30 + 1);
    expect(swapState(sim, 0)).toEqual({ ok: false, text: t('tickets.swapIn', { t: fmtDuration(30) }) });
    setLocale('tr');
    expect(swapState(sim, 0).text).toBe(t('tickets.swapIn', { t: fmtDuration(30) }));
    expect(swapState(sim, 0).text).not.toBe(EN['tickets.swapIn'].replace('{t}', fmtDuration(30)));
  });
});
