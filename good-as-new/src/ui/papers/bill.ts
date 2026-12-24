/**
 * What stands on the bill, up to three lines of it. The line itself is in ink and goes through to the
 * copy. Behind it stands in pencil what the part costs the shop: Nurten has written down the new one
 * and the copy, Rıza the used one, and what is left of the price is in your own hand. Nobody but you
 * ever sees that half of the card.
 */
import { h } from '../desk.ts';
import type { Desk } from '../desk.ts';
import { BILL, number } from '../../content/ui.ts';
import type { Grade } from '../../sim/car/types.ts';
import { drawing, strike } from '../look/strokes.ts';
import { choosable, mark } from './marks.ts';

export type Cost = Readonly<Record<Grade, number>>;

export interface BillLine {
  /** As it is called on the street. Null for "nothing wrong with it". */
  part: string | null;
  /** What you said you'd do about it, in a word or two. */
  what: string;
  price: number;
  /** What the part costs you, by how new it is. Null if nothing had to be bought, or never was. */
  cost?: Cost | null;
  /** Which of them it is. */
  grade?: Grade;
  /** You have owned up to it, and this is what they still pay for it. The rest is crossed out, and can be read. */
  owned?: number;
}

/** The order in which they are written down, and by whom. */
export const GRADES = ['original', 'copy', 'used'] as const satisfies readonly Grade[];

/** What stays in the shop. Below nothing it is your own money that goes with the car. */
export const leaves = ({ price, cost, grade = 'original', owned }: Pick<BillLine, 'price' | 'cost' | 'grade' | 'owned'>): number => (owned ?? price) - (cost?.[grade] ?? 0);

export const yours = (sum: number): string => (sum < 0 ? BILL.loses(number(-sum)) : BILL.leaves(number(sum)));

/** One line, with the pencil behind it. */
export class Entry {
  readonly element: HTMLElement;
  readonly part = h('span.part');
  /** Whatever stands there as long as there is no part. */
  readonly hint = h('span.typed.point');
  readonly #desk: Desk;
  readonly #seed: number;
  readonly #what = h('span.deed');
  readonly #price = h('span.asked');
  readonly #costs = h('span.costs');
  readonly #left = h('span.left');
  readonly #said: HTMLElement;
  readonly #choose: ((grade: Grade) => void) | null;
  #cost: Cost | null = null;
  #ring: (() => void) | null = null;
  #ringed: Grade | null = null;

  /** `nth`: 0 for the first line. Those after it were written another day, or with another man's pen. `choose`: when one can still say which part it will be. */
  constructor(desk: Desk, nth: number, choose: ((grade: Grade) => void) | null = null) {
    this.#desk = desk;
    this.#seed = nth * 13 + 3;
    this.#choose = choose;
    this.#said = h('p.said.pencil.carbon', null, h('span.words', null, this.part, this.hint, this.#what), this.#price);
    this.element = h(`div.entry.n${nth}${nth > 0 ? '.later' : ''}`, null, this.#said, h('p.behind.pencil', null, this.#costs, this.#left));
    this.hint.hidden = true;
  }

  /** What was written before today. */
  static written(desk: Desk, nth: number, line: BillLine): Entry {
    const entry = new Entry(desk, nth);
    entry.part.textContent = line.part ?? '—';
    entry.says(line.what, line.price);
    entry.costs(line.cost ?? null, line.cost == null ? null : line.grade ?? 'original');
    entry.left(leaves(line));
    return entry;
  }

  says(what: string, price: number | null): void {
    this.#what.textContent = what;
    this.#price.textContent = price === null ? '' : number(price);
  }

  /** In pencil. `grade`: the one that will be put in has a ring round it. `bought`: false if none of them will be. */
  costs(cost: Cost | null, grade: Grade | null, bought = true): void {
    if (cost !== this.#cost || this.#costs.childElementCount === 0) {
      this.#cost = cost;
      this.#unring();
      this.#costs.replaceChildren(...(cost === null ? [] : GRADES.map((one, i) => {
        const figure = h(`span.cost.${one === 'used' ? 'riza' : 'nurten'}`, { grade: one }, h('span', null, `${BILL[one]} ${number(cost[one])}`));
        return this.#choose === null ? figure
          : choosable(this.#desk, figure, `${BILL[one]} ${number(cost[one])}`, () => this.#choose!(one), { on: figure.firstChild as HTMLElement, seed: i + this.#seed, role: 'radio' });
      })), h('span.none', null, BILL.nothing));
    }
    const none = this.#costs.querySelector<HTMLElement>('.none')!;
    none.hidden = cost !== null && bought;
    for (const figure of this.#costs.querySelectorAll<HTMLElement>('.cost')) {
      figure.hidden = !bought;
      figure.setAttribute('aria-checked', String(figure.dataset.grade === grade));
    }
    if (!bought) this.#unring();
    else this.#circle(grade);
  }

  /** Nothing is known yet, so nothing is written. */
  blank(): void {
    this.#unring();
    this.#cost = null;
    this.#costs.replaceChildren();
    this.#left.textContent = '';
  }

  left(sum: number | null): void {
    this.#left.textContent = sum === null ? '' : yours(sum);
    this.#left.classList.toggle('lost', sum !== null && sum < 0);
  }

  #unring(): void {
    this.#ring?.();
    this.#ring = null;
    this.#ringed = null;
  }

  #circle(grade: Grade | null): void {
    if (grade === this.#ringed && this.#ring !== null) return;
    this.#unring();
    const on = grade === null ? null : this.#costs.querySelector<HTMLElement>(`[data-grade=${grade}] > span`);
    if (on == null || !on.isConnected) return;
    this.#ringed = grade;
    this.#ring = mark(this.#desk, on, 'ring', 'pencil', this.#seed + 40, 90);
  }

  /** Once it lies there and has a size. */
  ring(grade: Grade | null): void {
    this.#ringed = null;
    this.#circle(grade);
  }

  /** By hand, and so that one can still read it. `now` is what they pay for it after that. */
  cross(now: number): void {
    const { element } = this;
    if (element.classList.contains('crossed')) return;
    element.classList.add('crossed');
    const through = now === 0 ? [this.part, this.#what, this.#price] : [this.#price];
    for (const [i, on] of through.entries()) {
      if (on.textContent === '') continue;
      // Nobody does that with one stroke when it hurts.
      for (const again of i === 0 && now === 0 ? [0, 1] : [0]) on.append(drawing(strike(on.offsetWidth, on.offsetHeight * (again === 0 ? 1 : 1.22), this.#seed + i * 5 + again * 3), 'stroke strike pen'));
    }
    if (now > 0) this.#said.append(h('span.asked.instead', null, number(now)));
  }
}

/** The boxed part of the form with everything on it so far. `sum`: what all of it leaves, below the last line. */
export function total(lines: readonly BillLine[]): { price: number; left: number } {
  return { price: lines.reduce((sum, { price, owned }) => sum + (owned ?? price), 0), left: lines.reduce((sum, line) => sum + leaves(line), 0) };
}
