/**
 * What hands and feet can be told, and the key for it unless somebody has chosen another one (`keys` in the settings).
 * Keys are physical ones (KeyboardEvent.code), so W A S D lie where they lie on every keyboard; what is printed on
 * them comes from src/ui/keys.ts. Add lines at the end; nothing else in the game names a key.
 */
import type { MouseCode } from '../../ui/keys';

/** Where it stands on the page with the keys: what one takes out, what the hands do, the feet, and whoever serves. */
export type KeyGroup = 'out' | 'hands' | 'feet' | 'till';

export interface ActionSpec {
  /** On the page with the keys: "Walk ahead". */
  name: string;
  key: string | MouseCode;
  /** Does the same, unless it was given to something else. For those who have only one hand on the keyboard. */
  also?: string;
  /** Counts only for whoever serves at a till, where nothing else that has the same key does. */
  at?: 'till';
  group: KeyGroup;
  /** Its task has not come yet: the key is kept for it, but nothing happens, and so the page does not show it. Take this away with the task. */
  isToCome?: true;
}

export const ACTIONS = {
  walk_ahead: { name: 'Walk ahead', key: 'KeyW', also: 'ArrowUp', group: 'feet' },
  walk_back: { name: 'Walk back', key: 'KeyS', also: 'ArrowDown', group: 'feet' },
  walk_left: { name: 'Walk left', key: 'KeyA', group: 'feet' },
  walk_right: { name: 'Walk right', key: 'KeyD', group: 'feet' },
  hurry: { name: 'Hurry', key: 'ShiftLeft', also: 'ShiftRight', group: 'feet' },
  crouch: { name: 'Crouch', key: 'KeyC', group: 'feet' },
  take: { name: 'Take, pour, scan', key: 'MouseLeft', group: 'hands' },
  take_back: { name: 'Take back', key: 'MouseRight', group: 'hands' },
  use: { name: 'Use, open, talk', key: 'KeyE', group: 'hands' },
  put_down: { name: 'Put down, throw', key: 'KeyQ', group: 'hands' },
  /** What the wheel does, for those who have none. */
  more: { name: 'Dearer, louder, nearer', key: 'Equal', also: 'NumpadAdd', group: 'hands' },
  less: { name: 'Cheaper, softer, farther', key: 'Minus', also: 'NumpadSubtract', group: 'hands' },
  glasses: { name: 'Opera glasses', key: 'KeyV', group: 'out' },
  clipboard: { name: 'Clipboard', key: 'Tab', group: 'out' },
  build: { name: 'Build', key: 'KeyB', group: 'out', isToCome: true },
  photo: { name: 'Photo', key: 'KeyP', group: 'out', isToCome: true },
  tool_1: { name: 'Broom', key: 'Digit1', group: 'out', isToCome: true },
  tool_2: { name: 'Mop', key: 'Digit2', group: 'out', isToCome: true },
  tool_3: { name: 'Cloth', key: 'Digit3', group: 'out', isToCome: true },
  tool_4: { name: 'Sticker gun', key: 'Digit4', group: 'out', isToCome: true },
  turn_left: { name: 'Look left', key: 'ArrowLeft', group: 'feet' },
  turn_right: { name: 'Look right', key: 'ArrowRight', group: 'feet' },
  cursor: { name: 'Free cursor', key: 'KeyF', group: 'out' },
  hand_over: { name: 'Hand over, next', key: 'Space', at: 'till', group: 'till' },
  /** From the left to the right as the money lies in the drawer, and as digits where a price is typed. */
  money_1: { name: '5 cents, or 1', key: 'Digit1', also: 'Numpad1', at: 'till', group: 'till' },
  money_2: { name: '10 cents, or 2', key: 'Digit2', also: 'Numpad2', at: 'till', group: 'till' },
  money_3: { name: '20 cents, or 3', key: 'Digit3', also: 'Numpad3', at: 'till', group: 'till' },
  money_4: { name: '50 cents, or 4', key: 'Digit4', also: 'Numpad4', at: 'till', group: 'till' },
  money_5: { name: '1 florin, or 5', key: 'Digit5', also: 'Numpad5', at: 'till', group: 'till' },
  money_6: { name: '2 florins, or 6', key: 'Digit6', also: 'Numpad6', at: 'till', group: 'till' },
  money_7: { name: '5 florins, or 7', key: 'Digit7', also: 'Numpad7', at: 'till', group: 'till' },
  money_8: { name: '10 florins, or 8', key: 'Digit8', also: 'Numpad8', at: 'till', group: 'till' },
  money_9: { name: '20 florins, or 9', key: 'Digit9', also: 'Numpad9', at: 'till', group: 'till' },
  money_10: { name: '50 florins, or 0', key: 'Digit0', also: 'Numpad0', at: 'till', group: 'till' },
} as const satisfies Record<string, ActionSpec>;

export type ActionId = keyof typeof ACTIONS;
export const actionIds = Object.keys(ACTIONS) as ActionId[];

/** What does something in this build. */
export const actionsNow: readonly ActionId[] = actionIds.filter((id) => !(ACTIONS[id] as ActionSpec).isToCome);

/** What has this key already, where the two would be in each other's way: at the till other things count than on the way there. */
export function whoHas(code: string, action: ActionId, chosen: Readonly<Record<string, string>>): ActionId | null {
  const { at }: ActionSpec = ACTIONS[action];
  return actionsNow.find((other) => other !== action && (ACTIONS[other] as ActionSpec).at === at && (chosen[other] ?? ACTIONS[other].key) === code) ?? null;
}

/** The setting `keys` with another key for this action; '' for none. `other` gets what this one had. */
export function rebind(chosen: Readonly<Record<string, string>>, action: ActionId, code: string, other: ActionId | null = null): Record<string, string> {
  const next = { ...chosen };
  const give = (to: ActionId, key: string) => {
    if (key === ACTIONS[to].key) delete next[to];
    else next[to] = key;
  };
  if (other) give(other, chosen[action] ?? ACTIONS[action].key);
  give(action, code);
  return next;
}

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
