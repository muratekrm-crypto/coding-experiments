// A question in the middle of a shift, over the break card: a dialog (ui/dialog.ts) that is the open screen while it
// is up (app/screens.ts), so that the menu keys, the gamepad and Escape go to it as to any other, and answering it
// goes back to the card. Asked before a shift that cannot be saved is left (app/shift.ts, D534).

import type { Action, UiNav } from '../platform/input.ts';
import { Dialog, type DialogButton } from './dialog.ts';

export interface AskHost {
  /** Put the question up over the break card. */
  open(q: AskScreen): void;
  /** Answered: take it down, if it is still up. */
  close(q: AskScreen): void;
}

export class AskScreen {
  readonly root: HTMLElement;
  private readonly dialog: Dialog;
  private readonly host: AskHost;

  /** `behind`: what the question covers. */
  constructor(parent: HTMLElement, behind: HTMLElement, host: AskHost) {
    this.dialog = new Dialog(parent, behind);
    this.root = this.dialog.root;
    this.host = host;
  }

  /** Resolves with the id of the button pressed; 'cancel' for Escape and the gamepad's B. */
  async ask(lines: readonly string[], buttons: readonly DialogButton[]): Promise<string> {
    this.host.open(this);
    const id = await this.dialog.ask(lines, buttons);
    this.host.close(this);
    return id;
  }

  /** The dialog shows itself when it asks. */
  show(): void {}

  hide(): void {
    this.dialog.cancel();
  }

  nav(n: UiNav): void {
    this.dialog.nav(n);
  }

  /** No other key does anything until it is answered. */
  action(a: Action): boolean {
    return a !== 'pause' && !a.startsWith('move');
  }
}
