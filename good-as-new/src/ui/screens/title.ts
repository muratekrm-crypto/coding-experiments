/** The title: painted on the inside of the shutter, with what you can do chalked underneath. */
import { h } from '../desk.ts';
import type { Desk } from '../desk.ts';
import { DRAWER, TITLE } from '../../content/ui.ts';
import { chalkMenu } from './menu.ts';
import type { Choice } from './menu.ts';
import { Shutter, TITLE_DOWN } from './shutter.ts';

export interface TitleOptions {
  /** The game to go on with, as "Day 3, 14:10". Null if there is none. */
  last: string | null;
  /** The folder is there but nobody can look into it at the moment. */
  stuck?: boolean;
  goOn(): void;
  begin(): void;
  drawer(): void;
  settings(): void;
  /** Something beside the game, at the end of the line. */
  more?: Choice | null;
  /** Up from the floor, because the shop has only just been opened. */
  opening?: boolean;
}

export class TitleScreen {
  readonly element = h('div.screen.title');
  readonly #desk: Desk;
  readonly #shutter: Shutter;
  #let: () => void;

  constructor(desk: Desk, { last, stuck = false, goOn, begin, drawer, settings, more = null, opening = false }: TitleOptions) {
    this.#desk = desk;
    this.#shutter = new Shutter(desk, { down: TITLE_DOWN, painted: true });
    this.element.setAttribute('aria-label', TITLE.name.join(' '));
    const dusk = h('div.dusk');
    this.element.append(this.#shutter.element);
    const choices: Choice[] = [
      ...(last === null && !stuck ? [] : [{ text: TITLE.goOn, about: last ?? DRAWER.unknown, do: goOn }]),
      { text: TITLE.begin, do: begin }, { text: TITLE.drawer, do: drawer }, { text: TITLE.settings, do: settings },
      ...(more === null ? [] : [more]),
    ];
    const menu = chalkMenu(desk, choices);
    this.#shutter.on.append(menu);
    desk.screens.prepend(this.element);
    if (opening) {
      this.element.append(dusk);
      this.#shutter.raise((t) => {
        dusk.style.opacity = String(0.3 * (1 - t));
        // Whoever clicks a word means the word, so there is none as long as it could still move away from under the mouse,
        // and as soon as one can be seen it can be clicked.
        menu.style.opacity = String(Math.max(0, (t - 0.97) / 0.03));
        menu.style.pointerEvents = t < 0.97 ? 'none' : '';
        if (t === 1) dusk.remove();
      });
    } else this.#shutter.draw();
    this.#let = desk.finger.take({ element: this.element, keys: 'screen', takesMouse: true });
    desk.finger.mark(desk.finger.choices([this.element])[0] ?? null, desk.finger.byKey);
  }

  draw(anyway = false): void {
    this.#shutter.draw(anyway);
  }

  /** Down to the floor with it, so that something can change behind it. */
  shut(): Promise<void> {
    this.element.style.pointerEvents = 'none';
    return new Promise((done) => this.#shutter.fall(done));
  }

  /** The shutter goes up, and there is the shop. */
  up(done?: () => void): void {
    this.#let();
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
