// The settings screen, built from a table. It lists only settings the game
// acts on (D75), grouped as the brief groups the comfort options: hands,
// stomach, eyes, attention, then sound and graphics. A change is stored at once
// (settings are kept apart from saves) and takes effect while the screen is
// open. The same screen from the title and from the break card, nothing locked
// at any point of a shift. Two pages: the options, and the controls (rebinding,
// ui/bindings.ts); the tabs, or the gamepad's bumpers, change page. Up and down
// move between rows, left and right change the row.

import { LOCALES, LOCALE_NAMES, fmtFixed, fmtInt, t, type StrKey } from '../i18n/index.ts';
import type { UiNav } from '../platform/input.ts';
import type { QualityChoice } from '../platform/quality.ts';
import { RANGES, effectiveMusic, type MusicMood, type Settings, type SettingsStore } from '../platform/settings.ts';
import { choiceNameKey, musicChoices, shownChoice } from '../content/music.ts';
import { el, fillRich, padMark, setText } from './dom.ts';
import { focusFirst, moveFocus, nudgeFocused, pressFocused } from './focusnav.ts';
import { BindingsPage, type BindHost } from './bindings.ts';

type NumKey = keyof typeof RANGES;
type BoolKey = { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings];
type ChoiceKey = 'language' | 'useMode' | 'sprintMode' | 'steadyMode' | 'throttleMode' | 'rideCamera' | 'preset' | 'music';

type Row =
  | {
      kind: 'choice';
      key: ChoiceKey;
      options: readonly { value: string; label: () => string }[];
      /** The option the settings show as chosen, when that is not the stored value itself. */
      shown?: (s: Settings) => string;
      /** What choosing an option does, when it is more than storing it. */
      pick?: (store: SettingsStore, value: string) => void;
    }
  | { kind: 'toggle'; key: BoolKey }
  | { kind: 'slider'; key: NumKey; show: (v: number, host: SettingsHost) => string }
  /** What the quality's Automatic chose for this device, and the button that has it measured again. */
  | { kind: 'measure'; key: 'measure' }
  /** Full screen: not stored (a page cannot open in full screen by itself); the switch shows the browser's own state. */
  | { kind: 'fullscreen'; key: 'fullscreen' };

const pct = (v: number): string => t('unit.pct', { v: fmtInt(v) });
const plain = (v: number): string => fmtInt(v);
const holdToggle = [
  { value: 'hold', label: () => t('set.hold') },
  { value: 'toggle', label: () => t('set.toggle') },
] as const;

