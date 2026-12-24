// The Time Clock at the Pass, opened with Interact: where the work comes from
// (the player and each crew type, in sprinkles a second and dollars a minute,
// with a trend against the minute before), where the time goes (the last five
// minutes by activity), one plain suggestion, this shift's totals, and a graph
// of the last ten minutes. After the bell it reprints the receipt of the shift
// (ui/ending.ts). It reads the simulation's history and decides nothing.

import { fmtInt, fmtMoney, fmtRate, fmtShare, t, type StrKey } from '../i18n/index.ts';
import type { Action, UiNav } from '../platform/input.ts';
import { TOTAL_SPRINKLES } from '../sim/geom.ts';
import type { Sim } from '../sim/state.ts';
import { activityShares, rateSnapshot, removalSeries, suggestion, type ActivityShares, type RateSnapshot, type Who } from './clockdata.ts';
import { el, fillRich, keyMark, padMark, setText } from './dom.ts';
import { moveFocus, pressFocused } from './focusnav.ts';
import { arrow } from './icons.ts';

export interface ClockHost {
  sim(): Sim;
  close(): void;
  /** Download the shift's run log. */
  exportLog(): void;
  /** After the bell: the receipt of the shift, again. */
  receipt(): void;
  /** The gamepad was used last. */
  pad(): boolean;
  /** Key or button label for an action on the device in use. */
  glyph(a: Action): string;
}

const WHO_KEYS: Record<Who, StrKey> = { you: 'clock.you', ants: 'clock.ants', bots: 'clock.bots', posts: 'clock.posts', flies: 'clock.flies', other: 'clock.other' };
const ACTS = ['work', 'walk', 'pour', 'full', 'idle'] as const;
type Act = (typeof ACTS)[number];
const ACT_KEYS: Record<Act, StrKey> = {
  work: 'clock.act.work',
  walk: 'clock.act.walk',
  pour: 'clock.act.pour',
  full: 'clock.act.full',
  idle: 'clock.act.idle',
};
/** The window the activity bars and the report look at, minutes. */
export const CLOCK_WINDOW_MIN = 5;
/** Seconds between refreshes while the screen is open. */
const REFRESH = 1;
const SVG_NS = 'http://www.w3.org/2000/svg';
const GRAPH_W = 600;
const GRAPH_H = 120;

export class TimeClockScreen {
  readonly root: HTMLElement;
  private readonly host: ClockHost;
  private readonly list: HTMLElement;
  private readonly rates: HTMLElement;
  private readonly actsTitle: HTMLElement;
  private readonly acts = new Map<Act, { fill: HTMLElement; pct: HTMLElement }>();
  private readonly report: HTMLElement;
  private readonly graph: SVGSVGElement;
  private readonly graphMax: HTMLElement;
  private readonly removed: HTMLElement;
  private readonly earned: HTMLElement;
  private readonly tiles: HTMLElement;
  private isOpen = false;
  private refreshIn = 0;
  private ratesKey = '';
  /** The reading of the rates last drawn: the same one the wages and the heads-up panel show (D122). */
  private reading: RateSnapshot | null = null;

  /** Reprint the receipt: there from the bell on. */
  private readonly reprint: HTMLButtonElement;
  private readonly foot: HTMLElement;
  private readonly help: HTMLElement;
  private readonly closeBtn: HTMLButtonElement;

  constructor(parent: HTMLElement, host: ClockHost) {
    this.host = host;
    this.root = el('div', 'screen timeclock hidden', parent);
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'false');
    const menu = el('div', 'menu clock-menu', this.root);
    const head = el('div', 'menu-head', menu);
    el('div', 'menu-title', head).dataset.key = 'clock.title';
    this.list = el('div', 'menu-list clock-body', menu);

    const rates = el('section', 'clock-card clock-rates', this.list);
    this.rates = el('div', 'clock-rate-grid', rates);

    const acts = el('section', 'clock-card clock-acts', this.list);
    this.actsTitle = el('h3', 'group-title', acts);
    for (const a of ACTS) {
      const row = el('div', `clock-act act-${a}`, acts);
      el('span', 'clock-act-label', row).dataset.key = ACT_KEYS[a];
      const bar = el('span', 'clock-bar', row);
      const fill = el('span', 'clock-bar-fill', bar);
      const pct = el('span', 'clock-act-pct', row);
      this.acts.set(a, { fill, pct });
    }

    const report = el('section', 'clock-card clock-report', this.list);
    el('h3', 'group-title', report).dataset.key = 'clock.report';
    this.report = el('p', 'clock-suggestion', report);
    this.report.setAttribute('role', 'status');

