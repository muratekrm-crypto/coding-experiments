// Small DOM helpers shared by the HUD and the screens.

import type { Action } from '../platform/input.ts';
import { keycap, padcap } from './icons.ts';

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
/** Opens a gamepad button's label instead of a key's (closed by CLOSE too). */
const PAD_OPEN = '\u0003';

/** Marks a key label inside a string, to be drawn as a key cap by fillRich(). */
export function keyMark(label: string): string {
  return OPEN + label + CLOSE;
}

/** Marks a gamepad button's label inside a string, to be drawn as the pad's cap by fillRich(). */
export function padMark(label: string): string {
  return PAD_OPEN + label + CLOSE;
}

/** Marks a binding's label as its device's cap: a pad's for a `pad:` code, a key's otherwise. */
export function codeMark(code: string, label: string): string {
  return code.startsWith('pad:') ? padMark(label) : keyMark(label);
}

/** What names a binding: the code of an action's binding on the device in use, and a code's label (Input). */
export interface GlyphSource {
  glyphCode(action: Action): string | null;
  codeLabel(code: string): string;
}

/** The caps made last, per source and action: the prompts ask for a handful every frame, and they change with a binding, a layout, a device or a language. */
const caps = new WeakMap<GlyphSource, Map<Action, { code: string | null; label: string; mark: string }>>();

/** The cap of an action's binding on the device in use, marked for fillRich() ("?" when nothing is bound). */
export function actionMark(src: GlyphSource, action: Action): string {
  const code = src.glyphCode(action);
  const label = code ? src.codeLabel(code) : '?';
  let made = caps.get(src);
  if (!made) caps.set(src, (made = new Map()));
  const was = made.get(action);
  if (was && was.code === code && was.label === label) return was.mark;
  const mark = code ? codeMark(code, label) : keyMark(label);
  made.set(action, { code, label, mark });
  return mark;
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

/** Fill an element with text in which keyMark() labels become key caps, and padMark() labels the pad's caps. */
export function fillRich(e: HTMLElement, text: string): void {
  e.textContent = '';
  let rest = text;
  for (;;) {
    const k = rest.indexOf(OPEN);
    const p = rest.indexOf(PAD_OPEN);
    const a = k < 0 ? p : p < 0 ? k : Math.min(k, p);
    if (a < 0) break;
    const b = rest.indexOf(CLOSE, a);
    if (b < 0) break;
    if (a > 0) e.append(rest.slice(0, a));
    const label = rest.slice(a + 1, b);
    e.insertAdjacentHTML('beforeend', a === p ? padcap(label) : keycap(label));
    rest = rest.slice(b + 1);
  }
  if (rest) e.append(rest);
}
