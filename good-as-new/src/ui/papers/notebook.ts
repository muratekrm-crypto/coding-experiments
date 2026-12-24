/**
 * The notebook: squared paper, sewn in the middle, with labels at the edge that somebody has cut
 * from a cigarette carton. This is only the book; what stands on the pages is brought along.
 */
import { h, Paper } from '../desk.ts';
import type { Desk } from '../desk.ts';
import { BOOK } from '../../content/ui.ts';
import { clear, hex, mix, stock, TAPES } from '../look/colours.ts';
import { dice } from '../look/dice.ts';
import { drawSheet, printLine } from '../look/sheet.ts';
import type { SheetSpec } from '../look/sheet.ts';
import { steady } from '../motion.ts';
import { choosable } from './marks.ts';

export interface Page {
  /** Fills the page. It is asked for again every time the page is opened. */
  write(page: HTMLElement): void;
}

export interface Section {
  name: string;
  pages: readonly Page[];
}

export interface BookOptions {
  sections: readonly Section[];
  /** Where it was open last. */
  open?: number;
  /** Heard with the number of the left page whenever one is turned. */
  turned?(page: number): void;
  closed?(): void;
}

function squares(right: boolean): SheetSpec['print'] {
  return (pen, width, height, unit) => {
    const line = dice(right ? 71 : 72);
    pen.strokeStyle = clear(hex('sanayi_blue'), 0.21);
    for (let y = 22; y < height / unit - 8; y += 15.5) printLine(pen, 0, y * unit, width, y * unit, 0.7 * unit, line);
    for (let x = 12; x < width / unit; x += 15.5) printLine(pen, x * unit, 0, x * unit, height, 0.7 * unit, line);
    pen.strokeStyle = clear(hex('red'), 0.4);
    const margin = right ? 46 * unit : width - 46 * unit;
    printLine(pen, margin, 0, margin, height, 1.1 * unit, line);
    // Paper goes down into the seam and takes the light with it.
    const seam = pen.createLinearGradient(right ? 0 : width, 0, right ? 70 * unit : width - 70 * unit, 0);
    seam.addColorStop(0, clear(hex('walnut'), 0.42));
    seam.addColorStop(0.3, clear(hex('walnut'), 0.13));
    seam.addColorStop(1, clear(hex('walnut'), 0));
    pen.fillStyle = seam;
    pen.fillRect(0, 0, width, height);
  };
}

const leafOf = (right: boolean): SheetSpec => ({
  colour: stock('exercise'), seed: right ? 51 : 52, lift: 0.5, print: squares(right),
  stains: right ? [{ kind: 'tea', x: 0.79, y: 0.87, size: 1.25 }] : [{ kind: 'thumb', x: 0.045, y: 0.7 }],
});

export class Notebook {
  readonly #desk: Desk;
  #cover: Paper | null = null;
  #sides: Paper[] = [];
  #pages: Page[] = [];
  #at = 0;
  #options: BookOptions | null = null;
  #tabs: { element: HTMLElement; from: number; to: number }[] = [];
  #arrows: HTMLElement[] = [];

  constructor(desk: Desk) {
    this.#desk = desk;
  }

  get isOpen(): boolean {
    return this.#cover !== null;
  }

