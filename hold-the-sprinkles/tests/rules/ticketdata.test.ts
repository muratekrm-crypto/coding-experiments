// What the interface prints about order tickets (ui/ticketdata.ts), checked
// against the rules: the text of every ticket in both languages, the
// tutorial's one-line prompts and when they go, where the compass points for
// a ticket (and for each ticket with the ticket radar), and the words on the
// swap button.

import { afterEach, describe, expect, it } from 'vitest';
import { EN } from '../../src/content/strings/en.ts';
import { TR } from '../../src/content/strings/tr.ts';
import { TICKETS } from '../../src/content/tickets.ts';
import { TOPPINGS } from '../../src/content/toppings.ts';
import { ZONES } from '../../src/content/zones.ts';
import { fmtDuration, fmtInt, fmtMoney, setLocale, t, ticketNoteKey, ticketOrderKey, zoneNameKey } from '../../src/i18n/index.ts';
import { CATALOG, CERT_ITEM, catalogIndex } from '../../src/content/catalog.ts';
import { passProp } from '../../src/content/pass.ts';
import { DU, GU_MASK, GU_SHIFT, GV, R_MAJOR, R_TUBE, ROW_V, TOTAL_SPRINKLES, surfDist, tileCenterU, tileCenterV, tileOfCell } from '../../src/sim/geom.ts';
import { pieceInPlace } from '../../src/sim/fuse.ts';
import { chainSite } from '../../src/sim/tickets.ts';
import { candySlot, isCandyCell } from '../../src/sim/worldgen.ts';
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
import { filledTickets, progressText, swapState, ticketPlace, ticketTarget, ticketText, tutorialFirst, tutorialPrompt } from '../../src/ui/ticketdata.ts';
import { aimAtNearest, newSim, own, run } from './helpers.ts';

afterEach(() => setLocale('en'));

const T = (id: string): number => {
  const k = TICKETS.findIndex((d) => d.id === id);
  if (k < 0) throw new Error('no ticket ' + id);
  return k;
};

/** Ticket `k` as if it had just printed: its counter starts from where the game stands. */
function fresh(sim: Sim, k: number, tip = 0): RailTicket {
  const def = TICKETS[k];
  const zone = def.kind === 'colour' ? def.zone! : 0;
  const variant = def.kind === 'colour' ? TOPPINGS[ZONES[zone - 1].topping].variants.findIndex((v) => v.key === def.variant) : 0;
  const rt: RailTicket = { k, at: sim.s.tick, tip, base: 0, got: 0, count: def.count, zone, variant };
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
        // no tip, one under a cent (the second ticket of a shift, printed after a few sales), one that prints
        for (const tip of [0, 999, 1_000, 4_270]) {
          const rt = fresh(sim, k, tip);
          const x = ticketText(sim, rt);
          // a party order names its party, by its stars (D162)
          expect(x.table, def.id).toBe(def.table === 0 ? t('ticket.mgmt') : def.party ? t('ticket.party', { n: def.table, p: def.stars }) : t('ticket.table', { n: def.table }));
          if (def.party) expect(x.table, def.id).toContain(String(def.stars));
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
          expect(x.tip, def.id).toBe(tip >= 1_000 ? t('ticket.tip', { tip: fmtMoney(tip) }) : t('ticket.noTip'));
          expect(x.tip, def.id).not.toMatch(/0[.,]00/);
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
      expect(progressText(T('dark2k'), 2_000, 2_000)).toBe(t('ticket.progress', { got: fmtInt(2_000), need: fmtInt(2_000) }));
      expect(progressText(T('dark2k'), 2_000, 2_000)).toContain(fmtInt(2_000));
      expect(fmtInt(2_000)).not.toBe('2000');
      expect(progressText(T('chain30'), 30, 30)).toBe(t('ticket.chainBest', { got: '30', need: '30' }));
    }
  });
});

