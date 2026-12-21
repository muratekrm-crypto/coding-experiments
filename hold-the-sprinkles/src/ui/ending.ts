// The receipt at the ending (docs/SPEC.md, "The ending": "Credits roll over a
// receipt of the run: time, sprinkles by type and by source, money, distance
// walked, a graph of progress over time, the review card"; "Receipts (sales,
// away progress, the ending) are thermal paper with a dot-matrix face"). It
// prints a few seconds after the bell (app/ending.ts) and can be reprinted from
// the Time Clock. The paper rolls up by itself, slowly, the credits at its foot,
// until the player scrolls it themselves or it reaches the end; with reduced
// motion it stays still. It is a screen like the others: Escape, the gamepad's
// back button or its one button closes it, and the world goes on behind it.
// Once the shift is over it also offers a Second Helping (docs/SPEC.md, "After
// the ending"), and prints the best time for this kind of shift on this device,
// the plaques held and the Staff Party Fund's decorations.

import { CREDITS, CREDIT_GROUPS, type CreditGroup } from '../content/credits.ts';
import { achKey, fmtFixed, fmtInt, fmtMoney, modeKey, partyKey, t, upper, type StrKey } from '../i18n/index.ts';
import { fmtClock } from '../i18n/format.ts';
import type { UiNav } from '../platform/input.ts';
import { TOTAL_SPRINKLES } from '../sim/geom.ts';
import { MODE_FIRST } from '../sim/modes.ts';
import { TICK_HZ, type Sim } from '../sim/state.ts';
import { el, setText } from './dom.ts';
import { focusFirst, moveFocus } from './focusnav.ts';
import { STAR } from './icons.ts';
import { graphPath, receiptOf, type Receipt } from './receiptdata.ts';

/** The roll: it waits this long, seconds, then the paper moves up this many pixels a second. */
export const ROLL_WAIT = 1.6;
export const ROLL_SPEED = 26;
/** How far one press of up or down scrolls, pixels. */
const STEP = 80;

const GROUP_KEYS: Record<CreditGroup, StrKey> = { code: 'credits.code', type: 'credits.type', tools: 'credits.tools' };

/** The graph's box, in the SVG's own units. */
const GRAPH_W = 300;
const GRAPH_H = 120;

/** What the receipt asks of the game around it. */
export interface EndingHost {
  sim(): Sim;
  close(): void;
  reducedMotion(): boolean;
  /** The best time for a kind of shift on this device, ticks of the shift clock, or null. */
  best(mode: number): number | null;
  /** A Second Helping after this finished shift. */
  seconds(): void;
}

/** Metres walked or driven, as the receipt prints them: metres under a kilometre, then kilometres to one place. */
export function walkedText(m: number): string {
  return m < 1000 ? t('unit.m', { v: fmtInt(Math.floor(m)) }) : t('unit.km', { v: fmtFixed(Math.floor(m / 100) / 10, 1) });
}

export class EndingScreen {
  readonly root: HTMLElement;
  private readonly paper: HTMLElement;
  private readonly body: HTMLElement;
  private readonly closeBtn: HTMLButtonElement;
  private readonly secondsBtn: HTMLButtonElement;
  private readonly actions: HTMLElement;
  private readonly host: EndingHost;
  private open = false;
  /** The roll: seconds until it starts, and where it has scrolled the paper to (-1: stopped). */
  private wait = 0;
  private rollAt = -1;

  constructor(parent: HTMLElement, host: EndingHost) {
    this.host = host;
    this.root = el('div', 'screen ending hidden', parent);
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-labelledby', 'ending-title');
    const roll = el('div', 'ending-roll', this.root);
    this.paper = el('div', 'receipt ending-paper', roll);
    this.paper.tabIndex = -1;
    this.body = el('div', 'receipt-body', this.paper);
    this.actions = el('div', 'ending-actions', roll);
    this.closeBtn = el('button', 'menu-close tag ending-close', this.actions);
    this.closeBtn.type = 'button';
    this.closeBtn.addEventListener('click', () => host.close());
    this.secondsBtn = el('button', 'menu-close tag ending-seconds hidden', this.actions);
    this.secondsBtn.type = 'button';
    this.secondsBtn.addEventListener('click', () => host.seconds());
    // the player's own hand on the paper stops the roll
    const stop = (): void => {
      this.rollAt = -1;
    };
    for (const ev of ['wheel', 'touchstart', 'pointerdown', 'keydown']) this.paper.addEventListener(ev, stop, { passive: true });
    this.relabel();
  }

