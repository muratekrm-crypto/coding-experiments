/** The printed upper half of the job card: whose shop, whose car. Whatever is written on it is brought along. */
import { caps, h, Paper } from '../desk.ts';
import type { Desk } from '../desk.ts';
import { BILL, CARD, number } from '../../content/ui.ts';
import { stock } from '../look/colours.ts';
import type { SheetSpec } from '../look/sheet.ts';
import { drawing, underline } from '../look/strokes.ts';
import { Entry, leaves, total, yours } from './bill.ts';
import type { BillLine } from './bill.ts';

export interface JobHead {
  number: number;
  /** When it was opened, as it hangs on the wall: "3 October". */
  date: string;
  owner: string;
  plate: string;
  car: string;
}

const field = (label: string, value: string): HTMLElement => h('div.field', { rule: 'bottom dots' }, h('small.print', null, label), h('span.pencil.carbon', { lang: 'tr' }, value));

export const formSheet = (over?: SheetSpec['over']): SheetSpec => ({
  colour: stock('form'), seed: 5, holes: [{ x: 26, y: 20, r: 5 }], stains: [{ kind: 'fold-across', x: 0, y: 0.47 }], ...(over && { over }),
});

export function form(desk: Desk, layer: HTMLElement, job: JobHead, over?: SheetSpec['over']): Paper {
  const paper = new Paper(desk, { name: 'form', layer, sheet: formSheet(over) });
  paper.text.append(
    h('header', { rule: 'bottom bold' },
      h('div', null, h('h2.print', { lang: 'tr' }, caps(CARD.shop)), h('p.print', null, CARD.trade), h('p.print', null, CARD.street)),
      h('div.right', null, h('h3.print', null, CARD.title), h('p.typed.serial', null, `${CARD.number} ${String(job.number).padStart(6, '0')}`))),
    h('div.fields', null, field(CARD.date, job.date), field(CARD.plate, job.plate), field(CARD.owner, job.owner), field(CARD.car, job.car)),
  );
  return paper;
}

/** The box on the form, with what stands in it already. */
export class Trouble {
  readonly element = h('div.trouble', { rule: 'box' }, h('small.print', null, CARD.fault));
  readonly entries: Entry[];
  readonly #lines: BillLine[];
  readonly #desk: Desk;
  readonly #sum = h('p.together.pencil');

  constructor(desk: Desk, lines: readonly BillLine[]) {
    this.#desk = desk;
    this.#lines = [...lines];
    this.entries = lines.map((line, i) => Entry.written(desk, i, line));
    this.element.append(...this.entries.map(({ element }) => element), this.#sum);
    this.sum();
  }

  /** Below the last line, once there is more than one. */
  sum(more: BillLine | null = null): void {
    const all = more === null ? this.#lines : [...this.#lines, more];
    this.#sum.hidden = all.length < 2;
    const { price, left } = total(all);
    const words = yours(left);
    if (this.#sum.textContent === `${BILL.together} ${number(price)}${words}`) return;
    this.#sum.replaceChildren(h('span', null, `${BILL.together} ${number(price)}`), h('span.left', null, words));
    this.#line();
  }

  add(entry: Entry): void {
    this.#sum.before(entry.element);
  }

  /** Marks that need to know how large a word has become. */
  settle(): void {
    this.entries.forEach((entry, i) => {
      const { cost, grade = 'original', owned } = this.#lines[i]!;
      if (cost != null) entry.ring(grade);
      if (owned !== undefined) entry.cross(owned);
    });
    this.#line();
  }

  /** You have said that it was you. The price moves with it, and nothing is rubbed out. */
  own(nth: number, now: number, cost: BillLine['cost'] = this.#lines[nth]!.cost): void {
    const line = { ...this.#lines[nth]!, owned: now, cost: cost ?? null };
    this.#lines[nth] = line;
    const entry = this.entries[nth]!;
    entry.costs(line.cost, line.cost === null ? null : line.grade ?? 'original');
    entry.left(leaves(line));
    entry.cross(now);
    this.#desk.sound('pencil.write', entry.element, 0.4);
    this.sum();
  }

  #line(): void {
    const left = this.#sum.querySelector<HTMLElement>('.left');
    if (left === null || left.offsetWidth === 0 || left.querySelector('svg') !== null) return;
    // What one has worked out gets two lines under it, as at school.
    left.append(drawing(underline(left.offsetWidth, parseFloat(getComputedStyle(left).getPropertyValue('--u')) || 1, 31), 'stroke under pencil'));
  }
}

/** The card as it hangs there for the rest of the job: nothing to choose on it, only to read. */
export interface Hanging {
  /** Line `nth` has been owned up to; this is what they still pay for it. `cost` if there was never a part. */
  own(nth: number, now: number, cost?: BillLine['cost']): void;
  close(): void;
  done: Promise<void>;
}

export function bill(desk: Desk, { job, lines, side = 'right', held = false }: {
  job: JobHead;
  lines: readonly BillLine[];
  side?: 'left' | 'right';
  /** You have taken it in your hand, so the key for putting things down puts it away. Otherwise it lies there until the game takes it. */
  held?: boolean;
}): Hanging {
  const whole = new Paper(desk, { name: `jobcard hanging ${side}`, sheet: null, turn: side === 'right' ? 1.4 : -1.4, sound: 'card.lay', weight: 0.4 });
  const top = form(desk, whole.text, job);
  // The customer has the lower half.
  top.sheet = { ...top.sheet!, edges: { bottom: 'perf' } };
  const trouble = new Trouble(desk, lines);
  top.text.append(trouble.element);
  let settle!: () => void;
  const done = new Promise<void>((resolve) => { settle = resolve; });
  const close = () => {
    if (whole.gone) return;
    whole.away(side);
    settle();
  };
  whole.lay(side);
  top.set();
  trouble.settle();
  top.draw();
  whole.draw();
  if (held) whole.take({ keys: 'list', takesMouse: true, back: close });
  return { own: (nth, now, cost) => { trouble.own(nth, now, cost); top.draw(); whole.draw(); }, close, done };
}
