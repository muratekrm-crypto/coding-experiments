/**
 * Printed things that hang at a point of the 3D world: remarks, numbers seen through the glasses.
 * Per picture each costs one projection and one transform; sizes are measured once, when they change.
 */

export interface Point3 {
  x: number;
  y: number;
  z: number;
}

/** Filled by the camera: pixels from the upper left corner of the picture, and metres in front of the eye (negative behind it). */
export interface OnScreen {
  x: number;
  y: number;
  depth: number;
}

export interface PinOptions {
  /** Which of its points sits on the place: 0, 0 is its upper left corner, 0.5, 1 the middle of its lower edge. That is usual. */
  hold?: { x: number; y: number };
  /** Stays inside the picture, this many pixels from the edge, as long as its place is in front of the eye. */
  inside?: number;
  /** Not shown nearer or farther than this, in metres. */
  near?: number;
  far?: number;
  /** Size 1 at this distance; it shrinks behind it and grows before it, within `sizes`. Without it the size is always 1. */
  sizeAt?: number;
  sizes?: [number, number];
}

export interface Pin {
  readonly element: HTMLElement;
  /** Written by whoever moves it. */
  readonly at: Point3;
  hidden: boolean;
  /** Where it was drawn last and how large it is without scaling, in pixels: for keeping several apart. */
  readonly box: { x: number; y: number; w: number; h: number };
  /** Moves it aside, in pixels. */
  readonly shift: { x: number; y: number };
  remove(): void;
}

export interface Pins {
  /**
   * Set by the camera: writes into `out` where a point of the world is. While it is null no pin is shown.
   */
  project: ((point: Point3, out: OnScreen) => void) | null;
  /** `element` is moved, so it must not be positioned by anything else. */
  add(element: HTMLElement, at: Point3, options?: PinOptions): Pin;
}

/** The part that the drawing side of the interface uses. */
export interface PinsLayer extends Pins {
  /** Where they are drawn. Pins added before that move in now. */
  mount(into: HTMLElement): void;
  place(width: number, height: number): void;
  readonly count: number;
}

interface Hung extends Pin {
  options: PinOptions;
  /** The last transform, so that nothing is written twice. */
  drawn: string;
  seen: boolean;
}

export function createPins(): PinsLayer {
  const all = new Set<Hung>();
  let layer: HTMLElement | null = null;
  const out: OnScreen = { x: 0, y: 0, depth: 0 };
  const byElement = new Map<Element, Hung>();
  const measure =
    typeof ResizeObserver === 'undefined'
      ? null
      : new ResizeObserver((entries) => {
          for (const { target, borderBoxSize } of entries) {
            const pin = byElement.get(target);
            const size = borderBoxSize[0];
            if (!pin || !size) continue;
            pin.box.w = size.inlineSize;
            pin.box.h = size.blockSize;
          }
        });

  const show = (pin: Hung, seen: boolean) => {
    if (pin.seen === seen) return;
    pin.seen = seen;
    pin.element.style.visibility = seen ? 'visible' : 'hidden';
  };

  const pins: PinsLayer = {
    project: null,
    mount(into) {
      layer = into;
      into.append(...byElement.keys());
    },
    get count() {
      return all.size;
    },
    add(element, at, options = {}) {
      const pin: Hung = {
        element,
        at: { ...at },
        options,
        hidden: false,
        box: { x: 0, y: 0, w: 0, h: 0 },
        shift: { x: 0, y: 0 },
        drawn: '',
        seen: false,
        remove() {
          all.delete(pin);
          byElement.delete(element);
          measure?.unobserve(element);
          element.remove();
        },
      };
      element.classList.add('pin');
      element.style.visibility = 'hidden';
      all.add(pin);
      byElement.set(element, pin);
      layer?.append(element);
      measure?.observe(element, { box: 'border-box' });
      return pin;
    },
    place(width, height) {
      for (const pin of all) {
        const { options, box, shift } = pin;
        if (pins.project && !pin.hidden) pins.project(pin.at, out);
        else out.depth = -1;
        const seen = out.depth > (options.near ?? 0.2) && out.depth < (options.far ?? Infinity) && box.w > 0;
        show(pin, seen);
        if (!seen) continue;
        const [least, most] = options.sizes ?? [0.7, 1.15];
        const scale = options.sizeAt ? Math.min(most, Math.max(least, options.sizeAt / out.depth)) : 1;
        const [w, h] = [box.w * scale, box.h * scale];
        let x = out.x - w * (options.hold?.x ?? 0.5) + shift.x;
        let y = out.y - h * (options.hold?.y ?? 1) + shift.y;
        if (options.inside !== undefined) {
          x = Math.min(width - w - options.inside, Math.max(options.inside, x));
          y = Math.min(height - h - options.inside, Math.max(options.inside, y));
        } else if (x > width || y > height || x + w < 0 || y + h < 0) {
          show(pin, false);
          continue;
        }
        box.x = x;
        box.y = y;
        // Whole pixels, so that the type stays sharp.
        const drawn = `translate3d(${Math.round(x)}px,${Math.round(y)}px,0)${scale === 1 ? '' : ` scale(${scale.toFixed(3)})`}`;
        if (drawn === pin.drawn) continue;
        pin.drawn = drawn;
        pin.element.style.transform = drawn;
      }
    },
  };
  return pins;
}
