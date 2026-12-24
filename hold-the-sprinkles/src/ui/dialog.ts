// A plain question over a screen: a few lines of text and a few buttons, used
// for confirmations ("Clear slot 2?") and for telling the player what happened
// to a save. The rest of the screen is inert while it is up, Escape or the
// gamepad's back button picks the cancel answer, and the focus goes back where
// it was.

import type { UiNav } from '../platform/input.ts';
import { el } from './dom.ts';
import { focusFirst, moveFocus, pressFocused } from './focusnav.ts';

let dialogCount = 0;

export interface DialogButton {
  id: string;
  label: string;
  primary?: boolean;
  /** This button answers nothing: it does this, and the question stays, with the words it resolves to under it. */
  act?: () => Promise<string>;
}

export class Dialog {
  readonly root: HTMLElement;
  private readonly card: HTMLElement;
  private readonly lines: HTMLElement;
  private readonly row: HTMLElement;
  /** What becomes inert while the dialog is up. */
  private readonly behind: HTMLElement;
  private answer: ((id: string) => void) | null = null;
  private cancelId = 'cancel';
  private returnTo: HTMLElement | null = null;
  /** What a button that answers nothing had to say. */
  private said: HTMLElement | null = null;

  constructor(parent: HTMLElement, behind: HTMLElement) {
    this.behind = behind;
    this.root = el('div', 'dialog hidden', parent);
    this.card = el('div', 'dialog-card tag', this.root);
    this.card.setAttribute('role', 'alertdialog');
    this.card.setAttribute('aria-modal', 'true');
    this.lines = el('div', 'dialog-lines', this.card);
    this.lines.id = `dialog-lines-${++dialogCount}`;
    this.card.setAttribute('aria-describedby', this.lines.id);
    this.row = el('div', 'dialog-buttons', this.card);
  }

  get open(): boolean {
    return this.answer !== null;
  }

  /** Show the question; resolves with the id of the button chosen (cancelId for Escape). */
  ask(lines: readonly string[], buttons: readonly DialogButton[], cancelId = 'cancel'): Promise<string> {
    if (this.answer) this.finish(this.cancelId);
    this.returnTo = document.activeElement instanceof HTMLElement && !this.root.contains(document.activeElement) ? document.activeElement : null;
    this.cancelId = cancelId;
    this.lines.textContent = '';
    this.said = null;
    for (const l of lines) el('p', 'dialog-line', this.lines).textContent = l;
    this.row.textContent = '';
    let primary: HTMLElement | null = null;
    for (const b of buttons) {
      const btn = el('button', b.primary ? 'dialog-btn primary' : 'dialog-btn', this.row);
      btn.type = 'button';
      btn.textContent = b.label;
      btn.dataset.answer = b.id;
      const act = b.act;
      btn.addEventListener('click', () => (act ? void this.run(act) : this.finish(b.id)));
      if (b.primary && !primary) primary = btn;
    }
    this.behind.inert = true;
    this.root.classList.remove('hidden');
    focusFirst(this.root, primary);
    return new Promise((resolve) => {
      this.answer = resolve;
    });
  }

  private async run(act: () => Promise<string>): Promise<void> {
    const asked = this.answer;
    const words = await act();
    // (it may have been answered in the meantime)
    if (asked === null || this.answer !== asked) return;
    if (!this.said) {
      this.said = el('p', 'dialog-line said', this.lines);
      this.said.setAttribute('role', 'status');
    }
    this.said.textContent = words;
  }

  /** Close as if the cancel answer was chosen. */
  cancel(): void {
    if (this.answer) this.finish(this.cancelId);
  }

  private finish(id: string): void {
    const fn = this.answer;
    this.answer = null;
    this.root.classList.add('hidden');
    this.behind.inert = false;
    this.returnTo?.focus({ preventScroll: true });
    this.returnTo = null;
    fn?.(id);
  }

  /** Menu navigation while the dialog is up. */
  nav(n: UiNav): void {
    if (n === 'back') this.cancel();
    else if (n === 'left' || n === 'up') moveFocus(this.row, -1);
    else if (n === 'right' || n === 'down') moveFocus(this.row, 1);
    else if (n === 'accept') pressFocused(this.row);
  }
}
