/** The pencil that follows what is marked: a line under it, a ring round it, a sign in the margin. */
import type { Desk, SoundName } from '../desk.ts';
import { drawing, drawn, loop, pointer, strike, tick, underline } from '../look/strokes.ts';
import { steady } from '../motion.ts';

export type MarkKind = 'under' | 'ring' | 'margin' | 'strike' | 'tick';

/** How far the last line of a text goes. Nobody underlines the empty paper behind it. */
function lastLine(on: HTMLElement): number {
  const range = document.createRange();
  range.selectNodeContents(on);
  const lines = [...range.getClientRects()].filter(({ width }) => width > 0);
  const low = Math.max(...lines.map(({ bottom }) => bottom));
  const last = lines.filter(({ bottom, height }) => bottom > low - height / 2);
  if (last.length === 0) return on.offsetWidth;
  const box = on.getBoundingClientRect();
  const scale = box.width / Math.max(1, on.offsetWidth);
  return Math.min(on.offsetWidth, (Math.max(...last.map(({ right }) => right)) - box.left) / scale);
}

/** Draws a mark on an element, stroke by stroke. Returns how to rub it out. */
export function mark(desk: Desk, on: HTMLElement, kind: MarkKind, tool: 'pencil' | 'marker' | 'chalk' | 'pen', seed = 1, ms = 110): () => void {
  const unit = parseFloat(getComputedStyle(on).getPropertyValue('--u')) || 1;
  const [w, hgt] = [on.offsetWidth, on.offsetHeight];
  const size = 15 * unit;
  const paths = kind === 'under' ? underline(lastLine(on), unit, seed)
    : kind === 'ring' ? loop(w + 30 * unit, hgt + 16 * unit, seed)
    : kind === 'strike' ? strike(w, hgt, seed)
    : kind === 'tick' ? tick(size, seed)
    : pointer(size * 1.25, seed);
  const svg = drawing(paths, `stroke ${kind} ${tool}`);
  if (kind === 'ring') Object.assign(svg.style, { left: `${-15 * unit}px`, top: `${-8 * unit}px` });
  on.append(svg);
  desk.motion.run(svg, 'draw', ms, steady, (t) => drawn(svg, t));
  return () => {
    desk.motion.stop(svg);
    svg.remove();
  };
}

/** Writes a text from the first letter to the last. What is still to come already has its place. */
export function write(desk: Desk, on: HTMLElement, text: string, ms: number): void {
  const letters = [...text];
  const rest = document.createElement('span');
  rest.style.visibility = 'hidden';
  desk.motion.run(on, 'write', ms, steady, (t) => {
    const at = Math.ceil(t * letters.length);
    rest.textContent = letters.slice(at).join('');
    on.replaceChildren(letters.slice(0, at).join(''), ...(at < letters.length ? [rest] : []));
  });
}

/** Makes an element something to choose that is marked while the cursor is on it. */
export function choosable(desk: Desk, element: HTMLElement, label: string, pick: () => void, options: {
  kind?: MarkKind; tool?: 'pencil' | 'marker' | 'chalk' | 'pen'; seed?: number; sound?: SoundName; on?: HTMLElement; role?: string;
  nudge?: (by: 1 | -1) => boolean | void;
} = {}): HTMLElement {
  const { kind = 'under', tool = 'pencil', seed = 1, sound = 'pencil.mark', on = element, nudge } = options;
  let off: (() => void) | null = null;
  desk.finger.can(element, label, {
    pick,
    ...(nudge === undefined ? {} : { nudge }),
    hot(marked) {
      off?.();
      off = marked ? mark(desk, on, kind, tool, seed) : null;
      if (marked) desk.sound(sound, element, 0.15);
    },
  }, options.role);
  return element;
}
