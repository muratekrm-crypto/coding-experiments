// The title screen: the game's sign, Continue, New shift, Settings and Credits
// on the left; the three save slots as time cards along the foot, the language
// over them; and between them the picture (render/titleshot.ts). It shows what the
// slots hold and passes the player's choices on; the shift manager decides
// what happens (app/shift.ts). Dialogs for confirmations and for telling the
// player what happened to a save appear over it. When the browser has lost the
// picture (the WebGL context) it says so under the menu, with a reload once the
// picture has not come back; and when the browser would not start WebGL 2 at
// all, the menu gives way to why and what to do, and the time cards offer
// their exports only (app/nowebgl.ts; job M7-1).

import type { Card } from '../app/slots.ts';
import { PLATES, PLATE_DONUT } from '../content/plates.ts';
import { ZONES } from '../content/zones.ts';
import { LOCALES, LOCALE_NAMES, fmtDuration, fmtInt, fmtMoney, fmtPercent, fmtWhen, getLocale, modeKey, plateWordKey, t, type Locale } from '../i18n/index.ts';
import type { UiNav } from '../platform/input.ts';
import type { QualityChoice } from '../platform/quality.ts';
import { TOTAL_SPRINKLES } from '../sim/geom.ts';
import { MODE_FIRST } from '../sim/modes.ts';
import { Dialog, type DialogButton } from './dialog.ts';
import { el, setText } from './dom.ts';
import { focusFirst, focusables, moveFocus, nudgeFocused, pressFocused } from './focusnav.ts';
import type { PictureState } from './picture.ts';

export type CardAction = 'play' | 'export' | 'import' | 'clear' | 'exportDamaged' | 'seconds';

export interface TitleHost {
  continue(): void;
  newShift(): void;
  settings(): void;
  credits(): void;
  language(l: Locale): void;
  card(slot: number, action: CardAction): void;
  /** Reload the page (the picture has not come back, or WebGL 2 would not start). */
  reload(): void;
}

/** The picture as the title tells it: drawn, lost, not back after the wait, or never there (no WebGL 2: `none`). */
export type TitlePicture = PictureState | 'none';

export interface TitleState {
  cards: Card[];
  /** The slot Continue opens (the newest intact save), or null for none. */
  continueSlot: number | null;
  /** There is no storage; or the last shift's last save failed, for want of room ('full') or for another reason. */
  storage: 'ok' | 'off' | 'full' | 'failed';
  /** The donut is still being made: the slot buttons wait. */
  preparing: boolean;
}

/** What the title says when a shift cannot be saved. */
const STORAGE_NOTE = { off: 'title.storageOff', full: 'title.storageFull', failed: 'title.storageFailed' } as const;

/** Shift time on a card, from ticks. */
export function shiftTime(ticks: number): string {
  return fmtDuration(Math.floor(ticks / 60));
}

export class TitleScreen {
  readonly root: HTMLElement;
  private readonly host: TitleHost;
  readonly main: HTMLElement;
  private readonly name: HTMLElement;
  private readonly diner: HTMLElement;
  private readonly btnContinue: HTMLButtonElement;
  private readonly continueSub: HTMLElement;
  private readonly btnNew: HTMLButtonElement;
  private readonly btnSettings: HTMLButtonElement;
  private readonly btnCredits: HTMLButtonElement;
  private readonly lang: HTMLElement;
  private readonly note: HTMLElement;
  /** The sound waits for a key or a click (the gamepad alone has given the page none; D318, job M6-24). */
  private readonly soundNote: HTMLElement;
  private soundWaits = false;
  /** The graphics being timed the first time, and what was chosen (app/autoquality.ts). */
  private readonly qualityNote: HTMLElement;
  private quality: QualityChoice | 'measuring' | null = null;
  private readonly cardsTitle: HTMLElement;
  private readonly cardList: HTMLElement;
  /** What is the matter with the picture, and the reload button (hidden while the picture is drawn). */
  private readonly pictureBox: HTMLElement;
  private readonly pictureText: HTMLElement;
  private readonly btnReload: HTMLButtonElement;
  private picture: TitlePicture = 'ok';
  readonly dialog: Dialog;
  private state: TitleState = { cards: [], continueSlot: null, storage: 'ok', preparing: true };
  private shown = false;
  /** The control that last had the focus, to go back to after Settings or Credits. */
  private lastFocus: HTMLElement | null = null;
  /** Where show() put the focus, while the player has not moved it. */
  private autoFocus: HTMLElement | null = null;

