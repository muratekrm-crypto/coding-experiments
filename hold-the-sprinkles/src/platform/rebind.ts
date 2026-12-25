// Rebinding as pure rules on the bindings table (no DOM): the slots each action
// shows on the controls page, what a press given to a slot does to the table,
// the other actions that already hold it (named in the warning), reset, and what
// is never allowed: a required action left with nothing bound, and Escape
// anywhere but on Pause.
//
// Escape is the pause key for good. Under the pointer lock the browser keeps the
// key and gives the pointer back instead, which the game reads as the pause key
// (D123): bound to anything else it would still pause. It is also the way back
// from every menu, so a listening slot never takes it (D-comfort: Escape and
// Pause). The settings store only what differs from the defaults (`overrides`),
// apart from saves.

import { ACTIONS, DEFAULT_BINDINGS, REQUIRED_ACTIONS, type Action } from './input.ts';

export type BindDevice = 'kbm' | 'pad';

/** Slots per action and device on the controls page. */
export const SLOTS = 2;

/** Bindings the player cannot move: Escape is always in Pause's first keyboard slot. */
export const FIXED: Readonly<Partial<Record<Action, string>>> = { pause: 'key:Escape' };

/** What happens to the other actions that hold a code given to a slot. */
export type ConflictRule = 'swap' | 'both';

const CODE = /^(key:[A-Za-z0-9]{1,32}|mouse:[0-4]|wheel:(up|down)|pad:(b([0-9]|1[0-6])|a[0-3][+-]))$/;

/** A binding code the input layer understands. */
export function validCode(code: string): boolean {
  return CODE.test(code);
}

/** The device a code belongs to: keyboard and mouse (keys, buttons, the wheel), or the gamepad. */
export function deviceOf(code: string): BindDevice {
  return code.startsWith('pad:') ? 'pad' : 'kbm';
}

export type Table = Record<Action, string[]>;

/** The codes in an action's slots on one device, SLOTS long, null where a slot is empty. */
export function slotsOf(list: readonly string[], device: BindDevice): (string | null)[] {
  const on = list.filter((c) => deviceOf(c) === device);
  const out: (string | null)[] = [];
  for (let i = 0; i < SLOTS; i++) out.push(on[i] ?? null);
  return out;
}

/** An action's list from its slots: the keyboard-and-mouse slots, then the gamepad's, empty slots left out. */
function fromSlots(kbm: readonly (string | null)[], pad: readonly (string | null)[]): string[] {
  const out: string[] = [];
  for (const c of [...kbm, ...pad]) if (c && !out.includes(c)) out.push(c);
  return out;
}

function copy(table: Readonly<Record<Action, readonly string[]>>): Table {
  const out = {} as Table;
  for (const a of ACTIONS) out[a] = table[a].slice();
  return out;
}

/** The whole table from the stored overrides (an action not overridden has its defaults). */
export function tableOf(overrides: Readonly<Record<string, readonly string[]>>): Table {
  const out = {} as Table;
  for (const a of ACTIONS) out[a] = (overrides[a] ?? DEFAULT_BINDINGS[a]).slice();
  return out;
}

/** What the settings store: the actions whose list differs from the defaults, nothing else. */
export function overridesOf(table: Readonly<Record<Action, readonly string[]>>): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const a of ACTIONS) {
    const list = table[a];
    const def = DEFAULT_BINDINGS[a];
    if (list.length !== def.length || list.some((c, i) => c !== def[i])) out[a] = list.slice();
  }
  return out;
}

/** The other actions that already hold this code, in table order (the warning names them). */
export function conflictsOf(table: Readonly<Record<Action, readonly string[]>>, action: Action, code: string): Action[] {
  return ACTIONS.filter((a) => a !== action && table[a].includes(code));
}

/** True when the slot holds a binding the player cannot change (Escape on Pause). */
export function fixedSlot(table: Readonly<Record<Action, readonly string[]>>, action: Action, device: BindDevice, slot: number): boolean {
  const code = slotsOf(table[action], device)[slot];
  return code !== null && FIXED[action] === code;
}

function emptyRequired(table: Readonly<Record<Action, readonly string[]>>): Action | null {
  for (const a of REQUIRED_ACTIONS) if (table[a].length === 0) return a;
  return null;
}

/** Why a change is refused: a required action would be left with nothing, or the slot is fixed. */
export type Refusal = { why: 'required'; action: Action } | { why: 'fixed' } | { why: 'escape' };

export type Placed = { ok: true; table: Table } | { ok: false; refusal: Refusal };

/**
 * Put `code` into slot `slot` of `action` (on the code's own device). The other actions that hold it
 * either keep it too ('both') or take this slot's old code in its place ('swap'; with the slot empty
 * they simply lose it). Refused when the slot is fixed, when the code is Escape, or when a swap would
 * leave a required action with nothing bound.
 */
