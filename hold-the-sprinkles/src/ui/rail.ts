// The ticket rail on the heads-up display: the tickets hanging on the rail at
// the Pass, mirrored at the top left. A ticket prints in from the top in six
// steps (250 ms); filled, it is stamped and spiked; replaced or swapped, it
// drops away. Progress is redrawn only when it changes. After the bell the
// last ticket hangs at its head (docs/SPEC.md, "The ending"): TABLE 7 again,
// asking for sprinkles after all. It is printed when the ending's clock says
// (app/ending.ts), and is not one of the rules' tickets: there is nothing to
// fill. It reads the simulation and plays what it sees; it never changes the game.

import { t } from '../i18n/index.ts';
import { TICKET_DONE, type RailTicket, type Sim, type SimEvent } from '../sim/state.ts';
import { ticketProgress } from '../sim/tickets.ts';
import { saw } from '../platform/sights.ts';
import { el, setText } from './dom.ts';
import { STAR } from './icons.ts';
import { progressText, ticketText } from './ticketdata.ts';

/** How long a filled ticket stays to be spiked, and a dropped one to fade, seconds (the CSS animations' lengths, plus a margin). */
const SPIKE_SECS = 0.75;
const DROP_SECS = 0.2;

interface Check {
  /** The ticket and the tick it printed: a swapped-in copy of the same ticket is another check. */
  id: string;
  k: number;
  at: number;
  /** How many it asks for, as printed. */
  need: number;
  root: HTMLElement;
  table: HTMLElement;
  stars: HTMLElement;
  tip: HTMLElement;
  order: HTMLElement;
  where: HTMLElement;
  fill: HTMLElement;
  count: HTMLElement;
  rush: HTMLElement;
  /** Drawn with the rush's stamp. */
  stamped: boolean;
  /** Progress last drawn, and in which language (-1: draw again). */
  got: number;
  lang: number;
  /** Taken off the rail (spiked or dropped), and the seconds left before it is removed. */
  out: boolean;
  outIn: number;
}

const idOf = (rt: RailTicket): string => `${rt.k}:${rt.at}`;

/** The check's ticket still hangs on the rail. */
function hangs(rail: readonly RailTicket[], c: Check): boolean {
  for (const rt of rail) if (rt.k === c.k && rt.at === c.at) return true;
  return false;
}

export class TicketRail {
  readonly root: HTMLElement;
  private readonly list: HTMLElement;
  /** The lunch rush waiting for the next ticket: a tag clipped under the rail until that ticket prints. */
  private readonly rushTag: HTMLElement;
  private rushLang = -1;
  private checks: Check[] = [];
  private sim: Sim | null = null;
  /** Tickets that printed while the lunch rush waited (their tip is doubled): stamped while on the rail. */
  private readonly rushed = new Set<string>();
  private lang = 0;
  /** The last ticket, once it has printed. */
  private last: { root: HTMLElement; table: HTMLElement; quote: HTMLElement; lang: number } | null = null;

  constructor(parent: HTMLElement) {
    this.root = el('div', 'hud-rail', parent);
    // The tickets screen is the readable list; the rail is a picture of it.
    this.root.setAttribute('aria-hidden', 'true');
    el('div', 'rail-bar', this.root);
    this.rushTag = el('div', 'rail-rush hidden', this.root);
    this.list = el('div', 'rail-list', this.root);
  }

  /** The language changed: every check is written again. */
  relabel(): void {
    this.lang++;
  }

  event(ev: SimEvent, sim: Sim): void {
    if (ev.t === 'rushServed') {
      const rt = sim.s.rail[ev.slot];
      if (!rt || rt.k !== ev.ticket) return;
      this.rushed.add(idOf(rt));
      // its check may already be drawn: draw it again with the stamp
      const c = this.checkOf(rt);
      if (c) c.got = -1;
    }
  }