  constructor(parent: HTMLElement, host: TitleHost) {
    this.host = host;
    this.root = el('div', 'title-screen hidden', parent);
    this.main = el('div', 'title-layout', this.root);
    const left = el('div', 'title-left', this.main);
    // the name on a sign of its own: the picture behind it stays clear of any wash
    const sign = el('div', 'title-sign', left);
    this.name = el('h1', 'title-name', sign);
    this.diner = el('p', 'title-diner', sign);
    const menu = el('nav', 'title-menu', left);
    const button = (cls: string, fn: () => void): HTMLButtonElement => {
      const b = el('button', `title-btn ${cls}`, menu);
      b.type = 'button';
      b.addEventListener('click', fn);
      return b;
    };
    this.btnContinue = button('continue', () => host.continue());
    this.continueSub = document.createElement('small');
    this.btnNew = button('new', () => host.newShift());
    this.btnSettings = button('settings', () => host.settings());
    this.btnCredits = button('credits', () => host.credits());
    this.pictureBox = el('div', 'title-picture hidden', left);
    this.pictureBox.setAttribute('role', 'status');
    this.pictureText = el('div', 'title-picture-text', this.pictureBox);
    this.btnReload = el('button', 'title-btn reload', this.pictureBox);
    this.btnReload.type = 'button';
    this.btnReload.addEventListener('click', () => host.reload());
    this.note = el('p', 'title-note', left);
    this.note.setAttribute('role', 'status');
    // (what it says by itself stands beside the picture where there is room for that: title.css)
    const asides = el('div', 'title-asides', left);
    this.soundNote = el('p', 'title-note sound hidden', asides);
    this.soundNote.setAttribute('role', 'status');
    this.qualityNote = el('p', 'title-note quality hidden', asides);
    this.qualityNote.setAttribute('role', 'status');

    const right = el('section', 'title-cards', this.main);
    const head = el('div', 'title-cards-top', right);
    this.cardsTitle = el('h2', 'title-cards-head', head);
    this.lang = el('div', 'title-lang', head);
    this.lang.setAttribute('role', 'radiogroup');
    for (const l of LOCALES) {
      const b = el('button', 'title-lang-btn', this.lang);
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.lang = l;
      b.dataset.locale = l;
      b.textContent = LOCALE_NAMES[l];
      b.addEventListener('click', () => host.language(l));
    }
    this.cardList = el('div', 'title-card-list', right);
    this.dialog = new Dialog(this.root, this.main);
    this.main.addEventListener('focusin', (e) => {
      if (e.target instanceof HTMLElement) this.lastFocus = e.target;
    });
    this.relabel();
  }

  get open(): boolean {
    return this.shown;
  }

  /** Show the title; the focus goes back where it was if that control is still there. */
  show(): void {
    this.shown = true;
    this.root.classList.remove('hidden');
    const back = this.lastFocus;
    if (back && back.isConnected && !(back as HTMLButtonElement).disabled && !back.closest('.hidden')) back.focus({ preventScroll: true });
    else this.focusDefault();
  }

  /**
   * Continue when there is a shift to continue, otherwise New shift (the first enabled control while the donut is
   * made); without WebGL 2, Reload.
   */
  private focusDefault(): void {
    focusFirst(this.main, this.picture === 'none' ? this.btnReload : this.btnContinue.disabled ? this.btnNew : this.btnContinue);
    this.autoFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  }

  /**
   * Where the time cards before the donut begin (render/titleshot.ts stands it on them): how far under the middle of the window, as a share of
   * half its height; 1 is its foot. The first card stands under the menu, beside the donut, and does not count.
   */
  cardsAt(): number {
    const cards = this.cardList.children;
    let top = Infinity;
    for (let i = 1; i < cards.length; i++) {
      let y = 0;
      for (let e = cards[i] as HTMLElement | null; e && e !== this.root; e = e.offsetParent as HTMLElement | null) y += e.offsetTop;
      top = Math.min(top, y);
    }
    const high = this.root.clientHeight;
    return high > 0 && top < Infinity ? (2 * top) / high - 1 : 1;
  }