    const graph = el('section', 'clock-card clock-graph', this.list);
    el('h3', 'group-title', graph).dataset.key = 'clock.graph';
    const legend = el('div', 'clock-legend', graph);
    el('span', 'swatch you', legend);
    el('span', 'legend-label', legend).dataset.key = 'clock.you';
    el('span', 'swatch crew', legend);
    el('span', 'legend-label', legend).dataset.key = 'clock.crew';
    this.graphMax = el('span', 'clock-graph-max', legend);
    this.graph = document.createElementNS(SVG_NS, 'svg');
    this.graph.setAttribute('viewBox', `0 0 ${GRAPH_W} ${GRAPH_H}`);
    this.graph.setAttribute('preserveAspectRatio', 'none');
    this.graph.setAttribute('aria-hidden', 'true');
    graph.appendChild(this.graph);

    const shift = el('section', 'clock-card clock-shift', this.list);
    el('h3', 'group-title', shift).dataset.key = 'clock.shift';
    const total = (key: StrKey): HTMLElement => {
      const row = el('div', 'clock-total', shift);
      el('span', 'clock-total-label', row).dataset.key = key;
      return el('span', 'clock-total-value', row);
    };
    this.removed = total('clock.removed');
    this.earned = total('clock.earned');
    this.tiles = total('clock.tiles');