export function place(table: Readonly<Record<Action, readonly string[]>>, action: Action, slot: number, code: string, rule: ConflictRule): Placed {
  if (code === 'key:Escape') return { ok: false, refusal: { why: 'escape' } };
  const device = deviceOf(code);
  if (fixedSlot(table, action, device, slot)) return { ok: false, refusal: { why: 'fixed' } };
  const out = copy(table);
  const kbm = slotsOf(out[action], 'kbm');
  const pad = slotsOf(out[action], 'pad');
  const mine = device === 'kbm' ? kbm : pad;
  const old = mine[slot];
  // already in the other slot of this action: the two change places
  const other = mine.indexOf(code);
  if (other >= 0 && other !== slot) mine[other] = old;
  mine[slot] = code;
  out[action] = fromSlots(kbm, pad);
  if (rule === 'swap') {
    for (const a of conflictsOf(table, action, code)) {
      const list = out[a];
      const i = list.indexOf(code);
      if (old && !list.includes(old) && FIXED[a] !== code) list[i] = old;
      else list.splice(i, 1);
    }
  }
  const left = emptyRequired(out);
  if (left) return { ok: false, refusal: { why: 'required', action: left } };
  return { ok: true, table: out };
}

/** Empty one slot. Refused when the slot is fixed or the action is required and would have nothing left. */
export function clearSlot(table: Readonly<Record<Action, readonly string[]>>, action: Action, device: BindDevice, slot: number): Placed {
  if (fixedSlot(table, action, device, slot)) return { ok: false, refusal: { why: 'fixed' } };
  const out = copy(table);
  const kbm = slotsOf(out[action], 'kbm');
  const pad = slotsOf(out[action], 'pad');
  (device === 'kbm' ? kbm : pad)[slot] = null;
  out[action] = fromSlots(kbm, pad);
  const left = emptyRequired(out);
  if (left) return { ok: false, refusal: { why: 'required', action: left } };
  return { ok: true, table: out };
}

/** One action back to its defaults; the others as they are. */
export function resetAction(overrides: Readonly<Record<string, readonly string[]>>, action: Action): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const [a, list] of Object.entries(overrides)) if (a !== action) out[a] = list.slice();
  return out;
}

/**
 * Actions that came with a later build, each with a default key the player of an earlier one may have given to something
 * else. Settings stored then say nothing of them: the key stays with what the player gave it to, and the new action
 * waits to be bound (else one press would do both). A player of this build who lets two actions share the key has said
 * so, and then the stored settings do too.
 */
const NEWER: readonly Action[] = ['photo'];

/** Another action has the default key of `a`. */
const taken = (overrides: Readonly<Record<string, unknown>>, a: Action): boolean =>
  ACTIONS.some((b) => b !== a && Array.isArray(overrides[b]) && (overrides[b] as unknown[]).includes(DEFAULT_BINDINGS[a][0]));

/** Say what a newer action is bound to where another has its default key: nothing (read from an earlier build's settings), or the key as well (set in this one). */
export function settleNewer(overrides: Readonly<Record<string, string[]>>, shares: boolean): Record<string, string[]> {
  const out = { ...overrides };
  for (const a of NEWER) if (!out[a] && taken(out, a)) out[a] = shares ? DEFAULT_BINDINGS[a].slice() : [];
  return out;
}

/**
 * Stored bindings made safe: known actions only, valid codes only, no repeats, at most SLOTS per device,
 * Escape on Pause first and nowhere else, and an override that would leave a required action with
 * nothing (or that equals the defaults, unless it shares a newer action's key) dropped.
 */
export function sanitizeBindings(raw: unknown): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  const src = raw as Record<string, unknown>;
  for (const a of ACTIONS) {
    const list = src[a];
    if (!Array.isArray(list)) continue;
    const codes = [...new Set(list.filter((c): c is string => typeof c === 'string' && validCode(c) && c !== 'key:Escape'))];
    let kept = fromSlots(slotsOf(codes, 'kbm'), slotsOf(codes, 'pad'));
    const fixed = FIXED[a];
    if (fixed) kept = fromSlots([fixed, ...slotsOf(kept, 'kbm')].slice(0, SLOTS), slotsOf(kept, 'pad'));
    if (kept.length === 0 && REQUIRED_ACTIONS.includes(a)) continue;
    const def = DEFAULT_BINDINGS[a];
    if (kept.length === def.length && kept.every((c, i) => c === def[i]) && !(NEWER.includes(a) && taken(src, a))) continue;
    out[a] = kept;
  }
  return out;
}