  show(options: BookOptions): void {
    this.close();
    const desk = this.#desk;
    this.#options = options;
    this.#pages = options.sections.flatMap(({ pages }) => (pages.length % 2 === 0 ? pages : [...pages, { write: () => {} }]));
    const cover = new Paper(desk, {
      name: 'notebook', layer: desk.screens, turn: -0.5, sound: 'card.lay', weight: 0.6,
      sheet: { colour: mix(hex('navy'), hex('sanayi_blue'), 0.35), seed: 50, body: 'card', lift: 1.7 },
    });
    this.#cover = cover;
    cover.lay('below');
    this.#sides = [false, true].map((right) => new Paper(desk, { name: `page ${right ? 'right' : 'left'}`, layer: cover.text, sheet: leafOf(right) }).set());

    let from = 0;
    this.#tabs = options.sections.map(({ name, pages }, i) => {
      const tab = h('div.tab', { style: `--tape:${hex(TAPES[i % TAPES.length]!)}; --i:${i}` }, h('span', null, name));
      const start = from;
      from += pages.length + (pages.length % 2);
      choosable(desk, tab, name, () => this.turn(start), { on: tab.firstChild as HTMLElement, tool: 'chalk', seed: i + 7 });
      cover.text.append(tab);
      return { element: tab, from: start, to: from };
    });
    this.#arrows = ([['previous', -2], ['next', 2]] as const).map(([name, by]) => {
      const corner = h(`div.corner.${name}`, null, h('span.pencil', null, BOOK[name]));
      choosable(desk, corner, BOOK[name], () => this.turn(this.#at + by), { on: corner.firstChild as HTMLElement, seed: by + 5 });
      this.#sides[by > 0 ? 1 : 0]!.element.append(corner);
      return corner;
    });
    const shut = h('p.pencil.shut', null, h('span', null, BOOK.shut));
    choosable(desk, shut, BOOK.shut, () => this.close(), { on: shut.firstChild as HTMLElement, seed: 77 });
    this.#sides[0]!.element.append(shut);
    this.#at = Math.min(this.#pages.length - 2, Math.max(0, (options.open ?? 0) & ~1));
    this.#fill();
    cover.take({
      keys: 'screen', takesMouse: true, back: () => this.close(),
      key: (event) => {
        if (event.code === 'PageDown') this.turn(this.#at + 2);
        else if (event.code === 'PageUp') this.turn(this.#at - 2);
        else return false;
        return true;
      },
    });
    desk.finger.mark(this.#arrows.find((corner) => !corner.hasAttribute('aria-disabled')) ?? shut, desk.finger.byKey);
  }

  #fill(sides: readonly (0 | 1)[] = [0, 1]): void {
    for (const side of sides) {
      const { text } = this.#sides[side]!;
      text.replaceChildren();
      this.#pages[this.#at + side]?.write(text);
      if (text.childElementCount === 0 && side === 0) text.append(h('p.pencil.nothing', null, BOOK.empty));
      text.append(h('small.typed.folio', null, String(this.#at + side + 1)));
    }
    this.#arrows[0]!.toggleAttribute('aria-disabled', this.#at <= 0);
    this.#arrows[1]!.toggleAttribute('aria-disabled', this.#at + 2 >= this.#pages.length);
    for (const { element, from, to } of this.#tabs) element.classList.toggle('open', this.#at >= from && this.#at < to);
  }

  /** Opens the book at a page, with one leaf going over, whatever lies between. */
  turn(to: number): void {
    const next = to & ~1;
    if (this.#cover === null || next === this.#at || next < 0 || next >= this.#pages.length) return;
    const on = next > this.#at;
    const desk = this.#desk;
    this.#at = next;
    const marked = desk.finger.marked;
    // The leaf that goes over is blank on both sides: at this speed nobody reads it.
    const leaf = h(`div.flying.${on ? 'on-right' : 'on-left'}`);
    const canvas = document.createElement('canvas');
    const [left, right] = this.#sides as [Paper, Paper];
    const host = on ? right.element : left.element;
    leaf.append(canvas);
    this.#cover.text.append(leaf);
    drawSheet(canvas, host, this.#cover.unit, { ...leafOf(on), stains: [], lift: 0.4 });
    this.#fill();
    if (marked !== null && marked.hasAttribute('aria-disabled')) desk.finger.mark(this.#arrows.find((corner) => !corner.hasAttribute('aria-disabled')) ?? null);
    desk.sound('page.turn', leaf, 0.5);
    desk.motion.run(leaf, 'turn', 180, steady, (t) => {
      // First half: the old side lifts and gets narrow. Second half: it comes down on the other side.
      const wide = Math.cos(t * Math.PI);
      leaf.style.transform = `scaleX(${wide}) skewY(${(on ? -1 : 1) * Math.sin(t * Math.PI) * 5}deg)`;
      leaf.style.filter = `brightness(${1 - Math.sin(t * Math.PI) * 0.22})`;
    }, () => leaf.remove());
    this.#options?.turned?.(next);
  }

  close(): void {
    const cover = this.#cover;
    if (cover === null) return;
    this.#cover = null;
    cover.away('below');
    this.#options?.closed?.();
  }
}
