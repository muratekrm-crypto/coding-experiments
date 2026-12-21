// A plaque or badge earned, on the heads-up display (docs/SPEC.md,
// "Achievements": plaques at the Pass). A small brass plate slides in at the
// top right, says which one and its line, and goes; the plaque itself is on
// the board at the Pass from then on. Several earned at once wait their turn;
// past a few, the last one counts the rest. With reduced motion it fades in
// and out where it hangs. It changes nothing.

import { ACHIEVEMENTS } from '../content/achievements.ts';
import { achKey, fmtInt, t } from '../i18n/index.ts';
import { saw } from '../platform/sights.ts';
import { el } from './dom.ts';

/** How long a plate stays, seconds (its CSS animation runs as long). */
export const PLAQUE_CARD_SECONDS = 4.5;
/** Plates that wait their turn; any more are counted on the last one. */
const WAITING = 3;

export class PlaqueCard {
  readonly el: HTMLElement;
  private readonly kind: HTMLElement;
  private readonly title: HTMLElement;
  private readonly line: HTMLElement;
  private readonly more: HTMLElement;
  private readonly queue: number[] = [];
  private extra = 0;
  /** How many the plate up counts besides itself. */
  private rest = 0;
  private timer = 0;
  /** The achievement on the plate while it shows (-1: none). */
  index = -1;
  /** Called with the plate filled in, just before it slides in, so that the heads-up display can find it a place. */
  onShow: (() => void) | null = null;
  /** While this holds, the next plate waits (the heads-up display has no room for it beside another card). */
  wait: (() => boolean) | null = null;

  constructor(parent: HTMLElement) {
    this.el = el('div', 'plaque-card', parent);
    this.el.setAttribute('role', 'status');
    const plate = el('div', 'plaque-plate', this.el);
    this.kind = el('div', 'plaque-kind', plate);
    this.title = el('div', 'plaque-title', plate);
    this.line = el('div', 'plaque-line', plate);
    this.more = el('div', 'plaque-more', plate);
  }

  /** One more earned: shown now, or after those before it. */
  add(index: number): void {
    if (this.timer > 0 || this.queue.length > 0 || this.wait?.()) {
      if (this.queue.length < WAITING) this.queue.push(index);
      else this.extra++;
      return;
    }
    this.show(index);
  }

  /** Forget anything showing or waiting (a new shift on screen). */
  clear(): void {
    this.queue.length = 0;
    this.extra = 0;
    this.timer = 0;
    this.index = -1;
    this.el.classList.remove('show');
  }

  update(dt: number): void {
    if (this.timer > 0) {
      this.timer -= dt;
      if (this.timer > 0) return;
      this.el.classList.remove('show');
      this.index = -1;
    }
    if (this.queue.length === 0 || this.wait?.()) return;
    this.show(this.queue.shift()!);
  }

  /** The plate up goes, to come back first, whole, once there is room again (another card took its place). */
  giveWay(): void {
    if (this.index < 0) return;
    this.queue.unshift(this.index);
    this.index = -1;
    this.timer = 0;
    this.el.classList.remove('show');
  }

  /** The language changed: a plate still up is filled in again in it, where it hangs. */
  relabel(): void {
    if (this.index >= 0) this.fill(this.index, this.rest);
  }

  private fill(index: number, rest: number): void {
    const a = ACHIEVEMENTS[index];
    this.kind.textContent = t(a.badge ? 'hud.badge' : 'hud.plaque');
    this.title.textContent = t(achKey(index, 'name'));
    this.line.textContent = t(achKey(index, 'line'));
    this.more.textContent = rest > 0 ? t('hud.plaqueMore', { n: fmtInt(rest) }) : '';
    this.more.hidden = rest === 0;
  }

  private show(index: number): void {
    saw('plaqueCard');
    const a = ACHIEVEMENTS[index];
    // the last one shown counts any that did not get a plate of their own
    const rest = this.queue.length === 0 ? this.extra : 0;
    this.rest = rest;
    this.fill(index, rest);
    if (rest > 0) this.extra = 0;
    this.el.classList.toggle('badge', a.badge === true);
    this.onShow?.();
    this.el.classList.remove('show');
    void this.el.offsetWidth;
    this.el.classList.add('show');
    this.timer = PLAQUE_CARD_SECONDS;
    this.index = index;
  }
}