export const SETTING_SECTIONS: readonly { title: StrKey; rows: readonly Row[] }[] = [
  {
    title: 'set.sec.language',
    rows: [
      {
        kind: 'choice',
        key: 'language',
        options: [{ value: 'auto', label: () => t('set.language.auto') }, ...LOCALES.map((l) => ({ value: l, label: () => LOCALE_NAMES[l] }))],
      },
    ],
  },
  {
    // hands: hold or toggle, the look, and what smooths it (off unless the player turns it on)
    title: 'set.sec.hands',
    rows: [
      { kind: 'choice', key: 'useMode', options: holdToggle },
      { kind: 'choice', key: 'throttleMode', options: holdToggle },
      { kind: 'choice', key: 'sprintMode', options: holdToggle },
      { kind: 'choice', key: 'steadyMode', options: holdToggle },
      { kind: 'toggle', key: 'autoPour' },
      { kind: 'slider', key: 'mouseSens', show: plain },
      { kind: 'toggle', key: 'invertYMouse' },
      { kind: 'slider', key: 'stickSensX', show: plain },
      { kind: 'slider', key: 'stickSensY', show: plain },
      { kind: 'toggle', key: 'invertYPad' },
      { kind: 'slider', key: 'deadZone', show: pct },
      { kind: 'slider', key: 'stickCurve', show: (v) => fmtFixed(v, 1) },
      { kind: 'slider', key: 'steadySens', show: plain },
      { kind: 'toggle', key: 'aimSmoothing' },
    ],
  },
  {
    // stomach: what moves the view, and how fast the player moves
    title: 'set.sec.stomach',
    rows: [
      { kind: 'slider', key: 'fov', show: (v) => t('unit.deg', { v: fmtInt(v) }) },
      { kind: 'toggle', key: 'centreDot' },
      { kind: 'slider', key: 'speedLimit', show: pct },
      { kind: 'slider', key: 'shake', show: pct },
      { kind: 'toggle', key: 'reducedMotion' },
      {
        kind: 'choice',
        key: 'rideCamera',
        options: [
          { value: 'third', label: () => t('set.rideCamera.third') },
          { value: 'first', label: () => t('set.rideCamera.first') },
        ],
      },
      { kind: 'toggle', key: 'rideRecentre' },
      { kind: 'toggle', key: 'tubeFade' },
      { kind: 'slider', key: 'brightness', show: pct },
      { kind: 'slider', key: 'bloom', show: pct },
    ],
  },
  {
    // eyes: flashing, colour, size, the reticle
    title: 'set.sec.eyes',
    rows: [
      { kind: 'toggle', key: 'reduceFlashing' },
      { kind: 'toggle', key: 'colourBlind' },
      { kind: 'slider', key: 'textScale', show: pct },
      { kind: 'toggle', key: 'highContrastReticle' },
    ],
  },
  {
    // attention: the focus, the clock, the catalog's estimates
    title: 'set.sec.attention',
    rows: [
      { kind: 'toggle', key: 'pauseOnBlur' },
      { kind: 'toggle', key: 'shiftClock' },
      { kind: 'toggle', key: 'paybackEstimates' },
    ],
  },
  {
    title: 'set.sec.sound',
    rows: [
      // five levels, each moving its own bus only (the master over them all)
      { kind: 'slider', key: 'volMaster', show: pct },
      { kind: 'slider', key: 'volMusic', show: pct },
      { kind: 'slider', key: 'volSfx', show: pct },
      { kind: 'slider', key: 'volAmbience', show: pct },
      { kind: 'slider', key: 'volUi', show: pct },
      // music off, the effects lowered, only the cues that carry information; off again, all as it was
      { kind: 'toggle', key: 'podcast' },
      // the same choice as at the jukebox: Off and the moods there are (a stored mood with no row shows the
      // one that plays; with the podcast preset on, Off). A mood chosen here leaves the preset.
      {
        kind: 'choice',
        key: 'music',
        options: musicChoices().map((c) => ({ value: c, label: () => t(choiceNameKey(c) as StrKey) })),
        shown: (s) => shownChoice(effectiveMusic(s)),
        pick: (store, v) => {
          store.set('music', v as MusicMood);
          if (v !== 'off') store.set('podcast', false);
        },
      },
    ],
  },
  {
    title: 'set.sec.graphics',
    rows: [
      {
        kind: 'choice',
        key: 'preset',
        options: [
          { value: 'auto', label: () => t('set.auto') },
          { value: 'low', label: () => t('set.preset.low') },
          { value: 'medium', label: () => t('set.preset.medium') },
          { value: 'high', label: () => t('set.preset.high') },
        ],
      },
      { kind: 'measure', key: 'measure' },
      // on Automatic, the scale it has come to
      { kind: 'slider', key: 'renderScale', show: (v, host) => (v === 0 ? t('set.autoAt', { pct: pct(host.quality().scale) }) : pct(v)) },
      { kind: 'fullscreen', key: 'fullscreen' },
      { kind: 'toggle', key: 'perfOverlay' },
    ],
  },
];

export interface SettingsHost extends BindHost {
  close(): void;
  /** The page is in full screen now (the browser's own state), and the switch's press. */
  fullscreen(): boolean;
  toggleFullscreen(): void;
  /** What Automatic stands for: being measured now, what it chose (null: not measured yet), the render scale in use (percent). */
  quality(): { measuring: boolean; chosen: QualityChoice | null; scale: number };
  /** Have the quality measured again (it goes back to Automatic). */
  measure(): void;
}

