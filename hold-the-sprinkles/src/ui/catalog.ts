// The Supply Locker's catalog: a laminated menu with one page per branch, items
// as rows with a picture, level pips, the current and next value, a price tag
// and (where it can be computed honestly) a payback line. Buying is one input;
// holding it buys again and again. The world keeps running while it is open.
// It reads the simulation and sends commands; it never changes the game itself.

import { BRANCHES, CATALOG, CERT_ITEM, catalogIndex, groupsOf, levelCount, type Branch, type CatalogItem } from '../content/catalog.ts';
import type { StatKey } from '../content/stats.ts';
import { branchKey, catKey, fmtMoney, fmtPrice, fmtShare, groupKey, t, zoneNameKey } from '../i18n/index.ts';
import type { Action, UiNav } from '../platform/input.ts';
import { saw } from '../platform/sights.ts';
import { itemState, missingNeed, nextPrice, requirementsMet, shareReached } from '../sim/catalog.ts';
import { rowOffered } from '../sim/modes.ts';
import { freeToPlace, type PlaceKind } from '../sim/place.ts';
import type { Sim, SimEvent } from '../sim/state.ts';
import type { Command } from '../sim/step.ts';
import { el, fillRich, keyMark, padMark, setText } from './dom.ts';
import { MARK_AFFORD, MARK_LOCK, MARK_MAX, MARK_NEAR, MARK_SHORT, arrow, itemPicture } from './icons.ts';
import { showPhoto } from './photos.ts';
import { itemValues, paybackText, standingOf } from './values.ts';

/** From this share of the price on, an item counts as nearly affordable. */
export const NEAR_SHARE = 0.7;
/** Hold to buy: first repeat after this long, then one purchase per interval. */
const HOLD_FIRST = 0.35;
const HOLD_EVERY = 0.12;
/** A repeat due within this much of the frame counts as due (frame times added up are not exact: 21 sixtieths fall short of 0.35). */
const HOLD_SLACK = 1e-6;
/** Locked items shown per group: the next one or two, no more. */
const LOCKED_SHOWN = 2;

/** Which placeable a level hands out, by the stat it raises. */
const PLACE_BY_STAT: Partial<Record<StatKey, PlaceKind>> = { inletPermits: 'inlet', antsUnlocked: 'colony', antColonies: 'colony' };

export type RowState = 'affordable' | 'near' | 'short' | 'locked' | 'maxed';

/** The state a row shows: the rules' item state, with "nearly affordable" split out. */
export function rowState(sim: Sim, idx: number): RowState {
  const st = itemState(sim, idx);
  if (st === 'planned' || st === 'closed' || st === 'locked') return 'locked';
  if (st === 'maxed' || st === 'affordable') return st;
  return sim.s.money >= NEAR_SHARE * nextPrice(sim, idx) ? 'near' : 'short';
}

/** A branch is open once any of its items can be bought or has been. */
export function branchOpen(sim: Sim, b: Branch): boolean {
  for (let i = 0; i < CATALOG.length; i++) {
    const item = CATALOG[i];
    if (item.branch === b && rowOffered(sim.s.mode, item) && (sim.s.levels[i] > 0 || requirementsMet(sim, item))) return true;
  }
  return false;
}

/** The rows a page shows, in table order: everything open or bought, plus the next one or two locked per group. */
export function visibleItems(sim: Sim, b: Branch): number[] {
  const out: number[] = [];
  for (const g of groupsOf(b)) {
    let locked = 0;
    for (let i = 0; i < CATALOG.length; i++) {
      const item = CATALOG[i];
      // planned rows, and the crew under the No Crew modifier, are not offered at all
      if (item.branch !== b || item.group !== g || !rowOffered(sim.s.mode, item)) continue;
      if (sim.s.levels[i] === 0 && !requirementsMet(sim, item)) {
        if (locked >= LOCKED_SHOWN) continue;
        locked++;
      }
      out.push(i);
    }
  }
  return out;
}

const MARKS: Record<RowState, string> = { affordable: MARK_AFFORD, near: MARK_NEAR, short: MARK_SHORT, locked: MARK_LOCK, maxed: MARK_MAX };

interface Row {
  idx: number;
  item: CatalogItem;
  root: HTMLElement;
  group: HTMLElement;
  pips: HTMLElement;
  values: HTMLElement;
  payback: HTMLElement;
  buy: HTMLButtonElement;
  mark: HTMLElement;
  price: HTMLElement;
  bar: HTMLElement;
  needs: HTMLElement;
  place: HTMLButtonElement;
  placeKind: PlaceKind | null;
  stamp: HTMLElement;
  shown: string;
}

