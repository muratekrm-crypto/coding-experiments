/**
 * A car has been given back. The shutter comes down, somebody chalks on it what goes and when, and
 * behind it one hears it go. Meanwhile the same somebody draws what there is to be heard
 * (`street.ts`), and once that is clear writes it underneath. Then it shows what the work was worth:
 * whoever is content pushes something under the shutter, and whoever isn't is back within the hour.
 */
import { h, Paper } from '../desk.ts';
import type { Desk } from '../desk.ts';
import { FAREWELL, lira } from '../../content/ui.ts';
import { hex, mix, stock } from '../look/colours.ts';
import type { Stock } from '../look/colours.ts';
import { dice } from '../look/dice.ts';
import { engraved, inNotes } from '../look/money.ts';
import { byHand, drawing } from '../look/strokes.ts';
import { steady } from '../motion.ts';
import { chalkMenu } from './menu.ts';
import { Shutter } from './shutter.ts';
import { ChalkStreet } from './street.ts';
import type { Going } from './street.ts';

export interface FarewellOptions {
  readonly plate: string;
  /** The hour, as "8:24". */
  readonly out: string;
  /** The colour of the car. */
  readonly paint: string;
  /** No two cars find quite the same street. */
  readonly seed: number;
  /** Somebody doesn't want to wait until it is clear how it goes: whoever drives it has to be quick now, and then say how it ends. */
  hurry(): void;
  /** Up with the shutter again. */
  next(): void;
  /** That was it for today. */
  enough(): void;
}

/** How it went, and what comes of it. */
export interface Ending {
  /** What there was to be heard. */
  readonly line: string;
  /** Pushed under the shutter: so many lira, and a few words on whatever there was in the car. */
  readonly thanks?: { readonly paid: number; readonly words: string };
  /** The hour at which the same car stands in front of the door again. */
  readonly back?: string;
}

