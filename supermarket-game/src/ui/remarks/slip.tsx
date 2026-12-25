/** A remark on paper: a scrap with one corner turned to whoever says it. */
import { render } from 'preact';
import { Paper } from '../paper/paper';
import type { Placed } from './layout';

/** Seconds a slip takes to go; css/remarks.css has the movement. */
export const LEAVES = 0.18;

export interface Slip {
  /** Without scale, in pixels. 0 until it was measured. */
  readonly size: { w: number; h: number };
  /** The type has another size now. */
  measure(): void;
  place(at: Placed | null): void;
  /** Goes away; then it is gone for good. */
  leave(): void;
  remove(): void;
}

/** `tilt` in degrees: nobody holds paper quite straight. */
export function createSlip(into: HTMLElement, text: string, tilt: number): Slip {
  const element = document.createElement('div');
  element.className = 'said';
  element.style.setProperty('--tilt', `${tilt.toFixed(2)}deg`);
  into.append(element);
  render(
    <Paper class="said-paper">
      <span class="said-tail" aria-hidden="true" />
      {text}
    </Paper>,
    element,
  );
  const size = { w: 0, h: 0 };
  const measure = () => void Object.assign(size, { w: element.offsetWidth, h: element.offsetHeight });
  measure();
  let drawn = '';

  return {
    size,
    measure,
    place(at) {
      element.hidden = at === null;
      if (!at) return;
      const { x, y, scale, side, tail, off } = at;
      const next = `${Math.round(x)} ${Math.round(y)} ${scale.toFixed(3)} ${side} ${Math.round(tail)} ${off}`;
      if (next === drawn) return;
      drawn = next;
      element.style.transform = `translate3d(${Math.round(x)}px,${Math.round(y)}px,0) scale(${scale.toFixed(3)})`;
      element.dataset['side'] = side;
      element.style.setProperty('--tail', `${Math.round(tail)}px`);
      element.toggleAttribute('data-off', off !== null);
    },
    leave: () => void element.setAttribute('data-leaves', ''),
    remove() {
      render(null, element);
      element.remove();
    },
  };
}
