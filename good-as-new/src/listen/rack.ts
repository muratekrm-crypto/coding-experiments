/** The rack: seven shelves and one more, each full of cassettes that lie there with their spines to the front. */
import type { Both, Lang, MarkId, Shelf, Tape } from '../content/listen.ts';
import { PAGE, SHELVES } from '../content/listen.ts';
import { codeOf } from './causes.ts';
import { OAK, WALNUT, between, board, cutOut, dice, dusty, penFor, seedOf } from './paint.ts';
import type { Pen } from './paint.ts';

export const make = <K extends keyof HTMLElementTagNameMap>(tag: K, into: Element, name = '', text = ''): HTMLElementTagNameMap[K] => {
  const element = document.createElement(tag);
  if (name) element.className = name;
  if (text) element.textContent = text;
  into.append(element);
  return element;
};

/** Paper of the inlays, and the ink that a brand prints on them. Three brands were enough for the whole street. */
const PAPERS = ['#e9dfc6', '#e6cf8e', '#ede0c2', '#dfe0d2', '#e8d3b4'] as const;
const BRANDS = ['#c4412e', '#2e6a8e', '#d8a02a', '#4d7a4f', '#6a4a72', '#b5622b', '#3c4f86', '#5d402b'] as const;
export const MARK_COLOURS: Readonly<Record<MarkId, string>> = { right: '#3f7d58', nearly: '#c98a12', wrong: '#c4412e' };

export function looks(shelf: number, tape: Tape): { paper: string; brand: string } {
  const roll = dice(seedOf(tape.id));
  return { paper: PAPERS[Math.floor(roll() * PAPERS.length)]!, brand: roll() < 0.78 ? BRANDS[shelf % BRANDS.length]! : BRANDS[Math.floor(roll() * BRANDS.length)]! };
}

/** One spine: a case of clear plastic, yellowed, with a slip of paper behind it. */
function spine(pen: Pen, width: number, height: number, tape: Tape, { paper, brand }: { paper: string; brand: string }): void {
  const roll = dice(seedOf(tape.id) + 3);
  pen.fillStyle = '#17120f';
  pen.fillRect(0, 0, width, height);
  pen.fillStyle = '#3b322a';
  pen.fillRect(0, 0, width, 2);
  const slip = cutOut(3, 3, width - 6, height - 5, seedOf(tape.id));
  pen.fillStyle = paper;
  pen.fill(slip);
  pen.save();
  pen.clip(slip);
  const style = Math.floor(roll() * 3);
  pen.fillStyle = brand;
  if (style === 0) pen.fillRect(0, 0, 13, height);
  else if (style === 1) for (const x of [5, 9, 13]) pen.fillRect(x, 0, 2.2, height);
  else {
    pen.fillRect(0, 0, 9, height);
    pen.globalAlpha = 0.55;
    pen.fillRect(11, 0, 2.5, height);
  }
  pen.globalAlpha = 1;
  dusty(pen, 0, 0, width, height, 1);
  // Thumbs have been here.
  const dirt = pen.createRadialGradient(width * between(roll, 0.5, 1), height, 1, width * 0.8, height, width * 0.35);
  dirt.addColorStop(0, `rgba(60,36,14,${between(roll, 0.08, 0.3)})`);
  dirt.addColorStop(1, 'rgba(60,36,14,0)');
  pen.fillStyle = dirt;
  pen.fillRect(0, 0, width, height);
  pen.restore();
  // The plastic over it: one long reflection, and scratches.
  const gloss = pen.createLinearGradient(0, 0, 0, height);
  gloss.addColorStop(0, 'rgba(255,255,255,.26)');
  gloss.addColorStop(0.3, 'rgba(255,255,255,.05)');
  gloss.addColorStop(0.75, 'rgba(0,0,0,0)');
  gloss.addColorStop(1, 'rgba(20,10,0,.26)');
  pen.fillStyle = gloss;
  pen.fillRect(1, 1, width - 2, height - 2);
  pen.strokeStyle = 'rgba(255,255,255,.3)';
  pen.lineWidth = 0.6;
  for (let i = 0; i < 2; i++) {
    const x = roll() * width;
    pen.beginPath();
    pen.moveTo(x, between(roll, 2, height));
    pen.lineTo(x + between(roll, -26, 26), between(roll, 2, height));
    pen.stroke();
  }
}

