// What the interface says about order tickets: the text printed on a ticket,
// how far it has got, the one-line prompt of a tutorial ticket, where its
// target lies (for the compass), and whether it can be swapped. It reads the
// simulation and decides nothing; no DOM here, so the content tests can run it.

import { TICKETS } from '../content/tickets.ts';
import { aCentOrMore } from '../i18n/format.ts';
import { fmtDuration, fmtInt, fmtMoney, t, ticketNoteKey, ticketOrderText, zoneNameKey, type StrKey } from '../i18n/index.ts';
import { findDist, findU, findV } from '../sim/finds.ts';
import { DU, GU_MASK, GU_SHIFT, R_MAJOR, R_TUBE, ROW_V, surfDist, tileCenterU, tileCenterV } from '../sim/geom.ts';
import { wrapTau } from '../sim/dmath.ts';
import { FIND_OUT, MARK_NONE, TICKET_DONE, type RailTicket, type Sim } from '../sim/state.ts';
import { chainSite, nextInDeck, retargeted, swapRefusal, swapWait, ticketProgress, ticketStars } from '../sim/tickets.ts';
import { passProp } from '../content/pass.ts';
import type { Target } from '../app/interact.ts';
import { ZONES } from '../content/zones.ts';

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
  /** "$0.42 tip", or "no tip" (none, or less than a cent). */
  tip: string;
}

/** "140 / 200", or for a chain ticket (`k`) the longest chain set off since it printed, of the `need` it asks. */
export function progressText(k: number, got: number, need: number): string {
  const n = fmtInt(need);
  return TICKETS[k].kind === 'chain' ? t('ticket.chainBest', { got: fmtInt(got), need: n }) : t('ticket.progress', { got: fmtInt(got), need: n });
}

/** The text of ticket `rt` on the rail: what is printed on it (a ticket printed for something other than its row's asks for that, as a plain order). */
export function ticketText(sim: Sim, rt: RailTicket): TicketText {
  const def = TICKETS[rt.k];
  const need = rt.count;
  const got = Math.max(0, Math.min(need, ticketProgress(sim, rt)));
  const stars = ticketStars(rt);
  return {
    table: def.table === 0 ? t('ticket.mgmt') : def.party && !retargeted(rt) ? t('ticket.party', { n: def.table, p: stars }) : t('ticket.table', { n: def.table }),
    order: ticketOrderText(rt),
    where: def.kind === 'colour' ? t(zoneNameKey(rt.zone)) : '',
    note: t(ticketNoteKey(rt.k)),
    got,
    need,
    frac: need > 0 ? got / need : 1,
    progress: progressText(rt.k, got, need),
    stars,
    tip: aCentOrMore(rt.tip) ? t('ticket.tip', { tip: fmtMoney(rt.tip) }) : t('ticket.noTip'),
  };
}

/**
 * The tutorial tickets' prompts, which binding each one names, and whether it
 * leads: the tile's can stand for minutes, so it alone gives way to a free
 * inlet to put down (tutorialFirst).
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
  /** It goes after one action, so a free inlet or colony to put down waits for it (tutorialFirst). */
  lead: boolean;
}

/** What Interact opens at the props of the Pass: worth a prompt, and never what a tutorial ticket waits for (but the Supply Locker). */
const OPENS_AT_PASS: ReadonlySet<string> = new Set<NonNullable<Target>['t']>(['catalog', 'clock', 'tickets', 'perks', 'finds', 'plaques', 'jukebox']);

/**
 * Whether the tutorial's line goes before the prompt of what Interact would do now (`target`, null for nothing). The
 * props of the Pass reach nearly everywhere on it, where the first tickets are filled: until the ticket's action has
 * been done once, a prop says what it opens only to a player who looks at it (`looked`). The prop the ticket is about
 * always does, as its own prompt names the key under the hand; and a free inlet or colony says that it can be put
 * down before the one line that can stand for minutes, the tile's.
 */