describe('tutorial prompts', () => {
  it('prompts each tutorial ticket in one line, naming the binding its action is on', () => {
    // the three that go after one action lead; the tile's, which can stand for minutes, gives way to a little more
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

  it("puts the tutorial's line before what the Pass's props open: all but the prop its ticket is about, and one that is looked at", () => {
    const sim = newSim();
    const line = (id: string) => {
      sim.s.rail = [fresh(sim, T(id))];
      return tutorialPrompt(sim, false)!;
    };
    const opens = ['catalog', 'clock', 'tickets', 'perks', 'finds', 'plaques', 'jukebox'] as const;
    for (const id of ['tut.pluck', 'tut.pour', 'tut.buy', 'tut.tile']) {
      const tp = line(id);
      // nothing for Interact to do: the line, and not the standing reminder of the Supply Locker's key
      expect(tutorialFirst(tp, null, false), id).toBe(true);
      for (const target of opens)
        for (const looked of [false, true]) {
          const own = id === 'tut.buy' && target === 'catalog';
          expect(tutorialFirst(tp, target, looked), `${id} at ${target}${looked ? ', looked at' : ''}`).toBe(!own && !looked);
        }
      // a free inlet to put down is something to do once: before the line that can stand for minutes
      expect(tutorialFirst(tp, 'place', false), id).toBe(id !== 'tut.tile');
      // what lies on the frosting, and the ways off it, keep their own prompts
      for (const target of ['zip', 'find', 'tube', 'pickup', 'home', 'bell'] as const) expect(tutorialFirst(tp, target, false), `${id} at ${target}`).toBe(false);
    }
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
    const rt = fresh(sim, T('find3'));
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

describe('the ticket radar: where each ticket can be worked', () => {
  /** Every zone certified. */
  const allCerts = (sim: Sim): void => own(sim, { [CERT_ITEM]: CATALOG[catalogIndex(CERT_ITEM)].price.length });

  it('marks a colour or find ticket as the single target does, the nearest inlet for a pour, the Supply Locker for a purchase until the pager, and nothing for what can be done anywhere', () => {
    const sim = newSim();
    const s = sim.s;
    const out = { u: 0, v: 0 };
    const one = { u: 0, v: 0 };
    const red = fresh(sim, T('red200'));
    expect(ticketPlace(sim, red, out)).toBe(true);
    expect(ticketTarget(sim, red, one)).toBe(true);
    expect(out).toEqual(one);
    // no find marked yet: nowhere, as for the single target
    expect(ticketPlace(sim, fresh(sim, T('find3')), out)).toBe(false);
    for (const id of ['tut.pluck', 'hand50', 'scraper20k']) expect(ticketPlace(sim, fresh(sim, T(id)), out), id).toBe(false);
    // a fresh shift has the chute and nothing else to pour into
    expect(s.inlets.length).toBe(1);
    expect(ticketPlace(sim, fresh(sim, T('tut.pour')), out)).toBe(true);
    expect(out).toEqual({ u: s.inlets[0].u, v: s.inlets[0].v });
    const lk = passProp('locker');
    expect(ticketPlace(sim, fresh(sim, T('tut.buy')), out)).toBe(true);
    expect(out.u).toBeCloseTo(lk.x / R_MAJOR, 12);
    expect(out.v).toBeCloseTo(lk.y / R_TUBE, 12);
    own(sim, { 'legs.pager': 1 });
    expect(sim.d.pager).toBe(1);
    expect(ticketPlace(sim, fresh(sim, T('tut.buy')), out)).toBe(false);
  });

  it('marks a tiles ticket at the nearest tile already started, farther or not, and the nearest unfinished one while none is', () => {
    const sim = newSim();
    const s = sim.s;
    const w = sim.world;
    const out = { u: 0, v: 0 };
    const rt = fresh(sim, T('tiles4'));
    const nearest = (started: boolean): number => {
      let best = -1;
      let bestD = Infinity;
      for (let z = 1; z < s.zoneCert.length; z++) {
        if (s.zoneCert[z] !== 1) continue;
        for (let i = 0; i < w.zoneTileCount[z]; i++) {
          const tile = w.tilesByZone[w.zoneTileOffset[z] + i];
          if (s.tileDone[tile] !== 0 || (started && s.tileRem[tile] === w.tileStart[tile])) continue;
          const d = surfDist(s.p.u, s.p.v, tileCenterU(tile), tileCenterV(tile));
          if (d < bestD) {
            bestD = d;
            best = tile;
          }
        }
      }
      return best;
    };
    expect(nearest(true)).toBe(-1);
    const first = nearest(false);
    expect(ticketPlace(sim, rt, out)).toBe(true);
    expect(out).toEqual({ u: tileCenterU(first), v: tileCenterV(first) });
    // a tile far off with one sprinkle gone wins over every untouched tile nearer
    const z1 = Array.from({ length: w.zoneTileCount[1] }, (_, i) => w.tilesByZone[w.zoneTileOffset[1] + i]);
    const far = z1.reduce((a, b) => (surfDist(s.p.u, s.p.v, tileCenterU(b), tileCenterV(b)) > surfDist(s.p.u, s.p.v, tileCenterU(a), tileCenterV(a)) ? b : a));
    const c0 = tileOriginCell(far);
    let cell = -1;
    for (let q = 0; q < 64 && cell < 0; q++) if (s.rem[c0 + ((q >> 3) << GU_SHIFT) + (q & 7)] !== 0) cell = c0 + ((q >> 3) << GU_SHIFT) + (q & 7);
    removeBits(sim, cell, s.rem[cell] & -s.rem[cell], SRC_ANTS);
    expect(nearest(true)).toBe(far);
    const dist = (t: number): number => surfDist(s.p.u, s.p.v, tileCenterU(t), tileCenterV(t));
    expect(dist(far)).toBeGreaterThan(dist(first) + 5);
    expect(ticketPlace(sim, rt, out)).toBe(true);
    expect(out).toEqual({ u: tileCenterU(far), v: tileCenterV(far) });
    // finished, it is no longer a place to work: back to the nearest unfinished tile
    s.tileDone[far] = 1;
    expect(ticketPlace(sim, rt, out)).toBe(true);
    expect(out).toEqual({ u: tileCenterU(first), v: tileCenterV(first) });
  });

  it('marks a chain ticket at the nearest piece of a vein that would chain enough, as a walk over every vein finds it from anywhere on the donut, with the jump perk or without, and nowhere when none would', () => {
    const sim = newSim();
    const s = sim.s;
    const w = sim.world;
    allCerts(sim);
    // the veins as the rules chain them, worked out again here: pieces in place, in certified zones, within reach
    let reach = 1 + Math.max(0, Math.round(sim.d.candyGap));
    const veins = (): number[][] => {
      const seen = new Set<number>();
      const out: number[][] = [];
      for (let i = 0; i < w.candy.length; i++) {
        for (let k = 0; k < 8; k++) {
          const c = (i << 3) | k;
          if (!isCandyCell(w, c) || seen.has(c) || !pieceInPlace(sim, c) || s.zoneCert[w.tileZone[tileOfCell(c)]] !== 1) continue;
          const vein = [c];
          seen.add(c);
          for (let at = 0; at < vein.length; at++) {
            const ci = vein[at] & GU_MASK;
            const cj = vein[at] >>> GU_SHIFT;
            for (let dj = -reach; dj <= reach; dj++) {
              if (cj + dj < 0 || cj + dj >= GV) continue;
              for (let di = -reach; di <= reach; di++) {
                const nb = ((cj + dj) << GU_SHIFT) | ((ci + di) & GU_MASK);
                if (seen.has(nb) || !isCandyCell(w, nb) || !pieceInPlace(sim, nb) || s.zoneCert[w.tileZone[tileOfCell(nb)]] !== 1) continue;
                seen.add(nb);
                vein.push(nb);
              }
            }
          }
          out.push(vein);
        }
      }
      return out;
    };
    const at = (c: number): { u: number; v: number } => ({ u: ((c & GU_MASK) + 0.5) * DU, v: ROW_V[c >>> GU_SHIFT] });
    const nearestIn = (vs: number[][], need: number, u = s.p.u, v = s.p.v): number => {
      let best = -1;
      let bestD = Infinity;
      for (const vein of vs) {
        if (vein.length < need) continue;
        for (const c of vein) {
          const p = at(c);
          const d = surfDist(u, v, p.u, p.v);
          if (d < bestD || (d === bestD && c < best)) {
            bestD = d;
            best = c;
          }
        }
      }
      return best;
    };
    let vs = veins();
    const longest = Math.max(...vs.map((v) => v.length));
    expect(vs.length).toBeGreaterThan(10);
    const out = { u: 0, v: 0 };
    const rt = fresh(sim, T('chain30'));
    for (const need of [1, 30, longest]) {
      const cell = nearestIn(vs, need);
      expect(cell, `need ${need}`).toBeGreaterThanOrEqual(0);
      expect(chainSite(sim, need, s.p.u, s.p.v), `need ${need}`).toBe(cell);
    }
    expect(chainSite(sim, longest + 1, s.p.u, s.p.v)).toBe(-1);
    // the ticket's own count: its mark is that piece's cell centre; take the piece and the mark moves
    const c30 = nearestIn(vs, 30);
    expect(ticketPlace(sim, rt, out)).toBe(true);
    expect(out).toEqual(at(c30));
    removeBits(sim, c30, 1 << candySlot(w, c30), SRC_ANTS);
    vs = veins();
    const next = nearestIn(vs, 30);
    expect(next).not.toBe(c30);
    expect(ticketPlace(sim, rt, out)).toBe(true);
    expect(out).toEqual(at(next));
    // the same from spots all round the donut, the seam at u = 0 among them, with
    // the jump perk's reach and with a third of the pieces gone, veins broken up
    const spots: [number, number][] = [[0.001, 0.2], [6.282, -0.3], [1.1, 1.4], [2.6, -2.2], [4.2, 0.9], [5.3, -0.7], [3.14, 3.0]];
    for (const gap of [0, 3]) {
      sim.d.candyGap = gap;
      reach = 1 + gap;
      vs = veins();
      const most = Math.max(...vs.map((v) => v.length));
      for (const [u, v] of spots) {
        for (const need of [1, 30, most]) expect(chainSite(sim, need, u, v), `reach ${reach}, need ${need} at ${u}, ${v}`).toBe(nearestIn(vs, need, u, v));
        expect(chainSite(sim, most + 1, u, v)).toBe(-1);
      }
      for (const vein of vs) for (let i = gap; i < vein.length; i += 3) removeBits(sim, vein[i], 1 << candySlot(w, vein[i]), SRC_ANTS);
      vs = veins();
      for (const [u, v] of spots) for (const need of [1, 8, 30]) expect(chainSite(sim, need, u, v), `reach ${reach} with pieces gone, need ${need} at ${u}, ${v}`).toBe(nearestIn(vs, need, u, v));
    }
  });
});

describe('the swap button', () => {
  it('reads locked on a tutorial ticket, nothing to swap for, swap for a later one while none is ready, swap, then the wait in whole seconds', () => {
    const sim = newSim();
    run(sim, 1);
    expect(swapState(sim, 0)).toEqual({ ok: false, text: t('tickets.swap.locked') });
    pastTutorial(sim);
    sim.s.rail = [fresh(sim, T('hand50'))];
    sim.s.deck = sim.s.deck.filter((k) => k !== T('hand50'));
    // nothing else can be dealt now, and nothing is still to come: a swap would bring it straight back
    const rest = sim.s.deck;
    sim.s.deck = [];
    expect(swapState(sim, 0)).toEqual({ ok: false, text: t('tickets.swap.noOther') });
    // with tickets still to come, it can be swapped (the slot stands empty until one is due: D162)
    sim.s.deck = rest;
    expect(swapState(sim, 0)).toEqual({ ok: true, text: t('tickets.swapLater') });
    // the next one's progress point come: it prints at once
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