export interface CatalogHost {
  sim(): Sim;
  send(cmd: Command): void;
  /** Key or button label for an action on the device in use. */
  glyph(action: 'catalog' | 'pause'): string;
  /** The gamepad was used last: the footer names its buttons. */
  pad(): boolean;
  paybackOn(): boolean;
  /** True while the gamepad's accept button is held (hold to buy on a pad). */
  acceptHeld(): boolean;
  close(): void;
  /** Leave the catalog carrying a new inlet or colony to put down. */
  place(kind: PlaceKind): void;
}

export class CatalogScreen {
  readonly root: HTMLElement;
  /** The focus is a row of the page (this.focus), kept here: a bought-out row's button is disabled but stays focused. */
  readonly ownFocus = true;
  private readonly host: CatalogHost;
  private readonly tabs = new Map<Branch, HTMLButtonElement>();
  private readonly pages = new Map<Branch, HTMLElement>();
  private readonly groupHeads = new Map<string, HTMLElement>();
  private readonly rows: Row[] = [];
  private readonly list: HTMLElement;
  private readonly wages: HTMLElement;
  private readonly message: HTMLElement;
  private readonly help: HTMLElement;
  private page: Branch = 'hands';
  private readonly scroll = new Map<Branch, number>();
  private isOpen = false;
  /** Rows of the current page in the order they are shown; focus moves along them. */
  private order: Row[] = [];
  private focus = 0;
  private hold: { row: Row; left: number; by: 'pointer' | 'key' | 'pad' } | null = null;
  private paybackIn = 0;
  private messageLeft = 0;
  private lastBuyAt = -1;
  private clock = 0;
  /** Blink until visited: the locker until its first opening, each branch tab once it opens. */
  seenLocker = false;
  readonly visited = new Set<Branch>();