/** ✓, ~ and ✗ as a felt pen makes them, in a box of 24. */
export const SIGNS: Readonly<Record<MarkId, string>> = {
  right: 'M4 13.5C6.4 15 8 17.4 9.4 20C11.8 13.6 15.4 8.2 20.6 3.8',
  nearly: 'M3 14.6C5.6 8.2 9 8.8 12 12.2C15 15.6 18.2 15.4 21 9.4',
  wrong: 'M4.6 4.4C9.4 9.6 14.4 15 19.8 19.6M19 4.2C14.6 9 9.2 14.8 5 20.4',
};
export function sign(mark: MarkId, into: Element, name = 'sign'): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', `${name} ${mark}`);
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', SIGNS[mark]);
  svg.append(path);
  into.append(svg);
  return svg;
}

interface Slot {
  tape: Tape;
  shelf: number;
  button: HTMLButtonElement;
  name: HTMLElement;
  marks: HTMLElement;
  canvas: HTMLCanvasElement;
}

export class Rack {
  readonly #root: HTMLElement;
  readonly #wood: HTMLCanvasElement;
  readonly #labels: [HTMLElement, Both][] = [];
  readonly #boxes: HTMLElement[] = [];
  readonly #hint: HTMLElement;
  readonly slots = new Map<string, Slot>();