  /** Every display frame. `lastTicket`: the last ticket hangs on the rail (app/ending.ts). */
  update(sim: Sim, dt: number, reduced: boolean, lastTicket = false): void {
    // another game (a new shift, a loaded save): its rail appears as it is, with no printing
    const fresh = sim !== this.sim;
    if (fresh) {
      for (const c of this.checks) c.root.remove();
      this.checks = [];
      this.rushed.clear();
      this.sim = sim;
      this.last?.root.remove();
      this.last = null;
    }
    // the last ticket, at the head of the rail
    if (lastTicket && !this.last) {
      this.last = this.makeLast();
      if (!fresh && !reduced) this.last.root.classList.add('print');
    } else if (!lastTicket && this.last) {
      this.last.root.remove();
      this.last = null;
    }
    const last = this.last;
    if (last) {
      if (this.list.firstChild !== last.root) this.list.insertBefore(last.root, this.list.firstChild);
      if (last.lang !== this.lang) {
        setText(last.table, t('ticket.order.table'));
        setText(last.quote, t('ticket.last.line'));
        last.lang = this.lang;
      }
    }
    const rail = sim.s.rail;
    // the lunch rush waits for the next ticket; from the end on no ticket comes, so it is not promised
    const rush = sim.s.rush !== 0 && sim.s.lastOne < 0;
    if (rush && this.rushLang !== this.lang) {
      setText(this.rushTag, t('rail.rush'));
      this.rushLang = this.lang;
    }
    if (rush && !fresh && this.rushTag.classList.contains('hidden')) saw('rushTag');
    this.rushTag.classList.toggle('hidden', !rush);
    // checks whose ticket has left the rail: filled ones are spiked, the others drop away
    for (const c of this.checks) {
      if (c.out) c.outIn -= dt;
      else if (!hangs(rail, c)) this.leave(c, sim.s.ticketState[c.k] === TICKET_DONE, reduced);
    }
    for (let i = this.checks.length - 1; i >= 0; i--) {
      const c = this.checks[i];
      if (!c.out || c.outIn > 0) continue;
      c.root.remove();
      this.rushed.delete(c.id);
      this.checks.splice(i, 1);
    }
    // tickets on the rail without a check print now, in rail order (after the last ticket, if it hangs)
    let prev: HTMLElement | null = last ? last.root : null;
    for (const rt of rail) {
      let c = this.checkOf(rt);
      if (!c) {
        c = this.make(rt);
        this.checks.push(c);
        if (!fresh && !reduced) c.root.classList.add('print');
        if (!fresh) saw('ticketPrint');
      }
      // keep the live checks in rail order (leaving ones are out of the flow)
      const want: ChildNode | null = prev ? prev.nextSibling : this.list.firstChild;
      if (want !== c.root) this.list.insertBefore(c.root, want);
      prev = c.root;
      this.draw(sim, c, rt);
    }
    this.root.classList.toggle('empty', rail.length === 0 && this.checks.length === 0 && !rush && !last);
  }

  /** The live check of a ticket on the rail. */
  private checkOf(rt: RailTicket): Check | undefined {
    for (const c of this.checks) if (c.k === rt.k && c.at === rt.at && !c.out) return c;
    return undefined;
  }

  private makeLast(): { root: HTMLElement; table: HTMLElement; quote: HTMLElement; lang: number } {
    const root = el('div', 'check check-last');
    const head = el('div', 'check-head', root);
    const table = el('span', 'check-table', head);
    const quote = el('div', 'check-order check-quote', root);
    root.addEventListener('animationend', (e) => {
      if (e.animationName === 'check-print') root.classList.remove('print');
    });
    return { root, table, quote, lang: -1 };
  }

  private make(rt: RailTicket): Check {
    const root = el('div', 'check');
    const head = el('div', 'check-head', root);
    const table = el('span', 'check-table', head);
    const reward = el('span', 'check-reward', head);
    const stars = el('span', 'check-stars', reward);
    const tip = el('span', 'check-tip', reward);
    const order = el('div', 'check-order', root);
    const where = el('div', 'check-where', root);
    const meter = el('div', 'check-meter', root);
    const bar = el('span', 'check-bar', meter);
    const fill = el('span', 'check-fill', bar);
    const count = el('span', 'check-count', meter);
    el('div', 'check-stamp', root);
    const rush = el('div', 'check-rush', root);
    root.addEventListener('animationend', (e) => {
      if (e.animationName === 'check-print') root.classList.remove('print');
    });
    return { id: idOf(rt), k: rt.k, at: rt.at, need: rt.count, root, table, stars, tip, order, where, fill, count, rush, stamped: false, got: -1, lang: -1, out: false, outIn: 0 };
  }

  private draw(sim: Sim, c: Check, rt: RailTicket): void {
    const got = Math.max(0, Math.min(rt.count, ticketProgress(sim, rt)));
    if (got === c.got && c.lang === this.lang) return;
    const tx = ticketText(sim, rt);
    if (c.lang !== this.lang) {
      setText(c.table, tx.table);
      c.stars.innerHTML = `${STAR}<b>${tx.stars}</b>`;
      setText(c.tip, tx.tip);
      setText(c.order, tx.order);
      setText(c.where, tx.where);
      c.where.classList.toggle('hidden', tx.where === '');
      setText(c.root.querySelector('.check-stamp') as HTMLElement, t('ticket.filled'));
      setText(c.rush, t('ticket.rush'));
      c.lang = this.lang;
    }
    const stamped = this.rushed.has(c.id);
    if (stamped && !c.stamped) saw('rushStamp');
    c.stamped = stamped;
    c.rush.classList.toggle('hidden', !stamped);
    setText(c.count, tx.progress);
    c.fill.style.width = `${(tx.frac * 100).toFixed(1)}%`;
    c.got = got;
  }

  /** Take a check off the rail: stamped and spiked when filled, dropped otherwise. */
  private leave(c: Check, filled: boolean, reduced: boolean): void {
    // out of the flow where it stands, so the others close up beneath it
    c.root.style.top = `${c.root.offsetTop}px`;
    c.root.classList.remove('print');
    c.root.classList.add('leaving', filled ? 'spiked' : 'dropped');
    if (reduced) c.root.classList.add('still');
    if (filled) {
      c.fill.style.width = '100%';
      setText(c.count, progressText(c.k, c.need, c.need));
    }
    c.out = true;
    c.outIn = filled ? SPIKE_SECS : DROP_SECS;
    saw(filled ? 'ticketSpike' : 'ticketDrop');
  }
}
