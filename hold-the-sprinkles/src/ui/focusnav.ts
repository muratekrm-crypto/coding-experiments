// Moving through a menu without a mouse. The keyboard's movement keys and the
// gamepad's stick and d-pad arrive as menu navigation; up and down move the
// focus through the controls in reading order, left and right change the
// focused control (a slider steps, a choice moves along), accept presses it.

/**
 * The focus ring for the gamepad (job M6-20). The browser draws a ring (:focus-visible) when a key moved the focus,
 * but the pad's d-pad and stick are no key it sees: after a click, a focus the pad moves would show none. So the page
 * is marked when the pad moves through a menu (`onNav` hands in the pad's menu navigation), and the stylesheets ring
 * any focus while it is (`.pad-nav`); a press of the mouse takes the mark off.
 */
export function padFocusRing(onNav: (fn: () => void) => void): void {
  const root = document.documentElement;
  onNav(() => root.classList.add('pad-nav'));
  window.addEventListener('pointerdown', () => root.classList.remove('pad-nav'), true);
}

/** Visible, enabled controls in a container, in document order. */
export function focusables(root: HTMLElement): HTMLElement[] {
  const all = root.querySelectorAll<HTMLElement>('button, input, [tabindex]:not([tabindex="-1"])');
  return Array.from(all).filter((e) => !(e as HTMLButtonElement).disabled && e.getClientRects().length > 0 && !e.closest('.hidden, [inert]'));
}

/** Move the focus to the next (+1) or previous (-1) control; from nowhere, the first or the last. */
export function moveFocus(root: HTMLElement, dir: 1 | -1): HTMLElement | null {
  const items = focusables(root);
  if (items.length === 0) return null;
  const i = items.indexOf(document.activeElement as HTMLElement);
  const next = i < 0 ? items[dir > 0 ? 0 : items.length - 1] : items[(i + dir + items.length) % items.length];
  next.focus({ preventScroll: true });
  next.scrollIntoView({ block: 'nearest' });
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

/** Press the focused control. */
export function pressFocused(root: HTMLElement): boolean {
  const e = document.activeElement as HTMLElement | null;
  if (!e || !root.contains(e)) return false;
  e.click();
  return true;
}