  /** Is the paper rolling by itself? (For tests.) */
  get rolling(): boolean {
    return this.rollAt >= 0;
  }

  relabel(): void {
    setText(this.closeBtn, t('receipt.close'));
    setText(this.secondsBtn, t('receipt.seconds'));
    if (this.open) this.print(receiptOf(this.host.sim()));
  }

  show(): void {
    this.open = true;
    this.root.classList.remove('hidden');
    const r = receiptOf(this.host.sim());
    this.print(r);
    // a Second Helping follows a finished shift
    this.secondsBtn.classList.toggle('hidden', !r.ended);
    this.paper.scrollTop = 0;
    this.wait = ROLL_WAIT;
    this.rollAt = this.host.reducedMotion() ? -1 : 0;
    focusFirst(this.root, this.closeBtn);
  }

  hide(): void {
    this.open = false;
    this.rollAt = -1;
    this.root.classList.add('hidden');
    (document.activeElement as HTMLElement | null)?.blur?.();
  }

  nav(n: UiNav): void {
    if (n === 'up' || n === 'down') {
      this.rollAt = -1;
      this.paper.scrollTop += n === 'up' ? -STEP : STEP;
    } else if (n === 'left' || n === 'right') moveFocus(this.actions, n === 'left' ? -1 : 1);
    else if (n === 'accept') {
      const at = document.activeElement;
      if (at === this.secondsBtn && !this.secondsBtn.classList.contains('hidden')) this.secondsBtn.click();
      else this.closeBtn.click();
    }
  }

  /** Every display frame: the roll. */
  frame(dt: number): void {
    if (!this.open || this.rollAt < 0) return;
    // a scroll that was not the roll's (the scroll bar dragged, a key) stops it
    if (Math.abs(this.paper.scrollTop - Math.round(this.rollAt)) > 3) {
      this.rollAt = -1;
      return;
    }
    if (this.wait > 0) {
      this.wait -= dt;
      return;
    }
    const end = this.paper.scrollHeight - this.paper.clientHeight;
    this.rollAt = Math.min(end, this.rollAt + ROLL_SPEED * Math.min(dt, 0.1));
    this.paper.scrollTop = Math.round(this.rollAt);
    if (this.rollAt >= end) this.rollAt = -1;
  }

