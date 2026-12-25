// The controls page of the settings: every action with its keyboard-and-mouse
// slots and its gamepad slots. A slot chosen (a click, Enter, the pad's A)
// listens, and the next press of its kind is bound to it: a key, a mouse button
// or a wheel turn, or a pad button or a stick pushed one way. A press another
// action already holds brings a warning that names it, and the player chooses:
// swap (that action takes this slot's old binding), keep both, or cancel. Each
// row has its Default; the page has Reset all. Delete or Backspace (the pad's
// X) empties the slot in focus. A required action is never left with nothing,
// and Escape stays on Pause (platform/rebind.ts). There is no text entry.
//
// While a slot listens, Escape stops it and goes back, as Escape does in every
// menu (so one press still leaves the settings); on the gamepad a tap of B binds
// B, and B held for half a second goes back. Changes are stored at once in the
// settings, apart from saves, and the handbook and every prompt follow them.

import { t, type StrKey } from '../i18n/index.ts';
import type { Action, CaptureKind } from '../platform/input.ts';
import { SLOTS, clearSlot, conflictsOf, fixedSlot, overridesOf, place, resetAction, slotsOf, tableOf, type BindDevice, type Refusal, type Table } from '../platform/rebind.ts';
import type { SettingsStore } from '../platform/settings.ts';
import { codeMark, el, fillRich, keyMark, padMark, setText } from './dom.ts';
import { keycap } from './icons.ts';

/** What the page needs from the input layer. */
export interface BindHost {
  captureNext(fn: (code: string | null) => void, kind: CaptureKind): void;
  cancelCapture(): void;
  capturing(): CaptureKind | null;
  codeLabel(code: string): string;
  /** The device the player used last: the help line names its keys. */
  pad(): boolean;
}

/** The actions on the page, in groups, each with its name in the string table. */
export const BIND_GROUPS: readonly { title: StrKey; actions: readonly Action[] }[] = [
  { title: 'bind.grp.move', actions: ['moveF', 'moveB', 'moveL', 'moveR', 'lookL', 'lookR', 'lookU', 'lookD', 'hop', 'sprint', 'autoWalk', 'laneLock'] },
  { title: 'bind.grp.tools', actions: ['use', 'steady', 'interact', 'tool1', 'tool2', 'tool3', 'tool4', 'tool5', 'tool6', 'toolNext', 'toolPrev', 'fork', 'gust'] },
  { title: 'bind.grp.screens', actions: ['catalog', 'map', 'tickets', 'handbook', 'photo', 'pause', 'fullscreen', 'perf'] },
];

/**
 * Each action's name on the page and in the warnings: the handbook's controls page's words where one row is
 * one action, the page's own for the walk and look directions and the tool slots (one string with the number).
 */
const NAMES: Record<Exclude<Action, 'tool1' | 'tool2' | 'tool3' | 'tool4' | 'tool5' | 'tool6'>, StrKey> = {
  moveF: 'bind.a.moveF',
  moveB: 'bind.a.moveB',
  moveL: 'bind.a.moveL',
  moveR: 'bind.a.moveR',
  lookL: 'bind.a.lookL',
  lookR: 'bind.a.lookR',
  lookU: 'bind.a.lookU',
  lookD: 'bind.a.lookD',
  use: 'hb.ctl.use',
  steady: 'hb.ctl.steady',
  interact: 'hb.ctl.interact',
  hop: 'hb.ctl.hop',
  sprint: 'hb.ctl.sprint',
  toolNext: 'bind.a.toolNext',
  toolPrev: 'bind.a.toolPrev',
  fork: 'hb.ctl.fork',
  gust: 'hb.ctl.gust',
  laneLock: 'hb.ctl.laneLock',
  autoWalk: 'hb.ctl.autoWalk',
  catalog: 'hb.ctl.catalog',
  map: 'hb.ctl.map',
  tickets: 'hb.ctl.tickets',
  handbook: 'hb.ctl.handbook',
  photo: 'hb.ctl.photo',
  pause: 'hb.ctl.pause',
  fullscreen: 'hb.ctl.fullscreen',
  perf: 'hb.ctl.perf',
};

/** An action's name as the page and its warnings say it. */
export function actionName(a: Action): string {
  if (a === 'tool1' || a === 'tool2' || a === 'tool3' || a === 'tool4' || a === 'tool5' || a === 'tool6') return t('bind.a.tool', { n: Number(a.slice(4)) });
  return t(NAMES[a]);
}

/** Names joined for a warning: "Hop", "Hop and Interact" ... in the table's own words. */
function namesOf(list: readonly Action[]): string {
  if (list.length === 1) return actionName(list[0]);
  // the separators are the table's: "{a}, {b}" until the last pair, which is "{a} and {b}"
  let head = actionName(list[0]);
  for (let i = 1; i < list.length - 1; i++) head = t('fmt.list', { a: head, b: actionName(list[i]) });
  return t('bind.and', { a: head, b: actionName(list[list.length - 1]) });
}