  constructor(parent: HTMLElement, host: CatalogHost) {
    this.host = host;
    this.root = el('div', 'screen catalog hidden', parent);
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'false');
    const menu = el('div', 'menu', this.root);
    const head = el('div', 'menu-head', menu);
    const title = el('div', 'menu-title', head);
    title.dataset.key = 'cat.title';
    const tabs = el('div', 'menu-tabs', head);
    tabs.setAttribute('role', 'tablist');
    for (const b of BRANCHES) {
      const tab = el('button', 'menu-tab', tabs);
      tab.type = 'button';
      tab.setAttribute('role', 'tab');
      tab.dataset.branch = b;
      tab.addEventListener('click', () => this.showPage(b, true));
      el('span', 'tab-label', tab);
      el('span', 'tab-new', tab).setAttribute('aria-hidden', 'true');
      this.tabs.set(b, tab);
    }
    this.list = el('div', 'menu-list', menu);
    this.list.addEventListener('scroll', () => this.scroll.set(this.page, this.list.scrollTop));
    for (const b of BRANCHES) {
      const page = el('div', 'menu-page hidden', this.list);
      page.setAttribute('role', 'tabpanel');
      this.pages.set(b, page);
      for (const g of groupsOf(b)) {
        const items = CATALOG.map((c, i) => [c, i] as const).filter(([c]) => c.branch === b && c.group === g && !c.planned);
        if (items.length === 0) continue;
        const group = el('section', 'menu-group', page);
        el('h3', 'group-title', group).dataset.group = g;
        this.groupHeads.set(g, group);
        for (const [item, idx] of items) this.rows.push(this.buildRow(group, item, idx));
      }
    }
    const foot = el('div', 'menu-foot', menu);
    this.wages = el('div', 'menu-wages', foot);
    this.message = el('div', 'menu-message', foot);
    this.message.setAttribute('role', 'status');
    this.help = el('div', 'menu-help', foot);
    const close = el('button', 'menu-close tag', foot);
    close.type = 'button';
    close.addEventListener('click', () => host.close());
    this.relabel();
    window.addEventListener('keydown', (e) => this.onKey(e, true));
    window.addEventListener('keyup', (e) => this.onKey(e, false));
  }

  private buildRow(group: HTMLElement, item: CatalogItem, idx: number): Row {
    const root = el('div', 'cat-row', group);
    root.dataset.item = item.id;
    const pic = el('div', 'cat-pic', root);
    // (the drawn icon until its photograph has been taken)
    pic.innerHTML = itemPicture(item.id, item.group);
    showPhoto(pic, item.id);
    const main = el('div', 'cat-main', root);
    el('div', 'cat-name', main);
    el('div', 'cat-desc', main);
    el('div', 'cat-flavour', main);
    const side = el('div', 'cat-side', root);
    const pips = el('div', 'cat-pips', side);
    const values = el('div', 'cat-values', side);
    const payback = el('div', 'cat-payback', side);
    const buy = el('button', 'cat-buy', root);
    buy.type = 'button';
    const mark = el('span', 'cat-mark', buy);
    const price = el('span', 'cat-price', buy);
    const bar = el('span', 'cat-bar', buy);
    el('span', 'cat-bar-fill', bar);
    const needsLine = el('div', 'cat-needs', root);
    const needs = el('span', 'cat-needs-text', needsLine);
    const place = el('button', 'cat-place tag hidden', needsLine);
    place.type = 'button';
    const stamp = el('div', 'cat-stamp', root);
    stamp.setAttribute('aria-hidden', 'true');
    const row: Row = {
      idx,
      item,
      root,
      group,
      pips,
      values,
      payback,
      buy,
      mark,
      price,
      bar,
      needs,
      place,
      placeKind: (item.stat && PLACE_BY_STAT[item.stat]) ?? null,
      stamp,
      shown: '',
    };
    buy.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      buy.setPointerCapture?.(e.pointerId);
      this.focusRow(row, false);
      this.startHold(row, 'pointer');
    });
    const stop = (): void => this.stopHold('pointer');
    buy.addEventListener('pointerup', stop);
    buy.addEventListener('pointercancel', stop);
    buy.addEventListener('lostpointercapture', stop);
    buy.addEventListener('focus', () => this.focusRow(row, false));
    place.addEventListener('click', () => {
      if (row.placeKind) this.host.place(row.placeKind);
    });
    stamp.addEventListener('animationend', () => stamp.classList.remove('show'));
    return row;
  }

  /** The language changed. */
  relabel(): void {
    for (const e of this.root.querySelectorAll<HTMLElement>('[data-key]')) e.textContent = t(e.dataset.key as 'cat.title');
    for (const [b, tab] of this.tabs) (tab.querySelector('.tab-label') as HTMLElement).textContent = t(branchKey(b));
    for (const e of this.root.querySelectorAll<HTMLElement>('.group-title')) e.textContent = t(groupKey(e.dataset.group!));
    for (const r of this.rows) {
      setText(r.root.querySelector('.cat-name') as HTMLElement, t(catKey(r.item, 'name')));
      setText(r.root.querySelector('.cat-desc') as HTMLElement, t(catKey(r.item, 'desc')));
      setText(r.root.querySelector('.cat-flavour') as HTMLElement, t(catKey(r.item, 'flavour')));
      setText(r.stamp, t('cat.paid'));
      setText(r.place, t('cat.placeNow'));
      r.shown = '';
    }
    setText(this.root.querySelector('.menu-close') as HTMLElement, t('cat.close'));
    this.paybackIn = 0;
  }

  get open(): boolean {
    return this.isOpen;
  }

  show(): void {
    this.isOpen = true;
    this.seenLocker = true;
    this.root.classList.remove('hidden');
    // a branch this shift offers nothing from (the crew, under the No Crew modifier) has no tab
    const mode = this.host.sim().s.mode;
    for (const [b, tab] of this.tabs) tab.classList.toggle('hidden', !CATALOG.some((c) => c.branch === b && rowOffered(mode, c)));
    if (this.tabs.get(this.page)?.classList.contains('hidden')) this.page = BRANCHES.find((b) => !this.tabs.get(b)?.classList.contains('hidden')) ?? this.page;
    this.showPage(this.page, false);
    this.paybackIn = 0;
    this.frame(0);
    // the page opens where it was left: the focus goes to the row it was on if that row is in view, else to the
    // first row in view, and the list is not scrolled to it (it used to be: a page scrolled away from its focused
    // row opened scrolled back to that row)
    const row = this.rowInView(this.order[Math.min(this.focus, this.order.length - 1)]);
    if (row) this.focusRow(row, true, 'stay');
  }

  hide(): void {
    this.isOpen = false;
    this.hold = null;
    this.root.classList.add('hidden');
    (document.activeElement as HTMLElement | null)?.blur?.();
  }

  /** Show page `b` at the scroll it was left at; `focusTop`: the focus to the first of its rows in view (a page turned to). */
  private showPage(b: Branch, focusTop: boolean): void {
    if (this.page !== b) this.scroll.set(this.page, this.list.scrollTop);
    this.page = b;
    this.visited.add(b);
    for (const [k, page] of this.pages) page.classList.toggle('hidden', k !== b);
    for (const [k, tab] of this.tabs) {
      tab.classList.toggle('current', k === b);
      tab.setAttribute('aria-selected', k === b ? 'true' : 'false');
    }
    this.layout();
    this.list.scrollTop = this.scroll.get(b) ?? 0;
    if (focusTop) {
      this.focus = 0;
      // the first row in view: the page's first row at its top, or the first one showing where it was scrolled to
      const row = this.rowInView(undefined);
      if (row) this.focusRow(row, true, 'stay');
    }
  }

  /** Which rows of the current page are shown (they change as items unlock). */
  private layout(): void {
    const sim = this.host.sim();
    const vis = new Set(visibleItems(sim, this.page));
    this.order = [];
    const groupsShown = new Set<HTMLElement>();
    for (const r of this.rows) {
      if (r.item.branch !== this.page) continue;
      const on = vis.has(r.idx);
      r.root.classList.toggle('hidden', !on);
      if (on) {
        this.order.push(r);
        groupsShown.add(r.group);
      }
    }
    for (const g of this.groupHeads.values()) {
      if (g.parentElement === this.pages.get(this.page)) g.classList.toggle('hidden', !groupsShown.has(g));
    }
  }

  /**
   * Mark a row as the focus; `move` focuses its button, which `scroll` brings into view: 'nearest' as little as
   * it takes, 'ends' to the list's very end at its first or last row, 'stay' not at all (the row is in view).
   */
  private focusRow(row: Row, move: boolean, scroll: 'nearest' | 'ends' | 'stay' = 'nearest'): void {
    const i = this.order.indexOf(row);
    if (i >= 0) this.focus = i;
    for (const r of this.order) r.root.classList.toggle('focus', r === row);
    if (move) {
      row.buy.focus({ preventScroll: true });
      if (scroll === 'stay') return;
      // moved through the rows, the first shows its group's heading above it, and the last the end of the list (D348)
      if (scroll === 'ends' && i === 0) this.list.scrollTop = 0;
      else if (scroll === 'ends' && i === this.order.length - 1) this.list.scrollTop = this.list.scrollHeight;
      else row.root.scrollIntoView({ block: 'nearest' });
    }
  }

  /** `prefer` if it is a row of the page wholly in view, else the first row whose top is in view (else the first row). */
  private rowInView(prefer: Row | undefined): Row | undefined {
    const box = this.list.getBoundingClientRect();
    const top = (r: Row): number => r.root.getBoundingClientRect().top;
    if (prefer && this.order.includes(prefer)) {
      const b = prefer.root.getBoundingClientRect();
      if (b.top >= box.top - 1 && b.bottom <= box.bottom + 1) return prefer;
    }
    return this.order.find((r) => top(r) >= box.top - 1) ?? this.order[0];
  }

  private startHold(row: Row, by: 'pointer' | 'key' | 'pad'): void {
    this.buyOnce(row, true);
    this.hold = { row, left: HOLD_FIRST, by };
  }

  private stopHold(by: 'pointer' | 'key' | 'pad'): void {
    if (this.hold && this.hold.by === by) this.hold = null;
  }

  private buyOnce(row: Row, first: boolean): void {
    const sim = this.host.sim();
    const st = itemState(sim, row.idx);
    if (st === 'maxed' || st === 'locked' || st === 'planned' || st === 'closed') return;
    // Repeats stop quietly when the money runs out; the first press says why.
    if (st !== 'affordable' && !first) return;
    this.host.send({ t: 'buy', item: row.item.id });
    this.lastBuyAt = this.clock;
  }

  private onKey(e: KeyboardEvent, down: boolean): void {
    if (!this.isOpen) return;
    if (e.code !== 'Enter' && e.code !== 'NumpadEnter' && e.code !== 'Space') return;
    const row = this.order[this.focus];
    const target = e.target as HTMLElement | null;
    // The other buttons (tabs, place, close) keep their own keyboard behaviour.
    if (target && target.tagName === 'BUTTON' && !target.classList.contains('cat-buy')) return;
    e.preventDefault();
    if (!row) return;
    if (down && !e.repeat) this.startHold(row, 'key');
    else if (!down) this.stopHold('key');
  }

  /** The next branch with a tab shown, going `dir` from branch `i` round the row. */
  private nextTab(i: number, dir: 1 | -1): Branch {
    for (let k = 1; k <= BRANCHES.length; k++) {
      const b = BRANCHES[(i + dir * k + BRANCHES.length * k) % BRANCHES.length];
      if (!this.tabs.get(b)?.classList.contains('hidden')) return b;
    }
    return BRANCHES[i];
  }

  /** Interact, which opened it at the Supply Locker, closes it again from the keyboard (the pad's A buys). */
  action(a: Action): boolean {
    if (!this.isOpen || a !== 'interact' || this.host.pad()) return false;
    this.host.close();
    return true;
  }

  /** Gamepad and keyboard navigation from the screen manager. */
  nav(n: UiNav): void {
    if (!this.isOpen) return;
    const i = BRANCHES.indexOf(this.page);
    switch (n) {
      case 'up':
      case 'down': {
        if (this.order.length === 0) return;
        const next = Math.max(0, Math.min(this.order.length - 1, this.focus + (n === 'up' ? -1 : 1)));
        this.focusRow(this.order[next], true, 'ends');
        break;
      }
      case 'left':
      case 'tabPrev':
        this.showPage(this.nextTab(i, -1), true);
        break;
      case 'right':
      case 'tabNext':
        this.showPage(this.nextTab(i, 1), true);
        break;
      case 'accept': {
        const row = this.order[this.focus];
        if (row) this.startHold(row, 'pad');
        break;
      }
      case 'alt': {
        const row = this.order[this.focus];
        if (row?.placeKind && freeToPlace(this.host.sim(), row.placeKind) > 0) this.host.place(row.placeKind);
        break;
      }
      default:
        break;
    }
  }

  /** The tab of a branch blinks once it opens, until it is visited. */
  branchBlinks(sim: Sim, b: Branch): boolean {
    return !this.visited.has(b) && branchOpen(sim, b);
  }

  event(ev: SimEvent): void {
    if (ev.t === 'buy') {
      const row = this.rows.find((r) => r.item.id === ev.item);
      if (row && this.isOpen) {
        row.stamp.classList.remove('show');
        void row.stamp.offsetWidth;
        row.stamp.classList.add('show');
        saw('paid');
      }
      this.paybackIn = 0;
    } else if (ev.t === 'refused' && this.isOpen && this.clock - this.lastBuyAt < 0.5) {
      const key = ev.why === 'money' ? 'cat.refused.money' : ev.why === 'notAtPass' ? 'cat.refused.notAtPass' : 'cat.refused.other';
      this.message.textContent = t(key);
      this.messageLeft = 2.5;
      saw('refusal');
      this.hold = null;
    }
  }

  /** Every display frame: tabs blink whether or not the menu is open; rows update while it is. */
  frame(dt: number): void {
    this.clock += dt;
    const sim = this.host.sim();
    for (const b of BRANCHES) this.tabs.get(b)!.classList.toggle('blink', this.branchBlinks(sim, b));
    if (!this.isOpen) return;

    if (this.hold) {
      if ((this.hold.by === 'pad' && !this.host.acceptHeld()) || !this.order.includes(this.hold.row)) this.hold = null;
      else {
        // the time over carries into the next interval, so the repeats keep to 0.12 s at any frame rate (a reset to
        // the full interval waited for the next whole frame each time: every 0.133 s at 60 frames a second); a frame
        // longer than an interval buys once, and the count starts afresh rather than catching up in a burst
        this.hold.left -= dt;
        if (this.hold.left <= HOLD_SLACK) {
          this.hold.left += HOLD_EVERY;
          if (this.hold.left <= HOLD_SLACK) this.hold.left = HOLD_EVERY;
          this.buyOnce(this.hold.row, false);
        }
      }
    }
    if (this.messageLeft > 0) {
      this.messageLeft -= dt;
      if (this.messageLeft <= 0) this.message.textContent = '';
    }

    const before = this.order.length;
    this.layout();
    if (this.order.length !== before && this.focus >= this.order.length) this.focus = Math.max(0, this.order.length - 1);

    this.paybackIn -= dt;
    const doPayback = this.paybackIn <= 0;
    if (doPayback) this.paybackIn = 1;
    const paybackOn = this.host.paybackOn();
    const standing = standingOf(sim);
    for (const r of this.order) this.updateRow(sim, r, standing, doPayback, paybackOn);
    // bought out: the spare wages go to the Staff Party Fund, as on the heads-up display
    const fund = sim.s.fundAt >= 0;
    setText(this.wages, fund ? t('cat.fund', { v: fmtMoney(sim.s.fund) }) : t('cat.wages', { v: fmtMoney(sim.s.money) }));
    // the footer names the keys, or the pad's buttons, of the device used last
    const help = this.host.pad()
      ? t('cat.help.pad', { act: padMark('A'), alt: padMark('X'), prev: padMark('LB'), next: padMark('RB'), back: padMark('B') })
      : t('cat.help.kbm', { enter: keyMark('Enter'), close: keyMark(this.host.glyph('catalog')) });
    if (this.help.dataset.text !== help) {
      this.help.dataset.text = help;
      fillRich(this.help, help);
    }
  }

  private updateRow(sim: Sim, r: Row, standing: number, doPayback: boolean, paybackOn: boolean): void {
    const item = r.item;
    const lv = sim.s.levels[r.idx];
    const max = levelCount(item);
    const state = rowState(sim, r.idx);
    const price = nextPrice(sim, r.idx);
    const free = r.placeKind && lv > 0 ? freeToPlace(sim, r.placeKind) : 0;
    const fill = state === 'near' || state === 'short' ? Math.min(1, sim.s.money / price) : 0;
    // Only touch the DOM when something visible changed: of the row itself, or of what its values and its need hang on
    // besides (another item bought, a house rule, a find; the share of the donut that some wait for).
    const key = `${state}|${lv}|${price}|${Math.floor(fill * 50)}|${free}|${standing}|${shareReached(sim.s, item) ? 1 : 0}`;
    if (key !== r.shown) {
      r.shown = key;
      for (const s of ['affordable', 'near', 'short', 'locked', 'maxed']) r.root.classList.toggle(s, s === state);
      let pips = '';
      for (let i = 0; i < max; i++) pips += `<i class="${i < lv ? 'on' : ''}"></i>`;
      r.pips.innerHTML = pips;
      r.pips.setAttribute('aria-label', t('cat.level', { n: lv, max }));
      r.pips.setAttribute('role', 'img');
      const v = itemValues(sim, r.idx);
      r.values.textContent = '';
      if (v.chip) el('span', 'cat-chip', r.values).textContent = v.chip;
      else if (v.cur !== null) {
        el('span', 'cat-cur', r.values).textContent = v.cur;
        if (v.next !== null) {
          r.values.insertAdjacentHTML('beforeend', arrow('right'));
          el('span', 'cat-next', r.values).textContent = v.next;
        }
      }
      r.mark.innerHTML = MARKS[state];
      if (state === 'maxed') r.price.textContent = t('cat.maxed');
      else if (state === 'locked') r.price.textContent = fmtPrice(price);
      else r.price.textContent = fmtPrice(price);
      r.buy.disabled = state === 'locked' || state === 'maxed';
      const name = t(catKey(item, 'name'));
      r.buy.setAttribute('aria-label', state === 'maxed' ? t('cat.maxedItem', { item: name }) : t('cat.buy', { item: name, price: fmtPrice(price) }));
      (r.bar.firstChild as HTMLElement).style.width = `${(fill * 100).toFixed(1)}%`;
      r.needs.textContent = state === 'locked' ? this.needsText(sim, item) : free > 0 ? t('cat.toPlace', { n: free }) : '';
      r.place.classList.toggle('hidden', !(free > 0));
      r.needs.parentElement!.classList.toggle('empty', r.needs.textContent === '');
    }
    if (doPayback) {
      const p = paybackOn && (state === 'affordable' || state === 'near' || state === 'short') ? paybackText(sim, r.idx) : null;
      setText(r.payback, p ?? '');
    }
  }

  /** "Arrives when 15% of the donut is clear", or "Needs Apron Pockets, level 2" for the first requirement not yet met. */
  private needsText(sim: Sim, item: CatalogItem): string {
    if (!shareReached(sim.s, item)) return t('cat.needsShare', { p: fmtShare(item.opensAt!) });
    const need = missingNeed(sim, item);
    if (!need) return '';
    const [id, n] = need;
    const req = CATALOG[catalogIndex(id)];
    if (id === CERT_ITEM) return t('cat.needsZone', { zone: t(zoneNameKey(req.zones![n - 1])) });
    return t('cat.needs', { item: t(catKey(req, 'name')), n });
  }
}
