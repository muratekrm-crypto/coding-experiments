// The order tickets screen: the tickets on the rail written out in full (the
// order, the table's note, how far it has got, the reward printed on it), each
// with its swap button; the lunch rush when one waits; and the spindle of the
// tickets filled so far, out of the fixed number in the deck. Opened at the
// rail at the Pass or with its key from anywhere. It reads the simulation and
// sends commands; the rules decide.

import { TICKETS } from '../content/tickets.ts';
import { fmtInt, t, ticketOrderKey, type StrKey } from '../i18n/index.ts';
import type { Action, Device, UiNav } from '../platform/input.ts';
import type { RailTicket, Sim, SimEvent } from '../sim/state.ts';
import type { Command } from '../sim/step.ts';
import { deckDone, ticketProgress } from '../sim/tickets.ts';
import { el, fillRich, keyMark, padMark, setText } from './dom.ts';
import { focusFirst, moveFocus, pressFocused } from './focusnav.ts';
import { STAR } from './icons.ts';
import { filledTickets, swapState, ticketText } from './ticketdata.ts';

export interface TicketsHost {
  sim(): Sim;
  send(cmd: Command): void;
  close(): void;
  device(): Device;
  glyph(a: Action): string;
}

/** Seconds between two readings of the swap buttons (the wait counts down in whole seconds). */
const SWAP_EVERY = 0.25;

interface Card {
  id: string;
  root: HTMLElement;
  fill: HTMLElement;
  count: HTMLElement;
  swap: HTMLButtonElement;
  got: number;
}

const idOf = (rt: RailTicket): string => `${rt.k}:${rt.at}`;

export class TicketsScreen {
  readonly root: HTMLElement;
  private readonly host: TicketsHost;
  private readonly list: HTMLElement;
  private readonly count: HTMLElement;
  private readonly rush: HTMLElement;
  private readonly rail: HTMLElement;
  private readonly empty: HTMLElement;
  private readonly spindle: HTMLElement;
  private readonly help: HTMLElement;
  private cards: Card[] = [];
  private isOpen = false;
  /** What the cards and the spindle were last drawn from: the rail's tickets, the filled ones, and the language. */
  private railKey = '';
  private spindleKey = '';
  private swapIn = 0;
  private helpKey = '';
  private lang = 0;

  constructor(parent: HTMLElement, host: TicketsHost) {
    this.host = host;
    this.root = el('div', 'screen tickets hidden', parent);
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'false');
    const menu = el('div', 'menu tickets-menu', this.root);
    const head = el('div', 'menu-head', menu);
    el('div', 'menu-title', head).dataset.key = 'tickets.title';
    this.count = el('div', 'tickets-count', head);
    this.list = el('div', 'menu-list tickets-body', menu);
    el('p', 'tickets-sub', this.list).dataset.key = 'tickets.sub';
    this.rush = el('p', 'tickets-rush hidden', this.list);
    this.rush.dataset.key = 'tickets.rush';
    this.rail = el('div', 'tickets-rail', this.list);
    this.empty = el('p', 'tickets-empty hidden', this.list);
    this.empty.dataset.key = 'tickets.empty';
    el('p', 'tickets-rule', this.list).dataset.key = 'tickets.swapRule';
    const spike = el('section', 'tickets-spindle', this.list);
    el('h3', 'group-title', spike).dataset.key = 'tickets.spindle';
    this.spindle = el('div', 'spindle-list', spike);

