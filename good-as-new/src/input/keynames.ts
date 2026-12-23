/**
 * What is printed on the player's own keyboard. Bindings go by position, so the key right of Tab
 * is `KeyQ` everywhere, but on a French keyboard it says A, and that is what the menu has to show.
 */
import type { Binding } from './actions.ts';

/** Browsers differ here: Chromium knows the whole layout at once, the others show it key by key. */
interface KeyboardWithLayout {
  getLayoutMap?(): Promise<Iterable<[string, string]>>;
}

/** Caps with a word on them rather than a letter. Anything else is shown by its code. */
const CAPS: Readonly<Record<Binding, string>> = {
  Escape: 'Esc', Tab: 'Tab', Enter: 'Enter', Backspace: '⌫', CapsLock: 'Caps', Delete: 'Del', Insert: 'Ins',
  ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Ctrl', ControlRight: 'Ctrl', AltLeft: 'Alt', AltRight: 'Alt Gr',
  ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', PageUp: 'PgUp', PageDown: 'PgDn', Home: 'Home', End: 'End',
};

/** The same keys on the most common layout, until the real one is known. */
const COMMON: Readonly<Record<Binding, string>> = {
  Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\',
  Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', IntlBackslash: '<',
};

export class KeyNames {
  readonly #letters = new Map<Binding, string>();
  // Only Turkish has an i without a dot, and there i becomes İ and ı becomes I.
  #turkish = false;

  /** Asks the browser for the layout. It may not know, or not be allowed to say. */
  async ask(keyboard: unknown = (globalThis.navigator as { keyboard?: unknown } | undefined)?.keyboard): Promise<void> {
    try {
      const layout = await (keyboard as KeyboardWithLayout | undefined)?.getLayoutMap?.();
      for (const [code, letter] of layout ?? []) this.#note(code, letter);
    } catch {
      // Then the keys tell as they are pressed.
    }
  }

  /** Learns from a key that is being pressed. */
  learn(event: Pick<KeyboardEvent, 'code' | 'key' | 'ctrlKey' | 'altKey' | 'metaKey' | 'shiftKey'>): void {
    if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
    if ([...event.key].length === 1 && event.key.trim() !== '') this.#note(event.code, event.key);
  }

  #note(code: string, letter: string): void {
    if (letter === 'ı' || (letter === 'i' && code !== 'KeyI')) this.#turkish = true;
    this.#letters.set(code, letter);
  }

  /**
   * The text on the cap, or null where there is none to show: the space bar, mouse buttons and the
   * wheel need a word or a drawing, which is for the interface to choose.
   */
  label(binding: Binding): string | null {
    if (/^(?:Mouse|Wheel)/.test(binding) || binding === 'Space') return null;
    const cap = CAPS[binding];
    if (cap !== undefined) return cap;
    const own = this.#letters.get(binding);
    if (own !== undefined) return this.#turkish ? own.toLocaleUpperCase('tr') : own.toUpperCase();
    return COMMON[binding] ?? binding.replace(/^(?:Key|Digit)(?=.$)/, '').replace(/^Numpad(?=\d$)/, 'Num ');
  }
}
