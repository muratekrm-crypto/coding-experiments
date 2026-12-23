// The Employee Handbook (docs/SPEC.md, "Onboarding" and "Screens"): a help page
// that explains every system in a few lines and issues its pages as the
// systems appear (content/handbook.ts, ui/handbookdata.ts). The index runs down
// the left by page number, each run of pages not yet issued folded into one
// line; the page is on the right. The controls page lists every control as it
// is bound now. A page issued during the shift carries a dot until it has been
// opened; the pages opened are kept with the save. Opened with its key or from
// the break card. Up and down read on (a page taller than the sheet scrolls
// first, then the page turns); left and right turn the page. It only reads the
// simulation.

import { HANDBOOK } from '../content/handbook.ts';
import { t, type StrKey } from '../i18n/index.ts';
import type { Action, Device, UiNav } from '../platform/input.ts';
import type { Sim } from '../sim/state.ts';
import { el, fillRich, keyMark, padMark } from './dom.ts';
import { FROM_START, PAGE_PHOTO, controlLines, handbookKeyOf, indexView, issuedPages, pageIssued, pageText, unreadPages, type IndexEntry, type PageKeys } from './handbookdata.ts';
import { showPhoto } from './photos.ts';

export interface HandbookHost {
  sim(): Sim;
  close(): void;
  device(): Device;
  glyph(a: Action): string;
  /** The same, marked for fillRich() as the cap of the device used last (dom.ts actionMark). */
  mark(a: Action): string;
  /** The bindings as they stand, by action. */
  bindings(): Readonly<Record<string, readonly string[]>>;
  codeLabel(code: string): string;
  /** Pouring starts by itself at an inlet (the setting). */
  autoPour(): boolean;
}

/** What the browser tests read back. */
export interface HandbookPeek {
  page: string;
  issued: string[];
  unread: string[];
  index: string[];
}

export class HandbookScreen {
  readonly root: HTMLElement;
  /** The focus is the index tab of the page open, kept by turnTo() and draw(). */
  readonly ownFocus = true;
  /** Pages opened this shift (ids): kept with the save, so a page read stays read. */
  readonly read = new Set<string>();
  private readonly host: HandbookHost;
  private readonly index: HTMLElement;
  private readonly sheet: HTMLElement;
  private readonly help: HTMLElement;
  private isOpen = false;
  /** The page shown (HANDBOOK index). */
  private current = 0;
  /** The page last drawn: a page drawn again keeps its place, a page turned to starts at the top. */
  private drawnPage = -1;
  /** Pages issued when last looked at. */
  private readonly known: boolean[] = [];
  /** The simulation last looked at: another one is another shift (a load), whose pages are not news (the first look only takes note). */
  private knownSim: Sim | null = null;
  /** Pages issued and not yet announced (newlyIssued adds them, takeNews hands them out). */
  private news: number[] = [];
  private drawnKey = '';
  private helpKey = '';
  private lang = 0;

  constructor(parent: HTMLElement, host: HandbookHost) {
    this.host = host;
    this.root = el('div', 'screen handbook hidden', parent);
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'false');
    const menu = el('div', 'menu hb-menu', this.root);
    const head = el('div', 'menu-head', menu);
    el('div', 'menu-title', head).dataset.key = 'hb.title';
    el('div', 'hb-sub', head).dataset.key = 'hb.sub';
    const body = el('div', 'hb-body', menu);
    this.index = el('nav', 'hb-index', body);
    this.sheet = el('article', 'hb-sheet', body);
    this.sheet.tabIndex = -1;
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

  /** A shift begins (or is loaded): the pages it had opened, and nothing yet to announce. */
  begin(read: readonly string[]): void {
    this.read.clear();
    for (const id of read) if (HANDBOOK.some((p) => p.id === id)) this.read.add(id);
    this.knownSim = null;
    this.news = [];
    this.current = 0;
    this.drawnKey = '';
    this.drawnPage = -1;
  }

  /**
   * How many pages were issued since the last call, for the hint that a
   * new page is out; they are kept for that hint until takeNews. Asked every
   * frame, so it makes nothing. The first
   * call after a shift begins only takes note, so loading a shift announces
   * nothing. Pages from the start are never news.
   */
  newlyIssued(sim: Sim): number {
    const first = this.knownSim !== sim;
    this.knownSim = sim;
    let n = 0;
    for (let i = 0; i < HANDBOOK.length; i++) {
      const now = pageIssued(sim, HANDBOOK[i]);
      if (now && !first && !this.known[i] && !FROM_START[i] && !this.read.has(HANDBOOK[i].id)) {
        this.news.push(i);
        n++;
      }
      this.known[i] = now;
    }
    return n;
  }