export function tutorialFirst(tp: TutorialPrompt, target: NonNullable<Target>['t'] | null, looked: boolean): boolean {
  if (target === null) return true;
  if (target === 'place') return tp.lead;
  if (!OPENS_AT_PASS.has(target)) return false;
  return !looked && !(tp.glyph === 'catalog' && target === 'catalog');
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
  if (def.kind === 'colour' && s.zoneCert[rt.zone] === 1) {
    const w = sim.world;
    const z = rt.zone;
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

/**
 * Where ticket `rt` can be worked nearest the player, for the compass with the
 * ticket radar (the ticketRadar perk): a colour or find ticket as ticketTarget;
 * a chain ticket the nearest piece of popping candy whose vein would chain
 * enough; a tiles ticket the nearest tile already started in a certified zone,
 * or the nearest unfinished one; a pour ticket the nearest inlet or post; a
 * purchase the Supply Locker (nowhere once the pager opens it anywhere). False
 * for the kinds that can be done anywhere (plucks, by hand, with a tool) and
 * when there is no such place.
 */
export function ticketPlace(sim: Sim, rt: RailTicket, out: { u: number; v: number }): boolean {
  const def = TICKETS[rt.k];
  const s = sim.s;
  const p = s.p;
  switch (def.kind) {
    case 'colour':
    case 'find':
      return ticketTarget(sim, rt, out);
    case 'chain': {
      const cell = chainSite(sim, rt.count, p.u, p.v);
      if (cell < 0) return false;
      out.u = ((cell & GU_MASK) + 0.5) * DU;
      out.v = ROW_V[cell >>> GU_SHIFT];
      return true;
    }
    case 'tiles':
      return nearestOpenTile(sim, out);
    case 'pour': {
      let best = Infinity;
      for (const inl of s.inlets) {
        const d = surfDist(p.u, p.v, inl.u, inl.v);
        if (d < best) {
          best = d;
          out.u = inl.u;
          out.v = inl.v;
        }
      }
      return best < Infinity;
    }
    case 'buy': {
      if (sim.d.pager >= 1) return false;
      const lk = passProp('locker');
      out.u = wrapTau(lk.x / R_MAJOR);
      out.v = lk.y / R_TUBE;
      return true;
    }
    default:
      return false;
  }
}

/** The nearest tile already started (some gone, not finished) in a certified zone, else the nearest unfinished one. */
function nearestOpenTile(sim: Sim, out: { u: number; v: number }): boolean {
  const s = sim.s;
  const w = sim.world;
  const p = s.p;
  let started = Infinity;
  let open = Infinity;
  let su = 0;
  let sv = 0;
  for (let z = 1; z <= ZONES.length; z++) {
    if (s.zoneCert[z] !== 1) continue;
    const end = w.zoneTileOffset[z] + w.zoneTileCount[z];
    for (let i = w.zoneTileOffset[z]; i < end; i++) {
      const tile = w.tilesByZone[i];
      if (s.tileDone[tile] !== 0) continue;
      const u = tileCenterU(tile);
      const v = tileCenterV(tile);
      const d = surfDist(p.u, p.v, u, v);
      if (s.tileRem[tile] < w.tileStart[tile]) {
        if (d < started) {
          started = d;
          su = u;
          sv = v;
        }
      } else if (d < open && started === Infinity) {
        open = d;
        out.u = u;
        out.v = v;
      }
    }
  }
  if (started < Infinity) {
    out.u = su;
    out.v = sv;
    return true;
  }
  return open < Infinity;
}

/**
 * What the swap button of the ticket at `slot` says, and whether it works now. With no other ticket ready to print, the
 * place stands empty until one is due, and the button says so before it is pressed (D549).
 */
export function swapState(sim: Sim, slot: number): { ok: boolean; text: string } {
  const why = swapRefusal(sim, slot);
  if (why === null) return { ok: true, text: t(nextInDeck(sim) >= 0 ? 'tickets.swap' : 'tickets.swapLater') };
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
