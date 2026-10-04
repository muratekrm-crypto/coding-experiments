'use client';

import { useSyncExternalStore } from 'react';

/*
 * Tiny global UI store for app-wide overlays (command palette, create-issue dialog,
 * shortcuts help, mobile navigation). Avoids prop drilling and re-renders only
 * subscribers of the changed slice.
 */

export interface UiState {
  commandOpen: boolean;
  commandMode: 'commands' | 'search';
  shortcutsOpen: boolean;
  mobileNavOpen: boolean;
  createIssue: null | {
    teamId?: string;
    projectId?: string;
    stateId?: string;
    parentId?: string;
    dueDate?: string;
  };
}

let state: UiState = {
  commandOpen: false,
  commandMode: 'commands',
  shortcutsOpen: false,
  mobileNavOpen: false,
  createIssue: null,
};
const listeners = new Set<() => void>();

export function setUi(patch: Partial<UiState>): void {
  state = { ...state, ...patch };
  for (const l of listeners) l();
}

export function getUi(): UiState {
  return state;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useUi<T>(selector: (s: UiState) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => selector(state),
    () => selector(state),
  );
}
