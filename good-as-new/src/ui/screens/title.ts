/** The title: painted on the inside of the shutter, with what you can do chalked underneath. */
import { h } from '../desk.ts';
import type { Desk } from '../desk.ts';
import { DRAWER, TITLE } from '../../content/ui.ts';
import { chalkMenu } from './menu.ts';
import type { Choice } from './menu.ts';
import { Shutter } from './shutter.ts';

export interface TitleOptions {
  /** The game to go on with, as "Day 3, 14:10". Null if there is none. */
  last: string | null;
  /** The folder is there but nobody can look into it at the moment. */
  stuck?: boolean;
  goOn(): void;
  begin(): void;
  drawer(): void;
  settings(): void;
}

export class TitleScreen {
  readonly element = h('div.screen.title');
  readonly #desk: Desk;
  readonly #shutter: Shutter;
  #let: () => void;
  #gap = h('div.gap');

  constructor(desk: Desk, { last, stuck = false, goOn, begin, drawer, settings }: TitleOptions) {
    this.#desk = desk;
    this.#shutter = new Shutter(desk, { down: 0.965, painted: true });
    this.element.setAttribute('aria-label', TITLE.name.join(' '));
    this.element.append(this.#gap, this.#shutter.element);
    const choices: Choice[] = [
      ...(last === null && !stuck ? [] : [{ text: TITLE.goOn, about: last ?? DRAWER.unknown, do: goOn }]),
      { text: TITLE.begin, do: begin }, { text: TITLE.drawer, do: drawer }, { text: TITLE.settings, do: settings },
    ];
    this.#shutter.on.append(chalkMenu(desk, choices));
    desk.screens.prepend(this.element);
    this.#shutter.draw();
    this.#let = desk.finger.take({ element: this.element, keys: 'screen', takesMouse: true });
    desk.finger.mark(desk.finger.choices([this.element])[0] ?? null, desk.finger.byKey);
  }

  draw(anyway = false): void {
    this.#shutter.draw(anyway);
  }

  /** The shutter goes up, and there is the shop. */
  up(done?: () => void): void {
    this.#let();
    this.#gap.remove();
    this.#shutter.up(() => {
      this.element.remove();
      done?.();
    });
  }

  /** Something else takes its place at once. */
  remove(): void {
    this.#let();
    this.#desk.motion.stop(this.#shutter);
    this.element.remove();
  }
}