/** Milliseconds a letter takes with a piece of chalk. */
const LETTER = 34;
/** Seconds before an answer counts. Whoever clicks twice to get on with it hasn't read it yet. */
const READS = 0.35;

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
  readonly #options: FarewellOptions;
  readonly #street: ChalkStreet;
  readonly #row = h('div.left');
  readonly #line = h('p.chalk.line', { 'aria-live': 'polite' });
  /** Covers everything until there are answers. */
  readonly #wait = h('div.wait');
  readonly #let: () => void;
  readonly #papers: Paper[] = [];
  #hurried = false;
  #ending: Ending | null = null;
  /** Seconds the answers have been there. */
  #since: number | null = null;

  constructor(desk: Desk, options: FarewellOptions) {
    this.#desk = desk;
    this.#options = options;
    const { plate, out, paint, seed } = options;
    this.#shutter = new Shutter(desk, { down: 1 });
    this.#street = new ChalkStreet(desk, seed, paint);
    this.element.setAttribute('aria-label', `${plate}, ${FAREWELL.out(out)}`);
    const number = h('p.chalk.number', null, plate);
    const hour = h('p.chalk.hour', null, FAREWELL.out(out));
    this.#row.append(h('div.plate', null, frame(), number), hour);
    this.#shutter.on.append(this.#row, h('div.road', null, this.#street.element), this.#line);
    this.element.append(this.#shutter.element, this.#wait);
    desk.screens.prepend(this.element);
    for (const one of [number, hour]) one.style.clipPath = 'inset(-20% 100% -20% 0)';
    this.#shutter.down(() => this.#write(number, plate, () => this.#write(hour, FAREWELL.out(out))));
    this.#street.draw();
    this.#let = desk.finger.take({ element: this.element, keys: 'screen', takesMouse: true });
    desk.finger.can(this.#wait, FAREWELL.hurry, { pick: () => this.#hurry() });
    desk.finger.mark(this.#wait, desk.finger.byKey);
  }

  /** Where the car is now, and what it sounds like there. */
  moves(going: Going): void {
    this.#street.moves(going);
  }

  frame(dt: number): void {
    this.#street.frame(dt);
    if (this.#since !== null) this.#since += dt;
  }

  /** It is clear how it went. */
  ends(ending: Ending): void {
    if (this.#ending !== null) return;
    this.#ending = ending;
    const { line, thanks, back } = ending;
    this.#line.textContent = line;
    this.#write(this.#line, line, () => {
      if (thanks !== undefined) this.#thanks(thanks);
      if (back === undefined) return this.#answers();
      const hour = h('p.chalk.hour.back', null, FAREWELL.back(back));
      this.#row.append(hour);
      this.#street.returns();
      this.#write(hour, hour.textContent!, () => this.#answers());
    });
  }

  /** One of its bolts is still here. */
  stayed(): void {
    this.#street.stayed();
  }

  #hurry(): void {
    if (this.#hurried) return;
    this.#hurried = true;
    const { motion } = this.#desk;
    for (const one of [this.#shutter, ...this.#shutter.on.querySelectorAll('.chalk')]) motion.finish(one);
    this.#options.hurry();
  }

  #answers(): void {
    const { next, enough } = this.#options;
    const once = (what: () => void) => () => {
      if (this.#since !== null && this.#since > READS) what();
    };
    this.#since = 0;
    this.#wait.remove();
    const menu = chalkMenu(this.#desk, [
      { text: this.#ending!.back === undefined ? FAREWELL.next : FAREWELL.again, do: once(next) }, { text: FAREWELL.enough, do: once(enough) },
    ]);
    this.#shutter.on.append(menu);
    const { finger } = this.#desk;
    finger.mark(finger.choices([menu])[0] ?? null, finger.byKey);
  }

  #thanks({ paid, words }: NonNullable<Ending['thanks']>): void {
    const desk = this.#desk;
    const roll = dice(this.#options.seed + 9);
    const notes = inNotes(paid);
    notes.forEach(({ worth, colour }, i) => {
      const cash = new Paper(desk, {
        name: 'cash', layer: this.element, turn: -7 + i * 9 + roll() * 4, sound: 'paper.slide', weight: 0.3,
        sheet: {
          colour: mix(hex(colour), hex('paper'), 0.55), seed: 71 + i, lift: 0.7, stains: [{ kind: 'fold', x: 0.52, y: 0 }],
          print: (pen, width, height, unit) => {
            pen.save();
            pen.translate(width / 2, height / 2);
            engraved(pen, width / unit, height / unit, unit, mix(hex(colour), hex('soot'), 0.18), worth);
            pen.restore();
          },
        },
      });
      cash.element.style.translate = `calc(${i * 26 - (notes.length - 1) * 10} * var(--u)) calc(${i * -15} * var(--u))`;
      this.#papers.push(cash.lay('below'));
    });
    const scrap = new Paper(desk, {
      name: 'scrap', layer: this.element, turn: 1.4 + roll() * 2.4, sound: 'paper.slide', weight: 0.45,
      sheet: {
        colour: stock((['exercise', 'copy', 'cardboard', 'till'] satisfies Stock[])[this.#options.seed % 4]!), seed: this.#options.seed + 30, lift: 1,
        edges: { top: 'torn', right: roll() < 0.5 ? 'torn' : 'cut' }, stains: [{ kind: 'fold', x: 0.45, y: 0 }],
      },
    });
    scrap.element.setAttribute('aria-label', `${lira(paid)}. ${words}`);
    scrap.text.append(h('p', null, words));
    this.#papers.push(scrap.lay('below'));
    desk.sound('coin.drop', scrap.element, 0.2);
  }

  /** From left to right and one row after the other, in little jumps, as a hand writes. */
  #write(on: HTMLElement, text: string, done?: () => void): void {
    const { motion } = this.#desk;
    if (this.#hurried) {
      on.style.clipPath = '';
      return done?.();
    }
    this.#desk.sound('chalk.draw', on, 0.5);
    const words = document.createRange();
    words.selectNodeContents(on);
    const rows = [...words.getClientRects()].map(({ width }) => width);
    const whole = rows.reduce((sum, width) => sum + width, 0);
    motion.run(on, 'written', text.length * LETTER, steady, (t) => {
      const share = Math.min(1, Math.ceil(t * text.length) / text.length);
      if (share >= 1) return void (on.style.clipPath = '');
      let [row, left] = [0, share * whole];
      while (row < rows.length - 1 && left > rows[row]!) left -= rows[row++]!;
      // All of the rows above, down to their longest tails, and of this one as much as there is.
      const [x, from, to] = [(left / on.offsetWidth) * 100, row === 0 ? -20 : ((row + 0.06) / rows.length) * 100, row === rows.length - 1 ? 120 : ((row + 1.06) / rows.length) * 100];
      on.style.clipPath = `polygon(-1% -20%, 101% -20%, 101% ${from}%, ${x}% ${from}%, ${x}% ${to}%, -1% ${to}%)`;
    }, done);
  }

  draw(): void {
    this.#shutter.draw();
    this.#street.draw();
  }

  up(done?: () => void): void {
    this.#let();
    // The shutter leaves the floor, and what lay there has been picked up.
    for (const paper of this.#papers) paper.away('below');
    this.#shutter.up(() => {
      this.element.remove();
      done?.();
    });
  }

  /** Something else takes its place at once. */
  remove(): void {
    this.#let();
    for (const paper of this.#papers) paper.remove();
    this.#desk.motion.stop(this.#shutter);
    this.element.remove();
  }
}
