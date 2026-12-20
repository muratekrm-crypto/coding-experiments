// The settings screen, built from a table. It lists only settings the game
// already acts on; the rest of the comfort set joins as the things they adjust
// arrive. A change is stored at once (settings are kept apart from saves) and
// takes effect while the screen is open. Reached from the title and the break
// menu; up and down move between rows, left and right change the row.

import { LOCALES, LOCALE_NAMES, fmtFixed, fmtInt, t, type StrKey } from '../i18n/index.ts';
import type { UiNav } from '../platform/input.ts';
import { RANGES, effectiveMusic, type MusicMood, type Settings, type SettingsStore } from '../platform/settings.ts';
import { choiceNameKey, musicChoices, shownChoice } from '../content/music.ts';
import { el, setText } from './dom.ts';
import { focusFirst, moveFocus, nudgeFocused, pressFocused } from './focusnav.ts';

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
  | { kind: 'slider'; key: NumKey; show: (v: number) => string };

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
    title: 'set.sec.controls',
    rows: [
      { kind: 'choice', key: 'useMode', options: holdToggle },
      { kind: 'choice', key: 'sprintMode', options: holdToggle },
      { kind: 'choice', key: 'steadyMode', options: holdToggle },
      { kind: 'choice', key: 'throttleMode', options: holdToggle },
      { kind: 'toggle', key: 'autoPour' },
      { kind: 'slider', key: 'mouseSens', show: plain },
      { kind: 'toggle', key: 'invertYMouse' },
      { kind: 'slider', key: 'stickSensX', show: plain },
      { kind: 'slider', key: 'stickSensY', show: plain },
      { kind: 'toggle', key: 'invertYPad' },
      { kind: 'slider', key: 'deadZone', show: pct },
      { kind: 'slider', key: 'stickCurve', show: (v) => fmtFixed(v, 1) },
      { kind: 'slider', key: 'steadySens', show: plain },
    ],
  },
  {
    title: 'set.sec.comfort',
    rows: [
      { kind: 'slider', key: 'fov', show: (v) => t('unit.deg', { v: fmtInt(v) }) },
      { kind: 'slider', key: 'speedLimit', show: pct },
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
      { kind: 'toggle', key: 'centreDot' },
      { kind: 'toggle', key: 'highContrastReticle' },
      { kind: 'toggle', key: 'colourBlind' },
      { kind: 'slider', key: 'brightness', show: pct },
      { kind: 'slider', key: 'textScale', show: pct },
      { kind: 'toggle', key: 'pauseOnBlur' },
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
      { kind: 'slider', key: 'renderScale', show: (v) => (v === 0 ? t('set.auto') : pct(v)) },
      { kind: 'slider', key: 'bloom', show: pct },
    ],
  },
];

export interface SettingsHost {
  close(): void;
}

interface Bound {
  row: Row;
  sync(s: Settings): void;
  relabel(): void;
}

export class SettingsScreen {
  readonly root: HTMLElement;
  private readonly list: HTMLElement;
  private readonly title: HTMLElement;
  private readonly closeBtn: HTMLButtonElement;
  private readonly bound: Bound[] = [];
  private readonly sectionHeads: { el: HTMLElement; key: StrKey }[] = [];
  private readonly store: SettingsStore;
  private isOpen = false;

  constructor(parent: HTMLElement, store: SettingsStore, host: SettingsHost) {
    this.store = store;
    this.root = el('div', 'screen settings hidden', parent);
    this.root.setAttribute('role', 'dialog');
    const menu = el('div', 'menu settings-menu', this.root);
    const head = el('div', 'menu-head', menu);
    this.title = el('div', 'menu-title', head);
    this.title.id = 'settings-title';
    this.root.setAttribute('aria-labelledby', this.title.id);
    this.list = el('div', 'menu-list settings-body', menu);
    for (const sec of SETTING_SECTIONS) {
      const box = el('section', 'set-section', this.list);
      const h = el('h3', 'group-title', box);
      this.sectionHeads.push({ el: h, key: sec.title });
      for (const row of sec.rows) this.bound.push(this.buildRow(box, row));
    }
    const foot = el('div', 'menu-foot', menu);
    el('div', 'menu-help', foot);
    this.closeBtn = el('button', 'menu-close tag', foot);
    this.closeBtn.type = 'button';
    this.closeBtn.addEventListener('click', () => host.close());
    store.onChange((s) => {
      if (this.isOpen) for (const b of this.bound) b.sync(s);
    });
    this.relabel();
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
        setText(out, row.show(v));
        input.setAttribute('aria-valuetext', row.show(v));
        this.store.set(row.key, v);
      });
      const sync = (s: Settings): void => {
        const v = s[row.key];
        if (input.value !== String(v)) input.value = String(v);
        setText(out, row.show(v));
        input.setAttribute('aria-valuetext', row.show(v));
      };
      return { row, sync, relabel: () => setText(label, t(`set.${row.key}` as StrKey)) };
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
    for (const h of this.sectionHeads) setText(h.el, t(h.key));
    for (const b of this.bound) {
      b.relabel();
      b.sync(this.store.s);
    }
  }

  show(): void {
    this.isOpen = true;
    for (const b of this.bound) b.sync(this.store.s);
    this.root.classList.remove('hidden');
    this.list.scrollTop = 0;
    focusFirst(this.list);
  }

  hide(): void {
    this.isOpen = false;
    this.root.classList.add('hidden');
    (document.activeElement as HTMLElement | null)?.blur?.();
  }

  nav(n: UiNav): void {
    if (n === 'up' || n === 'down') {
      // one stop per row: a choice group is entered at its checked option
      const dir = n === 'up' ? -1 : 1;
      const from = document.activeElement as HTMLElement | null;
      const fromRow = from?.closest('.set-row, .menu-foot');
      let next = moveFocus(this.root, dir);
      for (let guard = 0; next && guard < 8 && next.closest('.set-row, .menu-foot') === fromRow; guard++) next = moveFocus(this.root, dir);
    } else if (n === 'left' || n === 'right') nudgeFocused(this.root, n === 'left' ? -1 : 1);
    else if (n === 'accept') pressFocused(this.root);
  }
}
