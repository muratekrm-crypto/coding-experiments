/**
 * What you can ask, in your own pencil on the back of the job card. The front shows through a
 * little. A question that has been asked is crossed out and stays where it was.
 */
import { h, Paper } from '../desk.ts';
import type { Desk } from '../desk.ts';
import { clear, hex, mix, stock } from '../look/colours.ts';
import { dice } from '../look/dice.ts';
import { printLine } from '../look/sheet.ts';
import { drawing, strike } from '../look/strokes.ts';
import { choosable } from './marks.ts';

export interface Question<Id extends string> {
  id: Id;
  text: string;
  asked?: boolean;
}

export interface Asking<Id extends string> {
  questions: readonly Question<Id>[];
  /** Written smaller, below the others, for leaving without a question. */
  enough?: string;
  /** Which side the person doesn't stand on. */
  side?: 'left' | 'right';
}

/** Resolves with the question, or null when the card is put away. */
export function ask<Id extends string>(desk: Desk, { questions, enough, side = 'right' }: Asking<Id>): { answer: Promise<Id | null>; close(): void } {
  const colour = mix(stock('manila'), stock('form'), 0.55);
  const paper = new Paper(desk, {
    name: `questions ${side}`, turn: side === 'right' ? 1.8 : -1.6, sound: 'card.lay', weight: 0.3,
    sheet: {
      colour, seed: 41, body: 'card', edges: { bottom: 'perf' }, holes: [{ x: -34, y: 15, r: 4.5 }],
      stains: [{ kind: 'fold-across', x: 0, y: 0.52 }],
      print(pen, width, height, unit) {
        // The front, seen from behind.
        const line = dice(8);
        pen.strokeStyle = clear(hex('carbon_blue'), 0.13);
        for (const y of [0.12, 0.17, 0.26, 0.33, 0.4, 0.62, 0.69, 0.76, 0.83]) printLine(pen, width * 0.07, height * y, width * 0.93, height * y, unit, line);
      },
    },
  });
  let settle!: (id: Id | null) => void;
  const answer = new Promise<Id | null>((resolve) => { settle = resolve; });
  const end = (id: Id | null) => {
    if (paper.gone) return;
    paper.away(side);
    settle(id);
  };

  const list = h('ol.pencil');
  const open: Question<Id>[] = [];
  questions.forEach((question, i) => {
    const words = h('span.words', null, question.text);
    const line = h('li', { style: `--lean:${((i * 37) % 7 - 3) * 0.13}deg; --in:${(i * 53) % 9}` }, words);
    list.append(line);
    if (question.asked) {
      line.classList.add('asked');
      line.setAttribute('aria-disabled', 'true');
      return;
    }
    open.push(question);
    line.prepend(h('span.count', null, `${open.length}.`));
    choosable(desk, line, question.text, () => end(question.id), { on: words, seed: i + 3 });
  });
  paper.text.append(list);
  if (enough !== undefined) {
    const line = h('p.pencil.enough', null, h('span', null, enough));
    choosable(desk, line, enough, () => end(null), { on: line.firstChild as HTMLElement, seed: 19 });
    paper.text.append(line);
  }
  paper.lay(side);
  for (const line of list.querySelectorAll<HTMLElement>('.asked .words')) line.append(drawing(strike(line.offsetWidth, line.offsetHeight, line.offsetWidth), 'stroke strike pencil'));
  paper.take({
    keys: 'list', takesMouse: true, back: () => end(null),
    key(event) {
      const at = /^(?:Digit|Numpad)([1-9])$/.exec(event.code);
      const chosen = at === null ? undefined : open[Number(at[1]) - 1];
      if (chosen !== undefined) end(chosen.id);
      return at !== null && Number(at[1]) <= open.length;
    },
  });
  return { answer, close: () => end(null) };
}
