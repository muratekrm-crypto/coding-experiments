/** A question that needs an answer before anything happens: a leaf from an exercise book, folded once, with the answers under it. */
import { h, Paper } from '../desk.ts';
import type { Desk } from '../desk.ts';
import { clear, hex, stock } from '../look/colours.ts';
import { dice } from '../look/dice.ts';
import { printLine } from '../look/sheet.ts';
import { choosable } from './marks.ts';

export interface Note<Id extends string> {
  text: string;
  /** The last one changes nothing, and Escape means it. */
  answers: readonly { id: Id; text: string }[];
}

export function note<Id extends string>(desk: Desk, { text, answers }: Note<Id>): Promise<Id> {
  const veil = h('div.veil');
  desk.screens.append(veil);
  const paper = new Paper(desk, {
    name: 'note', layer: desk.screens, turn: -1.2, sound: 'paper.lay', weight: 0.5,
    sheet: {
      colour: stock('exercise'), seed: 63, edges: { left: 'perf' }, lift: 1.5, stains: [{ kind: 'fold-across', x: 0, y: 0.5 }, { kind: 'fold', x: 0.5, y: 0 }],
      print(pen, width, height, unit) {
        const line = dice(17);
        pen.strokeStyle = clear(hex('sanayi_blue'), 0.3);
        for (let y = 38; y < height / unit; y += 27) printLine(pen, 0, y * unit, width, y * unit, 0.8 * unit, line);
        pen.strokeStyle = clear(hex('red'), 0.45);
        printLine(pen, 44 * unit, 0, 44 * unit, height, unit, line);
      },
    },
  });
  return new Promise((resolve) => {
    const end = (id: Id) => {
      if (paper.gone) return;
      veil.remove();
      paper.away('below');
      resolve(id);
    };
    paper.element.setAttribute('role', 'alertdialog');
    paper.element.setAttribute('aria-label', text);
    paper.text.append(h('p.pencil.text', null, text), ...answers.map(({ id, text: words }, i) => {
      const line = h('p.pencil.answer', null, h('span', null, words));
      return choosable(desk, line, words, () => end(id), { on: line.firstChild as HTMLElement, tool: 'pen', seed: i + 31 });
    }));
    paper.lay('above');
    paper.take({ keys: 'screen', takesMouse: true, back: () => end(answers.at(-1)!.id) });
    desk.finger.mark(paper.text.querySelector<HTMLElement>('.answer'), desk.finger.byKey);
  });
}
