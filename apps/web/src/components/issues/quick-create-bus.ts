'use client';

/** Defaults a caller can pre-fill when opening the quick-create dialog. */
export interface QuickCreateDefaults {
  teamId?: string;
  stateId?: string;
  assigneeId?: string | null;
  projectId?: string | null;
  priority?: number;
  labelIds?: string[];
  dueDate?: string | null;
  parentId?: string | null;
}

const EVENT = 'nexus:quick-create-issue';

/**
 * Open the global quick-create dialog (mounted once by the shell via GLOBAL_OVERLAYS).
 * Usable from anywhere: board column "+" buttons, the issue page ("add sub-issue"), etc.
 */
export function openQuickCreate(defaults: QuickCreateDefaults = {}): void {
  window.dispatchEvent(new CustomEvent<QuickCreateDefaults>(EVENT, { detail: defaults }));
}

export function onQuickCreate(listener: (defaults: QuickCreateDefaults) => void): () => void {
  const handler = (e: Event) => listener((e as CustomEvent<QuickCreateDefaults>).detail ?? {});
  window.addEventListener(EVENT, handler);
  return () => window.removeEventListener(EVENT, handler);
}