  private print(r: Receipt): void {
    const b = this.body;
    b.textContent = '';
    const line = (cls: string, text: string, parent: HTMLElement = b): HTMLElement => {
      const e = el('div', cls, parent);
      e.textContent = text;
      return e;
    };
    const row = (label: string, value: string): void => {
      const e = el('div', 'receipt-row', b);
      el('span', 'receipt-label', e).textContent = label;
      el('span', 'receipt-value', e).textContent = value;
    };
    const rule = (): void => {
      el('div', 'receipt-rule', b);
    };
    const head = (key: StrKey): void => {
      line('receipt-head', upper(t(key)));
    };

    // the header: the diner, the order that started it all, and its stamp
    line('receipt-diner', upper(t('app.diner')));
    const title = line('receipt-title', t('receipt.title'));
    title.id = 'ending-title';
    const order = el('div', 'receipt-order', b);
    for (const k of ['ticket.order.table', 'ticket.order.item', 'ticket.order.note'] as const) line('receipt-order-line', t(k), order);
    line('receipt-stamp', t('receipt.stamp'), order);
    rule();
    row(t('receipt.shift'), fmtClock(r.secs));
    line('receipt-note', t('receipt.shiftNote'));
    if (r.mode !== MODE_FIRST) row(t('receipt.mode'), t(modeKey(r.mode)));
    const best = r.ended ? this.host.best(r.mode) : null;
    if (best !== null) {
      row(t('receipt.best'), fmtClock(best / TICK_HZ));
      if (best === r.ticks) line('receipt-note', t('receipt.bestMine'));
    }
    rule();

    // the sprinkles: every one accounted for, by type and by who took them
    head('receipt.ledger');
    row(t('receipt.start'), fmtInt(TOTAL_SPRINKLES));
    row(t('receipt.removed'), fmtInt(r.removed));
    row(t('receipt.added'), fmtInt(0));
    row(t('receipt.left'), fmtInt(TOTAL_SPRINKLES - r.removed));
    rule();
    head('receipt.byType');
    for (const l of r.byType) row(t(l.key), fmtInt(l.n));
    rule();
    head('receipt.bySource');
    for (const l of r.bySource) row(t(l.key), fmtInt(l.n));
    rule();

    // the wages, and the walking
    head('receipt.money');
    row(t('receipt.earned'), fmtMoney(r.earned));
    row(t('receipt.kept'), fmtMoney(r.money));
    row(t('receipt.walked'), walkedText(r.walked));
    rule();

    // the Staff Party Fund, once the catalog is bought out: what the spare wages paid in, and the decorations up so far
    if (r.fund) {
      head('receipt.party');
      row(t('receipt.fundPaid'), fmtMoney(r.fundMc));
      if (r.party === 0) line('receipt-note', t('receipt.partyNone'));
      for (let i = 0; i < r.party; i++) line('receipt-party', t(partyKey(i, 'name')));
      rule();
    }

    // the graph: sprinkles left over the shift, in dots
    head('receipt.graph');
    const g = el('div', 'receipt-graph', b);
    line('receipt-axis receipt-axis-top', fmtInt(TOTAL_SPRINKLES), g);
    g.appendChild(this.graph(r));
    const foot = el('div', 'receipt-axis receipt-axis-foot', g);
    el('span', '', foot).textContent = t('receipt.graphStart');
    el('span', '', foot).textContent = t('receipt.graphEnd', { time: fmtClock(r.secs) });
    rule();

    // the review card
    head('receipt.review');
    const stars = el('div', 'receipt-stars', b);
    stars.setAttribute('role', 'img');
    stars.setAttribute('aria-label', t('receipt.stars', { n: r.review }));
    for (let i = 0; i < 5; i++) {
      const s = el('span', i < r.review ? 'receipt-star' : 'receipt-star off', stars);
      s.innerHTML = STAR;
    }
    line('receipt-quote', r.review >= 5 ? t('receipt.review.5') : t('receipt.review.4'));
    rule();

    // the plaques at the Pass, and a Second Helping's badges
    head('receipt.plaques');
    row(t('receipt.plaquesHeld'), t('receipt.plaquesValue', { n: r.plaques, total: r.plaquesTotal }));
    for (const i of r.badges) row(t('receipt.badge'), t(achKey(i, 'name')));
    rule();

    // the credits, rolling up over the foot of it
    line('receipt-title', t('credits.title'));
    head('credits.made');
    line('receipt-credit-maker', t('credits.maker'));
    for (const grp of CREDIT_GROUPS) {
      head(GROUP_KEYS[grp]);
      for (const c of CREDITS.filter((x) => x.group === grp)) {
        const e = el('div', 'receipt-row', b);
        // proper names and licence names: the same in every language
        e.translate = false;
        el('span', 'receipt-label', e).textContent = c.name;
        el('span', 'receipt-value receipt-licence', e).textContent = c.licence;
      }
    }
    line('receipt-note', t('credits.handmade'));
    rule();
    line('receipt-flavour', t('receipt.flavour'));
    line('receipt-thanks', t('receipt.thanks'));
  }

  /** The progress graph as an SVG: a dotted line from all of them at clock-in to none at the bell. */
  private graph(r: Receipt): SVGSVGElement {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `-4 -4 ${GRAPH_W + 8} ${GRAPH_H + 8}`);
    svg.setAttribute('class', 'receipt-graph-svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', t('receipt.graph'));
    const axes = document.createElementNS(NS, 'polyline');
    axes.setAttribute('points', `0,0 0,${GRAPH_H} ${GRAPH_W},${GRAPH_H}`);
    axes.setAttribute('class', 'receipt-graph-axes');
    svg.appendChild(axes);
    const pts = graphPath(r.graph, GRAPH_W, GRAPH_H, 2);
    // a single point (a receipt read before anything was done) draws as a dot
    if (pts.length === 1) pts.push([pts[0][0] + 0.01, pts[0][1]]);
    const path = document.createElementNS(NS, 'polyline');
    path.setAttribute('points', pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' '));
    path.setAttribute('class', 'receipt-graph-line');
    svg.appendChild(path);
    return svg;
  }
}