  /**
   * The pages issued and not yet announced, for the hint that announces them
   * now: those already opened meanwhile are left out. None are kept after.
   */
  takeNews(): number[] {
    const out = this.news.filter((i) => !this.read.has(HANDBOOK[i].id));
    this.news = [];
    return out;
  }

  /** Pages issued during the shift that have not been opened yet. */
  unreadCount(sim: Sim): number {
    let n = 0;
    for (let i = 0; i < HANDBOOK.length; i++) if (!FROM_START[i] && !this.read.has(HANDBOOK[i].id) && pageIssued(sim, HANDBOOK[i])) n++;
    return n;
  }

  show(): void {
    this.isOpen = true;
    this.root.classList.remove('hidden');
    // a new page first; otherwise the page shown last
    const sim = this.host.sim();
    const unread = unreadPages(issuedPages(sim), this.read);
    if (unread.length > 0) this.current = unread[0];
    else if (!issuedPages(sim)[this.current]) this.current = 0;
    this.drawnKey = '';
    this.turnTo(this.current);
  }

  hide(): void {
    this.isOpen = false;
    this.root.classList.add('hidden');
    (document.activeElement as HTMLElement | null)?.blur?.();
  }

  /**
   * Up and down read on: a page taller than the sheet scrolls first, and the
   * page turns at its end. Left and right (and the bumpers) turn the page.
   */
  nav(n: UiNav): void {
    if (!this.isOpen) return;
    if (n === 'up') this.readOn(-1);
    else if (n === 'down') this.readOn(1);
    else if (n === 'left' || n === 'tabPrev') this.step(-1);
    else if (n === 'right' || n === 'tabNext') this.step(1);
  }

  /** The handbook's own key is handled by whoever opened it; nothing else is used here. */
  action(_a: Action): boolean {
    return false;
  }

  /** Every display frame while open: drawn again when the pages, the numbers in them, the keys or the language change. */
  frame(_dt: number): void {
    if (!this.isOpen) return;
    const key = `${this.lang}|${this.current}|${this.read.size}|${handbookKeyOf(this.host.sim())}|${this.keysKey()}`;
    if (key !== this.drawnKey) {
      this.drawnKey = key;
      this.draw();
    }
    this.drawHelp();
  }

  /** What the browser tests read back: the page shown, the pages issued and new, and the index as printed. */
  peek(): HandbookPeek {
    const sim = this.host.sim();
    const issued = issuedPages(sim);
    return {
      page: HANDBOOK[this.current].id,
      issued: HANDBOOK.filter((_, i) => issued[i]).map((p) => p.id),
      unread: unreadPages(issued, this.read).map((i) => HANDBOOK[i].id),
      index: indexView(issued, this.read).map((e) => (e.kind === 'page' ? `${e.label} ${e.title}${e.unread ? ' *' : ''}` : e.text)),
    };
  }

  /** Turn to a page by id (test builds); false if it is not issued. */
  turnToId(id: string): boolean {
    const i = HANDBOOK.findIndex((p) => p.id === id);
    if (i < 0 || !issuedPages(this.host.sim())[i]) return false;
    this.turnTo(i);
    return true;
  }

  private readOn(dir: -1 | 1): void {
    const s = this.sheet;
    const room = s.scrollHeight - s.clientHeight;
    const by = Math.max(1, Math.round(s.clientHeight * 0.8));
    if (dir > 0 && s.scrollTop < room - 1) s.scrollTop = Math.min(room, s.scrollTop + by);
    else if (dir < 0 && s.scrollTop > 1) s.scrollTop = Math.max(0, s.scrollTop - by);
    else this.step(dir);
  }

  private step(dir: -1 | 1): void {
    const issued = issuedPages(this.host.sim());
    for (let i = this.current + dir; i >= 0 && i < HANDBOOK.length; i += dir) {
      if (issued[i]) {
        this.turnTo(i);
        return;
      }
    }
  }

  private turnTo(page: number): void {
    this.current = page;
    this.read.add(HANDBOOK[page].id);
    this.frame(0);
    const tab = this.index.querySelector<HTMLElement>(`[data-page="${page}"]`);
    if (tab && document.activeElement !== tab) tab.focus({ preventScroll: true });
    // the first page shows the top of the index, the last its end (the pages still to come; D348)
    const tabs = this.index.querySelectorAll('[data-page]');
    if (tab && tab === tabs[0]) this.index.scrollTop = 0;
    else if (tab && tab === tabs[tabs.length - 1]) this.index.scrollTop = this.index.scrollHeight;
    else tab?.scrollIntoView({ block: 'nearest' });
  }