interface Slot {
  b: HTMLButtonElement;
  action: Action;
  device: BindDevice;
  index: number;
}

/** A press waiting for the player's answer: what it was given to, and what holds it already. */
interface Pending {
  action: Action;
  index: number;
  code: string;
  others: Action[];
}

export class BindingsPage {
  readonly root: HTMLElement;
  private readonly store: SettingsStore;
  private readonly host: BindHost;
  private readonly notice: HTMLElement;
  private readonly noticeText: HTMLElement;
  private readonly noticeNote: HTMLElement;
  private readonly noticeBtns: HTMLElement;
  private readonly swapBtn: HTMLButtonElement;
  private readonly bothBtn: HTMLButtonElement;
  private readonly cancelBtn: HTMLButtonElement;
  private readonly heads: { el: HTMLElement; key: StrKey }[] = [];
  private readonly names: { el: HTMLElement; action: Action }[] = [];
  private readonly resets: { b: HTMLButtonElement; action: Action }[] = [];
  private readonly slots: Slot[] = [];
  private readonly resetAll: HTMLButtonElement;
  /** The slot listening now, the press waiting for an answer, and what the notice says otherwise. */
  private listening: Slot | null = null;
  private pending: Pending | null = null;
  private say: { key: StrKey; params?: Record<string, string | number> } | null = null;

  constructor(parent: HTMLElement, store: SettingsStore, host: BindHost) {
    this.store = store;
    this.host = host;
    this.root = el('div', 'bind-page', parent);
    // what is happening: the slot listening, a warning, or why a change was refused (sticky over the list)
    this.notice = el('div', 'bind-notice hidden', this.root);
    this.notice.setAttribute('role', 'status');
    this.notice.dataset.captureSkip = '';
    this.noticeText = el('div', 'bind-notice-text', this.notice);
    this.noticeNote = el('div', 'bind-notice-note', this.notice);
    this.noticeBtns = el('div', 'bind-notice-btns', this.notice);
    const btn = (cls: string, fn: () => void): HTMLButtonElement => {
      const b = el('button', `set-choice bind-answer ${cls}`, this.noticeBtns);
      b.type = 'button';
      b.addEventListener('click', fn);
      return b;
    };
    this.swapBtn = btn('swap', () => this.answer('swap'));
    this.bothBtn = btn('both', () => this.answer('both'));
    this.cancelBtn = btn('cancel', () => this.answer('cancel'));

    const head = el('div', 'bind-row bind-head', this.root);
    head.setAttribute('aria-hidden', 'true');
    for (const key of ['hb.ctl.headWhat', 'hb.ctl.headKbm', 'hb.ctl.headPad'] as const) this.heads.push({ el: el('span', `bind-head-cell ${key === 'hb.ctl.headWhat' ? 'what' : key === 'hb.ctl.headKbm' ? 'kbm' : 'pad'}`, head), key });
    for (const g of BIND_GROUPS) {
      const sec = el('section', 'bind-group', this.root);
      this.heads.push({ el: el('h3', 'group-title', sec), key: g.title });
      for (const a of g.actions) {
        const row = el('div', 'bind-row', sec);
        row.dataset.action = a;
        const name = el('span', 'bind-name', row);
        name.id = `bind-${a}`;
        this.names.push({ el: name, action: a });
        for (const device of ['kbm', 'pad'] as const) {
          for (let i = 0; i < SLOTS; i++) {
            const b = el('button', `bind-slot ${device}`, row);
            b.type = 'button';
            b.dataset.device = device;
            b.dataset.slot = String(i);
            b.setAttribute('aria-describedby', name.id);
            const slot: Slot = { b, action: a, device, index: i };
            b.addEventListener('click', () => this.listen(slot));
            this.slots.push(slot);
          }
        }
        const r = el('button', 'bind-reset menu-link', row);
        r.type = 'button';
        r.addEventListener('click', () => this.commitOverrides(resetAction(this.store.s.bindings, a)));
        this.resets.push({ b: r, action: a });
      }
    }
    this.resetAll = el('button', 'set-choice bind-reset-all', this.root);
    this.resetAll.type = 'button';
    this.resetAll.addEventListener('click', () => this.commitOverrides({}));
    // Delete or Backspace empties the slot in focus (not while it listens: then they are bound)
    this.root.addEventListener('keydown', (e) => {
      if (this.host.capturing() || (e.code !== 'Delete' && e.code !== 'Backspace')) return;
      const slot = this.slotOf(document.activeElement);
      if (!slot) return;
      e.preventDefault();
      this.clear(slot);
    });
    this.relabel();
  }

