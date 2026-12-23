// Moving through a menu without a mouse. The keyboard's movement keys and the
// gamepad's stick and d-pad arrive as menu navigation; up and down move the
// focus through the controls in reading order, left and right change the
// focused control (a slider steps, a choice moves along), accept presses it.

/**
 * The focus ring for the gamepad (job M6-20). The browser draws a ring (:focus-visible) when a key moved the focus,
 * but the pad's d-pad and stick are no key it sees: after a click, a focus the pad moves would show none. So the page
 * is marked while the pad is the device in use (`onDevice` hands in the input's device changes; job M6-24: a screen
 * the pad opened rings the focus it starts on, before any move), and the stylesheets ring any focus while it is
 * (`.pad-nav`); a press of the mouse or a key takes the mark off.
 */
export function padFocusRing(onDevice: (fn: (pad: boolean) => void) => void): void {
  const root = document.documentElement;
  onDevice((pad) => root.classList.toggle('pad-nav', pad));
}

const CONTROL = 'button, input, [tabindex]:not([tabindex="-1"])';

/** Can this control take the focus: enabled, and seen? */
const usable = (e: HTMLElement): boolean => !(e as HTMLButtonElement).disabled && e.getClientRects().length > 0 && !e.closest('.hidden, [inert]');

/** Visible, enabled controls in a container, in document order. */
export function focusables(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(CONTROL)).filter(usable);
}

/** The nearest part of `root` around `e` that scrolls up and down (a list, a page), or null. */
function scrollerOf(e: HTMLElement, root: HTMLElement): HTMLElement | null {
  for (let p = e.parentElement; p && root.contains(p); p = p.parentElement) {
    if (p.scrollHeight > p.clientHeight + 2 && /(auto|scroll)/.test(getComputedStyle(p).overflowY)) return p;
  }
  return null;
}

/**
 * Where a control stands against the part of the page around it that scrolls (and the window): 0 whole in view, -1
 * above or before it, 1 below or after it (job M6-15).
 */
function sideOfView(e: HTMLElement, box: HTMLElement | null): -1 | 0 | 1 {
  const r = e.getBoundingClientRect();
  const b = box ? box.getBoundingClientRect() : null;
  const top = Math.max(0, b ? b.top : 0);
  const bottom = Math.min(window.innerHeight, b ? b.bottom : window.innerHeight);
  // a control taller than the room it has cannot stand whole in it: it is in view while any of it shows, or a press
  // would only ever scroll to it and never press it (merge of job M6-15)
  if (r.height > bottom - top + 2) return r.bottom <= top ? -1 : r.top >= bottom ? 1 : 0;
  if (r.top < top - 1) return -1;
  if (r.bottom > bottom + 1) return 1;
  return 0;
}

/**
 * Move the focus to the next (+1) or previous (-1) control; from nowhere, the first or the last. A list that scrolls
 * is read to its last line on the way (D348; job M6-24): when the next control is outside the list (or round the
 * corner, back at the top) and the list has more to show that way, the list scrolls a step and the focus stays.
 * A focus the list was scrolled away from (read on past its last control) is brought back into view by a move back
 * toward it before the focus moves on (job M6-15).
 */
export function moveFocus(root: HTMLElement, dir: 1 | -1): HTMLElement | null {
  const items = focusables(root);
  if (items.length === 0) return null;
  const active = document.activeElement as HTMLElement;
  const i = items.indexOf(active);
  if (i >= 0) {
    const box = scrollerOf(active, root);
    if (sideOfView(active, box) === dir) {
      active.scrollIntoView({ block: 'nearest' });
      return active;
    }
    const j = i + dir;
    const leaves = j < 0 || j >= items.length || (box !== null && !box.contains(items[j]));
    if (box && leaves) {
      const left = dir > 0 ? box.scrollHeight - box.clientHeight - box.scrollTop : box.scrollTop;
      if (left > 1) {
        box.scrollTop += dir * Math.min(left, Math.max(16, box.clientHeight * 0.6));
        return active;
      }
    }
  } else {
    // the focus went away with its control: on from where it was (keepFocus), not from the top
    const back = kept.has(root) ? keepFocus(root) : null;
    if (back) return back;
  }
  const next = i < 0 ? items[dir > 0 ? 0 : items.length - 1] : items[(i + dir + items.length) % items.length];
  next.focus({ preventScroll: true });
  next.scrollIntoView({ block: 'nearest' });
  return next;
}

