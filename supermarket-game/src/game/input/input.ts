/**
 * What is held and what was pressed, apart from any browser. A press shorter than a picture is not lost, a key that is
 * held does not count twice, and nothing stays pressed when the page can no longer hear the keys.
 */
import { actionIds, readBindings, type ActionId, type Bindings } from './actions';

export interface Change {
  action: ActionId;
  isDown: boolean;
  /** Let go because the page lost the keyboard, not because somebody wanted it: nothing is thrown or put down for that. */
  isLost: boolean;
}

export interface Input {
  readonly bindings: Bindings;
  /** The setting `keys` was changed. */
  bind(chosen: Readonly<Record<string, string>>): void;
  /** True if this key does something. */
  press(code: string): boolean;
  release(code: string): void;
  /** The page lost the keyboard, or a page of the interface took it. */
  letGo(): void;
  isDown(action: ActionId): boolean;
  /** What has changed since the last call, in order. */
  take(): readonly Change[];
}

export function createInput(chosen: Readonly<Record<string, string>> = {}): Input {
  let bindings = readBindings(chosen);
  /** Keys that are down, and what they did when they went down. */
  const held = new Map<string, readonly ActionId[]>();
  /** How many keys hold an action. */
  const down = new Map<ActionId, number>(actionIds.map((action) => [action, 0]));
  let changes: Change[] = [];
  const count = (action: ActionId) => down.get(action) ?? 0;

  function raise(code: string, isLost: boolean): void {
    for (const action of held.get(code) ?? []) {
      down.set(action, count(action) - 1);
      if (count(action) === 0) changes.push({ action, isDown: false, isLost });
    }
    held.delete(code);
  }
  const letGo = () => {
    for (const code of held.keys()) raise(code, true);
  };

  return {
    get bindings() {
      return bindings;
    },
    bind(next) {
      letGo();
      bindings = readBindings(next);
    },
    press(code) {
      const actions = bindings.actionsOf(code);
      // Keyboards repeat a key that is held; and one whose release was lost is simply pressed anew.
      if (actions.length === 0 || held.has(code)) return actions.length > 0;
      held.set(code, actions);
      for (const action of actions) {
        down.set(action, count(action) + 1);
        if (count(action) === 1) changes.push({ action, isDown: true, isLost: false });
      }
      return true;
    },
    release: (code) => raise(code, false),
    letGo,
    isDown: (action) => count(action) > 0,
    take() {
      if (changes.length === 0) return NOTHING;
      const taken = changes;
      changes = [];
      return taken;
    },
  };
}

const NOTHING: readonly Change[] = [];
