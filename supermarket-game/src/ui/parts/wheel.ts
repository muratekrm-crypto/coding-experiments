/** The wheel of a mouse and the two fingers on a trackpad, both as single steps. */
import type { RefObject } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { isScrolling } from './scroll';

/** Pixels of a trackpad that make one step; a notch of a mouse wheel is always one. */
const STEP = 60;

/** `turn` gets 1 for up and −1 for down. While a list is being scrolled, it goes on instead of changing what comes under the pointer. */
export function useWheel(element: RefObject<HTMLElement | null>, turn: (by: 1 | -1) => void): void {
  const latest = useRef(turn);
  latest.current = turn;
  useEffect(() => {
    const target = element.current;
    let [rest, last] = [0, 0];
    const listener = (event: WheelEvent) => {
      if (event.ctrlKey || isScrolling() || event.deltaY === 0) return;
      event.preventDefault();
      if (event.timeStamp - last > 200) rest = 0;
      last = event.timeStamp;
      rest += event.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? event.deltaY : Math.sign(event.deltaY) * STEP;
      if (Math.abs(rest) < STEP) return;
      latest.current(rest < 0 ? 1 : -1);
      rest = 0;
    };
    // Preact would listen passively, and the page below would scroll.
    target?.addEventListener('wheel', listener, { passive: false });
    return () => target?.removeEventListener('wheel', listener);
  }, [element]);
}
