/**
 * Milestone reordering: the API moves an item "directly after afterId" (null = first). These
 * helpers translate list positions (drag drop index, keyboard steps) into that anchor.
 */

export type MoveDirection = 'up' | 'down' | 'top' | 'bottom';

/**
 * Anchor that places `id` at `toIndex` of the final list (indices of the list as rendered).
 * Returns `undefined` when the move is a no-op or the id is unknown.
 */
export function afterIdForIndex(
  ids: readonly string[],
  id: string,
  toIndex: number,
): string | null | undefined {
  const from = ids.indexOf(id);
  if (from < 0) return undefined;
  const target = Math.min(ids.length - 1, Math.max(0, Math.trunc(toIndex)));
  if (target === from) return undefined;
  const others = ids.filter((x) => x !== id);
  return target === 0 ? null : others[target - 1]!;
}

/** Target index of a keyboard move, or null when it cannot move further. */
export function targetIndex(
  ids: readonly string[],
  id: string,
  direction: MoveDirection,
): number | null {
  const from = ids.indexOf(id);
  if (from < 0) return null;
  const to =
    direction === 'up'
      ? from - 1
      : direction === 'down'
        ? from + 1
        : direction === 'top'
          ? 0
          : ids.length - 1;
  if (to < 0 || to >= ids.length || to === from) return null;
  return to;
}

/** Keyboard move → API anchor (undefined = nothing to do). */
export function keyboardMove(
  ids: readonly string[],
  id: string,
  direction: MoveDirection,
): string | null | undefined {
  const to = targetIndex(ids, id, direction);
  return to === null ? undefined : afterIdForIndex(ids, id, to);
}

/** Keys that move a focused milestone: Alt+↑/↓ one step, Alt+Home/End to the edges. */
export function moveDirectionForKey(e: {
  key: string;
  altKey: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
}): MoveDirection | null {
  if (!e.altKey || e.ctrlKey || e.metaKey) return null;
  switch (e.key) {
    case 'ArrowUp':
      return 'up';
    case 'ArrowDown':
      return 'down';
    case 'Home':
      return 'top';
    case 'End':
      return 'bottom';
    default:
      return null;
  }
}