  constructor(into: HTMLElement, { pick, near }: { pick: (tape: Tape) => void; near: (tape: Tape) => void }) {
    this.#root = make('section', into, 'rack');
    this.#wood = make('canvas', this.#root, 'wood');
    (SHELVES as readonly Shelf[]).forEach((shelf, k) => {
      const box = make('div', this.#root, 'shelf');
      box.dataset['shelf'] = shelf.id;
      const holder = make('h2', box);
      this.#labels.push([make('span', holder), shelf.name]);
      const row = make('div', box, 'tapes');
      this.#boxes.push(box);
      for (const tape of shelf.tapes) {
        const button = make('button', row, 'tape');
        button.type = 'button';
        button.dataset['tape'] = codeOf(tape.id);
        const roll = dice(seedOf(tape.id) + 9);
        // Nobody has pushed them all in equally far.
        button.style.setProperty('--off', `${between(roll, -3, 4).toFixed(1)}px`);
        button.style.setProperty('--lean', `${(between(roll, -0.35, 0.35) * (roll() < 0.3 ? 1.6 : 0.6)).toFixed(2)}deg`);
        const canvas = make('canvas', button);
        const name = make('span', button, 'name');
        const marks = make('span', button, 'marks');
        if (tape.doubt) make('span', button, 'asks', '?').setAttribute('aria-hidden', 'true');
        this.slots.set(tape.id, { tape, shelf: k, button, name, marks, canvas });
        press(button, () => pick(tape));
        button.addEventListener('pointerenter', () => near(tape));
      }
    });
    this.#hint = make('div', this.slots.get(SHELVES[0].tapes[0].id)!.button, 'hint');
    new ResizeObserver(() => this.paint()).observe(this.#root);
  }

  say(lang: Lang): void {
    for (const [element, name] of this.#labels) element.textContent = name[lang];
    for (const { tape, name } of this.slots.values()) name.textContent = tape.name[lang];
    this.#hint.textContent = PAGE.start[lang];
    // The labels are as long as their words.
    this.paint();
  }

  /** What has been thought of each of its versions, as stickers at the end of the spine. */
  mark(id: string, marks: readonly (MarkId | 'heard' | null)[]): void {
    const { marks: place, button } = this.slots.get(id)!;
    place.replaceChildren();
    button.classList.toggle('heard', marks.some((mark) => mark !== null));
    for (const mark of marks) if (mark !== null && mark !== 'heard') sign(mark, place);
  }

  /** Which one has been pulled out, and whether it runs. */
  show(id: string, runs: boolean): void {
    for (const [each, { button }] of this.slots) {
      button.classList.toggle('out', each === id);
      button.classList.toggle('runs', each === id && runs);
      button.setAttribute('aria-pressed', String(each === id && runs));
    }
    if (runs) this.#hint.remove();
  }

  /** A long name is written narrower, as anybody would. */
  #fit(): void {
    for (const { name, button } of this.slots.values()) {
      name.style.transform = '';
      const room = button.clientWidth - 30;
      if (name.scrollWidth > room && room > 0) name.style.transform = `scaleX(${Math.max(0.62, room / name.scrollWidth).toFixed(3)})`;
    }
  }

  paint(): void {
    const { offsetWidth: width, offsetHeight: height } = this.#root;
    if (width === 0) return;
    const pen = penFor(this.#wood, width, height);
    pen.fillStyle = '#120c08';
    pen.fillRect(0, 0, width, height);
    const RAIL = 15;
    this.#boxes.forEach((box, k) => {
      const { offsetTop: top, offsetHeight: tall } = box;
      // The back wall, deep in the shade.
      board(pen, 0, top, width, tall, WALNUT, 40 + k);
      pen.fillStyle = 'rgba(8,4,2,.62)';
      pen.fillRect(0, top, width, tall);
      const shade = pen.createLinearGradient(0, top, 0, top + 70);
      shade.addColorStop(0, 'rgba(0,0,0,.75)');
      shade.addColorStop(1, 'rgba(0,0,0,0)');
      pen.fillStyle = shade;
      pen.fillRect(0, top, width, 70);
    });
    for (const [k, box] of this.#boxes.entries()) {
      board(pen, 0, box.offsetTop - 2 + (k % 2), width, 32, OAK, 80 + k);
      // The label holder is nailed on, and the nails have bled a little.
      const holder = box.querySelector('h2')!;
      const [x, y] = [holder.offsetLeft, box.offsetTop + holder.offsetTop];
      pen.save();
      pen.shadowColor = 'rgba(0,0,0,.6)';
      pen.shadowBlur = 5;
      pen.shadowOffsetY = 2;
      pen.fillStyle = '#e2d3ae';
      pen.fill(cutOut(x, y, holder.offsetWidth, holder.offsetHeight, 200 + k, 1.6));
      pen.restore();
      dusty(pen, x + 1, y + 1, holder.offsetWidth - 2, holder.offsetHeight - 2, 0.9);
      for (const nail of [x + 6, x + holder.offsetWidth - 6]) {
        pen.fillStyle = 'rgba(110,50,16,.4)';
        pen.beginPath();
        pen.ellipse(nail, y + holder.offsetHeight / 2 + 2, 3.2, 5, 0, 0, 7);
        pen.fill();
        pen.fillStyle = '#4b4339';
        pen.beginPath();
        pen.arc(nail, y + holder.offsetHeight / 2, 2.2, 0, 7);
        pen.fill();
        pen.fillStyle = '#b9a98a';
        pen.fillRect(nail - 1.2, y + holder.offsetHeight / 2 - 1.4, 1.2, 1);
      }
    }
    board(pen, 0, 0, RAIL, height, OAK, 61);
    board(pen, width - RAIL, 0, RAIL, height, OAK, 62);
    board(pen, 0, height - RAIL, width, RAIL, OAK, 63);
    for (const { tape, shelf, canvas, button } of this.slots.values()) {
      const [w, h] = [button.offsetWidth, button.offsetHeight];
      if (w > 0) spine(penFor(canvas, w, h), w, h, tape, looks(shelf, tape));
    }
    this.#fit();
  }
}

/** On the way down with a mouse, as a hand would. A finger may only be scrolling, and the keyboard clicks without a pointer. */
export function press(button: HTMLElement, act: () => void): void {
  let done = false;
  button.addEventListener('pointerdown', (event) => {
    done = event.button === 0 && event.pointerType === 'mouse';
    if (done) act();
  });
  button.addEventListener('click', () => {
    if (!done) act();
    done = false;
  });
}
