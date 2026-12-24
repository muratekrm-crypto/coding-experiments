/**
 * Pause: the shutter comes half down, with the sign on it that every shop has. Below it the street
 * is still there. If the browser keeps nothing, that is pinned beside the sign until it is over.
 */
import { h, Paper } from '../desk.ts';
import type { Desk } from '../desk.ts';
import { COMPLAINTS, NOTICE, PAUSE } from '../../content/ui.ts';
import { clear, hex, stock } from '../look/colours.ts';
import { dice } from '../look/dice.ts';
import { printLine } from '../look/sheet.ts';
import { drawing } from '../look/strokes.ts';
import { choosable } from '../papers/marks.ts';
import { chalkMenu } from './menu.ts';
import { Shutter } from './shutter.ts';

export interface PauseOptions {
  /** `saves.trouble`: what has to stay in sight. */
  trouble: { text: string } | null;
  goOn(): void;
  drawer(): void;
  settings(): void;
  /** Left out where nobody keeps a diary. */
  complain?: (() => void) | undefined;
  title(): void;
  copyOut(): void;
}

/**
 * The string the sign hangs from: up to a nail, and down through both holes. It is drawn in the
 * sign's own measure, 350 wide, with the upper edge of the cardboard at 90.
 */
function stringUp(): SVGSVGElement {
  const [nail, left, right] = [[176, 9], [38, 107], [308, 109]] as const;
  const way = (x: number, y: number) => `M${nail[0]} ${nail[1]}Q${(nail[0] + x) / 2} ${(nail[1] + y) / 2 + 3} ${x} ${y}`;
  const paths = [way(...left), way(...right)];
  const string = drawing([...paths, ...paths], 'string-up');
  string.setAttribute('viewBox', '0 0 350 130');
  for (const shade of [...string.children].slice(0, 2)) shade.setAttribute('class', 'shade');
  const head = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  for (const [key, value] of [['cx', nail[0]], ['cy', nail[1]], ['r', 5]] as const) head.setAttribute(key, String(value));
  string.append(head);
  return string;
}

export class PauseScreen {
  readonly element = h('div.screen.pause');
  readonly #desk: Desk;
  readonly #shutter: Shutter;
  readonly #sign: Paper;
  readonly #let: () => void;
  readonly #copyOut: () => void;
  #slip: Paper | null = null;
  #tape: Paper | null = null;

  constructor(desk: Desk, { trouble, goOn, drawer, settings, complain, title, copyOut }: PauseOptions) {
    this.#desk = desk;
    this.#copyOut = copyOut;
    this.#shutter = new Shutter(desk, { down: 0.72 });
    this.element.append(h('div.dusk'), this.#shutter.element);
    this.#shutter.on.append(chalkMenu(desk, [
      { text: PAUSE.goOn, about: PAUSE.goOnAbout, do: goOn }, { text: PAUSE.drawer, do: drawer },
      { text: PAUSE.settings, do: settings }, ...(complain === undefined ? [] : [{ text: COMPLAINTS.menu, about: COMPLAINTS.menuAbout, do: complain }]),
      { text: PAUSE.title, about: PAUSE.titleAbout, do: title },
    ]));
    desk.screens.prepend(this.element);
    this.#sign = new Paper(desk, {
      name: 'gone', layer: this.#shutter.on, turn: -2.6,
      sheet: {
        colour: stock('cardboard'), seed: 88, body: 'board', edges: { left: 'torn', bottom: 'torn' }, lift: 1.5,
        holes: [{ x: 38, y: 17, r: 4.4 }, { x: -42, y: 19, r: 4.4 }],
      },
    });
    this.#sign.element.append(stringUp());
    this.#sign.text.append(h('p.marker.big', null, PAUSE.sign[0]), h('p.marker.small', null, PAUSE.sign[1]));
    this.#shutter.draw();
    this.#sign.set();
    this.trouble(trouble);
    this.#shutter.down();
    // It hangs from one nail, so it goes on swinging a little when the shutter stops.
    desk.motion.run(this.#sign, 'swing', 700, (t) => t, (t) => this.#sign.pose(0, 0, Math.sin(t * 13) * 5 * (1 - t) ** 2));
    this.#let = desk.finger.take({ element: this.element, keys: 'screen', takesMouse: true, back: goOn });
    desk.finger.mark(desk.finger.choices([this.element])[0] ?? null, desk.finger.byKey);
  }

  /** Pinned up, or taken down once saving works again. */
  trouble(notice: { text: string } | null): void {
    this.#tape?.remove();
    this.#slip?.remove();
    this.#tape = this.#slip = null;
    // Nobody is told that the game is saved while it isn't.
    const saved = [...this.element.querySelectorAll<HTMLElement>('.menu .about')].at(-1)!;
    saved.classList.toggle('false', notice !== null);
    saved.parentElement!.setAttribute('aria-label', notice === null ? `${PAUSE.title}, ${PAUSE.titleAbout}` : PAUSE.title);
    if (notice === null) return;
    const slip = new Paper(this.#desk, {
      name: 'pinned', layer: this.#shutter.on, turn: 1.7,
      sheet: {
        colour: stock('copy'), seed: 70, edges: { bottom: 'teeth' }, lift: 1,
        print(pen, width, height, unit) {
          pen.strokeStyle = clear(hex('red'), 0.9);
          printLine(pen, 0, height - 13 * unit, width, height - 13 * unit, 2.4 * unit, dice(3));
        },
      },
    });
    const copy = h('p.pencil.answer', null, h('span', null, NOTICE.copy));
    choosable(this.#desk, copy, NOTICE.copy, this.#copyOut, { on: copy.firstChild as HTMLElement, tool: 'pen', seed: 44 });
    slip.text.append(h('p.typed', null, notice.text), copy);
    slip.set();
    this.#slip = slip;
    // Insulating tape, half on the paper and half on the steel, like most things here.
    this.#tape = new Paper(this.#desk, {
      name: 'holds', layer: slip.text, turn: -3.4,
      sheet: {
        colour: hex('bakelite_black'), seed: 71, body: 'board', edges: { left: 'torn', right: 'torn' }, lift: 0.4,
        print(pen, width, height, unit) {
          pen.fillStyle = clear(hex('white'), 0.13);
          pen.fillRect(0, height * 0.3, width, 2 * unit);
        },
      },
    });
    this.#tape.set();
  }

  draw(): void {
    this.#shutter.draw();
  }

  up(done?: () => void): void {
    this.#let();
    this.element.classList.add('answered');
    this.#shutter.up(() => {
      this.remove();
      done?.();
    });
  }

  remove(): void {
    this.#let();
    this.#sign.remove();
    this.#tape?.remove();
    this.#slip?.remove();
    this.#desk.motion.stop(this.#shutter);
    this.element.remove();
  }
}
