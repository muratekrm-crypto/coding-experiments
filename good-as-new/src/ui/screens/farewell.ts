/**
 * A car has been given back. The shutter comes down, somebody chalks on it what goes and when, and
 * behind it one hears it go. What that sounded like is written underneath, once it is clear.
 */
import { h } from '../desk.ts';
import type { Desk } from '../desk.ts';
import { FAREWELL } from '../../content/ui.ts';
import { dice } from '../look/dice.ts';
import { byHand, drawing } from '../look/strokes.ts';
import { steady } from '../motion.ts';
import { chalkMenu } from './menu.ts';
import { Shutter } from './shutter.ts';

export interface FarewellOptions {
  readonly plate: string;
  /** The hour, as "8:24". */
  readonly out: string;
  /** The next car. */
  next(): void;
  /** That was it for today. */
  enough(): void;
}

/** Milliseconds a letter takes with a piece of chalk. */
const LETTER = 34;

/** The frame of a plate, as somebody draws it who has drawn a thousand: one go, and the corners are round because it is quick. */
function frame(): SVGSVGElement {
  const roll = dice(41);
  const line = byHand([
    [26, 10], [180, 7], [372, 9], [394, 14], [398, 34], [396, 82], [390, 101], [368, 106], [200, 108], [30, 106], [9, 102], [4, 84], [3, 36], [8, 15], [30, 9], [70, 8],
  ], roll, 1.4);
  const box = drawing([line], 'stroke chalk plate-frame');
  box.setAttribute('viewBox', '0 0 402 116');
  return box;
}

export class FarewellScreen {
  readonly element = h('div.screen.farewell');
  readonly #desk: Desk;
  readonly #shutter: Shutter;
  readonly #line = h('p.chalk.line', { 'aria-live': 'polite' });
  readonly #let: () => void;

  constructor(desk: Desk, { plate, out, next, enough }: FarewellOptions) {
    this.#desk = desk;
    this.#shutter = new Shutter(desk, { down: 1 });
    this.element.setAttribute('aria-label', `${plate}, ${FAREWELL.out(out)}`);
    const number = h('p.chalk.number', null, plate);
    const hour = h('p.chalk.hour', null, FAREWELL.out(out));
    const menu = chalkMenu(desk, [{ text: FAREWELL.next, do: next }, { text: FAREWELL.enough, do: enough }]);
    this.#shutter.on.append(h('div.left', null, h('div.plate', null, frame(), number), hour), this.#line, menu);
    this.element.append(this.#shutter.element);
    desk.screens.prepend(this.element);
    for (const one of [number, hour]) one.style.clipPath = 'inset(-20% 100% -20% 0)';
    this.#shutter.down(() => this.#write(number, plate, () => this.#write(hour, FAREWELL.out(out))));
    this.#let = desk.finger.take({ element: this.element, keys: 'screen', takesMouse: true });
    desk.finger.mark(desk.finger.choices([this.element])[0] ?? null, desk.finger.byKey);
  }

  /** From left to right and one row after the other, in little jumps, as a hand writes. */
  #write(on: HTMLElement, text: string, done?: () => void): void {
    this.#desk.sound('chalk.draw', on, 0.5);
    const words = document.createRange();
    words.selectNodeContents(on);
    const rows = [...words.getClientRects()].map(({ width }) => width);
    const whole = rows.reduce((sum, width) => sum + width, 0);
    this.#desk.motion.run(on, 'written', text.length * LETTER, steady, (t) => {
      const share = Math.min(1, Math.ceil(t * text.length) / text.length);
      if (share >= 1) return void (on.style.clipPath = '');
      let [row, left] = [0, share * whole];
      while (row < rows.length - 1 && left > rows[row]!) left -= rows[row++]!;
      // All of the rows above, down to their longest tails, and of this one as much as there is.
      const [x, from, to] = [(left / on.offsetWidth) * 100, row === 0 ? -20 : ((row + 0.06) / rows.length) * 100, row === rows.length - 1 ? 120 : ((row + 1.06) / rows.length) * 100];
      on.style.clipPath = `polygon(-1% -20%, 101% -20%, 101% ${from}%, ${x}% ${from}%, ${x}% ${to}%, -1% ${to}%)`;
    }, done);
  }

  /** What there was to be heard. */
  says(text: string): void {
    if (this.#line.textContent !== '') return;
    this.#line.textContent = text;
    this.#write(this.#line, text);
  }

  draw(): void {
    this.#shutter.draw();
  }

  up(done?: () => void): void {
    this.#let();
    this.#shutter.up(() => {
      this.element.remove();
      done?.();
    });
  }

  /** Something else takes its place at once. */
  remove(): void {
    this.#let();
    this.#desk.motion.stop(this.#shutter);
    this.element.remove();
  }
}