    const foot = el('div', 'menu-foot', menu);
    this.foot = foot;
    this.help = el('div', 'menu-help', foot);
    this.reprint = el('button', 'menu-link hidden', foot);
    this.reprint.type = 'button';
    this.reprint.dataset.key = 'clock.reprint';
    this.reprint.addEventListener('click', () => host.receipt());
    const log = el('button', 'menu-link', foot);
    log.type = 'button';
    log.dataset.key = 'clock.exportLog';
    log.addEventListener('click', () => host.exportLog());
    const close = el('button', 'menu-close tag', foot);
    close.type = 'button';
    close.addEventListener('click', () => host.close());
    this.closeBtn = close;
    this.relabel();
  }

  get open(): boolean {
    return this.isOpen;
  }

  relabel(): void {
    for (const e of this.root.querySelectorAll<HTMLElement>('[data-key]')) e.textContent = t(e.dataset.key as StrKey);
    setText(this.actsTitle, t('clock.lastMinutes', { n: CLOCK_WINDOW_MIN }));
    setText(this.root.querySelector('.menu-close') as HTMLElement, t('cat.close'));
    this.ratesKey = '';
    this.reading = null;
    this.refreshIn = 0;
  }

  show(): void {
    this.isOpen = true;
    this.root.classList.remove('hidden');
    this.list.scrollTop = 0;
    this.refreshIn = 0;
    this.frame(0);
    // from the gamepad the focus starts on Close (A on it closes, as B does), not on a button that downloads
    if (this.host.pad()) this.closeBtn.focus({ preventScroll: true });
  }

  hide(): void {
    this.isOpen = false;
    this.root.classList.add('hidden');
    (document.activeElement as HTMLElement | null)?.blur?.();
  }

  /** The pad: up and down read the page on, left and right choose a button at the foot, A presses it. */
  nav(n: UiNav): void {
    if (n === 'up') this.list.scrollTop -= 80;
    else if (n === 'down') this.list.scrollTop += 80;
    else if (n === 'left' || n === 'right') moveFocus(this.foot, n === 'left' ? -1 : 1);
    else if (n === 'accept' && !pressFocused(this.foot)) this.closeBtn.focus({ preventScroll: true });
  }

  /** Interact, which opened it at the clock, closes it again from the keyboard (the pad's A presses what is chosen). */
  action(a: Action): boolean {
    if (!this.isOpen || a !== 'interact' || this.host.pad()) return false;
    this.host.close();
    return true;
  }

  /** The footer names the keys, or the pad's buttons, of the device used last. */
  private drawHelp(): void {
    const h = this.host;
    const text = h.pad()
      ? t('clock.help.pad', { up: padMark('D↑'), down: padMark('D↓'), left: padMark('D←'), right: padMark('D→'), act: padMark('A'), back: padMark('B') })
      : t('clock.help.kbm', { up: keyMark(h.glyph('moveF')), down: keyMark(h.glyph('moveB')), close: keyMark(h.glyph('interact')) });
    if (this.help.dataset.text === text) return;
    this.help.dataset.text = text;
    fillRich(this.help, text);
  }

  /**
   * Once per display frame while the screen is open. The rates change with
   * each new reading, in the same frame as the wages and the heads-up panel;
   * the rest refreshes once a second.
   */
  frame(dt: number): void {
    if (!this.isOpen) return;
    const sim = this.host.sim();
    this.reprint.classList.toggle('hidden', sim.s.endTick < 0);
    this.drawHelp();
    this.drawRates(sim);
    this.refreshIn -= dt;
    if (this.refreshIn > 0) return;
    this.refreshIn = REFRESH;
    const shares = activityShares(sim, CLOCK_WINDOW_MIN * 60);
    this.drawActs(shares);
    const sug = suggestion(sim, shares);
    setText(this.report, sug.key === null ? t('clock.tooEarly') : t(sug.key, { pct: fmtShare(sug.share) }));
    this.drawGraph(sim);
    const s = sim.s;
    setText(this.removed, fmtInt(TOTAL_SPRINKLES - s.remaining));
    setText(this.earned, fmtMoney(s.earned));
    setText(this.tiles, fmtInt(s.tilesDone));
  }

  private drawRates(sim: Sim): void {
    const rates = rateSnapshot(sim);
    if (rates === this.reading) return;
    this.reading = rates;
    const rows = rates.rows;
    const key = `${rows.map((r) => `${r.who}:${fmtRate(r.perSec)}:${fmtMoney(r.mcPerMin)}:${r.trend}`).join('|')}=${fmtRate(rates.perSec)}:${fmtMoney(rates.mcPerMin)}`;
    if (key === this.ratesKey) return;
    this.ratesKey = key;
    const g = this.rates;
    g.textContent = '';
    el('span', 'clock-h', g);
    el('span', 'clock-h num', g).textContent = t('clock.perSec');
    el('span', 'clock-h num', g).textContent = t('clock.perMin');
    el('span', 'clock-h', g);
    for (const r of rows) {
      const who = el('span', 'clock-who', g);
      who.textContent = t(WHO_KEYS[r.who]);
      who.dataset.who = r.who;
      el('span', 'num', g).textContent = fmtRate(r.perSec);
      el('span', 'num', g).textContent = fmtMoney(r.mcPerMin);
      const tr = el('span', `clock-trend trend-${r.trend > 0 ? 'up' : r.trend < 0 ? 'down' : 'flat'}`, g);
      if (r.trend !== 0) tr.innerHTML = arrow(r.trend > 0 ? 'up' : 'down');
    }
    if (rows.length > 1) {
      el('span', 'clock-who total', g).textContent = t('clock.total');
      el('span', 'num total', g).textContent = fmtRate(rates.perSec);
      el('span', 'num total', g).textContent = fmtMoney(rates.mcPerMin);
      el('span', 'total', g);
    }
  }

  private drawActs(shares: ActivityShares): void {
    for (const a of ACTS) {
      const parts = this.acts.get(a)!;
      const v = shares.secs > 0 ? shares[a] : 0;
      parts.fill.style.width = `${(v * 100).toFixed(1)}%`;
      setText(parts.pct, fmtShare(v));
    }
  }

  /** Stacked bars, one per ten seconds: the player below, crew on top. */
  private drawGraph(sim: Sim): void {
    const { you, crew } = removalSeries(sim);
    let max = 0;
    for (let i = 0; i < you.length; i++) max = Math.max(max, you[i] + crew[i]);
    const svg = this.graph;
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    const base = document.createElementNS(SVG_NS, 'line');
    base.setAttribute('x1', '0');
    base.setAttribute('x2', String(GRAPH_W));
    base.setAttribute('y1', String(GRAPH_H - 0.5));
    base.setAttribute('y2', String(GRAPH_H - 0.5));
    base.setAttribute('class', 'graph-base');
    svg.appendChild(base);
    setText(this.graphMax, max > 0 ? t('unit.perSec', { v: fmtRate(max) }) : '');
    if (max <= 0) return;
    const slots = 60;
    const w = GRAPH_W / slots;
    const k = (GRAPH_H - 6) / max;
    const first = slots - you.length;
    for (let i = 0; i < you.length; i++) {
      const x = (first + i) * w + 1;
      const hy = you[i] * k;
      const hc = crew[i] * k;
      if (hy > 0) svg.appendChild(rect(x, GRAPH_H - hy, w - 2, hy, 'bar-you'));
      if (hc > 0) svg.appendChild(rect(x, GRAPH_H - hy - hc, w - 2, hc, 'bar-crew'));
    }
  }
}

function rect(x: number, y: number, w: number, h: number, cls: string): SVGRectElement {
  const r = document.createElementNS(SVG_NS, 'rect');
  r.setAttribute('x', x.toFixed(1));
  r.setAttribute('y', y.toFixed(1));
  r.setAttribute('width', w.toFixed(1));
  r.setAttribute('height', h.toFixed(1));
  r.setAttribute('class', cls);
  return r;
}
