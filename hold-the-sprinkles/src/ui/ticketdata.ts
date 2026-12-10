// What the interface says about order tickets: the text printed on a ticket,
// how far it has got, the one-line prompt of a tutorial ticket, where its
// target lies (for the compass), and whether it can be swapped. It reads the
// simulation and decides nothing; no DOM here, so the content tests can run it.

import { TICKETS } from '../content/tickets.ts';
import { fmtDuration, fmtInt, fmtMoney, t, ticketNoteKey, ticketOrderKey, zoneNameKey, type StrKey } from '../i18n/index.ts';
import { findDist, findU, findV } from '../sim/finds.ts';
import { surfDist, tileCenterU, tileCenterV } from '../sim/geom.ts';
import { FIND_OUT, MARK_NONE, TICKET_DONE, type RailTicket, type Sim } from '../sim/state.ts';
import { swapRefusal, swapWait, ticketProgress } from '../sim/tickets.ts';

/** Everything printed on one ticket, in the current language. */
export interface TicketText {
  /** "TABLE 3", or the management's mark on the tutorial tickets. */
  table: string;
  /** What it asks for, plainly. */
  order: string;
  /** The zone a colour ticket's sprinkles are in (empty for the other kinds). */
  where: string;
  /** The table's reason, one line. */
  note: string;
  /** Progress in the ticket's own units, at most `need`; `frac` is the share done. */
  got: number;
  need: number;
  frac: number;
  /** "140 / 200", or for a chain ticket the longest chain set off since it printed. */
  progress: string;
  stars: number;
  /** "$0.42 tip", or "no tip". */
  tip: string;
}

/** "140 / 200", or for a chain ticket the longest chain set off since it printed, of what it asks. */
export function progressText(k: number, got: number): string {
  const need = fmtInt(TICKETS[k].count);
  return TICKETS[k].kind === 'chain' ? t('ticket.chainBest', { got: fmtInt(got), need }) : t('ticket.progress', { got: fmtInt(got), need });
}

/** The text of ticket `rt` on the rail. */
export function ticketText(sim: Sim, rt: RailTicket): TicketText {
  const def = TICKETS[rt.k];
  const need = def.count;
  const got = Math.max(0, Math.min(need, ticketProgress(sim, rt)));
  return {
    table: def.table === 0 ? t('ticket.mgmt') : t('ticket.table', { n: def.table }),
    order: t(ticketOrderKey(rt.k), { n: fmtInt(need) }),
    where: def.kind === 'colour' && def.zone !== undefined ? t(zoneNameKey(def.zone)) : '',
    note: t(ticketNoteKey(rt.k)),
    got,
    need,
    frac: need > 0 ? got / need : 1,
    progress: progressText(rt.k, got),
    stars: def.stars,
    tip: rt.tip > 0 ? t('ticket.tip', { tip: fmtMoney(rt.tip) }) : t('ticket.noTip'),
  };
}

/**
 * The tutorial tickets' prompts, which binding each one names, and whether it
 * leads: a prompt that goes after one action comes before the Pass's standing
 * reminder of the Supply Locker; the tile's, which can stand for minutes, comes
 * after every other prompt.
 */
const TUTORIAL: Record<string, { key: StrKey; auto?: StrKey; glyph: 'use' | 'interact' | 'catalog' | null; lead: boolean }> = {
  'tut.pluck': { key: 'ticket.tut.pluck.prompt', glyph: 'use', lead: true },
  'tut.pour': { key: 'ticket.tut.pour.prompt', auto: 'ticket.tut.pour.auto', glyph: 'interact', lead: true },
  'tut.buy': { key: 'ticket.tut.buy.prompt', glyph: 'catalog', lead: true },
  'tut.tile': { key: 'ticket.tut.tile.prompt', glyph: null, lead: false },
};

export interface TutorialPrompt {
  key: StrKey;
  /** The binding the prompt names ({key}), or null. */
  glyph: 'use' | 'interact' | 'catalog' | null;
  /** Shown ahead of the Pass's reminder of the Supply Locker (it goes after one action). */
  lead: boolean;
}

/**
 * The one-line prompt of the tutorial ticket on the rail, until the action it
 * teaches has been done once (its counter has moved since it printed); then
 * nothing. With pouring on arrival, the pour prompt says so.
 */
export function tutorialPrompt(sim: Sim, autoPour: boolean): TutorialPrompt | null {
  for (const rt of sim.s.rail) {
    const def = TICKETS[rt.k];
    if (!def.tutorial) continue;
    const p = TUTORIAL[def.id];
    if (!p || ticketProgress(sim, rt) > 0) return null;
    if (autoPour && p.auto) return { key: p.auto, glyph: null, lead: p.lead };
    return { key: p.key, glyph: p.glyph, lead: p.lead };
  }
  return null;
}

/**
 * Where ticket `rt`'s target lies, for the compass: for a colour ticket the
 * nearest unfinished tile of its zone, for a find ticket the nearest find that
 * lies uncovered with a marker; null for the kinds that can be done anywhere.
 */
export function ticketTarget(sim: Sim, rt: RailTicket, out: { u: number; v: number }): boolean {
  const def = TICKETS[rt.k];
  const s = sim.s;
  const p = s.p;
  let best = Infinity;
  if (def.kind === 'colour' && def.zone !== undefined && s.zoneCert[def.zone] === 1) {
    const w = sim.world;
    const z = def.zone;
    const end = w.zoneTileOffset[z] + w.zoneTileCount[z];
    for (let i = w.zoneTileOffset[z]; i < end; i++) {
      const tile = w.tilesByZone[i];
      if (s.tileDone[tile] !== 0) continue;
      const u = tileCenterU(tile);
      const v = tileCenterV(tile);
      const d = surfDist(p.u, p.v, u, v);
      if (d < best) {
        best = d;
        out.u = u;
        out.v = v;
      }
    }
  } else if (def.kind === 'find') {
    for (let k = 0; k < s.finds.length; k++) {
      if (s.finds[k] !== FIND_OUT || s.findMark[k] === MARK_NONE) continue;
      const d = findDist(sim, k);
      if (d < best) {
        best = d;
        out.u = findU(sim, k);
        out.v = findV(sim, k);
      }
    }
  }
  return best < Infinity;
}

/** What the swap button of the ticket at `slot` says, and whether it works now. */
export function swapState(sim: Sim, slot: number): { ok: boolean; text: string } {
  const why = swapRefusal(sim, slot);
  if (why === null) return { ok: true, text: t('tickets.swap') };
  if (why === 'tooSoon') return { ok: false, text: t('tickets.swapIn', { t: fmtDuration(Math.ceil(swapWait(sim))) }) };
  if (why === 'locked') return { ok: false, text: t('tickets.swap.locked') };
  return { ok: false, text: t('tickets.swap.noOther') };
}

/** The tickets filled so far (TICKETS order, which is the order they are dealt in). */
export function filledTickets(sim: Sim): number[] {
  const out: number[] = [];
  for (let k = 0; k < TICKETS.length; k++) if (sim.s.ticketState[k] === TICKET_DONE) out.push(k);
  return out;
}
