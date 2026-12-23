/** Which key does what: the defaults, the player's own choices, and where they get in each other's way. */
import { ACTION_NAMES, ACTIONS, overlap, RESERVED } from './actions.ts';
import type { Action, Binding } from './actions.ts';

/** Only what differs from the defaults, so a better default later reaches old players as well. */
export type SavedBindings = Partial<Record<Action, Binding[]>>;

/** Where choices are kept. Saving games does the same with a real store behind it. */
export interface BindingStore {
  /** Whatever was saved last, or null. It is checked before use, so it may be anything. */
  load(): unknown;
  save(bindings: SavedBindings): void;
}

export interface Conflict {
  readonly binding: Binding;
  readonly actions: readonly Action[];
}

export type BindResult =
  | { readonly ok: true; readonly conflicts: readonly Conflict[] }
  | { readonly ok: false; readonly why: 'reserved' | 'last key' | 'unknown key' };

/** Codes as browsers have them, but not the ones that say "I don't know this key". */
const KNOWN = /^(?:(?!Unidentified|Mouse|Wheel)[A-Z][A-Za-z]*[0-9]*|Mouse[0-4]|Wheel(?:Up|Down))$/;

export class Bindings {
  readonly #store: BindingStore | null;
  readonly #keys = new Map<Action, readonly Binding[]>();
  #actions = new Map<Binding, readonly Action[]>();
  #listeners: readonly (() => void)[] = [];

  constructor(store: BindingStore | null = null) {
    this.#store = store;
    for (const action of ACTION_NAMES) this.#keys.set(action, ACTIONS[action].keys);
    this.#read(store?.load());
    this.#index();
  }

  keys(action: Action): readonly Binding[] {
    return this.#keys.get(action) ?? [];
  }

  /** Usually one, more when they belong to different situations or are in conflict. */
  actions(binding: Binding): readonly Action[] {
    return this.#actions.get(binding) ?? [];
  }

  /** Adds a key to an action. A conflict is allowed and reported; the player decides what gives way. */
  bind(action: Action, binding: Binding): BindResult {
    const refused = this.#refusal(action, binding);
    if (refused !== null) return { ok: false, why: refused };
    if (!this.keys(action).includes(binding)) this.#set(action, [...this.keys(action), binding]);
    return { ok: true, conflicts: this.conflicts().filter((conflict) => conflict.binding === binding) };
  }

  /** Puts a new key in the place of an old one, which is what a menu with fields does. */
  replace(action: Action, old: Binding, binding: Binding): BindResult {
    const refused = this.#refusal(action, binding);
    if (refused !== null) return { ok: false, why: refused };
    const keys = this.keys(action).map((key) => (key === old ? binding : key));
    this.#set(action, [...new Set(keys.includes(binding) ? keys : [...keys, binding])]);
    return { ok: true, conflicts: this.conflicts().filter((conflict) => conflict.binding === binding) };
  }

  unbind(action: Action, binding: Binding): BindResult {
    const left = this.keys(action).filter((key) => key !== binding);
    if (left.length === 0 && ACTIONS[action].needed) return { ok: false, why: 'last key' };
    this.#set(action, left);
    return { ok: true, conflicts: [] };
  }

  /** Back to the default, for one action or for all. */
  reset(action?: Action): void {
    for (const name of action === undefined ? ACTION_NAMES : [action]) this.#keys.set(name, ACTIONS[name].keys);
    this.#changed();
  }

  /** Every key that would do two things at the same moment. */
  conflicts(): Conflict[] {
    const found: Conflict[] = [];
    for (const [binding, actions] of this.#actions) {
      const clash = actions.filter((one) => actions.some((other) => other !== one && overlap(one, other)));
      if (clash.length > 0) found.push({ binding, actions: clash });
    }
    return found;
  }

  saved(): SavedBindings {
    const saved: SavedBindings = {};
    for (const [action, keys] of this.#keys) {
      const usual = ACTIONS[action].keys;
      if (keys.length !== usual.length || keys.some((key, i) => key !== usual[i])) saved[action] = [...keys];
    }
    return saved;
  }

  /** Called after every change. Returns the function that stops it. */
  onChange(fn: () => void): () => void {
    const entry = () => fn();
    this.#listeners = [...this.#listeners, entry];
    return () => {
      this.#listeners = this.#listeners.filter((other) => other !== entry);
    };
  }

  #refusal(action: Action, binding: Binding): 'reserved' | 'unknown key' | null {
    if (!KNOWN.test(binding)) return 'unknown key';
    const owner = RESERVED[binding];
    return owner !== undefined && owner !== action ? 'reserved' : null;
  }

  #set(action: Action, keys: readonly Binding[]): void {
    this.#keys.set(action, keys);
    this.#changed();
  }

  #changed(): void {
    this.#index();
    this.#store?.save(this.saved());
    for (const fn of this.#listeners) fn();
  }

  /** A save may be old, from another version or damaged. Whatever makes no sense keeps its default. */
  #read(saved: unknown): void {
    if (typeof saved !== 'object' || saved === null) return;
    for (const action of ACTION_NAMES) {
      const keys = (saved as Record<string, unknown>)[action];
      if (!Array.isArray(keys)) continue;
      const good = keys.filter((key): key is Binding => typeof key === 'string' && this.#refusal(action, key) === null);
      if (good.length === 0 && (keys.length > 0 || ACTIONS[action].needed)) continue;
      this.#keys.set(action, [...new Set(good)]);
    }
  }

  #index(): void {
    const index = new Map<Binding, Action[]>();
    for (const [action, keys] of this.#keys) {
      for (const key of keys) index.set(key, [...(index.get(key) ?? []), action]);
    }
    this.#actions = index;
  }
}
