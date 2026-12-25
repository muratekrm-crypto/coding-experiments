/**
 * What you say when you give the car back. A side of a parts box, torn off, and a felt pen: no
 * buttons, just sentences lying there. You go to one, it gets a ring, and you have said it.
 *
 * Below the fold stand those that one can say at any time (`door.ts`). For "That was me." one has to
 * point at something first: then only a strip of the cardboard is left, and the car is free to be seen.
 */
import { h, Paper } from '../desk.ts';
import type { Desk } from '../desk.ts';
import { clear, hex, stock } from '../look/colours.ts';
import type { Pen } from '../look/sheet.ts';
import { caps } from '../desk.ts';
import { CARD, SAYING, SETTINGS } from '../../content/ui.ts';
import { ALWAYS } from './door.ts';
import type { Always, Sentence } from './door.ts';
import { drops } from '../motion.ts';
import { choosable, write } from './marks.ts';

export interface Saying<Id extends string> {
  sentences: readonly Sentence<Id>[];
  /** Leaves without having said anything, if that is possible. */
  back?: boolean;
  /** Which side the person doesn't stand on. In the middle, if nobody is in the way. */
  side?: 'left' | 'right';
}

export interface Board<Id extends string> {
  /** Null: nothing was said. For a sentence about a part, the part is what `part` was called with last. */
  said: Promise<Id | Always | null>;
  /** A sentence has been chosen that is about a part, and now you point at one. */
  readonly pointing: boolean;
  /** What you point at, as it is called on the street, or null. */
  part(name: string | null): void;
  /** As with the job card: once somebody who walks with a locked mouse has pointed, the mouse is on the paper. */
  hold(on: boolean): void;
  close(): void;
}

/** Where each one stands, for four and for five: nobody writes in columns. Turn, step to the right. */
const LEAN = [[-1.6, 0], [0.9, 3], [1.4, 1], [-0.8, 5], [0.7, 2]] as const;
const LOW = [[-0.6, 2], [0.8, 0], [-0.9, 3], [0.5, 1]] as const;

/** The name of what was in the box, up the side of it. The piece was torn off with care. */
function brand(pen: Pen, width: number, height: number, unit: number): void {
  if (height < 130 * unit) return;
  const words = caps(SETTINGS.brand);
  pen.save();
  pen.translate(width - 17 * unit, height / 2);
  pen.rotate(-Math.PI / 2);
  pen.fillStyle = clear(hex('red'), 0.5);
  pen.font = `${46 * unit}px "Shutter Sign"`;
  const size = Math.min(46 * unit, (46 * unit * (height - 44 * unit)) / pen.measureText(words).width);
  pen.font = `${size}px "Shutter Sign"`;
  pen.textAlign = 'center';
  pen.textBaseline = 'alphabetic';
  pen.fillText(words, 0, 0);
  pen.restore();
}

export function say<Id extends string>(desk: Desk, { sentences, back = false, side }: Saying<Id>): Board<Id> {
  type Any = Sentence<Id | Always>;
  const paper = new Paper(desk, {
    name: side === undefined ? 'sentences' : `sentences ${side}`, turn: -0.9, sound: 'card.lay', weight: 0.6,
    sheet: {
      colour: stock('cardboard'), seed: 77, body: 'board', edges: { top: 'torn', right: 'torn', left: 'torn' }, lift: 1.1,
      stains: [{ kind: 'oil', x: 0.045, y: 0.8, size: 1.3 }], print: brand,
    },
  });
  let settle!: (id: Id | Always | null) => void;
  const said = new Promise<Id | Always | null>((resolve) => { settle = resolve; });
  const end = (id: Id | Always | null) => {
    if (paper.gone) return;
    paper.away('below');
    settle(id);
  };
  let part: string | null = null;
  let named: (() => void) | null = null;

  const list = (name: string, all: readonly Any[], lean: readonly (readonly [number, number])[], seed: number): HTMLElement => {
    const element = h(`div.marker.list${name}`);
    all.forEach((sentence, i) => {
      const [turn, step] = lean[i % lean.length]!;
      const line = h('p', { style: `rotate:${turn}deg; --step:${step}` }, h('span', null, sentence.text));
      choosable(desk, line, sentence.text, () => (sentence.points === true ? point(sentence) : end(sentence.id)), { kind: 'ring', tool: 'pen', seed: i * 3 + seed, sound: 'marker.mark', on: line.firstChild as HTMLElement });
      element.append(line);
    });
    return element;
  };

  /** Everything there is to say. Below the fold it is always the same. */
  const whole = () => {
    named = null;
    paper.element.classList.remove('pointing');
    paper.element.dataset.across = '';
    const always = list('.always', ALWAYS, LOW, 41);
    paper.text.replaceChildren(list('', sentences, LEAN, 5), always);
    paper.sheet = { ...paper.sheet!, stains: [{ kind: 'oil', x: 0.045, y: 0.8, size: 1.3 }, { kind: 'fold-across', x: 0, y: always.offsetTop / Math.max(1, paper.element.offsetHeight) }] };
    paper.draw();
    paper.take({ keys: 'list', takesMouse: true, ...(back ? { back: () => end(null) } : {}) });
  };

  const holding = (on: boolean) => paper.take({ keys: 'list', takesMouse: on, back: whole });

  const point = (sentence: Any) => {
    // Left and right are the car's now.
    delete paper.element.dataset.across;
    paper.element.classList.add('pointing');
    const name = h('span.name', { lang: 'tr' });
    const hint = h('span.typed.point', null, CARD.point);
    const go = h('p.marker.go', null, h('span', null, SAYING.say));
    const never = h('p.marker.go', null, h('span', null, SAYING.never));
    const done = () => { if (part !== null) end(sentence.id); };
    choosable(desk, go, SAYING.say, done, { kind: 'ring', tool: 'pen', seed: 51, sound: 'marker.mark', on: go.firstChild as HTMLElement });
    choosable(desk, never, SAYING.never, whole, { tool: 'pen', seed: 58, sound: 'marker.mark', on: never.firstChild as HTMLElement });
    paper.text.replaceChildren(h('p.marker.saying', null, h('span', null, sentence.text), name, hint), h('div.after', null, go, never));
    paper.sheet = { ...paper.sheet!, stains: [] };
    named = () => {
      hint.hidden = part !== null;
      go.toggleAttribute('aria-disabled', part === null);
      write(desk, name, part ?? '', 120);
      paper.draw();
    };
    named();
    desk.motion.run(paper, 'pose', 120, drops, (t) => paper.pose(0, 26 * paper.unit * (1 - t)));
    desk.sound('card.slide', paper.element, 0.3);
    holding(false);
  };

  paper.lay('below');
  whole();
  return {
    said,
    get pointing() { return named !== null; },
    part(name) {
      if (name === part) return;
      part = name;
      if (named === null) return;
      if (name !== null) desk.sound('marker.mark', paper.element, 0.3);
      named();
    },
    hold: (on) => { if (named !== null && !paper.gone) holding(on); },
    close: () => end(null),
  };
}