  hide(): void {
    this.shown = false;
    this.dialog.cancel();
    this.root.classList.add('hidden');
    (document.activeElement as HTMLElement | null)?.blur?.();
  }

  relabel(): void {
    setText(this.name, t('app.title'));
    setText(this.diner, t('app.diner'));
    this.btnNew.textContent = t('title.newShift');
    this.btnSettings.textContent = t('title.settings');
    this.btnCredits.textContent = t('title.credits');
    this.lang.setAttribute('aria-label', t('set.language'));
    setText(this.cardsTitle, t('title.cards'));
    setText(this.soundNote, t('title.soundPad'));
    this.drawQuality();
    setText(this.btnReload, t('app.reload'));
    this.render(this.state);
    // the words of another language may take more lines above it: the button that has the focus stays in view
    const now = document.activeElement;
    if (now && this.shown && this.main.contains(now)) now.scrollIntoView({ block: 'nearest' });
  }

  /** What is the matter with the picture (job M7-1); `none` turns the title into the page without WebGL 2. */
  setPicture(p: TitlePicture): void {
    if (p === this.picture) return;
    this.picture = p;
    this.render(this.state);
  }

  /** Show what the slots hold now. */
  render(state: TitleState): void {
    const ready = this.state.preparing && !state.preparing;
    this.state = state;
    const cont = state.continueSlot !== null ? state.cards.find((c) => c.slot === state.continueSlot) : undefined;
    this.btnContinue.textContent = t('title.continue');
    this.btnContinue.disabled = !cont || state.preparing;
    this.btnContinue.classList.toggle('hidden', !cont);
    if (cont && cont.state.t === 'ok') {
      this.continueSub.textContent = t('title.continueSlot', { slot: cont.slot, time: shiftTime(cont.state.info.tick) });
      this.btnContinue.appendChild(this.continueSub);
    }
    this.btnNew.disabled = state.preparing;
    const here = getLocale();
    for (const b of this.lang.querySelectorAll<HTMLElement>('[role="radio"]')) b.setAttribute('aria-checked', String(b.dataset.locale === here));
    // without WebGL 2 nothing on the title can be played: the reason takes the menu's place (and its notes')
    const none = this.picture === 'none';
    for (const b of [this.btnNew, this.btnSettings, this.btnCredits]) b.classList.toggle('hidden', none);
    if (none) this.btnContinue.classList.add('hidden');
    this.drawPicture(state);
    const note = none || state.storage === 'ok' ? '' : t(STORAGE_NOTE[state.storage]);
    setText(this.note, !none && state.preparing ? t('title.preparing') : note);
    this.note.classList.toggle('warn', !none && !state.preparing && state.storage !== 'ok');

    // Rebuild the cards, keeping the focus on the same button if it was on one.
    const focused = document.activeElement as HTMLElement | null;
    const keep = focused && this.cardList.contains(focused) ? `${focused.dataset.slot}:${focused.dataset.action}` : null;
    this.cardList.textContent = '';
    for (const c of state.cards) this.drawCard(c, state);
    if (keep) this.cardList.querySelector<HTMLElement>(`[data-key="${keep}"]`)?.focus({ preventScroll: true });
    // The donut is ready and the buttons with it: the focus moves to Continue or
    // New shift, unless the player has already put it somewhere.
    if (ready && this.shown && !this.dialog.open) {
      const now = document.activeElement;
      if (!now || now === document.body || !this.main.contains(now) || now === this.autoFocus) this.focusDefault();
    }
  }

