/**
 * "And I'd like to have the old one." They hold out a hand and wait. The hand is a real one and stands
 * in the world; what you can put into it lies in front of you: what came off this car, with its tag on
 * a wire, a piece out of the box of broken parts, or nothing, and then you have to say something.
 * Each of them lies where it always lies, whatever is true.
 */
import { h, Paper } from '../desk.ts';
import type { Desk } from '../desk.ts';
import { OLD } from '../../content/ui.ts';
import { hex, mix, stock } from '../look/colours.ts';
import { drawing } from '../look/strokes.ts';
import { choosable } from './marks.ts';

export type Given = 'cloth' | 'box' | 'gone';

export interface OldPart {
  /** What they want to see, as it is called on the street. */
  part: string;
  /** Whether it lies on your cloth. If it doesn't, the cloth is bare, and you know why. */
  cloth: boolean;
}

/** A bit of wire, twisted twice where it goes through the hole. */
const WIRE = ['M15 21C4 14 -8 2 -4 -14C0 -30 18 -34 26 -24C33 -14 25 -2 14 2C4 6 -2 12 6 17', 'M2 6C8 3 11 7 7 11C3 14 9 17 13 13'];

export function oldPart(desk: Desk, { part, cloth }: OldPart): { given: Promise<Given | null>; close(): void } {
  const whole = new Paper(desk, { name: 'old', sheet: null, sound: 'card.lay', weight: 0.4 });
  const things = {
    cloth: new Paper(desk, {
      name: 'off', layer: whole.text, turn: -5.5,
      sheet: {
        colour: cloth ? stock('manila') : mix(stock('form'), hex('grey_warm'), 0.25), seed: 88, body: cloth ? 'card' : 'paper', lift: 0.8,
        ...(cloth ? { clipped: { topLeft: 19, bottomLeft: 19 }, holes: [{ x: 15, y: 34, r: 4, ring: hex('rust_light') }], stains: [{ kind: 'thumb' as const, x: 0.88, y: 0.72, size: 1.15 }] }
          : { edges: { right: 'torn' as const, bottom: 'torn' as const }, stains: [{ kind: 'oil' as const, x: 0.7, y: 0.6, size: 2.6 }, { kind: 'oil' as const, x: 0.3, y: 0.3, size: 1.4 }] }),
      },
    }),
    box: new Paper(desk, {
      name: 'from-box', layer: whole.text, turn: 1.7,
      sheet: { colour: stock('cardboard'), seed: 79, body: 'board', edges: { top: 'torn', left: 'torn' }, lift: 1.1, stains: [{ kind: 'oil', x: 0.9, y: 0.75, size: 1.6 }] },
    }),
    gone: new Paper(desk, {
      name: 'none', layer: whole.text, turn: -2.1,
      sheet: { colour: mix(stock('manila'), stock('form'), 0.55), seed: 45, body: 'card', edges: { right: 'torn' }, lift: 0.7 },
    }),
  } satisfies Record<Given, Paper>;

  let settle!: (what: Given | null) => void;
  const given = new Promise<Given | null>((resolve) => { settle = resolve; });
  const end = (what: Given | null) => {
    if (whole.gone) return;
    whole.release();
    for (const [id, paper] of Object.entries(things)) paper.away(id === what && what !== 'gone' ? 'above' : 'below');
    whole.away('here');
    if (what !== null) desk.sound(what === 'gone' ? 'pencil.write' : 'card.slide', things[what].element, 0.4);
    settle(what);
  };

  const off = h('p.pencil', null, h('span', { lang: 'tr' }, cloth ? part : OLD.bare));
  things.cloth.text.append(...(cloth ? [h('small.typed', null, OLD.cloth)] : []), off);
  if (cloth) {
    things.cloth.element.append(drawing(WIRE, 'stroke wire'));
    choosable(desk, things.cloth.text, OLD.give(part), () => end('cloth'), { on: off.firstChild as HTMLElement, seed: 11 });
  }
  const box = h('p.marker', null, h('span', null, OLD.box));
  things.box.text.append(box, h('p.pencil', { lang: 'tr' }, OLD.boxed(part)));
  choosable(desk, things.box.text, OLD.give(OLD.boxed(part)), () => end('box'), { on: box.firstChild as HTMLElement, tool: 'pen', seed: 14, sound: 'marker.mark' });
  const gone = h('p.pencil', null, h('span', null, OLD.gone));
  things.gone.text.append(gone);
  choosable(desk, things.gone.text, OLD.gone, () => end('gone'), { on: gone.firstChild as HTMLElement, seed: 17 });

  whole.element.dataset.across = '';
  whole.lay('below');
  for (const paper of Object.values(things)) paper.set();
  whole.take({ keys: 'list', takesMouse: true, back: () => end(null) });
  return { given, close: () => end(null) };
}
