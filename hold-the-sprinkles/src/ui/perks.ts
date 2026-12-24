// The house rules screen, opened at the chalkboard at the Pass: the Gold Stars
// free to spend and where they came from, then every house rule (perk) written
// out, in force first, then those on offer, then those still to come, each with
// its price and its button (take, put back, or why not). A rule goes back for
// all its stars at any time, so the screen says so up front. It reads the
// simulation and sends commands; the rules decide.

import { PERKS } from '../content/perks.ts';
import { t, type StrKey } from '../i18n/index.ts';
import type { Action, Device, UiNav } from '../platform/input.ts';
import { atPass } from '../sim/catalog.ts';
import type { Sim, SimEvent } from '../sim/state.ts';
import type { Command } from '../sim/step.ts';
import { el, fillRich, keyMark, padMark, setText } from './dom.ts';
import { focusFirst, moveFocus, pressFocused } from './focusnav.ts';
import { STAR } from './icons.ts';
import { PERK_GROUPS, perkBoard, perkKeyOf, starLines, type PerkGroup } from './perkdata.ts';

export interface PerksHost {
  sim(): Sim;
  send(cmd: Command): void;
  close(): void;
  device(): Device;
  glyph(a: Action): string;
}

const GROUP_KEYS: Record<PerkGroup, StrKey> = { held: 'perks.group.held', open: 'perks.group.open', locked: 'perks.group.locked' };

export class PerksScreen {
  readonly root: HTMLElement;
  private readonly host: PerksHost;
  private readonly list: HTMLElement;
  private readonly free: HTMLElement;
  private readonly earned: HTMLElement;
  private readonly groups: HTMLElement;
  private readonly help: HTMLElement;
  private isOpen = false;
  /** What the cards were last drawn from: stars, rules held, the Pass, and the language. */
  private drawnKey = '';
  private helpKey = '';
  private lang = 0;

  constructor(parent: HTMLElement, host: PerksHost) {
    this.host = host;
    this.root = el('div', 'screen perks hidden', parent);
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'false');
    const menu = el('div', 'menu perks-menu', this.root);
    const head = el('div', 'menu-head', menu);
    el('div', 'menu-title', head).dataset.key = 'perks.title';
    this.free = el('div', 'perks-free', head);
    this.list = el('div', 'menu-list perks-body', menu);
    el('p', 'perks-sub', this.list).dataset.key = 'perks.sub';
    this.earned = el('p', 'perks-earned', this.list);
    this.groups = el('div', 'perks-groups', this.list);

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
    focusFirst(this.groups);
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

  /** Interact, which opened the board, closes it again from the keyboard (the pad's A takes or puts back). */
  action(a: Action): boolean {
    if (!this.isOpen || a !== 'interact' || this.host.device() !== 'kbm') return false;
    this.host.close();
    return true;
  }

  event(ev: SimEvent): void {
    // a rule taken or put back, or a star earned: drawn again at the next frame
    if (ev.t === 'perk' || ev.t === 'stars' || ev.t === 'refused') this.drawnKey = '';
  }

  /** Every display frame while open: redrawn when the stars, the rules held or the language change. */
  frame(_dt: number): void {
    if (!this.isOpen) return;
    const sim = this.host.sim();
    const key = `${this.lang}|${atPass(sim) ? 1 : 0}|${perkKeyOf(sim)}`;
    if (key !== this.drawnKey) {
      this.drawnKey = key;
      this.draw(sim);
    }
    this.drawHelp();
  }

  private draw(sim: Sim): void {
    // the focus stays with the same rule when it moves between groups
    const focused = (document.activeElement as HTMLElement | null)?.dataset?.perk;
    const lines = starLines(sim);
    this.free.innerHTML = STAR;
    el('span', 'perks-free-n', this.free).textContent = lines.free;
    setText(this.earned, lines.earned);
    this.groups.textContent = '';
    const board = perkBoard(sim);
    for (const g of PERK_GROUPS) {
      const views = board.filter((v) => v.group === g);
      if (views.length === 0) continue;
      const sec = el('section', `perk-group ${g}`, this.groups);
      el('h3', 'group-title', sec).textContent = t(GROUP_KEYS[g]);
      const grid = el('div', 'perk-grid', sec);
      for (const v of views) {
        const card = el('article', `perk-card ${g}`, grid);
        const head = el('div', 'perk-head', card);
        el('span', 'perk-name', head).textContent = v.name;
        el('span', 'perk-price', head).innerHTML = `${STAR}<b>${v.price}</b>`;
        el('div', 'perk-rule', card).textContent = v.rule;
        el('div', 'perk-flavour', card).textContent = v.flavour;
        const b = el('button', `btn perk-btn${v.on ? '' : ' back'}`, card);
        b.type = 'button';
        b.dataset.perk = PERKS[v.idx].id;
        b.textContent = v.button;
        b.disabled = !v.ok;
        b.addEventListener('click', () => {
          if (!b.disabled) this.host.send({ t: 'perk', id: PERKS[v.idx].id, on: v.on });
        });
      }
    }
    if (focused) this.groups.querySelector<HTMLElement>(`[data-perk="${focused}"]`)?.focus({ preventScroll: false });
  }

  private drawHelp(): void {
    const pad = this.host.device() === 'pad';
    const key = pad ? 'pad' : `kbm:${this.host.glyph('moveF')}:${this.host.glyph('moveB')}:${this.host.glyph('interact')}`;
    if (key === this.helpKey) return;
    this.helpKey = key;
    // Interact on Enter: that key chooses here, so the one named for closing is Escape
    const closer = this.host.glyph(this.host.glyph('interact') === 'Enter' ? 'pause' : 'interact');
    fillRich(
      this.help,
      pad
        ? t('perks.help.pad', { up: padMark('D↑'), down: padMark('D↓'), act: padMark('A'), back: padMark('B') })
        : t('perks.help.kbm', { up: keyMark(this.host.glyph('moveF')), down: keyMark(this.host.glyph('moveB')), enter: keyMark('Enter'), close: keyMark(closer) }),
    );
  }
}
