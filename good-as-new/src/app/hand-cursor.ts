/** The cursor of the world: a dot that opens when it is on something a hand can do something with. */
const NS = 'http://www.w3.org/2000/svg';

export class HandCursor {
  readonly #element: SVGSVGElement;
  readonly #rings: readonly SVGCircleElement[];
  readonly #dots: readonly SVGCircleElement[];
  #open = 0;
  #shown = -1;

  constructor(root: HTMLElement) {
    this.#element = document.createElementNS(NS, 'svg');
    this.#element.setAttribute('aria-hidden', 'true');
    this.#element.setAttribute('width', '1');
    this.#element.setAttribute('height', '1');
    this.#element.style.cssText = 'position:absolute;left:0;top:0;overflow:visible;pointer-events:none;opacity:0';
    const circle = (fill: string, stroke: string, width: number): SVGCircleElement => {
      const one = document.createElementNS(NS, 'circle');
      one.setAttribute('fill', fill);
      one.setAttribute('stroke', stroke);
      one.setAttribute('stroke-width', String(width));
      this.#element.append(one);
      return one;
    };
    // Dark round light, so that it can be seen on cream paint and in a dark engine bay.
    this.#rings = [circle('none', 'rgba(29,27,26,.75)', 3.4), circle('none', '#ede0c2', 1.7)];
    this.#dots = [circle('rgba(29,27,26,.75)', 'none', 0), circle('#ede0c2', 'none', 0)];
    root.prepend(this.#element);
  }

  /** `at` in pixels of the page, or null when nobody needs one. `on`: a click does something there. `busy`: the hand itself shows where it is. */
  show(dt: number, at: { x: number; y: number } | null, on: boolean, busy: boolean): void {
    const visible = at === null ? 0 : busy ? 0.22 : 0.95;
    if (visible !== this.#shown) {
      this.#shown = visible;
      this.#element.style.opacity = String(visible);
    }
    if (at === null) return;
    this.#element.style.transform = `translate(${at.x}px, ${at.y}px)`;
    const goal = on ? 1 : 0;
    if (this.#open === goal && dt > 0) return;
    this.#open += (goal - this.#open) * (1 - Math.exp(-dt / 0.035));
    if (Math.abs(goal - this.#open) < 0.01) this.#open = goal;
    for (const ring of this.#rings) {
      ring.setAttribute('r', String(2 + 6 * this.#open));
      ring.setAttribute('opacity', String(this.#open));
    }
    this.#dots.forEach((dot, i) => dot.setAttribute('r', String((i === 0 ? 3.2 : 2.1) * (1 - 0.45 * this.#open))));
  }
}