/** Where the focus last was in each container kept by keepFocus(), how many elements that had, and for how many frames more its place is taken as read. */
interface Kept {
  el: HTMLElement;
  index: number;
  size: number;
  fresh: number;
}
const kept = new WeakMap<HTMLElement, Kept>();
/** The focused control's place among the others is counted again after this many frames, for controls shown or hidden before it. */
const RECOUNT = 30;
const sizeOf = (root: HTMLElement): number => root.getElementsByTagName('*').length;

/**
 * The focus never goes missing in a menu (job M6-24): called every frame while the gamepad works a menu, it notes
 * where the focus is, and when the focus is nowhere (a screen opened over it has closed) it goes back to that control;
 * when the control has gone (bought out and disabled, hidden, drawn again), to the one that took its place: the next
 * one after it in reading order (the last at the end), or the one at the same place in the list. Returns the focused
 * control, or null when there is none. While the focus stays where it was, only that control is looked at: the whole
 * screen is read when the focus moved, when its elements came or went, and now and then (job M7-10).
 */
export function keepFocus(root: HTMLElement): HTMLElement | null {
  const active = document.activeElement as HTMLElement | null;
  const was = kept.get(root);
  if (was && was.el === active && was.fresh > 0 && was.size === sizeOf(root) && root.contains(active) && active.matches(CONTROL) && usable(active)) {
    was.fresh--;
    return active;
  }
  const items = focusables(root);
  const i = active ? items.indexOf(active) : -1;
  if (i >= 0) {
    kept.set(root, { el: active!, index: i, size: sizeOf(root), fresh: RECOUNT });
    return active;
  }
  if (items.length === 0) return null;
  let next: HTMLElement;
  if (was && items.includes(was.el)) next = was.el;
  else if (was && was.el.isConnected && root.contains(was.el)) {
    next = items.find((e) => (was.el.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0) ?? items[items.length - 1];
  } else next = items[Math.min(was?.index ?? 0, items.length - 1)];
  next.focus({ preventScroll: true });
  next.scrollIntoView({ block: 'nearest' });
  kept.set(root, { el: next, index: items.indexOf(next), size: sizeOf(root), fresh: RECOUNT });
  return next;
}

/** Focus the first control in a container (or a preferred one). */
export function focusFirst(root: HTMLElement, preferred?: HTMLElement | null): void {
  const target = preferred && !(preferred as HTMLButtonElement).disabled ? preferred : focusables(root)[0];
  target?.focus({ preventScroll: true });
}

/** Left or right on the focused control: a slider steps, a choice group moves along. True when handled. */
export function nudgeFocused(root: HTMLElement, dir: 1 | -1): boolean {
  const e = document.activeElement as HTMLElement | null;
  if (!e || !root.contains(e)) return false;
  if (e instanceof HTMLInputElement && e.type === 'range') {
    const step = Number(e.step) || 1;
    const v = Math.min(Number(e.max), Math.max(Number(e.min), Number(e.value) + dir * step));
    if (String(v) !== e.value) {
      e.value = String(v);
      e.dispatchEvent(new Event('input', { bubbles: true }));
      e.dispatchEvent(new Event('change', { bubbles: true }));
    }
    return true;
  }
  const group = e.closest<HTMLElement>('[role="radiogroup"]');
  if (group) {
    const opts = Array.from(group.querySelectorAll<HTMLElement>('[role="radio"]'));
    const i = opts.indexOf(e);
    const next = opts[Math.min(opts.length - 1, Math.max(0, i + dir))];
    if (next && next !== e) {
      next.focus({ preventScroll: true });
      next.click();
    }
    return true;
  }
  return false;
}

/**
 * Press the focused control. A control that cannot be seen is never pressed (job M6-15): when a list was scrolled
 * away from the focus to read on (moveFocus), the press brings the focus back into view, and the next one presses it.
 */
export function pressFocused(root: HTMLElement): boolean {
  const e = document.activeElement as HTMLElement | null;
  if (!e || !root.contains(e)) return false;
  if (sideOfView(e, scrollerOf(e, root)) !== 0) {
    e.scrollIntoView({ block: 'nearest' });
    return true;
  }
  e.click();
  return true;
}