  private slotOf(e: Element | null): Slot | null {
    return e ? (this.slots.find((s) => s.b === e) ?? null) : null;
  }

  private table(): Table {
    return tableOf(this.store.s.bindings);
  }

  /** Start listening on a slot (a fixed one says why it cannot change). */
  private listen(slot: Slot): void {
    this.pending = null;
    if (fixedSlot(this.table(), slot.action, slot.device, slot.index)) {
      this.stopListening();
      this.say = { key: 'bind.fixed' };
      this.draw();
      return;
    }
    this.say = null;
    this.listening = slot;
    this.host.captureNext((code) => this.heard(slot, code), slot.device);
    this.draw();
  }

  private stopListening(): void {
    if (this.listening) {
      this.listening = null;
      this.host.cancelCapture();
    }
  }

  /** The press a listening slot heard (null: it stopped listening without one). */
  private heard(slot: Slot, code: string | null): void {
    if (this.listening !== slot) return;
    this.listening = null;
    if (code === null) {
      this.draw();
      return;
    }
    const table = this.table();
    const others = conflictsOf(table, slot.action, code);
    if (others.length === 0) {
      this.commit(place(table, slot.action, slot.index, code, 'both'));
      slot.b.focus({ preventScroll: true });
      return;
    }
    // held by another action already: name it and let the player choose
    this.pending = { action: slot.action, index: slot.index, code, others };
    this.draw();
    this.swapBtn.focus({ preventScroll: true });
  }

  private answer(rule: 'swap' | 'both' | 'cancel'): void {
    if (this.listening) {
      // Cancel while a slot listens: it stops, and nothing changes
      const was = this.listening;
      this.stopListening();
      this.draw();
      was.b.focus({ preventScroll: true });
      return;
    }
    const p = this.pending;
    this.pending = null;
    const back = p ? this.slots.find((s) => s.action === p.action && s.index === p.index && s.device === (p.code.startsWith('pad:') ? 'pad' : 'kbm')) : null;
    if (p && rule !== 'cancel') this.commit(place(this.table(), p.action, p.index, p.code, rule));
    else this.draw();
    back?.b.focus({ preventScroll: true });
  }

  private clear(slot: Slot): void {
    this.stopListening();
    this.pending = null;
    this.commit(clearSlot(this.table(), slot.action, slot.device, slot.index));
  }

  private commit(r: { ok: true; table: Table } | { ok: false; refusal: Refusal }): void {
    if (r.ok) {
      this.say = null;
      this.store.set('bindings', overridesOf(r.table));
    } else this.say = refusalText(r.refusal);
    this.draw();
  }

  private commitOverrides(next: Record<string, string[]>): void {
    this.stopListening();
    this.pending = null;
    this.say = null;
    this.store.set('bindings', next);
    this.draw();
  }

  /** The gamepad's X on the page: empty the slot in focus. */
  alt(): void {
    const slot = this.slotOf(document.activeElement);
    if (slot) this.clear(slot);
  }

  /** The page is left (another tab, the screen closed): nothing listens and no question waits. */
  leave(): void {
    this.stopListening();
    this.pending = null;
    this.say = null;
    this.draw();
  }

  relabel(): void {
    for (const h of this.heads) setText(h.el, t(h.key));
    for (const n of this.names) setText(n.el, actionName(n.action));
    for (const r of this.resets) {
      setText(r.b, t('bind.default'));
      r.b.setAttribute('aria-label', t('bind.defaultOf', { action: actionName(r.action) }));
    }
    setText(this.resetAll, t('bind.resetAll'));
    setText(this.swapBtn, t('bind.swap'));
    setText(this.bothBtn, t('bind.both'));
    setText(this.cancelBtn, t('bind.cancel'));
    this.draw();
  }

  /** Draw the slots from the bindings as they stand, and the notice. */
  draw(): void {
    const table = this.table();
    const defaults = tableOf({});
    for (const s of this.slots) {
      const code = slotsOf(table[s.action], s.device)[s.index];
      const what = s === this.listening ? t('bind.press') : code ? this.host.codeLabel(code) : t('hb.ctl.none');
      const shown = `${s === this.listening ? 'L' : code ? 'K' : 'E'}|${what}`;
      if (s.b.dataset.shown !== shown) {
        s.b.dataset.shown = shown;
        if (code && s !== this.listening) s.b.innerHTML = keycap(what);
        else s.b.textContent = what;
      }
      s.b.classList.toggle('listening', s === this.listening);
      s.b.classList.toggle('empty', !code);
      s.b.classList.toggle('fixed', fixedSlot(table, s.action, s.device, s.index));
      s.b.setAttribute('aria-label', t(s.device === 'kbm' ? 'bind.slotKbm' : 'bind.slotPad', { n: s.index + 1, what }));
    }
    for (const r of this.resets) {
      const same = table[r.action].length === defaults[r.action].length && table[r.action].every((c, i) => c === defaults[r.action][i]);
      r.b.disabled = same;
    }
    this.resetAll.disabled = Object.keys(this.store.s.bindings).length === 0;
    this.drawNotice(table);
  }