interface Bound {
  row: Row;
  sync(s: Settings): void;
  relabel(): void;
}

export type SettingsTab = 'options' | 'controls';

export class SettingsScreen {
  readonly root: HTMLElement;
  private readonly list: HTMLElement;
  private readonly options: HTMLElement;
  private readonly title: HTMLElement;
  private readonly closeBtn: HTMLButtonElement;
  private readonly help: HTMLElement;
  private readonly tabs = new Map<SettingsTab, HTMLButtonElement>();
  private readonly bound: Bound[] = [];
  private readonly sectionHeads: { el: HTMLElement; key: StrKey }[] = [];
  private readonly store: SettingsStore;
  private readonly host: SettingsHost;
  readonly bindings: BindingsPage;
  private tab: SettingsTab = 'options';
  private isOpen = false;
  /** What of the quality the rows last showed. */
  private qualityShown = '';

  constructor(parent: HTMLElement, store: SettingsStore, host: SettingsHost) {
    this.store = store;
    this.host = host;
    this.root = el('div', 'screen settings hidden', parent);
    this.root.setAttribute('role', 'dialog');
    const menu = el('div', 'menu settings-menu', this.root);
    const head = el('div', 'menu-head', menu);
    this.title = el('div', 'menu-title', head);
    this.title.id = 'settings-title';
    this.root.setAttribute('aria-labelledby', this.title.id);
    const tabs = el('div', 'menu-tabs', head);
    tabs.setAttribute('role', 'tablist');
    for (const k of ['options', 'controls'] as const) {
      const tab = el('button', 'menu-tab', tabs);
      tab.type = 'button';
      tab.setAttribute('role', 'tab');
      tab.dataset.tab = k;
      tab.addEventListener('click', () => this.showTab(k, true));
      this.tabs.set(k, tab);
    }
    this.list = el('div', 'menu-list settings-body', menu);
    this.options = el('div', 'set-page', this.list);
    for (const sec of SETTING_SECTIONS) {
      const box = el('section', 'set-section', this.options);
      const h = el('h3', 'group-title', box);
      this.sectionHeads.push({ el: h, key: sec.title });
      for (const row of sec.rows) this.bound.push(this.buildRow(box, row));
    }
    this.bindings = new BindingsPage(this.list, store, host);
    const foot = el('div', 'menu-foot', menu);
    this.help = el('div', 'menu-help', foot);
    this.closeBtn = el('button', 'menu-close tag', foot);
    this.closeBtn.type = 'button';
    this.closeBtn.addEventListener('click', () => host.close());
    store.onChange((s) => {
      if (!this.isOpen) return;
      for (const b of this.bound) b.sync(s);
      this.bindings.draw();
    });
    // the browser leaves full screen by itself too (its own key, Escape): the switch follows
    document.addEventListener('fullscreenchange', () => {
      if (this.isOpen) for (const b of this.bound) if (b.row.kind === 'fullscreen') b.sync(this.store.s);
    });
    this.showTab('options', false);
    this.relabel();
  }

  /** Which page is up. */
  get page(): SettingsTab {
    return this.tab;
  }

  showTab(k: SettingsTab, focus: boolean): void {
    if (this.tab !== k) this.bindings.leave();
    this.tab = k;
    for (const [name, tab] of this.tabs) {
      tab.classList.toggle('current', name === k);
      tab.setAttribute('aria-selected', name === k ? 'true' : 'false');
    }
    this.options.classList.toggle('hidden', k !== 'options');
    this.bindings.root.classList.toggle('hidden', k !== 'controls');
    this.list.scrollTop = 0;
    this.drawHelp();
    if (focus) this.tabs.get(k)?.focus({ preventScroll: true });
  }

