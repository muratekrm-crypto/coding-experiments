/**
 * What hands and feet can be told, and the key for it unless somebody has chosen another one (`keys` in the settings).
 * Keys are physical ones (KeyboardEvent.code), so W A S D lie where they lie on every keyboard; what is printed on
 * them comes from src/ui/keys.ts. Add lines at the end; nothing else in the game names a key.
 */
import type { MouseCode } from '../../ui/keys';

export interface ActionSpec {
  /** On the page with the keys: "Walk ahead". */
  name: string;
  key: string | MouseCode;
  /** Does the same, unless it was given to something else. For those who have only one hand on the keyboard. */
  also?: string;
}

export const ACTIONS = {
  walk_ahead: { name: 'Walk ahead', key: 'KeyW', also: 'ArrowUp' },
  walk_back: { name: 'Walk back', key: 'KeyS', also: 'ArrowDown' },
  walk_left: { name: 'Walk left', key: 'KeyA' },
  walk_right: { name: 'Walk right', key: 'KeyD' },
  hurry: { name: 'Hurry', key: 'ShiftLeft', also: 'ShiftRight' },
  crouch: { name: 'Crouch', key: 'KeyC' },
  take: { name: 'Take, pour, scan', key: 'MouseLeft' },
  take_back: { name: 'Take back, put down', key: 'MouseRight' },
  use: { name: 'Use, talk', key: 'KeyE' },
  put_down: { name: 'Put down, throw', key: 'KeyQ' },
  /** The wheel, for those who have none. */
  more: { name: 'Dearer, turn right', key: 'Equal', also: 'NumpadAdd' },
  less: { name: 'Cheaper, turn left', key: 'Minus', also: 'NumpadSubtract' },
  glasses: { name: 'Opera glasses', key: 'KeyV' },
  clipboard: { name: 'Clipboard', key: 'Tab' },
  build: { name: 'Build', key: 'KeyB' },
  photo: { name: 'Photo', key: 'KeyP' },
  tool_1: { name: 'Broom', key: 'Digit1' },
  tool_2: { name: 'Mop', key: 'Digit2' },
  tool_3: { name: 'Cloth', key: 'Digit3' },
  tool_4: { name: 'Sticker gun', key: 'Digit4' },
  turn_left: { name: 'Look left', key: 'ArrowLeft' },
  turn_right: { name: 'Look right', key: 'ArrowRight' },
  cursor: { name: 'Look with the mouse, or with a free cursor', key: 'KeyF' },
} as const satisfies Record<string, ActionSpec>;

export type ActionId = keyof typeof ACTIONS;
export const actionIds = Object.keys(ACTIONS) as ActionId[];

/** Which keys do what now. */
export interface Bindings {
  /** The key to print on a prompt; '' if somebody took it away. */
  codeOf(action: ActionId): string;
  /** What this key does. More than one thing only if somebody wanted it so. */
  actionsOf(code: string): readonly ActionId[];
}

/** `chosen` is the setting `keys`: actions whose key was changed; '' for none. */
export function readBindings(chosen: Readonly<Record<string, string>>): Bindings {
  const codeOf = (action: ActionId) => chosen[action] ?? ACTIONS[action].key;
  const byCode = new Map<string, ActionId[]>();
  const bind = (code: string, action: ActionId) => byCode.set(code, [...(byCode.get(code) ?? []), action]);
  for (const action of actionIds) if (codeOf(action)) bind(codeOf(action), action);
  for (const action of actionIds) {
    const { also }: ActionSpec = ACTIONS[action];
    if (also && !byCode.has(also)) bind(also, action);
  }
  const none: ActionId[] = [];
  return { codeOf, actionsOf: (code) => byCode.get(code) ?? none };
}