  private keysKey(): string {
    const h = this.host;
    let k = `${h.device()}|${h.autoPour()}`;
    for (const a of ['use', 'interact', 'fork', 'gust', 'catalog', 'map', 'tickets', 'laneLock', 'pause'] as const) k += '|' + h.glyph(a);
    if (this.current === 0) k += '|' + JSON.stringify(h.bindings());
    return k;
  }

  private draw(): void {
    const sim = this.host.sim();
    const issued = issuedPages(sim);
    const hadFocus = this.index.contains(document.activeElement);
    const scrolled = this.sheet.scrollTop;
    this.index.textContent = '';
    for (const e of indexView(issued, this.read)) this.indexEntry(e);
    if (hadFocus) this.index.querySelector<HTMLElement>(`[data-page="${this.current}"]`)?.focus({ preventScroll: true });
    const keys: PageKeys = { glyph: (a) => this.host.glyph(a as Action), mark: (a) => this.host.mark(a as Action), autoPour: this.host.autoPour() };
    const page = pageText(sim, this.current, keys);
    this.sheet.textContent = '';
    const head = el('header', 'hb-head', this.sheet);
    el('div', 'hb-number', head).textContent = page.number;
    el('h2', 'hb-title', head).textContent = page.title;
    const { id } = HANDBOOK[this.current];
    if (PAGE_PHOTO[id]) showPhoto(el('div', 'hb-pic', this.sheet), PAGE_PHOTO[id]);
    for (const line of page.lines) fillRich(el('p', 'hb-line', this.sheet), line);
    if (id === 'controls') this.controls(sim);
    if (page.rule) fillRich(el('p', 'hb-rule', this.sheet), page.rule);
    this.sheet.scrollTop = this.drawnPage === this.current ? scrolled : 0;
    this.drawnPage = this.current;
  }

  private indexEntry(e: IndexEntry): void {
    if (e.kind === 'gap') {
      el('div', 'hb-gap', this.index).textContent = e.text;
      return;
    }
    const b = el('button', `hb-tab${e.page === this.current ? ' current' : ''}${e.unread ? ' new' : ''}`, this.index);
    b.type = 'button';
    b.dataset.page = String(e.page);
    el('span', 'hb-tab-n', b).textContent = e.label;
    el('span', 'hb-tab-title', b).textContent = e.title;
    if (e.unread) {
      const dot = el('span', 'hb-tab-new', b);
      dot.setAttribute('aria-label', t('hb.new'));
    }
    if (e.page === this.current) b.setAttribute('aria-current', 'page');
    b.addEventListener('click', () => this.turnTo(e.page));
    b.addEventListener('focus', () => {
      if (this.current !== e.page) this.turnTo(e.page);
    });
  }

  /** The controls page's table: what to do, then the keyboard and mouse, then the gamepad. */
  private controls(sim: Sim): void {
    const h = this.host;
    const table = el('table', 'hb-controls', this.sheet);
    const head = el('tr', '', el('thead', '', table));
    for (const k of ['hb.ctl.headWhat', 'hb.ctl.headKbm', 'hb.ctl.headPad'] as const) el('th', '', head).textContent = t(k);
    const body = el('tbody', '', table);
    for (const row of controlLines(sim, h.bindings(), (c) => h.codeLabel(c))) {
      const tr = el('tr', '', body);
      tr.dataset.row = row.id;
      el('th', '', tr).textContent = row.label;
      fillRich(el('td', 'hb-kbm', tr), row.kbm);
      fillRich(el('td', 'hb-pad', tr), row.pad);
    }
  }

  private drawHelp(): void {
    const h = this.host;
    const pad = h.device() === 'pad';
    const keys = pad ? ['D↑', 'D↓', 'D←', 'D→', 'B'] : (['moveF', 'moveB', 'moveL', 'moveR', 'pause'] as const).map((a) => h.glyph(a));
    const key = `${this.lang}|${pad}|${keys.join('|')}`;
    if (key === this.helpKey) return;
    this.helpKey = key;
    const [up, down, left, right, close] = keys.map(pad ? padMark : keyMark);
    fillRich(this.help, t('hb.help', { up, down, left, right, close }));
  }
}
