/** Arrow keys inside a group that is one stop of the Tab key. */

interface Ways {
  across?: boolean;
  down?: boolean;
  /** Stops at the ends instead of starting again on the other side. */
  ends?: boolean;
}

/** Moves the focus to the next thing in `group` and returns it, or null if this key means nothing here. */
export function moveFocus(event: KeyboardEvent, group: Element | null, selector: string, { across = false, down = false, ends = false }: Ways): HTMLElement | null {
  const step = { ArrowLeft: across && -1, ArrowRight: across && 1, ArrowUp: down && -1, ArrowDown: down && 1, Home: -Infinity, End: Infinity }[event.code];
  if (!step || !group || event.ctrlKey || event.altKey || event.metaKey) return null;
  const all = [...group.querySelectorAll<HTMLElement>(selector)];
  const now = all.findIndex((item) => item === document.activeElement || item.contains(document.activeElement));
  if (all.length === 0 || now < 0) return null;
  const last = all.length - 1;
  const to = Number.isFinite(step) ? now + step : step < 0 ? 0 : last;
  const next = all[ends ? Math.min(last, Math.max(0, to)) : (to + all.length) % all.length];
  if (!next) return null;
  event.preventDefault();
  event.stopPropagation();
  next.focus();
  return next;
}
