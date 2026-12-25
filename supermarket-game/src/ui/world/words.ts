/** Moves the words of the prompt to their place. Their size is measured once, when they change. */
import type { UiState } from '../ui';
import { hasLessMotion } from '../motion';
import { createBeside, type Box } from './beside';

export interface WordsPlace {
  /** The element they stand in. */
  watch(element: HTMLElement): void;
  /** Once per picture of this size. */
  frame(state: UiState, width: number, height: number, dt: number): void;
}

/** Seconds without words after which the next ones begin at their own place, and do not come from the last. */
const FORGETS = 0.3;
/** What the words keep off. Seconds after which it is measured again: plates come and go at their leisure. */
const PLATES = '.news, .hud-clock, .hud-money:not([data-quiet]), .hud-note:not([data-quiet]), .hud-carried, .layer-captions > *, .till-strip > *';
const LOOKS_AGAIN = 0.25;

export function createWordsPlace(): WordsPlace {
  const beside = createBeside();
  const slip = { w: 0, h: 0 };
  const picture = { w: 0, h: 0 };
  let place: HTMLElement | null = null;
  let last: UiState | null = null;
  let rem = 16;
  let drawn = '';
  let silent = 0;
  let taken: Box[] = [];
  let looked = Infinity;

  function draw(dt: number): void {
    const prompt = last?.offered.peek();
    if (!last || !place || !prompt || slip.w === 0) return;
    const { aim, about: { now } } = last;
    // The cursor may have been left outside a window that has become smaller.
    const at = aim.by === 'free' ? { x: Math.min(aim.x, picture.w), y: Math.min(aim.y, picture.h) } : { x: picture.w / 2, y: picture.h / 2 };
    const { x, y } = beside.place({ aim: at, about: now, slip, picture, rem, isBrief: prompt.brief !== undefined, taken }, dt, hasLessMotion());
    // Whole pixels, so that the type stays sharp.
    const next = `translate3d(${Math.round(x)}px,${Math.round(y)}px,0)`;
    if (next === drawn) return;
    drawn = next;
    place.style.transform = next;
  }

  return {
    watch(element) {
      place = element;
      // Before the picture in which they are new is shown.
      new ResizeObserver((entries) => {
        const size = entries.at(-1)?.borderBoxSize[0];
        if (!size) return;
        Object.assign(slip, { w: size.inlineSize, h: size.blockSize });
        rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
        draw(0);
      }).observe(element, { box: 'border-box' });
    },
    frame(state, width, height, dt) {
      last = state;
      // Another window is another picture: what was near the aim in the old one can be far from it now.
      if (width !== picture.w || height !== picture.h) {
        beside.forget();
        looked = Infinity;
      }
      Object.assign(picture, { w: width, h: height });
      silent = state.offered.peek() && state.aim.by !== 'none' ? 0 : silent + dt;
      if (silent > FORGETS) beside.forget();
      looked += dt;
      if (silent === 0 && looked > LOOKS_AGAIN && place) {
        looked = 0;
        taken = [...(place.closest('.ui')?.querySelectorAll(PLATES) ?? [])].map((plate) => plate.getBoundingClientRect());
      }
      // While time stands still nothing slides: it is where it belongs.
      draw(dt || Infinity);
    },
  };
}
