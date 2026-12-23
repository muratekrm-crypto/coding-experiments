// The Lost & Found screen, opened at the shelf at the Pass: what the donut has
// given back so far, zone by zone. Each find picked up is a manila tag with its
// name, its one dry line, its bonus and the stars it paid; each one still out
// there is a blank tag that says only whether it is marked on the map (crew do
// not report what they uncover, so neither does this). Above them, the bonuses
// in effect; below them, the Hair's place, which is on no list. It only reads
// the simulation.

import { FINDS } from '../content/finds.ts';
import { t, type StrKey } from '../i18n/index.ts';
import type { Action, Device, UiNav } from '../platform/input.ts';
import type { Sim } from '../sim/state.ts';
import { el, fillRich, keyMark, padMark, setText } from './dom.ts';
import { focusFirst, moveFocus } from './focusnav.ts';
import { STAR } from './icons.ts';
import { showPhoto } from './photos.ts';
import { shelfKeyOf, shelfView, type ShelfEntry } from './finddata.ts';

export interface LostFoundHost {
  sim(): Sim;
  close(): void;
  device(): Device;
  glyph(a: Action): string;
}

export class LostFoundScreen {
  readonly root: HTMLElement;
  private readonly host: LostFoundHost;
  private readonly list: HTMLElement;
  private readonly count: HTMLElement;
  private readonly bonuses: HTMLElement;
  private readonly zones: HTMLElement;
  private readonly help: HTMLElement;
  private isOpen = false;
  /** What the tags were last drawn from: every find's state, the fork, and the language. */
  private drawnKey = '';
  private helpKey = '';
  private lang = 0;

  constructor(parent: HTMLElement, host: LostFoundHost) {
    this.host = host;
    this.root = el('div', 'screen lostfound hidden', parent);
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'false');
    const menu = el('div', 'menu lf-menu', this.root);
    const head = el('div', 'menu-head', menu);
    el('div', 'menu-title', head).dataset.key = 'lf.title';
    this.count = el('div', 'lf-count', head);
    this.list = el('div', 'menu-list lf-body', menu);
    el('p', 'lf-sub', this.list).dataset.key = 'lf.sub';
    const effect = el('section', 'lf-effect', this.list);
    el('h3', 'group-title', effect).dataset.key = 'lf.effect';
    this.bonuses = el('div', 'lf-bonuses', effect);
    this.zones = el('div', 'lf-zones', this.list);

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
    this.drawnKey = '';
    this.helpKey = '';
  }

  show(): void {
    this.isOpen = true;
    this.root.classList.remove('hidden');
    this.list.scrollTop = 0;
    this.drawnKey = '';
    this.frame(0);
    focusFirst(this.zones);
  }

  hide(): void {
    this.isOpen = false;
    this.root.classList.add('hidden');
    (document.activeElement as HTMLElement | null)?.blur?.();
  }

  /** Up and down move along the tags (the list scrolls with them); there is nothing to press. */
  nav(n: UiNav): void {
    if (!this.isOpen) return;
    if (n === 'up' || n === 'left') moveFocus(this.root, -1);
    else if (n === 'down' || n === 'right') moveFocus(this.root, 1);
  }

  /** Interact, which opened the screen at the shelf, closes it again from the keyboard. */
  action(a: Action): boolean {
    if (!this.isOpen || a !== 'interact' || this.host.device() !== 'kbm') return false;
    this.host.close();
    return true;
  }

  /** Every display frame while open: drawn again when a find changes state, the fork grows, or the language changes. */
  frame(_dt: number): void {
    if (!this.isOpen) return;
    const sim = this.host.sim();
    const key = `${this.lang}|${shelfKeyOf(sim)}`;
    if (key !== this.drawnKey) {
      this.drawnKey = key;
      this.draw(sim);
    }
    this.drawHelp();
  }

  private draw(sim: Sim): void {
    const focused = (document.activeElement as HTMLElement | null)?.dataset?.find;
    const view = shelfView(sim);
    setText(this.count, view.count);
    this.bonuses.textContent = '';
    if (view.bonuses.length === 0) el('p', 'lf-none', this.bonuses).textContent = t('lf.effect.none');
    for (const b of view.bonuses) el('span', 'lf-bonus', this.bonuses).textContent = b;
    this.zones.textContent = '';
    for (const z of view.zones) {
      const sec = el('section', 'lf-zone', this.zones);
      const h = el('h3', 'group-title', sec);
      el('span', 'lf-zone-name', h).textContent = z.name;
      el('span', 'lf-zone-n', h).textContent = z.count;
      const grid = el('div', 'lf-grid', sec);
      for (const e of z.entries) this.tag(grid, e);
    }
    const sec = el('section', 'lf-zone lf-unlisted', this.zones);
    el('h3', 'group-title', sec).textContent = t('lf.unlisted');
    this.tag(el('div', 'lf-grid', sec), view.hair);
    if (focused) this.zones.querySelector<HTMLElement>(`[data-find="${focused}"]`)?.focus({ preventScroll: true });
  }

  private tag(grid: HTMLElement, e: ShelfEntry): void {
    const card = el('article', `lf-tag ${e.state}`, grid);
    card.tabIndex = 0;
    card.dataset.find = String(e.find);
    // (what is still out there stays a secret: it has no picture)
    if (e.name !== null) showPhoto(el('div', 'lf-pic', card), `find.${FINDS[e.find].id}`);
    const text = el('div', 'lf-text', card);
    const head = el('div', 'lf-head', text);
    el('span', 'lf-name', head).textContent = e.name ?? '?';
    el('span', 'lf-stars', head).innerHTML = `${STAR}<b>${e.stars}</b>`;
    if (e.line !== null) el('div', 'lf-line', text).textContent = e.line;
    if (e.bonus !== null) el('div', 'lf-bonus-line', text).textContent = e.bonus;
    if (e.where !== null) el('div', 'lf-where', text).textContent = e.where;
  }

  private drawHelp(): void {
    const pad = this.host.device() === 'pad';
    const key = pad ? 'pad' : `kbm:${this.host.glyph('moveF')}:${this.host.glyph('moveB')}:${this.host.glyph('interact')}`;
    if (key === this.helpKey) return;
    this.helpKey = key;
    fillRich(
      this.help,
      pad
        ? t('lf.help.pad', { up: padMark('D↑'), down: padMark('D↓'), back: padMark('B') })
        : t('lf.help.kbm', { up: keyMark(this.host.glyph('moveF')), down: keyMark(this.host.glyph('moveB')), close: keyMark(this.host.glyph('interact')) }),
    );
  }
}
