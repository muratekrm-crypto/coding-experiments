/**
 * Loading: the strip of paper from the Scribbler. The needle writes what it hears, which is an
 * engine that doesn't want to start, coughs, and in the end runs. Where the needle is, is how far
 * everything has come.
 */
import { h, Paper } from '../desk.ts';
import type { Desk } from '../desk.ts';
import { LOADING } from '../../content/ui.ts';
import { clear, hex, ink, stock } from '../look/colours.ts';
import { dice, wander } from '../look/dice.ts';
import { printLine } from '../look/sheet.ts';
import { choosable } from '../papers/marks.ts';
import { Shutter, TITLE_DOWN } from './shutter.ts';

const noise = wander(dice(21), 0.006);

/** What the needle has drawn at `x`, from 0 to 1 along the strip, as -1 to 1. */
export function trace(x: number): number {
  const starter = Math.sin(x * 190) * 0.13 * Math.max(0, 1 - Math.abs(x - 0.2) / 0.19) * (0.7 + 0.3 * Math.sin(x * 48));
  // Three coughs.
  const cough = [0.42, 0.5, 0.555].reduce((sum, at, i) => sum + Math.exp(-(((x - at) / 0.006) ** 2)) * (0.5 + i * 0.22) - Math.exp(-(((x - at - 0.012) / 0.007) ** 2)) * (0.35 + i * 0.16), 0);
  const runs = Math.min(1, Math.max(0, (x - 0.58) / 0.1));
  const beat = (x * 46) % 1;
  const idle = runs * (Math.exp(-(((beat - 0.2) / 0.055) ** 2)) * 0.62 - Math.exp(-(((beat - 0.34) / 0.08) ** 2)) * 0.3 + Math.sin(x * 900) * 0.03);
  return starter + cough + idle + noise(x) * 0.035;
}

export class LoadingScreen {
  readonly element = h('div.screen.loading');
  readonly #desk: Desk;
  readonly #shutter: Shutter;
  readonly #strip: Paper;
  readonly #canvas = document.createElement('canvas');
  readonly #line = h('p.pencil.doing');
  readonly #let: () => void;
  #share = 0;
  #drawn = -1;

  constructor(desk: Desk) {
    this.#desk = desk;
    this.#shutter = new Shutter(desk, { down: TITLE_DOWN, painted: true }).shut();
    desk.screens.append(this.element);
    // The shutter is down and nobody has turned the light on yet.
    this.element.append(this.#shutter.element, h('div.dusk'));
    this.#shutter.draw();
    this.#strip = new Paper(desk, {
      name: 'scribble', layer: this.element, turn: -0.7, sound: 'paper.slide', weight: 0.4,
      sheet: {
        colour: stock('till'), seed: 24, edges: { right: 'torn', left: 'teeth' }, lift: 1.2,
        print(pen, width, height, unit) {
          const line = dice(2);
          pen.strokeStyle = clear(hex('red'), 0.24);
          for (let y = 14; y < height / unit; y += 14) printLine(pen, 0, y * unit, width, y * unit, 0.7 * unit, line);
          for (let x = 8, i = 0; x < width / unit; x += 14, i++) printLine(pen, x * unit, 0, x * unit, height, (i % 5 === 0 ? 1.4 : 0.6) * unit, line);
        },
      },
    });
    this.#canvas.className = 'trace';
    this.#strip.text.append(this.#canvas, this.#line);
    this.#strip.set();
    this.element.setAttribute('role', 'progressbar');
    this.element.setAttribute('aria-valuemin', '0');
    this.element.setAttribute('aria-valuemax', '100');
    this.#let = desk.finger.take({ element: this.element, keys: 'screen', takesMouse: false });
    this.#step(0);
  }

  /** 0 to 1. It never goes back. */
  progress(share: number): void {
    this.#share = Math.max(this.#share, Math.min(1, share));
    this.element.setAttribute('aria-valuenow', String(Math.round(this.#share * 100)));
    this.#step(Math.min(LOADING.steps.length - 1, Math.floor(this.#share * LOADING.steps.length)));
  }

  /** Something didn't arrive. */
  failed(again: () => void): void {
    this.#line.textContent = LOADING.failed;
    const retry = h('p.pencil.again', null, h('span', null, LOADING.again));
    choosable(this.#desk, retry, LOADING.again, again, { on: retry.firstChild as HTMLElement, tool: 'pen', seed: 4 });
    this.#strip.text.append(retry);
    this.#desk.finger.mark(retry, true);
  }

  #step(i: number): void {
    const text = `${LOADING.steps[i]}…`;
    if (this.#line.textContent !== text) this.#line.replaceChildren(text);
  }

  /** The needle follows what has loaded, quickly but never in jumps. */
  frame(dt: number): void {
    const goal = this.#share;
    const next = this.#drawn < 0 ? 0 : this.#desk.motion.calm ? goal : Math.min(goal, this.#drawn + Math.max((goal - this.#drawn) * 7, 0.25) * dt);
    if (next === this.#drawn) return;
    this.#drawn = next;
    const { offsetWidth: width, offsetHeight: height } = this.#strip.element;
    const unit = this.#strip.unit;
    const density = Math.min(2, window.devicePixelRatio || 1);
    this.#canvas.width = width * density;
    // The needle comes from the machine below the strip.
    const reach = 46 * unit;
    this.#canvas.height = (height + reach) * density;
    Object.assign(this.#canvas.style, { width: `${width}px`, height: `${height + reach}px` });
    const pen = this.#canvas.getContext('2d')!;
    pen.scale(density, density);
    const [from, to, middle, tall] = [22 * unit, width - 60 * unit, height * 0.47, height * 0.4];
    pen.strokeStyle = ink('ink');
    pen.lineWidth = 1.7 * unit;
    pen.lineJoin = 'round';
    pen.beginPath();
    const end = from + (to - from) * next;
    for (let x = from; x <= end; x += 0.8) pen.lineTo(x, middle - trace((x - from) / (to - from)) * tall);
    pen.stroke();
    // The needle itself, a steel wire with a drop of ink.
    const y = middle - trace(next) * tall;
    pen.strokeStyle = clear(hex('soot'), 0.3);
    pen.lineWidth = 3 * unit;
    pen.beginPath();
    pen.moveTo(end + 4 * unit, y + 5 * unit);
    pen.quadraticCurveTo(end + 60 * unit, y + 40 * unit, end + 76 * unit, height + 40 * unit);
    pen.stroke();
    pen.strokeStyle = hex('iron');
    pen.lineWidth = 3.2 * unit;
    pen.beginPath();
    pen.moveTo(end, y);
    pen.quadraticCurveTo(end + 54 * unit, y + 30 * unit, end + 66 * unit, height + 30 * unit);
    pen.stroke();
    pen.strokeStyle = hex('chrome');
    pen.lineWidth = 0.9 * unit;
    pen.stroke();
    pen.fillStyle = ink('ink');
    pen.beginPath();
    pen.arc(end, y, 2.6 * unit, 0, Math.PI * 2);
    pen.fill();
  }

  get done(): boolean {
    return this.#drawn >= 1;
  }

  /** Everything is there, and somebody was in the middle of something. */
  up(): void {
    this.#let();
    this.#strip.away('right');
    this.element.querySelector('.dusk')?.remove();
    this.#shutter.up(() => this.element.remove());
  }

  remove(): void {
    this.#let();
    this.#strip.remove();
    this.element.remove();
  }
}