  /** The picture's box: why, what to do, and Reload where reloading is the answer. */
  private drawPicture(state: TitleState): void {
    const p = this.picture;
    this.pictureBox.classList.toggle('hidden', p === 'ok');
    this.pictureBox.classList.toggle('none', p === 'none');
    this.btnReload.classList.toggle('hidden', p !== 'gone' && p !== 'none');
    const lines: string[] = [];
    if (p === 'none') {
      lines.push(t('app.noWebgl'), t('app.noWebglFix'));
      if (state.cards.some((c) => c.state.t !== 'empty' || c.hasDamaged)) lines.push(t('app.noWebglSaves'));
    } else if (p === 'lost') lines.push(t('picture.lostTitle'));
    else if (p === 'gone') lines.push(t('picture.gone'));
    const paras = this.pictureText.children;
    if (paras.length === lines.length && lines.every((l, i) => paras[i].textContent === l)) return;
    this.pictureText.textContent = '';
    for (const l of lines) el('p', '', this.pictureText).textContent = l;
  }

  private drawCard(c: Card, state: TitleState): void {
    const st = c.state;
    // (more to say, more to press: title.css gives such a card the room)
    const trouble = st.t === 'damaged' || st.t === 'foreign' || c.hasDamaged;
    const card = el('article', `timecard state-${st.t}${trouble ? ' trouble' : ''}${c.busy ? ' busy' : ''}`, this.cardList);
    card.dataset.slot = String(c.slot);
    const stub = el('div', 'tc-stub', card);
    stub.setAttribute('aria-hidden', 'true');
    el('span', 'tc-num', stub).textContent = String(c.slot);
    const body = el('div', 'tc-body', card);
    const head = el('div', 'tc-head', body);
    const title = el('h3', 'tc-title', head);
    title.textContent = t('card.slot', { n: c.slot });
    title.id = `tc-title-${c.slot}`;
    card.setAttribute('aria-labelledby', title.id);
    const unread = st.t === 'damaged' && st.why === 'unread';
    if (st.t === 'damaged') el('span', 'tc-stamp', head).textContent = t(unread ? 'card.unread' : 'card.damaged');
    if (st.t === 'foreign') el('span', 'tc-stamp other', head).textContent = t('card.foreign');
    if (c.busy) el('span', 'tc-busy', head).textContent = t('card.busy');

    const info = st.t === 'empty' ? null : st.info;
    // a Second Helping says so on its card
    if (st.t === 'ok' && st.info.mode !== MODE_FIRST) el('span', 'tc-stamp mode', head).textContent = t(modeKey(st.info.mode));
    if (st.t === 'empty') el('p', 'tc-empty', body).textContent = t('card.empty');
    else if (info) {
      const dl = el('dl', 'tc-lines', body);
      const line = (k: Parameters<typeof t>[0], v: string, cls = ''): void => {
        const row = el('div', `tc-line ${cls}`, dl);
        el('dt', '', row).textContent = t(k);
        el('dd', '', row).textContent = v;
      };
      // what was ordered stands beside the time on it: a line of its own would make the card taller than the smallest
      // window has room for. (A save of another version may hold an order this one has no name for: its time alone.)
      const time = shiftTime(info.tick);
      line('card.shiftTime', PLATES[info.plate ?? PLATE_DONUT] ? t('card.shiftValue', { time, order: t(plateWordKey(info.plate)) }) : time, 'shift');
      if (info.endTick >= 0) line('card.finished', shiftTime(info.endTick), 'finished');
      const cleared = 1 - info.remaining / TOTAL_SPRINKLES;
      line('card.cleared', t('card.clearedValue', { pct: fmtPercent(cleared), n: fmtInt(info.remaining) }));
      line('card.earned', fmtMoney(info.earned));
      // (a finished shift has every zone open: left out, its card is no taller for the line on when the order was up)
      if (info.endTick < 0) line('card.zones', t('card.zonesValue', { n: info.zones, total: ZONES.length }));
      line('card.lastPunch', fmtWhen(info.savedAt), 'when');
    }
    if (st.t === 'damaged') el('p', 'tc-note', body).textContent = t(unread ? 'card.unreadNote' : 'card.damagedNote');
    if (st.t === 'foreign') el('p', 'tc-note', body).textContent = t('card.foreignNote');

    const actions = el('div', 'tc-actions', body);
    const act = (action: CardAction, label: string, main = false, enabled = true): void => {
      const b = el('button', main ? 'tc-main' : 'tc-small', actions);
      b.type = 'button';
      b.textContent = label;
      b.dataset.slot = String(c.slot);
      b.dataset.action = action;
      b.dataset.key = `${c.slot}:${action}`;
      b.disabled = !enabled;
      b.setAttribute('aria-describedby', title.id);
      b.addEventListener('click', () => this.host.card(c.slot, action));
    };
    const exports = (): void => {
      if (st.t === 'ok' || st.t === 'foreign') act('export', t('card.export'));
      // a slot in trouble gives the save that failed, or, when none has, its newest good one; one that could not be
      // read at all has nothing to give
      const failed = c.hasDamaged || (st.t === 'damaged' && st.kept);
      if (failed || (st.t === 'damaged' && st.info)) act('exportDamaged', t(failed ? 'card.exportDamaged' : 'card.export'));
    };
    // without WebGL 2 a shift can only be exported
    if (this.picture === 'none') {
      exports();
      if (actions.childElementCount === 0) actions.remove();
      return;
    }
    const canPlay = !state.preparing && !c.busy;
    const stored = state.storage !== 'off';
    if (st.t === 'empty') act('play', t('card.start'), true, canPlay);
    else if (st.t === 'ok') act('play', t('card.clockIn'), true, canPlay);
    else if (st.t === 'damaged') act('play', t('card.open'), true, canPlay);
    // a finished shift can be followed by a Second Helping
    if (st.t === 'ok' && st.info.endTick >= 0) act('seconds', t('card.seconds'), false, canPlay);
    exports();
    act('import', t('card.import'), false, stored && !c.busy && !state.preparing);
    if (st.t !== 'empty' || c.hasDamaged) act('clear', t('card.clear'), false, !c.busy);
  }