    const foot = el('div', 'menu-foot', menu);
    this.help = el('div', 'menu-help', foot);
    const close = el('button', 'menu-close tag', foot);
    close.type = 'button';
    close.dataset.key = 'cat.close';
    close.addEventListener('click', () => host.close());
    this.relabel();
  }

  get open(): boolean {
    return this.isOpen;
  }

  relabel(): void {
    for (const e of this.root.querySelectorAll<HTMLElement>('[data-key]')) e.textContent = t(e.dataset.key as StrKey);
    this.lang++;
    this.railKey = '';
    this.spindleKey = '';
    this.helpKey = '';
    this.swapIn = 0;
  }

  show(): void {
    this.isOpen = true;
    this.root.classList.remove('hidden');
    this.list.scrollTop = 0;
    this.railKey = '';
    this.spindleKey = '';
    this.swapIn = 0;
    this.frame(0);
    focusFirst(this.rail);
  }

  hide(): void {
    this.isOpen = false;
    this.root.classList.add('hidden');
    (document.activeElement as HTMLElement | null)?.blur?.();
  }

  nav(n: UiNav): void {
    if (!this.isOpen) return;
    if (n === 'up' || n === 'left') moveFocus(this.root, -1);
    else if (n === 'down' || n === 'right') moveFocus(this.root, 1);
    else if (n === 'accept') pressFocused(this.root);
  }

  /** Interact, which opened the screen at the rail, closes it again from the keyboard (the pad's A presses what is chosen). */
  action(a: Action): boolean {
    if (!this.isOpen || a !== 'interact' || this.host.device() !== 'kbm') return false;
    this.host.close();
    return true;
  }

  event(ev: SimEvent): void {
    // a swap, a new ticket, a filled one or one taken off the rail: the swap buttons are read again at once
    if (ev.t === 'ticketSwapped' || ev.t === 'ticketPrinted' || ev.t === 'ticketDone' || ev.t === 'ticketGone' || ev.t === 'ticketBack') this.swapIn = 0;
  }

  /** Every display frame while open: the cards follow the rail, progress follows the counters. */
  frame(dt: number): void {
    if (!this.isOpen) return;
    const sim = this.host.sim();
    const s = sim.s;
    const railKey = `${this.lang}|${s.rail.map(idOf).join(',')}`;
    if (railKey !== this.railKey) {
      const focused = this.cards.findIndex((c) => c.swap === document.activeElement);
      this.railKey = railKey;
      this.drawRail(sim);
      this.swapIn = 0;
      // the focus stays on the same place on the rail when a ticket is swapped there
      if (focused >= 0) this.cards[Math.min(focused, this.cards.length - 1)]?.swap.focus({ preventScroll: true });
    }
    for (let i = 0; i < this.cards.length; i++) {
      const c = this.cards[i];
      const rt = s.rail[i];
      const got = Math.min(rt.count, Math.max(0, ticketProgress(sim, rt)));
      if (got === c.got) continue;
      const tx = ticketText(sim, rt);
      c.fill.style.width = `${(tx.frac * 100).toFixed(1)}%`;
      setText(c.count, tx.progress);
      c.got = got;
    }
    this.swapIn -= dt;
    if (this.swapIn <= 0) {
      this.swapIn = SWAP_EVERY;
      for (let i = 0; i < this.cards.length; i++) {
        const st = swapState(sim, i);
        const b = this.cards[i].swap;
        setText(b, st.text);
        b.disabled = !st.ok;
      }
      // an empty rail says whether more tickets are to come
      const word: StrKey = s.rail.length === 0 && deckDone(sim) ? 'tickets.emptyDone' : 'tickets.empty';
      if (this.empty.dataset.key !== word) {
        this.empty.dataset.key = word;
        setText(this.empty, t(word));
      }
    }
    this.rush.classList.toggle('hidden', s.rush === 0);
    const filled = filledTickets(sim);
    setText(this.count, t('tickets.filled', { n: fmtInt(filled.length), total: fmtInt(TICKETS.length) }));
    const spindleKey = `${this.lang}|${filled.join(',')}`;
    if (spindleKey !== this.spindleKey) {
      this.spindleKey = spindleKey;
      this.drawSpindle(filled, s.ticketPaid);
    }
    this.drawHelp();
  }

  private drawRail(sim: Sim): void {
    this.rail.textContent = '';
    this.cards = [];
    const rail = sim.s.rail;
    this.empty.classList.toggle('hidden', rail.length > 0);
    rail.forEach((rt, slot) => {
      const tx = ticketText(sim, rt);
      const root = el('article', 'ticket-card', this.rail);
      const head = el('div', 'check-head', root);
      el('span', 'check-table', head).textContent = tx.table;
      const reward = el('span', 'check-reward', head);
      el('span', 'check-stars', reward).innerHTML = `${STAR}<b>${tx.stars}</b>`;
      el('span', 'check-tip', reward).textContent = tx.tip;
      el('div', 'card-order', root).textContent = tx.order;
      if (tx.where) el('div', 'card-where', root).textContent = tx.where;
      el('div', 'card-note', root).textContent = tx.note;
      const meter = el('div', 'check-meter', root);
      const bar = el('span', 'check-bar', meter);
      const fill = el('span', 'check-fill', bar);
      const count = el('span', 'check-count', meter);
      fill.style.width = `${(tx.frac * 100).toFixed(1)}%`;
      count.textContent = tx.progress;
      const swap = el('button', 'btn card-swap', root);
      swap.type = 'button';
      swap.addEventListener('click', () => {
        if (!swap.disabled) this.host.send({ t: 'swapTicket', slot });
      });
      this.cards.push({ id: idOf(rt), root, fill, count, swap, got: tx.got });
    });
  }

  private drawSpindle(filled: number[], paid: ArrayLike<number>): void {
    this.spindle.textContent = '';
    if (filled.length === 0) {
      el('p', 'spindle-empty', this.spindle).textContent = t('tickets.spindle.empty');
      return;
    }
    // the newest on top, as they land on the spindle
    for (let i = filled.length - 1; i >= 0; i--) {
      const k = filled[i];
      const def = TICKETS[k];
      const row = el('div', 'spindle-row', this.spindle);
      el('span', 'spindle-table', row).textContent = def.table === 0 ? t('ticket.mgmt') : t('ticket.table', { n: def.table });
      el('span', 'spindle-order', row).textContent = t(ticketOrderKey(k), { n: fmtInt(def.count) });
      el('span', 'check-stars', row).innerHTML = `${STAR}<b>${paid[k]}</b>`;
    }
  }

  private drawHelp(): void {
    const pad = this.host.device() === 'pad';
    const key = pad ? 'pad' : `kbm:${this.host.glyph('moveF')}:${this.host.glyph('moveB')}:${this.host.glyph('tickets')}`;
    if (key === this.helpKey) return;
    this.helpKey = key;
    fillRich(
      this.help,
      pad
        ? t('tickets.help.pad', { up: padMark('D↑'), down: padMark('D↓'), act: padMark('A'), back: padMark('B') })
        : t('tickets.help.kbm', { up: keyMark(this.host.glyph('moveF')), down: keyMark(this.host.glyph('moveB')), enter: keyMark('Enter'), close: keyMark(this.host.glyph('tickets')) }),
    );
  }
}
