/** Names of keys and mouse buttons as they are printed on them, from the physical codes the game works with. */

const NAMES: Record<string, string> = {
  Escape: 'Esc', Enter: 'Enter', NumpadEnter: 'Enter', Space: 'Space', Tab: 'Tab', Backspace: 'Back', Delete: 'Del', Insert: 'Ins',
  ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Ctrl', ControlRight: 'Ctrl', AltLeft: 'Alt', AltRight: 'Alt', MetaLeft: 'Meta', MetaRight: 'Meta',
  ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Home: 'Home', End: 'End', PageUp: 'PgUp', PageDown: 'PgDn', CapsLock: 'Caps',
  Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backquote: '`',
  IntlBackslash: '<', NumpadAdd: 'Num +', NumpadSubtract: 'Num -', NumpadMultiply: 'Num ×', NumpadDivide: 'Num /', NumpadDecimal: 'Num .',
};

/** Mouse buttons and the wheel have codes of the same kind, so that one table can bind both. */
export const MOUSE = ['MouseLeft', 'MouseMiddle', 'MouseRight', 'MouseBack', 'MouseForward', 'MouseWheel'] as const;
export type MouseCode = (typeof MOUSE)[number];
const MOUSE_WORDS: Record<MouseCode, string> = {
  MouseLeft: 'left button', MouseMiddle: 'middle button', MouseRight: 'right button', MouseBack: 'back button', MouseForward: 'forward button', MouseWheel: 'wheel',
};

export const isMouse = (code: string): code is MouseCode => (MOUSE as readonly string[]).includes(code);

/** What this keyboard prints on its letters. Not every browser tells, and some pages may not ask. */
let layout: ReadonlyMap<string, string> | undefined;

export async function readKeyboard(): Promise<void> {
  const { keyboard } = navigator as Navigator & { keyboard?: { getLayoutMap?(): Promise<ReadonlyMap<string, string>> } };
  try {
    layout = await keyboard?.getLayoutMap?.();
  } catch {
    // Then the letters of an English keyboard it is.
  }
}

/** KeyboardEvent.code, or one of MOUSE: 'KeyE' gives "E", or whatever stands on that key here. */
export function keyName(code: string): string {
  if (isMouse(code)) return MOUSE_WORDS[code];
  if (code in NAMES && !layout?.has(code)) return NAMES[code] as string;
  const printed = layout?.get(code);
  if (printed) return printed.length === 1 ? printed.toUpperCase() : printed;
  return NAMES[code] ?? code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');
}
