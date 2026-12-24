/** Words in chalk on the shutter, one per slat or two, to choose from. */
import { h } from '../desk.ts';
import type { Desk } from '../desk.ts';
import { choosable } from '../papers/marks.ts';

export interface Choice {
  text: string;
  /** Smaller, behind it. */
  about?: string;
  do(): void;
}

export function chalkMenu(desk: Desk, choices: readonly Choice[]): HTMLElement {
  const menu = h('div.menu');
  choices.forEach(({ text, about, do: work }, i) => {
    const word = h('span.word', null, text);
    const line = h('p', { style: `--lean:${[-0.7, 0.5, -0.3, 0.8][i % 4]}deg; --in:${[0, 5, 1, 4][i % 4]}` }, word, about === undefined ? null : h('span.about', null, about));
    choosable(desk, line, about === undefined ? text : `${text}, ${about}`, work, { on: word, tool: 'chalk', seed: i * 5 + 2, sound: 'chalk.draw' });
    menu.append(line);
  });
  return menu;
}
