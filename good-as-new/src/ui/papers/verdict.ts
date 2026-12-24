/**
 * The job card. You point at a part in the world and the card says so, through carbon paper, on two
 * sheets at once, of which the lower one has slipped. Four things to do about it are printed on it.
 * Two more are written underneath by hand, because no printer has ever thought of them: that there
 * is nothing wrong, and that you don't know. When the lower part is torn off, you have said it.
 */
import { caps, h, Paper } from '../desk.ts';
import type { Desk } from '../desk.ts';
import { CARD } from '../../content/ui.ts';
import { clear, hex, stock } from '../look/colours.ts';
import { drawSheet } from '../look/sheet.ts';
import type { SheetSpec } from '../look/sheet.ts';
import { drawing, square } from '../look/strokes.ts';
import { drops, lands } from '../motion.ts';
import { choosable, mark, write } from './marks.ts';
import { PriceTag } from './price.ts';
import { stamp } from './stamp.ts';

export interface CardAction<Id extends string> {
  id: Id;
  text: string;
  /** Printed on the form, or added by hand. */
  printed: boolean;
  /** Says something about the part you point at. */
  part: boolean;
  /** Whether it costs something. */
  priced: boolean;
}

export interface CardOptions<Id extends string> {
  job: { number: number; day: number; owner: string; plate: string; car: string };
  actions: readonly CardAction<Id>[];
  /** Asked when an action is chosen: what you would usually take for it. */
  usual(action: Id): number;
  /** The side on which the card lies. The car needs the rest of the picture. */
  side?: 'left' | 'right';
}

export interface Card<Id extends string> {
  /** What you point at, as it is called on the street, or null. */
  part(name: string | null): void;
  /**
   * While you walk with the mouse locked, the mouse turns the head, so that you can point. Call this
   * once you have pointed, and the mouse is on the card. Leaning in needs nothing: there the cursor
   * goes to and fro by itself.
   */
  hold(on: boolean): void;
  /** Null: the card was put away. */
  done: Promise<{ action: Id; price: number | null } | null>;
  close(): void;
}

const PERF = 9;

export function verdict<Id extends string>(desk: Desk, { job, actions, usual, side = 'right' }: CardOptions<Id>): Card<Id> {
  const whole = new Paper(desk, { name: `jobcard ${side}`, sheet: null, turn: side === 'right' ? 1 : -1, sound: 'card.lay', weight: 0.6 });
  const perforated: SheetSpec['over'] = (pen, width, height, unit) => {
    pen.fillStyle = clear(hex('soot'), 0.5);
    for (let x = 4 * unit; x < width; x += PERF * unit) pen.fillRect(x, height - 1.2 * unit, 4.2 * unit, 1.5 * unit);
  };
  const top = new Paper(desk, {
    name: 'form', layer: whole.text,
    sheet: { colour: stock('form'), seed: 5, holes: [{ x: 26, y: 20, r: 5 }], stains: [{ kind: 'fold-across', x: 0, y: 0.47 }], over: perforated },
  });
  const stub = new Paper(desk, { name: 'stub', layer: whole.text, sheet: { colour: stock('form'), seed: 6, lift: 0.8 } });
  // The carbon paper and the copy, which nobody has laid down straight.
  const under = (['copy', 'carbon'] as const).map((name) => {
    const canvas = document.createElement('canvas');
    canvas.className = `under ${name}`;
    whole.element.prepend(canvas);
    return { canvas, spec: { colour: name === 'copy' ? stock('copy') : hex('navy'), seed: name === 'copy' ? 14 : 15, lift: 0.7 } satisfies SheetSpec };
  }).reverse();

  const field = (label: string, value: string, name = '') => h(`div.field${name}`, { rule: 'bottom dots' }, h('small.print', null, label), h('span.pencil.carbon', { lang: 'tr' }, value));
  const claimed = h('span.pencil.carbon.claimed');
  const point = h('span.typed.point', null, CARD.point);
  const rows = h('div.rows');
  top.text.append(
    h('header', { rule: 'bottom bold' },
      h('div', null, h('h2.print', { lang: 'tr' }, caps(CARD.shop)), h('p.print', null, CARD.trade), h('p.print', null, CARD.street)),
      h('div.right', null, h('h3.print', null, CARD.title), h('p.typed.serial', null, `${CARD.number} ${String(job.number).padStart(6, '0')}`))),
    h('div.fields', null, field(CARD.day, String(job.day)), field(CARD.plate, job.plate), field(CARD.owner, job.owner), field(CARD.car, job.car)),
    h('div.trouble', { rule: 'box' }, h('small.print', null, CARD.fault), claimed, point),
    h('small.print.what', null, CARD.work),
    rows,
  );
  const tear = h('p.tear', null, h('span.print', null, CARD.give));
  const torn = h('p.pencil.carbon.summary');
  stub.text.append(h('small.print', null, CARD.copy), torn, tear, h('p.print.printer', null, CARD.printer));
  // One stamp across the holes, so each half of the card carries its half.
  const halves = [top, stub].map((paper) => {
    const mine = stamp(CARD.stamp);
    paper.element.append(h('div.stamped', null, mine));
    return mine;
  });

  let settle!: (result: { action: Id; price: number | null } | null) => void;
  const done = new Promise<{ action: Id; price: number | null } | null>((resolve) => { settle = resolve; });
  let part: string | null = null;
  let chosen: CardAction<Id> | null = null;
  let untick: (() => void) | null = null;
  let over = false;
  let written = '';
  const price = new PriceTag(desk, whole.text, () => tell());

  const ready = () => chosen !== null && (!chosen.part || part !== null);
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
    price.paper.element.classList.toggle('none', chosen !== null && !chosen.priced);
    // A longer word needs a longer form.
    if (whole.text.offsetHeight === tall) return;
    for (const paper of [top, stub, whole]) paper.draw();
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
  const choose = (action: CardAction<Id>, box: HTMLElement) => {
    if (over) return;
    untick?.();
    const changes = chosen?.id !== action.id;
    chosen = action;
    untick = mark(desk, box, 'tick', 'pen', actions.indexOf(action) + 2, 90);
    lines.forEach((line, i) => line.setAttribute('aria-checked', String(actions[i] === action)));
    if (changes && action.priced) price.set(usual(action.id));
    desk.sound('pencil.write', box, 0.3);
    tell();
  };
  choosable(desk, tear, CARD.give, () => finish(), { on: tear.firstChild as HTMLElement, tool: 'pen', seed: 90 });

  let tall = 0;
  const draw = () => {
    tall = whole.text.offsetHeight;
    for (const { canvas, spec } of under) drawSheet(canvas, whole.text, whole.unit, spec);
    plain();
  };
  const end = (result: { action: Id; price: number | null } | null) => {
    whole.away(side);
    settle(result);
  };
  /** Stamped across the holes, so that both halves can be known to belong together. Then torn. */
  const finish = () => {
    if (over || !ready()) return;
    over = true;
    whole.release();
    const result = { action: chosen!.id, price: chosen!.priced ? price.price : null };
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
  price.set(actions.find(({ priced }) => priced) === undefined ? 0 : usual(actions.find(({ priced }) => priced)!.id));
  whole.lay(side);
  for (const paper of [top, stub, price.paper]) paper.set();
  const plain = whole.draw.bind(whole);
  whole.draw = draw;
  draw();
  tell();
  taker(false);
  return {
    done,
    part(name) {
      if (over || name === part) return;
      part = name;
      tell();
    },
    hold: (on) => { if (!over) taker(on); },
    close: () => { if (!over) { over = true; end(null); } },
  };
}