  private drawNotice(table: Table): void {
    let text = '';
    let note = '';
    let answers = false;
    if (this.listening) {
      const name = actionName(this.listening.action);
      text = t(this.listening.device === 'kbm' ? 'bind.listenKbm' : 'bind.listenPad', { action: name, back: 'B' });
    } else if (this.pending) {
      const p = this.pending;
      text = t('bind.conflict', { key: codeMark(p.code, this.host.codeLabel(p.code)), actions: namesOf(p.others) });
      const old = slotsOf(table[p.action], p.code.startsWith('pad:') ? 'pad' : 'kbm')[p.index];
      const swap = place(table, p.action, p.index, p.code, 'swap');
      if (!swap.ok) note = refusalString(swap.refusal);
      else note = old ? t('bind.swapGives', { actions: namesOf(p.others), key: codeMark(old, this.host.codeLabel(old)) }) : t('bind.swapTakes', { actions: namesOf(p.others) });
      this.swapBtn.disabled = !swap.ok;
      answers = true;
    } else if (this.say) {
      text = t(this.say.key, this.say.params);
    }
    this.notice.classList.toggle('hidden', text === '');
    this.notice.classList.toggle('warn', this.pending !== null);
    this.notice.classList.toggle('listening', this.listening !== null);
    // the keys named in it as key caps (arrows drawn), as in every prompt
    if (this.noticeText.dataset.text !== text) {
      this.noticeText.dataset.text = text;
      fillRich(this.noticeText, text);
    }
    if (this.noticeNote.dataset.text !== note) {
      this.noticeNote.dataset.text = note;
      fillRich(this.noticeNote, note);
    }
    this.noticeNote.classList.toggle('hidden', note === '');
    this.noticeBtns.classList.toggle('hidden', !answers && !this.listening);
    this.swapBtn.classList.toggle('hidden', !answers);
    this.bothBtn.classList.toggle('hidden', !answers);
    // while a slot listens, Cancel stops it (its clicks are not bound: data-capture-skip)
    this.cancelBtn.classList.toggle('hidden', !answers && !this.listening);
  }

  /** The help line under the page, with key caps (ui/dom.ts fillRich). */
  help(): string {
    if (this.host.pad()) return t('bind.helpPad', { act: padMark('A'), alt: padMark('X'), prev: padMark('LB'), next: padMark('RB'), back: padMark('B') });
    return t('bind.help', { act: keyMark('Enter'), clear: keyMark('Delete'), back: keyMark('Esc') });
  }

  /** Up, down, left and right move round the grid of slots; elsewhere the caller moves the focus. True when handled. */
  navGrid(dir: 'up' | 'down' | 'left' | 'right'): boolean {
    const at = this.slotOf(document.activeElement);
    const reset = this.resets.find((r) => r.b === document.activeElement);
    if (!at && !reset) return false;
    const rows = this.resets.map((r) => r.action);
    const action = at ? at.action : reset!.action;
    const row = rows.indexOf(action);
    const cells = (a: Action): HTMLButtonElement[] => [...this.slots.filter((s) => s.action === a).map((s) => s.b), this.resets.find((r) => r.action === a)!.b];
    const col = cells(action).indexOf(document.activeElement as HTMLButtonElement);
    let next: HTMLButtonElement | null = null;
    if (dir === 'left' || dir === 'right') {
      const list = cells(action);
      for (let c = col + (dir === 'left' ? -1 : 1); c >= 0 && c < list.length; c += dir === 'left' ? -1 : 1) {
        if (!list[c].disabled) {
          next = list[c];
          break;
        }
      }
      if (!next) return true;
    } else {
      const step = dir === 'up' ? -1 : 1;
      for (let r = row + step; r >= 0 && r < rows.length; r += step) {
        const c = cells(rows[r])[col];
        if (c && !c.disabled) {
          next = c;
          break;
        }
      }
      if (!next) return false;
    }
    next.focus({ preventScroll: true });
    next.scrollIntoView({ block: 'nearest' });
    return true;
  }
}

function refusalText(r: Refusal): { key: StrKey; params?: Record<string, string | number> } {
  if (r.why === 'required') return { key: 'bind.required', params: { action: actionName(r.action) } };
  return { key: 'bind.fixed' };
}

function refusalString(r: Refusal): string {
  const x = refusalText(r);
  return t(x.key, x.params);
}
