/**
 * What you say when you give the car back. A side of a parts box, torn off, and a felt pen: no
 * buttons, just four sentences lying there. You go to one, it gets a ring, and you have said it.
 */
import { h, Paper } from '../desk.ts';
import type { Desk } from '../desk.ts';
import { clear, hex, stock } from '../look/colours.ts';
import { caps } from '../desk.ts';
import { SETTINGS } from '../../content/ui.ts';
import { choosable } from './marks.ts';

export interface Saying<Id extends string> {
  sentences: readonly { id: Id; text: string }[];
  /** Leaves without having said anything, if that is possible. */
  back?: boolean;
}

/** Where each one stands, for four and for five: nobody writes in columns. Turn, step to the right. */
const LEAN = [[-1.6, 0], [0.9, 3], [1.4, 1], [-0.8, 5], [0.7, 2]] as const;

export function say<Id extends string>(desk: Desk, { sentences, back = false }: Saying<Id>): { said: Promise<Id | null>; close(): void } {
  const paper = new Paper(desk, {
    name: 'sentences', turn: -0.9, sound: 'card.lay', weight: 0.6,
    sheet: {
      colour: stock('cardboard'), seed: 77, body: 'board', edges: { top: 'torn', right: 'torn', left: 'torn' }, lift: 1.1,
      stains: [{ kind: 'oil', x: 0.045, y: 0.8, size: 1.3 }],
      print(pen, width, height, unit) {
        // The name of what was in the box, up the side of it. The piece was torn off with care.
        const brand = caps(SETTINGS.brand);
        pen.save();
        pen.translate(width - 17 * unit, height / 2);
        pen.rotate(-Math.PI / 2);
        pen.fillStyle = clear(hex('red'), 0.5);
        pen.font = `${46 * unit}px "Shutter Sign"`;
        const size = Math.min(46 * unit, (46 * unit * (height - 44 * unit)) / pen.measureText(brand).width);
        pen.font = `${size}px "Shutter Sign"`;
        pen.textAlign = 'center';
        pen.textBaseline = 'alphabetic';
        pen.fillText(brand, 0, 0);
        pen.restore();
      },
    },
  });
  let settle!: (id: Id | null) => void;
  const said = new Promise<Id | null>((resolve) => { settle = resolve; });
  const end = (id: Id | null) => {
    if (paper.gone) return;
    paper.away('below');
    settle(id);
  };
  const list = h('div.marker.list');
  sentences.forEach(({ id, text }, i) => {
    const [turn, step] = LEAN[i % LEAN.length]!;
    const line = h('p', { style: `rotate:${turn}deg; --step:${step}` }, h('span', null, text));
    choosable(desk, line, text, () => end(id), { kind: 'ring', tool: 'pen', seed: i * 3 + 5, sound: 'marker.mark', on: line.firstChild as HTMLElement });
    list.append(line);
  });
  paper.element.dataset.across = '';
  paper.text.append(list);
  paper.lay('below');
  paper.take({ keys: 'list', takesMouse: true, ...(back ? { back: () => end(null) } : {}) });
  return { said, close: () => end(null) };
}
