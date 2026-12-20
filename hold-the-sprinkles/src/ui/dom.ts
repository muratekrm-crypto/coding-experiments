// Small DOM helpers shared by the HUD and the screens.

import { keycap } from './icons.ts';

export const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, parent?: HTMLElement): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (parent) parent.appendChild(e);
  return e;
};

/** Set text only when it changed (keeps layout work down when called every frame). */
export function setText(e: HTMLElement, s: string): void {
  if (e.textContent !== s) e.textContent = s;
}

const OPEN = '\u0001';
const CLOSE = '\u0002';

/** Marks a key label inside a string, to be drawn as a key cap by fillRich(). */
export function keyMark(label: string): string {
  return OPEN + label + CLOSE;
}

/**
 * Fill an element with a table string whose {name} placeholders are elements
 * (a styled number inside a sentence): the words stay in one key, in the
 * language's own order, and only the element is put in its place.
 */
export function fillSlots(e: HTMLElement, text: string, slots: Record<string, HTMLElement>): void {
  e.textContent = '';
  let last = 0;
  for (const m of text.matchAll(/\{(\w+)\}/g)) {
    const slot = slots[m[1]];
    if (!slot) continue;
    if (m.index > last) e.append(text.slice(last, m.index));
    e.append(slot);
    last = m.index + m[0].length;
  }
  if (last < text.length) e.append(text.slice(last));
}

/** Fill an element with text in which keyMark() labels become key caps. */
export function fillRich(e: HTMLElement, text: string): void {
  e.textContent = '';
  let rest = text;
  for (;;) {
    const a = rest.indexOf(OPEN);
    if (a < 0) break;
    const b = rest.indexOf(CLOSE, a);
    if (b < 0) break;
    if (a > 0) e.append(rest.slice(0, a));
    e.insertAdjacentHTML('beforeend', keycap(rest.slice(a + 1, b)));
    rest = rest.slice(b + 1);
  }
  if (rest) e.append(rest);
}
