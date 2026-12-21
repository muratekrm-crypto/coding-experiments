// The "while you were away" receipt (docs/SPEC.md, "Pacing": away progress;
// "Art direction": receipts are thermal paper with a dot-matrix face). It lists
// what the crew did while the page was hidden or closed and how much of the
// absence went on the shift clock. It is a screen like the others: Escape, the
// gamepad's back button or its one button closes it.

import { fmtDuration, fmtInt, fmtMoney, t, zoneNameKey, type StrKey } from '../i18n/index.ts';
import { MAX_ABSENCE_TICKS } from '../platform/away.ts';
import type { UiNav } from '../platform/input.ts';
import { saw } from '../platform/sights.ts';
import type { SimEvent } from '../sim/index.ts';
import { el, setText } from './dom.ts';
import { focusFirst } from './focusnav.ts';

export type AwayEvent = Extract<SimEvent, { t: 'away' }>;

/** The crew rows, in the order the event lists them. */
const CREW_KEYS: readonly StrKey[] = ['away.ants', 'away.bots', 'away.posts', 'away.flies'];

/** An absence shorter than this gets no receipt (it is still credited). */
export const RECEIPT_MIN_TICKS = 60 * 60;

/** True when an absence is worth a receipt: long enough, and the crew did something. */
export function wantsReceipt(ev: AwayEvent): boolean {
  return ev.asked >= RECEIPT_MIN_TICKS && ev.ticks > 0;
}

/**
 * Two absences on one receipt: a second one that came while the receipt was
 * still up is added to it, not printed over it. Times and counts add up; the
 * note says the cap applied if it applied to either, else that the crew ran
 * out of work if they did either time.
 */
export function mergeAway(a: AwayEvent, b: AwayEvent): AwayEvent {
  return {
    t: 'away',
    asked: a.asked + b.asked,
    ticks: a.ticks + b.ticks,
    end: a.end === 'cap' || b.end === 'cap' ? 'cap' : a.end === 'idle' || b.end === 'idle' ? 'idle' : 'back',
    removed: a.removed.map((n, k) => n + b.removed[k]),
    mc: a.mc.map((n, k) => n + b.mc[k]),
    repaid: a.repaid + b.repaid,
    tiles: a.tiles + b.tiles,
    zones: [...a.zones, ...b.zones],
    credit: [...a.credit, ...b.credit],
  };
}

/**
 * The time gone, as the receipt prints it. The page measures an absence up to a
 * day (MAX_ABSENCE_TICKS); one that reached that limit was longer, or the clock
 * jumped, so it reads "at least" rather than a day exactly.
 */
export function goneText(asked: number, long: boolean): string {
  const d = fmtDuration(asked / 60);
  return long ? t('away.goneLong', { d }) : d;
}

/** True when an absence was held to the longest the page measures. */
export function heldToADay(ev: AwayEvent): boolean {
  return ev.asked >= MAX_ABSENCE_TICKS;
}

export class AwayReceipt {
  readonly root: HTMLElement;
  private readonly title: HTMLElement;
  private readonly body: HTMLElement;
  private readonly flavour: HTMLElement;
  private readonly closeBtn: HTMLButtonElement;
  private readonly paper: HTMLElement;
  private ev: AwayEvent | null = null;
  private capMinutes = 30;
  /** An absence on this receipt reached the longest the page measures (a day): it says "at least". */
  private long = false;

  constructor(parent: HTMLElement, host: { close(): void }) {
    this.root = el('div', 'screen away hidden', parent);
    this.root.setAttribute('role', 'dialog');
    const paper = el('div', 'receipt away-paper', this.root);
    this.paper = paper;
    this.title = el('div', 'receipt-title', paper);
    this.title.id = 'away-title';
    this.root.setAttribute('aria-labelledby', this.title.id);
    this.body = el('div', 'receipt-body', paper);
    this.flavour = el('div', 'receipt-flavour', paper);
    this.closeBtn = el('button', 'menu-close tag away-close', paper);
    this.closeBtn.type = 'button';
    this.closeBtn.addEventListener('click', () => host.close());
    this.relabel();
  }

  /** Print the receipt for an absence. `capMinutes` is the most one absence counts for. */
  fill(ev: AwayEvent, capMinutes: number): void {
    this.ev = ev;
    this.capMinutes = capMinutes;
    this.long = heldToADay(ev);
    this.print();
    saw('receipt');
  }

  /** Another absence while the receipt is still up: added to it (D125). */
  add(ev: AwayEvent): void {
    if (!this.ev) return;
    this.ev = mergeAway(this.ev, ev);
    this.long ||= heldToADay(ev);
    this.print();
    saw('receipt');
  }

  relabel(): void {
    setText(this.title, t('away.title'));
    setText(this.flavour, t('away.flavour'));
    setText(this.closeBtn, t('away.close'));
    if (this.ev) this.print();
  }

  private print(): void {
    const ev = this.ev!;
    const b = this.body;
    b.textContent = '';
    const row = (label: string, ...values: string[]): void => {
      const r = el('div', 'receipt-row', b);
      el('span', 'receipt-label', r).textContent = label;
      for (const v of values) el('span', 'receipt-value', r).textContent = v;
    };
    const note = (text: string): void => {
      el('div', 'receipt-note', b).textContent = text;
    };
    const rule = (): void => {
      el('div', 'receipt-rule', b);
    };
    row(t('away.gone'), goneText(ev.asked, this.long));
    row(t('away.credited'), fmtDuration(ev.ticks / 60));
    if (ev.end === 'cap') note(t('away.end.cap', { max: fmtDuration(this.capMinutes * 60) }));
    else if (ev.end === 'idle') note(t('away.end.idle'));
    rule();
    let n = 0;
    let mc = 0;
    for (let k = 0; k < CREW_KEYS.length; k++) {
      n += ev.removed[k];
      mc += ev.mc[k];
      if (ev.removed[k] > 0 || ev.mc[k] > 0) row(t(CREW_KEYS[k]), fmtInt(ev.removed[k]), fmtMoney(ev.mc[k]));
    }
    if (ev.tiles > 0) row(t('away.tiles'), fmtInt(ev.tiles));
    for (const z of ev.zones) note(t('away.zone', { zone: t(zoneNameKey(z)) }));
    for (const z of ev.credit) note(t('away.cert', { zone: t(zoneNameKey(z)) }));
    if (ev.repaid > 0) row(t('away.repaid'), fmtMoney(ev.repaid));
    rule();
    row(t('away.total'), fmtInt(n), fmtMoney(mc));
  }

  show(): void {
    this.root.classList.remove('hidden');
    focusFirst(this.root, this.closeBtn);
  }

  hide(): void {
    this.root.classList.add('hidden');
    (document.activeElement as HTMLElement | null)?.blur?.();
  }

  /** The pad: up and down read a long receipt on (it scrolls), A closes it as B does. */
  nav(n: UiNav): void {
    if (n === 'up' || n === 'down') this.paper.scrollTop += n === 'up' ? -80 : 80;
    else if (n === 'accept') this.closeBtn.click();
  }
}