  /**
   * The gamepad is in use and the sound has not started: the browser starts it only after a key or a click (a pad's
   * press is no user activation to it), so the title says so until the sound runs.
   */
  setSoundNote(on: boolean): void {
    if (on === this.soundWaits) return;
    this.soundWaits = on;
    this.soundNote.classList.toggle('hidden', !on);
  }

  /** The graphics are being timed, or were set to this by it: said for as long as this visit to the page (null: nothing). */
  setQuality(q: QualityChoice | 'measuring' | null): void {
    if (q === this.quality) return;
    this.quality = q;
    this.drawQuality();
  }

  private drawQuality(): void {
    const q = this.quality;
    this.qualityNote.classList.toggle('hidden', q === null);
    setText(this.qualityNote, q === null ? '' : q === 'measuring' ? t('quality.measuring') : t('quality.chosen', { preset: t(`set.preset.${q}`) }));
  }

  /** Ask something over the title. */
  ask(lines: readonly string[], buttons: readonly DialogButton[], cancelId = 'cancel'): Promise<string> {
    return this.dialog.ask(lines, buttons, cancelId);
  }

  /** Tell the player something; resolves when they close it. */
  async say(lines: readonly string[]): Promise<void> {
    await this.dialog.ask(lines, [{ id: 'close', label: t('ui.close'), primary: true }], 'close');
  }

  nav(n: UiNav): void {
    if (this.dialog.open) {
      this.dialog.nav(n);
      return;
    }
    if (n === 'up') moveFocus(this.main, -1);
    else if (n === 'down') moveFocus(this.main, 1);
    else if (n === 'left' || n === 'right') {
      const dir = n === 'left' ? -1 : 1;
      if (!nudgeFocused(this.main, dir)) moveFocus(this.main, dir);
    } else if (n === 'accept') {
      // Import opens the browser's file window, which a page may open only in a click or a key press, and a
      // gamepad's press is neither: say so, rather than seem to do nothing (job M6-24)
      const f = document.activeElement as HTMLElement | null;
      if (f && this.main.contains(f) && f.dataset.action === 'import') void this.say([t('title.importPad')]);
      else if (!pressFocused(this.main)) focusFirst(this.main);
    }
  }

  /** Buttons that can be reached, for tests and the gamepad. */
  controls(): HTMLElement[] {
    return focusables(this.main);
  }
}
