// Which screen is open over the world, and what that means for input. Opening a
// screen gives the pointer back (the page releases it, so it can be taken again
// without a new click) and puts input in the menu context; the world keeps
// running. One press of Escape or the gamepad's back button closes the screen,
// and the key that opened a screen closes it again. A screen opened from the
// title or the break card (settings, credits) returns there instead of to play.
// Closed over play by its key (or its own button, or the gamepad), it takes the
// pointer back; closed by Escape, it does not: the world runs at once behind a
// click-to-resume prompt, so a second Escape finds no menu to open. The gamepad needs no
// pointer: B (or Start) closes a screen opened over play straight back to work (job M6-24).

import type { Action, Input, UiNav } from '../platform/input.ts';
import { keepFocus } from '../ui/focusnav.ts';
import type { Hud } from '../ui/hud.ts';
import type { Controls } from './controls.ts';

export interface Screen {
  readonly root: HTMLElement;
  show(): void;
  hide(): void;
  nav(n: UiNav): void;
  /** An action pressed while this screen is open; true when the screen used it (the map uses Interact). */
  action?(a: Action): boolean;
  /**
   * The screen keeps its own focus (the catalog's row, the map's cursor, the handbook's page): the gamepad's focus
   * keeper (frame) leaves it alone. Otherwise, while the pad is in use, a focus whose control went away is put back.
   */
  readonly ownFocus?: boolean;
  /** Nothing the player presses closes it (the trial shift's card, ui/trial.ts): its own buttons say what comes next. */
  readonly stays?: boolean;
  /** The mouse looks around in it as at work (photo mode): the pointer is kept, or taken, while it is open. */
  readonly looks?: boolean;
}

/** What a screen was opened over, and what closing it returns to. */
export type ScreenBase = 'play' | 'title' | 'pause';

export class Screens {
  current: Screen | null = null;
  /** What the current screen was opened over. */
  base: ScreenBase = 'play';
  private readonly input: Input;
  private readonly controls: Controls;
  private readonly hud: Hud;
  /** Called after a screen closes, with what it returned to. */
  onClose: ((base: ScreenBase) => void) | null = null;
  private navToScreen = false;

  constructor(input: Input, controls: Controls, hud: Hud) {
    this.input = input;
    this.controls = controls;
    this.hud = hud;
    input.onUiNav((n) => {
      this.navToScreen = this.current !== null;
      if (!this.current) return;
      if (n === 'back' && !this.current.stays) this.close();
      else this.current.nav(n);
    });
  }

  /**
   * The gamepad navigation being handed out went to a screen, which may have
   * closed on it. Listeners after this one leave it alone: B that closes a
   * screen opened from the break card must not also end the break.
   */
  get navTaken(): boolean {
    return this.navToScreen;
  }

  open(screen: Screen, base: ScreenBase = 'play'): void {
    if (this.current === screen) return;
    if (this.current) this.current.hide();
    else this.base = base;
    this.current = screen;
    this.controls.release();
    this.input.setContext('menu');
    this.hud.setOverlay('none');
    this.hud.root.classList.add('screen-open');
    this.input.menuLooks = screen.looks === true;
    if (!screen.looks) this.input.releaseLock();
    else if (!this.input.lockHeld && !this.input.dragLook && this.input.device === 'kbm') this.input.requestLock(true);
    screen.show();
  }

  /**
   * Close the screen. `byEscape`: closed with the keyboard's pause key (Escape). Over
   * play that leaves the click-to-resume prompt, the world running, and does not
   * take the pointer back; in drag-to-look mode too, so that it is one rule.
   */
  close(byEscape = false): void {
    const s = this.current;
    if (!s) return;
    this.current = null;
    s.hide();
    this.hud.root.classList.remove('screen-open');
    const base = this.base;
    this.base = 'play';
    this.input.menuLooks = false;
    const prompt = byEscape && this.input.device !== 'pad';
    // (a screen that kept the pointer gives it back only now, where nothing under it wants it)
    if (s.looks && (base !== 'play' || prompt)) this.input.releaseLock();
    if (base === 'play') {
      if (prompt) this.hud.setOverlay('prompt');
      else if (this.input.dragLook || this.input.device === 'pad' || this.input.lockHeld) this.input.setContext('play');
      else this.input.requestLock(true);
    } else if (base === 'pause') this.hud.setOverlay('resume');
    this.onClose?.(base);
  }

  /** Every display frame: with the gamepad in use, the open screen's focus is never lost (ui/focusnav.ts keepFocus). */
  frame(): void {
    const s = this.current;
    if (s && !s.ownFocus && this.input.device === 'pad') keepFocus(s.root);
  }

  toggle(screen: Screen): void {
    if (this.current === screen) this.close();
    else this.open(screen);
  }

  /**
   * Actions that arrive while a screen is open. Movement keys move through the
   * menu from the keyboard; the gamepad's stick and d-pad arrive as UiNav instead.
   */
  action(a: Action): boolean {
    if (!this.current) return false;
    if (this.current.action?.(a)) return true;
    if (a.startsWith('move') && this.input.device !== 'kbm') return true;
    switch (a) {
      case 'pause':
        this.close(true);
        return true;
      case 'moveF':
        this.current.nav('up');
        return true;
      case 'moveB':
        this.current.nav('down');
        return true;
      case 'moveL':
        this.current.nav('left');
        return true;
      case 'moveR':
        this.current.nav('right');
        return true;
      default:
        return false;
    }
  }
}
