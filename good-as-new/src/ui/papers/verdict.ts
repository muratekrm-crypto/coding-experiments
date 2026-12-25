/**
 * The job card. You point at a part in the world and the card says so, through carbon paper, on two
 * sheets at once, of which the lower one has slipped. Four things to do about it are printed on it.
 * Two more are written underneath by hand, because no printer has ever thought of them: that there
 * is nothing wrong, and that you don't know. When the lower part is torn off, you have said it.
 *
 * What the part costs you is written behind it in pencil as soon as you point at it, and what is left
 * of your price moves along while you turn it. If there is a line on the card already, the new one is
 * written under it.
 */
import { h, Paper } from '../desk.ts';
import type { Desk } from '../desk.ts';
import { CARD } from '../../content/ui.ts';
import type { Grade } from '../../sim/car/types.ts';
import { clear, hex, stock } from '../look/colours.ts';
import { drawSheet } from '../look/sheet.ts';
import type { SheetSpec } from '../look/sheet.ts';
import { drawing, square } from '../look/strokes.ts';
import { drops, lands } from '../motion.ts';
import { Entry, leaves } from './bill.ts';
import type { BillLine, Cost } from './bill.ts';
import { form, Trouble } from './form.ts';
import type { JobHead } from './form.ts';
import { choosable, mark, write } from './marks.ts';
import { PriceTag } from './price.ts';
import { stamp } from './stamp.ts';

export interface CardAction<Id extends string> {
  id: Id;
  text: string;
  /** The same in a word or two, for the line on the bill. */
  short: string;
  /** Printed on the form, or added by hand. */
  printed: boolean;
  /** Says something about the part you point at. */
  part: boolean;
  /** Whether it costs something. */
  priced: boolean;
  /** Needs a part that you have to pay for. */
  buys?: boolean;
}

export interface Claimed<Id extends string> {
  action: Id;
  price: number | null;
  /** Which part you'll put in, if one is needed. */
  grade?: Grade;
}

export interface CardOptions<Id extends string> {
  job: JobHead;
  actions: readonly CardAction<Id>[];
  /** Asked when an action is chosen, and when it will be another part: what you would usually take for it. */
  usual(action: Id, grade: Grade): number;
  /** What stands on the bill already, two lines at most. */
  lines?: readonly BillLine[];
  /** The side on which the card lies. The car needs the rest of the picture. */
  side?: 'left' | 'right';
}

export interface Card<Id extends string> {
  /** What you point at, as it is called on the street, and what a new one costs you, a copy and a used one. */
  part(name: string | null, cost?: Cost | null): void;
  /**
   * While you walk with the mouse locked, the mouse turns the head, so that you can point. Call this
   * once you have pointed, and the mouse is on the card. Leaning in needs nothing: there the cursor
   * goes to and fro by itself.
   */
  hold(on: boolean): void;
  /** What is ticked on it so far, and the price beside it. Null: nothing. */
  readonly filled: Claimed<Id> | null;
  /** The same once more, on a new card. After `part`. */
  fill(what: Claimed<Id>): void;
  /** Null: the card was put away. */
  done: Promise<Claimed<Id> | null>;
  close(): void;
}

const PERF = 9;

