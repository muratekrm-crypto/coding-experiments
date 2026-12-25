/**
 * Everything a player can do with keys and buttons. The rest of the game asks for an action and
 * never for a key, so all of it can be moved to another key. Words for the menu live in
 * `src/content/`, by the name of the action.
 */

/**
 * Where a key is: a physical key by position (`KeyboardEvent.code`), a mouse button (`Mouse0` left,
 * `Mouse1` middle, `Mouse2` right, `Mouse3`, `Mouse4` at the thumb) or one notch of the wheel
 * (`WheelUp`, `WheelDown`).
 */
export type Binding = string;

/** Actions that are never possible at the same time may share a key. */
export type Situation = 'walk' | 'lean';

interface ActionSpec {
  readonly keys: readonly Binding[];
  /** Where it means something. Left out: everywhere. */
  readonly when?: Situation;
  /** Without this the game can't be played or left, so it always keeps a key. */
  readonly needed?: true;
}

const table = {
  'act': { keys: ['Mouse0'], needed: true },
  'lean': { keys: ['Mouse2', 'KeyF'], needed: true },
  'walk.forward': { keys: ['KeyW'], when: 'walk' },
  'walk.back': { keys: ['KeyS'], when: 'walk' },
  'walk.left': { keys: ['KeyA'], when: 'walk' },
  'walk.right': { keys: ['KeyD'], when: 'walk' },
  // For trackpads, and wherever the browser keeps the pointer to itself.
  'look.left': { keys: ['ArrowLeft'], when: 'walk' },
  'look.right': { keys: ['ArrowRight'], when: 'walk' },
  'look.up': { keys: ['ArrowUp'], when: 'walk' },
  'look.down': { keys: ['ArrowDown'], when: 'walk' },
  'dock.left': { keys: ['KeyA', 'ArrowLeft'], when: 'lean' },
  'dock.right': { keys: ['KeyD', 'ArrowRight'], when: 'lean' },
  'dock.leave': { keys: ['KeyS', 'ArrowDown'], when: 'lean' },
  'tool.next': { keys: ['WheelDown'] },
  'tool.previous': { keys: ['WheelUp'] },
  'tool.1': { keys: ['Digit1'] },
  'tool.2': { keys: ['Digit2'] },
  'tool.3': { keys: ['Digit3'] },
  'tool.4': { keys: ['Digit4'] },
  'tool.5': { keys: ['Digit5'] },
  'tool.6': { keys: ['Digit6'] },
  'tool.7': { keys: ['Digit7'] },
  'tool.8': { keys: ['Digit8'] },
  'tool.9': { keys: ['Digit9'] },
  'putdown': { keys: ['KeyQ'] },
  'card': { keys: ['KeyC'] },
  'book': { keys: ['Tab'] },
  'pause': { keys: ['Escape'], needed: true },
} as const satisfies Record<string, ActionSpec>;

export type Action = keyof typeof table;

export const ACTIONS: Readonly<Record<Action, ActionSpec>> = table;
export const ACTION_NAMES = Object.keys(table) as readonly Action[];

/** Escape is what the browser itself uses to give the pointer back, so it can't mean anything else. */
export const RESERVED: Readonly<Record<Binding, Action>> = { Escape: 'pause' };

/** Whether both could be meant by the same key press. */
export function overlap(a: Action, b: Action): boolean {
  const [one, other] = [ACTIONS[a].when, ACTIONS[b].when];
  return one === undefined || other === undefined || one === other;
}
