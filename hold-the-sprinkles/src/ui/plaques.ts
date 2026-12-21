// The board of commendations, opened at the plaques at the Pass: a brass plate
// for each achievement, in the table's order, the Second Helping badges apart.
// A plate that is up says its one dry line and when it went up; one still to
// come is a dull plate that says, in plain words, how it is earned. It only
// reads the simulation.

import { t, type StrKey } from '../i18n/index.ts';
import type { Action, Device, UiNav } from '../platform/input.ts';
import type { Sim } from '../sim/state.ts';
import { el, fillRich, keyMark, padMark, setText } from './dom.ts';
import { focusFirst, moveFocus } from './focusnav.ts';
import { plaqueKeyOf, plaqueView, type PlaqueEntry } from './plaquedata.ts';

export interface PlaquesHost {
  sim(): Sim;
  close(): void;
  device(): Device;
  glyph(a: Action): string;
}

export class PlaquesScreen {
  readonly root: HTMLElement;
  private readonly host: PlaquesHost;
  private readonly list: HTMLElement;
  private readonly count: HTMLElement;
  private readonly board: HTMLElement;
  private readonly badges: HTMLElement;
  private readonly help: HTMLElement;
  private isOpen = false;
  /** What the board was last drawn from: every plaque's state, the kind of shift, and the language. */
  private drawnKey = '';
  private helpKey = '';
  private lang = 0;

  constructor(parent: HTMLElement, host: PlaquesHost) {
    this.host = host;
    this.root = el('div', 'screen plaques hidden', parent);
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'false');
    const menu = el('div', 'menu plq-menu', this.root);
    const head = el('div', 'menu-head', menu);
    el('div', 'menu-title', head).dataset.key = 'plq.title';
    this.count = el('div', 'plq-count', head);
    this.list = el('div', 'menu-list plq-body', menu);
    el('p', 'plq-sub', this.list).dataset.key = 'plq.sub';
    this.board = el('div', 'plq-grid', this.list);
    const sec = el('section', 'plq-badges', this.list);
    el('h3', 'group-title', sec).dataset.key = 'plq.badges';
    this.badges = el('div', 'plq-grid', sec);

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
    focusFirst(this.board);
  }

  hide(): void {
    this.isOpen = false;
    this.root.classList.add('hidden');
    (document.activeElement as HTMLElement | null)?.blur?.();
  }

  /** Up and down move along the plates (the list scrolls with them); there is nothing to press. */
  nav(n: UiNav): void {
    if (!this.isOpen) return;
    if (n === 'up' || n === 'left') moveFocus(this.root, -1);
    else if (n === 'down' || n === 'right') moveFocus(this.root, 1);
  }

  /** Interact, which opened the board, closes it again from the keyboard. */
  action(a: Action): boolean {
    if (!this.isOpen || a !== 'interact' || this.host.device() !== 'kbm') return false;
    this.host.close();
    return true;
  }

  /** Every display frame while open: drawn again when a plaque goes up or the language changes. */
  frame(_dt: number): void {
    if (!this.isOpen) return;
    const sim = this.host.sim();
    const key = `${this.lang}|${plaqueKeyOf(sim)}`;
    if (key !== this.drawnKey) {
      this.drawnKey = key;
      this.draw(sim);
    }
    this.drawHelp();
  }

  private draw(sim: Sim): void {
    const focused = (document.activeElement as HTMLElement | null)?.dataset?.plaque;
    const view = plaqueView(sim);
    setText(this.count, view.count);
    this.board.textContent = '';
    for (const p of view.plaques) this.plate(this.board, p);
    this.badges.textContent = '';
    for (const p of view.badges) this.plate(this.badges, p);
    if (focused) this.list.querySelector<HTMLElement>(`[data-plaque="${focused}"]`)?.focus({ preventScroll: true });
  }

  private plate(grid: HTMLElement, p: PlaqueEntry): void {
    const card = el('article', `plq-plate ${p.state}${p.badge ? ' badge' : ''}`, grid);
    card.tabIndex = 0;
    card.dataset.plaque = String(p.index);
    el('div', 'plq-name', card).textContent = p.name;
    if (p.line !== null) el('div', 'plq-line', card).textContent = p.line;
    el('div', 'plq-how', card).textContent = p.how;
    el('div', 'plq-note', card).textContent = p.note;
  }

  private drawHelp(): void {
    const pad = this.host.device() === 'pad';
    const key = pad ? 'pad' : `kbm:${this.host.glyph('moveF')}:${this.host.glyph('moveB')}:${this.host.glyph('interact')}`;
    if (key === this.helpKey) return;
    this.helpKey = key;
    fillRich(
      this.help,
      pad
        ? t('plq.help.pad', { up: padMark('D↑'), down: padMark('D↓'), back: padMark('B') })
        : t('plq.help.kbm', { up: keyMark(this.host.glyph('moveF')), down: keyMark(this.host.glyph('moveB')), close: keyMark(this.host.glyph('interact')) }),
    );
  }
}