export function verdict<Id extends string>(desk: Desk, { job, actions, usual, lines: before = [], side = 'right' }: CardOptions<Id>): Card<Id> {
  const whole = new Paper(desk, { name: `jobcard ${side}`, sheet: null, turn: side === 'right' ? 1 : -1, sound: 'card.lay', weight: 0.6 });
  const perforated: SheetSpec['over'] = (pen, width, height, unit) => {
    pen.fillStyle = clear(hex('soot'), 0.5);
    for (let x = 4 * unit; x < width; x += PERF * unit) pen.fillRect(x, height - 1.2 * unit, 4.2 * unit, 1.5 * unit);
  };
  const top = form(desk, whole.text, job, perforated);
  const stub = new Paper(desk, { name: 'stub', layer: whole.text, sheet: { colour: stock('form'), seed: 6, lift: 0.8 } });
  // The carbon paper and the copy, which nobody has laid down straight.
  const under = (['copy', 'carbon'] as const).map((name) => {
    const canvas = document.createElement('canvas');
    canvas.className = `under ${name}`;
    whole.element.prepend(canvas);
    return { canvas, spec: { colour: name === 'copy' ? stock('copy') : hex('navy'), seed: name === 'copy' ? 14 : 15, lift: 0.7 } satisfies SheetSpec };
  }).reverse();

  const trouble = new Trouble(desk, before);
  const entry = new Entry(desk, before.length, (one) => choose(chosen, null, one));
  const { part: claimed, hint: point } = entry;
  point.textContent = CARD.point;
  trouble.add(entry);
  const rows = h('div.rows');
  top.text.append(trouble.element, h('small.print.what', null, CARD.work), rows);
  const tear = h('p.tear', null, h('span.print', null, CARD.give));
  const torn = h('p.pencil.carbon.summary');
  stub.text.append(h('small.print', null, CARD.copy), torn, tear, h('p.print.printer', null, CARD.printer));
  // One stamp across the holes, so each half of the card carries its half.
  const halves = [top, stub].map((paper) => {
    const mine = stamp(CARD.stamp);
    paper.element.append(h('div.stamped', null, mine));
    return mine;
  });

  let settle!: (result: Claimed<Id> | null) => void;
  const done = new Promise<Claimed<Id> | null>((resolve) => { settle = resolve; });
  let part: string | null = null;
  let cost: Cost | null = null;
  let grade: Grade = 'original';
  /** What the price was set to without the player. */
  let usually = 0;
  let chosen: CardAction<Id> | null = null;
  let untick: (() => void) | null = null;
  let over = false;
  let written = '';
  const price = new PriceTag(desk, whole.text, () => tell());

  /** Nobody promises a new one of what nobody sells. */
  const ready = () => chosen !== null && (!chosen.part || (part !== null && (chosen.buys !== true || cost !== null)));
  const tell = () => {
    const claim = chosen !== null && !chosen.part ? '—' : part ?? '';
    if (claim !== written) {
      written = claim;
      if (claim !== '') desk.sound('pencil.write', claimed, 0.3);
      write(desk, claimed, claim, 120);
    }
    point.hidden = claim !== '';
    tear.toggleAttribute('aria-disabled', !ready());
    torn.textContent = chosen === null ? '' : chosen.text;
    behind();
    price.paper.element.classList.toggle('none', chosen !== null && !chosen.priced);
    // A longer word needs a longer form.
    if (whole.text.offsetHeight === tall) return;
    for (const paper of [top, stub, whole]) paper.draw();
  };

  /** Known as soon as there is a part: nobody should have to shake hands first to find out. */
  const behind = () => {
    const asked = chosen === null ? null : chosen.priced ? price.price : 0;
    const bought = chosen === null || chosen.buys === true;
    entry.says(chosen?.short ?? '', chosen?.priced === true ? asked : null);
    // Without a price from Nurten there is nothing to write, and that isn't the same as nothing to buy.
    if (part === null || (chosen !== null && !chosen.part) || (bought && cost === null)) entry.blank();
    else entry.costs(cost, chosen?.buys === true ? grade : null, bought);
    const line: BillLine | null = chosen?.priced !== true || part === null ? null : { part, what: '', price: price.price, cost: bought ? cost : null, grade };
    entry.left(line === null ? null : leaves(line));
    trouble.sum(line);
  };

  const lines = actions.map((action, i) => {
    const box = h('i.box', action.printed ? { rule: 'box' } : null);
    // Whoever wrote a line underneath gave it a box as well.
    if (!action.printed) box.append(drawing(square(15 * whole.unit, i + 21), 'stroke pencil square'));
    const line = h(`p.line${action.printed ? '.print' : '.pencil'}`, null, box, h('span', null, action.text));
    choosable(desk, line, action.text, () => choose(action, box), { on: line.lastChild as HTMLElement, tool: 'pen', seed: i + 50, role: 'radio' });
    rows.append(line);
    return line;
  });
  const asks = (action: Id) => {
    usually = usual(action, grade);
    price.set(usually);
    usually = price.price;
  };
  /** `box`: null if only the part will be another one. Whoever says which part wants a new one put in. */
  const choose = (action: CardAction<Id> | null, box: HTMLElement | null, other: Grade = grade) => {
    if (over) return;
    if (box === null && action?.buys !== true) {
      action = actions.find(({ buys }) => buys === true) ?? action;
      box = action === null ? null : lines[actions.indexOf(action)]!.querySelector('.box');
    }
    if (action === null) return;
    // Whoever has turned the price for this already meant it.
    const changes = chosen?.id !== action.id || (other !== grade && price.price === usually);
    chosen = action;
    grade = other;
    if (box !== null) {
      untick?.();
      untick = mark(desk, box, 'tick', 'pen', actions.indexOf(action) + 2, 90);
    }
    lines.forEach((line, i) => line.setAttribute('aria-checked', String(actions[i] === action)));
    if (changes && action.priced) asks(action.id);
    desk.sound('pencil.write', box ?? entry.element, 0.3);
    tell();
  };
  choosable(desk, tear, CARD.give, () => finish(), { on: tear.firstChild as HTMLElement, tool: 'pen', seed: 90 });

  let tall = 0;
  const draw = () => {
    tall = whole.text.offsetHeight;
    for (const { canvas, spec } of under) drawSheet(canvas, whole.text, whole.unit, spec);
    plain();
  };
  const end = (result: Claimed<Id> | null) => {
    whole.away(side);
    settle(result);
  };
  const filled = (): Claimed<Id> => ({ action: chosen!.id, price: chosen!.priced ? price.price : null, ...(chosen!.buys === true && { grade }) });
  /** Stamped across the holes, so that both halves can be known to belong together. Then torn. */
  const finish = () => {
    if (over || !ready()) return;
    over = true;
    whole.release();
    const result = filled();
    desk.sound('stamp.down', stub.element, 0.8);
    desk.motion.run(stub, 'stamp', 70, drops, (t) => {
      for (const { style } of halves) Object.assign(style, { visibility: 'visible', scale: String(1.5 - 0.5 * t), opacity: String(t) });
    }, () => {
      top.sheet = { ...top.sheet!, edges: { bottom: 'perf' }, over: () => {} };
      stub.sheet = { ...stub.sheet!, edges: { top: 'perf' } };
      top.draw();
      stub.draw();
      desk.sound('paper.tear', stub.element, 0.6);
      // The answer counts from here. What still moves is only paper.
      settle(result);
      desk.motion.run(stub, 'pose', 130, lands, (t) => stub.pose(-26 * whole.unit * t, 92 * whole.unit * t, -9 * t), () => end(result));
    });
  };

  const taker = (holds: boolean) => whole.take({ keys: 'list', takesMouse: holds, back: () => { if (!over) { over = true; end(null); } } });
  const first = actions.find(({ priced }) => priced);
  if (first !== undefined) asks(first.id);
  whole.lay(side);
  for (const paper of [top, stub, price.paper]) paper.set();
  const plain = whole.draw.bind(whole);
  whole.draw = draw;
  trouble.settle();
  draw();
  tell();
  taker(false);
  return {
    done,
    part(name, costs = null) {
      if (over || name === part) return;
      [part, cost, grade] = [name, costs, 'original'];
      if (chosen?.priced === true) asks(chosen.id);
      tell();
    },
    hold: (on) => { if (!over) taker(on); },
    get filled() { return chosen === null ? null : filled(); },
    fill(what) {
      const at = actions.findIndex(({ id }) => id === what.action);
      if (at < 0) return;
      choose(actions[at]!, lines[at]!.querySelector('.box'), what.grade);
      if (what.price !== null) price.set(what.price);
      tell();
    },
    close: () => { if (!over) { over = true; end(null); } },
  };
}
