/** A price on the lid of a box: written with a felt pen, crossed out and written again. */
import { h, Paper } from '../desk.ts';
import type { Desk } from '../desk.ts';
import { CARD, lira, number } from '../../content/ui.ts';
import { stock } from '../look/colours.ts';
import { drawing, strike } from '../look/strokes.ts';
import { drops } from '../motion.ts';
import { choosable } from './marks.ts';

/** The next number somebody would say out loud: nobody asks for 137 lira. */
export function nextPrice(price: number, by: 1 | -1): number {
  const at = by === 1 ? price : price - 0.001;
  const step = at < 50 ? 5 : at < 200 ? 10 : at < 500 ? 25 : at < 1000 ? 50 : at < 5000 ? 100 : 500;
  const next = by === 1 ? (Math.floor(price / step) + 1) * step : (Math.ceil(price / step) - 1) * step;
  return Math.max(0, next);
}

export class PriceTag {
  readonly paper: Paper;
  readonly #desk: Desk;
  readonly #figure = h('span.figure');
  readonly #before = h('span.before');
  readonly #row: HTMLElement;
  readonly #changed: (price: number) => void;
  #price = 0;

  constructor(desk: Desk, layer: HTMLElement, changed: (price: number) => void) {
    this.#desk = desk;
    this.#changed = changed;
    this.paper = new Paper(desk, {
      name: 'price', layer, turn: 2.6, sound: 'card.lay', weight: 0.4,
      sheet: {
        colour: stock('cardboard'), seed: 12, body: 'board', edges: { left: 'torn', bottom: 'torn', right: 'torn' }, lift: 1,
      },
    });
    this.#row = h('div.row', null, this.#figure);
    // The two signs are for the mouse; keys and the wheel turn the number itself.
    const sign = (text: string, by: 1 | -1) => {
      const element = h(`span.sign${by === 1 ? '.more' : '.less'}`, { 'aria-label': by === 1 ? CARD.dearer : CARD.cheaper }, text);
      element.addEventListener('mousedown', (event) => event.preventDefault());
      return choosable(desk, element, by === 1 ? CARD.dearer : CARD.cheaper, () => this.turn(by), { kind: 'under', tool: 'pen', seed: 7, sound: 'marker.mark', nudge: (n) => this.turn(n) });
    };
    this.paper.text.append(h('small.typed', null, CARD.price), h('div.line', null, sign('–', -1), this.#row, sign('+', 1)), this.#before);
  }

  get price(): number {
    return this.#price;
  }

  /** From outside: nobody has crossed anything out. */
  set(price: number): void {
    this.#price = price;
    this.#figure.textContent = number(price);
    this.#before.replaceChildren();
    this.#row.setAttribute('aria-label', lira(price));
  }

  turn(by: 1 | -1): void {
    const next = nextPrice(this.#price, by);
    if (next === this.#price) return;
    const old = h('s', null, number(this.#price));
    this.#price = next;
    this.#figure.textContent = number(next);
    this.#before.replaceChildren(old);
    old.append(drawing(strike(old.offsetWidth, old.offsetHeight, next), 'stroke strike pen'));
    this.#desk.motion.run(this.#figure, 'write', 90, drops, (t) => { this.#figure.style.scale = String(1.12 - 0.12 * t); });
    this.#desk.sound('marker.mark', this.paper.element, 0.3);
    this.#changed(next);
  }
}
