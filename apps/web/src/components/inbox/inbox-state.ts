/**
 * Inbox list UI state (pure reducer): keyboard focus (j/k), the notification opened in the
 * preview pane, and the multi-selection (x, shift+click ranges, select all).
 *
 * `order` mirrors the rendered list; `sync` is dispatched whenever the list changes (new
 * realtime items, archived items removed) so focus and selection never point at rows that are
 * gone. When the focused row disappears, focus moves to the row that took its place.
 */
export interface InboxState {
  order: string[];
  focusedId: string | null;
  openId: string | null;
  selected: string[];
  anchorId: string | null;
}

export type InboxAction =
  | { type: 'sync'; ids: string[] }
  | { type: 'move'; delta: number }
  | { type: 'first' }
  | { type: 'last' }
  | { type: 'focus'; id: string }
  | { type: 'open'; id: string }
  | { type: 'close' }
  | { type: 'toggle'; id?: string }
  | { type: 'selectRange'; id: string }
  | { type: 'toggleAll' }
  | { type: 'clear' };

export const initialInboxState: InboxState = {
  order: [],
  focusedId: null,
  openId: null,
  selected: [],
  anchorId: null,
};

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

function sameIds(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

export function inboxReducer(state: InboxState, action: InboxAction): InboxState {
  switch (action.type) {
    case 'sync': {
      if (sameIds(state.order, action.ids)) return state;
      const present = new Set(action.ids);
      let focusedId = state.focusedId;
      if (focusedId && !present.has(focusedId)) {
        // Keep the keyboard position: the row now at the old index (or the new last row).
        const oldIndex = state.order.indexOf(focusedId);
        const survivors = state.order.filter((id) => present.has(id));
        const before = state.order.slice(0, Math.max(0, oldIndex)).filter((id) => present.has(id));
        const candidate = survivors[before.length] ?? survivors.at(-1) ?? action.ids[0] ?? null;
        focusedId = candidate;
      }
      return {
        order: action.ids,
        focusedId,
        openId: state.openId && present.has(state.openId) ? state.openId : null,
        selected: state.selected.filter((id) => present.has(id)),
        anchorId: state.anchorId && present.has(state.anchorId) ? state.anchorId : null,
      };
    }
    case 'move': {
      if (state.order.length === 0) return state;
      const idx = state.focusedId ? state.order.indexOf(state.focusedId) : -1;
      const next = idx === -1 ? 0 : clamp(idx + action.delta, 0, state.order.length - 1);
      const focusedId = state.order[next]!;
      return focusedId === state.focusedId ? state : { ...state, focusedId };
    }
    case 'first':
      return state.order.length ? { ...state, focusedId: state.order[0]! } : state;
    case 'last':
      return state.order.length ? { ...state, focusedId: state.order.at(-1)! } : state;
    case 'focus':
      return state.order.includes(action.id) && state.focusedId !== action.id
        ? { ...state, focusedId: action.id }
        : state;
    case 'open':
      return state.order.includes(action.id)
        ? { ...state, focusedId: action.id, openId: action.id }
        : state;
    case 'close':
      return state.openId ? { ...state, openId: null } : state;
    case 'toggle': {
      const id = action.id ?? state.focusedId;
      if (!id || !state.order.includes(id)) return state;
      const selected = state.selected.includes(id)
        ? state.selected.filter((x) => x !== id)
        : [...state.selected, id];
      return { ...state, selected, anchorId: id, focusedId: id };
    }
    case 'selectRange': {
      const to = state.order.indexOf(action.id);
      if (to === -1) return state;
      const from = state.anchorId ? state.order.indexOf(state.anchorId) : -1;
      const [a, b] = from === -1 ? [to, to] : [Math.min(from, to), Math.max(from, to)];
      const range = state.order.slice(a, b + 1);
      const selected = [...new Set([...state.selected, ...range])];
      return { ...state, selected, focusedId: action.id, anchorId: state.anchorId ?? action.id };
    }
    case 'toggleAll': {
      const all = state.order.length > 0 && state.order.every((id) => state.selected.includes(id));
      return { ...state, selected: all ? [] : [...state.order], anchorId: null };
    }
    case 'clear':
      return state.selected.length || state.anchorId
        ? { ...state, selected: [], anchorId: null }
        : state;
  }
}

/** Ids an action key (e, u) applies to: the selection when there is one, else the focused row. */
export function actionTargets(state: InboxState): string[] {
  if (state.selected.length) return state.order.filter((id) => state.selected.includes(id));
  return state.focusedId ? [state.focusedId] : [];
}

/** Tri-state of the "select all" checkbox. */
export function selectAllState(state: InboxState): boolean | 'indeterminate' {
  if (state.selected.length === 0) return false;
  return state.order.every((id) => state.selected.includes(id)) ? true : 'indeterminate';
}