  private drawHelp(): void {
    // the options page names the pad's buttons while it is in use (job M6-24); the keyboard's Tab, arrows and
    // Space are the browser's own there, and say nothing
    const text =
      this.tab === 'controls'
        ? this.bindings.help()
        : this.host.pad()
          ? t('set.help.pad', { up: padMark('D↑'), down: padMark('D↓'), left: padMark('D←'), right: padMark('D→'), prev: padMark('LB'), next: padMark('RB'), back: padMark('B') })
          : '';
    if (this.help.dataset.text === text) return;
    this.help.dataset.text = text;
    fillRich(this.help, text);
  }

  private buildRow(box: HTMLElement, row: Row): Bound {
    const line = el('div', `set-row kind-${row.kind}`, box);
    const id = `set-${row.key}`;
    const label = el(row.kind === 'slider' ? 'label' : 'span', 'set-label', line);
    label.id = `${id}-label`;
    if (row.kind === 'slider') {
      (label as HTMLLabelElement).htmlFor = id;
      const [lo, hi, step] = RANGES[row.key];
      const input = el('input', 'set-slider', line);
      input.type = 'range';
      input.id = id;
      input.min = String(lo);
      input.max = String(hi);
      input.step = String(step);
      const out = el('output', 'set-value', line);
      out.htmlFor.add(id);
      input.addEventListener('input', () => {
        const v = Number(input.value);
        this.store.set(row.key, v);
        // after the store: what is shown may follow from it (the resolution on Automatic)
        setText(out, row.show(v, this.host));
        input.setAttribute('aria-valuetext', row.show(v, this.host));
      });
      const sync = (s: Settings): void => {
        const v = s[row.key];
        if (input.value !== String(v)) input.value = String(v);
        setText(out, row.show(v, this.host));
        input.setAttribute('aria-valuetext', row.show(v, this.host));
      };
      return { row, sync, relabel: () => setText(label, t(`set.${row.key}` as StrKey)) };
    }
    if (row.kind === 'fullscreen') {
      const btn = el('button', 'set-switch', line);
      btn.type = 'button';
      btn.id = id;
      btn.setAttribute('role', 'switch');
      btn.setAttribute('aria-labelledby', label.id);
      btn.addEventListener('click', () => this.host.toggleFullscreen());
      const sync = (): void => {
        const on = this.host.fullscreen();
        btn.setAttribute('aria-checked', String(on));
        setText(btn, t(on ? 'set.on' : 'set.off'));
      };
      return { row, sync, relabel: () => setText(label, t('set.fullscreen')) };
    }
    if (row.kind === 'measure') {
      const btn = el('button', 'set-choice', line);
      btn.type = 'button';
      btn.id = id;
      btn.setAttribute('aria-describedby', label.id);
      btn.addEventListener('click', () => this.host.measure());
      label.setAttribute('role', 'status');
      const sync = (): void => {
        const q = this.host.quality();
        setText(label, q.measuring ? t('set.measure.busy') : q.chosen ? t('set.measure.chose', { preset: t(`set.preset.${q.chosen}`) }) : t('set.measure.due'));
      };
      return { row, sync, relabel: () => setText(btn, t('set.measure')) };
    }
    if (row.kind === 'toggle') {
      const btn = el('button', 'set-switch', line);
      btn.type = 'button';
      btn.id = id;
      btn.setAttribute('role', 'switch');
      btn.setAttribute('aria-labelledby', label.id);
      btn.addEventListener('click', () => this.store.set(row.key, !this.store.s[row.key]));
      const sync = (s: Settings): void => {
        const on = s[row.key];
        btn.setAttribute('aria-checked', String(on));
        setText(btn, t(on ? 'set.on' : 'set.off'));
      };
      return { row, sync, relabel: () => setText(label, t(`set.${row.key}` as StrKey)) };
    }
    const group = el('div', 'set-choices', line);
    group.id = id;
    group.setAttribute('role', 'radiogroup');
    group.setAttribute('aria-labelledby', label.id);
    const buttons = row.options.map((o) => {
      const b = el('button', 'set-choice', group);
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.dataset.value = o.value;
      if (row.key === 'language' && o.value !== 'auto') b.lang = o.value;
      b.addEventListener('click', () => {
        if (row.pick) row.pick(this.store, o.value);
        else this.store.set(row.key, o.value as never);
      });
      return { b, o };
    });
    const sync = (s: Settings): void => {
      const value = row.shown ? row.shown(s) : s[row.key];
      for (const { b, o } of buttons) {
        const on = value === o.value;
        b.setAttribute('aria-checked', String(on));
        b.tabIndex = on ? 0 : -1;
      }
    };
    const relabel = (): void => {
      setText(label, t(`set.${row.key}` as StrKey));
      for (const { b, o } of buttons) setText(b, o.label());
    };
    return { row, sync, relabel };
  }

