// A find's card on the heads-up display (docs/SPEC.md, the feedback table:
// "the object rises and turns; its card slides in"): a lost-property tag that
// slides in at the right-hand side, stays a few seconds and slides away; with
// reduced motion it fades in and out where it hangs. It shows what finddata.ts
// says; it changes nothing.

import { fmtInt } from '../i18n/index.ts';
import { el } from './dom.ts';
import { findCardText } from './finddata.ts';
import { STAR } from './icons.ts';

/** How long a find's card stays, seconds (its CSS animation runs as long). */
export const FIND_CARD_SECONDS = 6;

export class FindCard {
  readonly el: HTMLElement;
  private readonly head: HTMLElement;
  private readonly stars: HTMLElement;
  private readonly title: HTMLElement;
  private readonly line: HTMLElement;
  private readonly bonus: HTMLElement;
  private readonly cash: HTMLElement;
  private timer = 0;
  /** The find on the card, while it shows (-1: none). */
  find = -1;
  /** Called with the tag filled in, just before it slides in, so that the heads-up display can find it a place. */
  onShow: (() => void) | null = null;

  constructor(parent: HTMLElement) {
    this.el = el('div', 'find-card', parent);
    this.el.setAttribute('role', 'status');
    const tag = el('div', 'find-tag', this.el);
    const h = el('div', 'find-head', tag);
    this.head = el('span', 'find-kind', h);
    this.stars = el('span', 'find-stars check-stars', h);
    this.title = el('div', 'find-title', tag);
    this.line = el('div', 'find-line', tag);
    const foot = el('div', 'find-foot', tag);
    this.bonus = el('span', 'find-bonus', foot);
    this.cash = el('span', 'find-cash', foot);
  }

  show(find: number, stars: number, mc: number): void {
    const tx = findCardText(find, stars, mc);
    this.head.textContent = tx.head;
    this.stars.innerHTML = `${STAR}<b>+${fmtInt(tx.stars)}</b>`;
    this.title.textContent = tx.title;
    this.line.textContent = tx.line;
    this.bonus.textContent = tx.bonus;
    this.cash.textContent = tx.cash ?? '';
    this.cash.hidden = tx.cash === null;
    this.onShow?.();
    this.el.classList.remove('show');
    void this.el.offsetWidth;
    this.el.classList.add('show');
    this.timer = FIND_CARD_SECONDS;
    this.find = find;
  }

  update(dt: number): void {
    if (this.timer <= 0) return;
    this.timer -= dt;
    if (this.timer <= 0) {
      this.el.classList.remove('show');
      this.find = -1;
    }
  }
}
