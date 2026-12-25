// What the trial shift adds to the page (app/trial.ts, job S-1): the "shift's over" card, and a small line on the
// title that says what this build is. The card is a tag like the clock-in and the break card, over the world as it
// was left. It says how long the shift was, how many sprinkles came off and how many are left, that the donut is kept
// (or that the shift could not be saved, in the words of the break card) and how to go on in the full game. Its two
// buttons are all there is: nothing closes it but Back to the title. No price, no link: pillar 6.

import './trial.css';
import { TRIAL_ZONES } from '../app/trial.ts';
import { fmtInt, t, type StrKey } from '../i18n/index.ts';
import type { Action, UiNav } from '../platform/input.ts';
import { TOTAL_SPRINKLES } from '../sim/geom.ts';
import type { Sim } from '../sim/state.ts';
import { el, setText } from './dom.ts';
import { focusFirst, moveFocus, pressFocused } from './focusnav.ts';
import type { SavingState } from './hud.ts';
import { shiftTime } from './title.ts';

export interface TrialHost {
  sim(): Sim;
  /** Export the shift; resolves with the file's name. */
  export(): Promise<string>;
  /** Back to the title. */
  leave(): void;
}

/** What the card says of a shift that is not saved: the break card's words. */
const NOT_KEPT: Record<Exclude<SavingState, 'ok'>, StrKey> = { off: 'pause.savesOff', full: 'pause.savesFull', failed: 'pause.savesFailed' };

export class TrialCard {
  readonly root: HTMLElement;
  /** Nothing the player presses closes it (app/screens.ts). */
  readonly stays = true;
  private readonly host: TrialHost;
  private readonly title: HTMLElement;
  private readonly sub: HTMLElement;
  private readonly lines: HTMLElement;
  private readonly kept: HTMLElement;
  private readonly goOn: HTMLElement;
  private readonly said: HTMLElement;
  private readonly actions: HTMLElement;
  private readonly exportBtn: HTMLButtonElement;
  private readonly backBtn: HTMLButtonElement;
  private saving: SavingState = 'ok';
  /** The file exported last from this card, '' for none. */
  private file = '';
  private open = false;

  constructor(parent: HTMLElement, host: TrialHost) {
    this.host = host;
    this.root = el('div', 'screen trial hidden', parent);
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-labelledby', 'trial-title');
    const card = el('div', 'trial-card tag', this.root);
    this.title = el('h2', 'trial-title', card);
    this.title.id = 'trial-title';
    this.sub = el('p', 'trial-sub', card);
    this.lines = el('dl', 'trial-lines', card);
    this.kept = el('p', 'trial-kept', card);
    this.goOn = el('p', 'trial-on', card);
    this.said = el('p', 'trial-said hidden', card);
    this.said.setAttribute('role', 'status');
    this.actions = el('div', 'trial-actions', card);
    this.exportBtn = el('button', 'dialog-btn primary trial-export', this.actions);
    this.exportBtn.type = 'button';
    this.exportBtn.addEventListener('click', () => void this.export());
    this.backBtn = el('button', 'dialog-btn trial-back', this.actions);
    this.backBtn.type = 'button';
    this.backBtn.addEventListener('click', () => host.leave());
  }

  private async export(): Promise<void> {
    const file = await this.host.export();
    if (!file || !this.open) return;
    this.file = file;
    this.relabel();
  }

  /** Whether the shift is kept in its slot, and if not, why. */
  setSaving(state: SavingState): void {
    this.saving = state;
    this.relabel();
  }

  /** Another shift: what was exported from the last one is not said of it. */
  forget(): void {
    this.file = '';
  }

  relabel(): void {
    if (!this.open) return;
    const s = this.host.sim().s;
    setText(this.title, t('trial.over'));
    setText(this.sub, t('trial.line', { n: TRIAL_ZONES }));
    this.lines.textContent = '';
    for (const [k, v] of [
      ['card.shiftTime', shiftTime(s.tick)],
      ['receipt.removed', fmtInt(TOTAL_SPRINKLES - s.remaining)],
      ['receipt.left', fmtInt(s.remaining)],
    ] as const) {
      const row = el('div', 'trial-row', this.lines);
      el('dt', '', row).textContent = t(k);
      el('dd', '', row).textContent = v;
    }
    const kept = this.saving === 'ok';
    setText(this.kept, t(this.saving === 'ok' ? 'trial.kept' : NOT_KEPT[this.saving]));
    this.kept.classList.toggle('warn', !kept);
    setText(this.goOn, t('trial.goOn'));
    this.said.classList.toggle('hidden', this.file === '');
    setText(this.said, this.file === '' ? '' : t(this.saving === 'off' ? 'dlg.exportedOff' : 'dlg.exportedAs', { file: this.file }));
    setText(this.exportBtn, t('pause.export'));
    setText(this.backBtn, t('trial.back'));
  }

  show(): void {
    this.open = true;
    this.root.classList.remove('hidden');
    this.relabel();
    focusFirst(this.root, this.exportBtn);
  }

  hide(): void {
    this.open = false;
    this.root.classList.add('hidden');
    (document.activeElement as HTMLElement | null)?.blur?.();
  }

  nav(n: UiNav): void {
    if (n === 'left' || n === 'up') moveFocus(this.actions, -1);
    else if (n === 'right' || n === 'down') moveFocus(this.actions, 1);
    else if (n === 'accept' && !pressFocused(this.actions)) focusFirst(this.root, this.exportBtn);
  }

  /** No key does anything here but the movement keys, which move the focus: the pause key least of all. */
  action(a: Action): boolean {
    return !a.startsWith('move');
  }
}

/** The line on the title's sign: this is a trial shift, and where it ends. */
export class TrialLine {
  readonly root: HTMLElement;

  constructor(title: HTMLElement) {
    this.root = el('p', 'title-trial', title.querySelector<HTMLElement>('.title-sign')!);
    this.relabel();
  }

  relabel(): void {
    setText(this.root, t('trial.line', { n: TRIAL_ZONES }));
  }
}