  get open(): boolean {
    return this.isOpen;
  }

  relabel(): void {
    setText(this.title, t('set.title'));
    setText(this.closeBtn, t('ui.close'));
    setText(this.tabs.get('options')!, t('set.tab.options'));
    setText(this.tabs.get('controls')!, t('set.tab.controls'));
    for (const h of this.sectionHeads) setText(h.el, t(h.key));
    for (const b of this.bound) {
      b.relabel();
      b.sync(this.store.s);
    }
    this.bindings.relabel();
    this.drawHelp();
  }

  show(): void {
    this.isOpen = true;
    for (const b of this.bound) b.sync(this.store.s);
    this.bindings.draw();
    this.root.classList.remove('hidden');
    this.list.scrollTop = 0;
    this.drawHelp();
    focusFirst(this.tab === 'options' ? this.options : this.bindings.root);
  }

  hide(): void {
    this.isOpen = false;
    this.bindings.leave();
    this.root.classList.add('hidden');
    (document.activeElement as HTMLElement | null)?.blur?.();
  }

  /**
   * Each frame while open: the help line follows the device in use, and the quality's rows what is being measured,
   * chosen and scaled (both cached, so nothing is redrawn idle).
   */
  frame(): void {
    if (!this.isOpen) return;
    this.drawHelp();
    const q = this.host.quality();
    const now = `${q.measuring} ${q.chosen} ${q.scale}`;
    if (now === this.qualityShown) return;
    this.qualityShown = now;
    for (const b of this.bound) if (b.row.kind === 'measure' || b.row.key === 'renderScale') b.sync(this.store.s);
  }

  /** The keyboard's layout changed: the key labels follow. */
  refresh(): void {
    if (this.isOpen) this.bindings.draw();
  }

  nav(n: UiNav): void {
    if (n === 'tabPrev' || n === 'tabNext') {
      this.showTab(this.tab === 'options' ? 'controls' : 'options', true);
      return;
    }
    if (this.tab === 'controls') {
      if (n === 'alt') {
        this.bindings.alt();
        return;
      }
      if ((n === 'up' || n === 'down' || n === 'left' || n === 'right') && this.bindings.navGrid(n)) return;
    }
    if (n === 'up' || n === 'down') {
      // one stop per row: a choice group is entered at its checked option
      const dir = n === 'up' ? -1 : 1;
      const from = document.activeElement as HTMLElement | null;
      const fromRow = from?.closest('.set-row, .menu-foot, .menu-tabs, .bind-notice-btns');
      let prev = from;
      let next = moveFocus(this.root, dir);
      // (a press that scrolled the list on, focus kept, stops here)
      for (let guard = 0; next && next !== prev && guard < 8 && next.closest('.set-row, .menu-foot, .menu-tabs, .bind-notice-btns') === fromRow; guard++) {
        prev = next;
        next = moveFocus(this.root, dir);
      }
    } else if (n === 'left' || n === 'right') {
      if (!nudgeFocused(this.root, n === 'left' ? -1 : 1)) {
        const f = document.activeElement as HTMLElement | null;
        if (f?.closest('.menu-tabs, .bind-notice-btns')) moveFocus(f.parentElement as HTMLElement, n === 'left' ? -1 : 1);
      }
    } else if (n === 'accept') pressFocused(this.root);
  }
}
