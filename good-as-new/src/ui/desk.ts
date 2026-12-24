/**
 * What all papers share: the place they lie on, how large they are, how they are put down and taken
 * away, and the sounds they ask for.
 */
import { Finger } from './finger.ts';
import type { FingerHost, KeyTaker } from './finger.ts';
import { drawSheet, MARGIN } from './look/sheet.ts';
import type { SheetSpec } from './look/sheet.ts';
import { drops, lands, leaves, Motion } from './motion.ts';

/** For whoever makes the sounds. Every one of them comes with something that moves at that moment. */
export const SOUNDS = [
  'paper.lay', 'paper.slide', 'paper.tear', 'paper.crumple', 'page.turn', 'card.lay', 'card.slide', 'string.swing',
  'stamp.down', 'pencil.mark', 'pencil.write', 'marker.mark', 'chalk.draw', 'tape.stick', 'tape.peel',
  'shutter.down', 'shutter.up', 'drawer.open', 'drawer.shut', 'drawer.stuck', 'folder.lift', 'folder.drop', 'coin.drop', 'needle.draw',
] as const;
export type SoundName = (typeof SOUNDS)[number];

export interface PaperSound {
  name: SoundName;
  /** Where on the screen, from -1 on the left to 1 on the right. */
  pan: number;
  /** How large or heavy it is, 0 to 1. */
  weight: number;
}

export interface DeskOptions extends Omit<FingerHost, 'root'> {
  root: HTMLElement;
  sound(sound: PaperSound): void;
}

/** From where something comes, in units. */
const FROM = { below: [0, 90], above: [0, -90], left: [-110, 0], right: [110, 0], here: [0, 0] } as const;
export type From = keyof typeof FROM;

export class Desk {
  readonly root: HTMLElement;
  /** Small papers over the running game, screens in front of them, the cursor in front of all. */
  readonly play: HTMLElement;
  readonly screens: HTMLElement;
  readonly front: HTMLElement;
  readonly motion = new Motion();
  readonly finger: Finger;
  readonly #sound: (sound: PaperSound) => void;
  readonly #papers = new Set<Paper>();
  #size = 1;
  #seen = '';

  constructor(options: DeskOptions) {
    this.root = options.root;
    this.root.classList.add('gan-ui');
    const layer = (name: string) => {
      const element = document.createElement('div');
      element.className = `layer ${name}`;
      this.root.append(element);
      return element;
    };
    [this.play, this.screens, this.front] = [layer('play'), layer('screens'), layer('front')];
    this.finger = new Finger(options);
    this.#sound = options.sound;
    this.fit();
  }

  /** A unit is a pixel at 1280 by 720. `size` is what the player has chosen for papers in the game. */
  fit(size = this.#size, anyway = false): void {
    this.#size = size;
    const seen = `${window.innerWidth} ${window.innerHeight} ${window.devicePixelRatio} ${size}`;
    if (seen === this.#seen && !anyway) return;
    this.#seen = seen;
    const unit = this.unitOf(this.screens);
    this.screens.style.setProperty('--u', `${unit}px`);
    this.front.style.setProperty('--u', `${unit}px`);
    this.play.style.setProperty('--u', `${this.unitOf(this.play)}px`);
    // The same as a bare number, for drawings that were made in units.
    this.play.style.setProperty('--n', String(this.unitOf(this.play)));
    for (const paper of this.#papers) paper.draw();
  }

  unitOf(layer: HTMLElement): number {
    const base = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
    // Large papers still have to fit beside each other.
    return layer === this.play ? base * this.#size : base;
  }

  sound(name: SoundName, at: HTMLElement | null = null, weight = 0.5): void {
    const box = at?.getBoundingClientRect();
    const pan = box === undefined ? 0 : ((box.left + box.width / 2) / Math.max(1, window.innerWidth)) * 2 - 1;
    this.#sound({ name, pan: Math.min(1, Math.max(-1, pan)), weight });
  }

  add(paper: Paper): void {
    this.#papers.add(paper);
  }

  drop(paper: Paper): void {
    this.#papers.delete(paper);
    this.motion.stop(paper);
  }

  frame(dt: number): void {
    this.fit();
    this.motion.frame(dt);
    this.finger.frame(dt);
  }

  dispose(): void {
    this.finger.dispose();
    this.root.replaceChildren();
  }
}

export interface PaperOptions {
  layer?: HTMLElement;
  name: string;
  /** Degrees. Nobody puts paper down straight. */
  turn?: number;
  sheet: SheetSpec | null;
  sound?: SoundName;
  weight?: number;
}

/** One piece of paper: `element` is placed by the style sheet, `text` carries what stands on it. */
export class Paper {
  readonly element: HTMLElement;
  readonly text: HTMLElement;
  sheet: SheetSpec | null;
  turn: number;
  readonly #desk: Desk;
  readonly #canvas: HTMLCanvasElement | null;
  readonly #options: PaperOptions;
  readonly #layer: HTMLElement;
  #let: (() => void) | null = null;
  #fits = 1;
  gone = false;

  constructor(desk: Desk, options: PaperOptions) {
    this.#desk = desk;
    this.#options = options;
    this.#layer = options.layer ?? desk.play;
    this.sheet = options.sheet;
    this.turn = options.turn ?? 0;
    this.element = document.createElement('div');
    this.element.className = `paper ${options.name}`;
    this.text = document.createElement('div');
    this.text.className = 'on';
    this.#canvas = options.sheet === null ? null : document.createElement('canvas');
    if (this.#canvas !== null) this.element.append(this.#canvas);
    this.element.append(this.text);
    this.pose(0, 0);
  }

  get unit(): number {
    return this.#desk.unitOf(this.#layer);
  }

  pose(x: number, y: number, turn = 0, scale = 1): void {
    this.element.style.transform = `translate(${x}px, ${y}px) rotate(${this.turn + turn}deg) scale(${scale * this.#fits})`;
  }

  /** After the text has changed, so that the paper is as large as it. */
  draw(): void {
    // Large papers with long texts in a low window: smaller is better than cut off.
    const { offsetTop: top, offsetHeight: tall } = this.element;
    const edge = 10 * this.unit;
    // It shrinks towards the side it hangs or lies on, and the space there stays.
    const under = window.innerHeight - top - tall;
    const room = tall + Math.min(0, top - edge, under - edge, top + under - 2 * edge);
    const fits = this.element.parentElement === this.#layer && this.#layer.classList.contains('layer') ? Math.min(1, room / Math.max(1, tall)) : 1;
    if (fits !== this.#fits) {
      this.#fits = fits;
      this.pose(0, 0);
    }
    if (this.#canvas !== null && this.sheet !== null && !this.gone) drawSheet(this.#canvas, this.element, this.unit, this.sheet);
  }

  /** Is simply there, as a part of something else that is put down. */
  set(): this {
    this.#layer.append(this.element);
    this.#desk.add(this);
    this.draw();
    return this;
  }

  /** Puts it down. It can be read and used from the first frame. */
  lay(from: From = 'below', done?: () => void): this {
    this.#layer.append(this.element);
    this.#desk.add(this);
    this.draw();
    const [x, y] = FROM[from];
    const u = this.unit;
    this.#desk.motion.run(this, 'pose', 150, from === 'here' ? drops : lands, (t) => {
      const far = 1 - t;
      if (from === 'here') this.pose(0, 0, far * 2.5, 1 + far * 0.13);
      else this.pose(x * u * far, y * u * far, far * (x > 0 || y > 0 ? 5 : -5));
      this.element.style.opacity = String(Math.min(1, 0.25 + t));
    }, done);
    this.#desk.sound(this.#options.sound ?? 'paper.lay', this.element, this.#options.weight ?? 0.4);
    return this;
  }

  /** Lets it take keys and clicks until it is taken away. */
  take(taker: Omit<KeyTaker, 'element'>): this {
    this.#let?.();
    this.#let = this.#desk.finger.take({ ...taker, element: this.element });
    return this;
  }

  release(): void {
    this.#let?.();
    this.#let = null;
    this.element.classList.add('answered');
  }

  /** Takes it away. From the first moment on it is in nobody's way. */
  away(to: From = 'below', done?: () => void): void {
    if (this.gone) return;
    this.release();
    this.gone = true;
    const [x, y] = FROM[to];
    const u = this.unit;
    this.#desk.motion.run(this, 'pose', 120, leaves, (t) => {
      this.pose(x * u * t * 1.3, y * u * t * 1.3, t * 5, to === 'here' ? 1 - 0.05 * t : 1);
      this.element.style.opacity = String(1 - t * t);
    }, () => {
      this.remove();
      done?.();
    });
  }

  remove(): void {
    this.release();
    this.gone = true;
    this.element.remove();
    this.#desk.drop(this);
  }
}

export { MARGIN };

/** Builds a piece of page: `h('p.note', { rule: 'bottom' }, 'text', child)`. */
export function h(name: string, about: Record<string, string> | null = null, ...children: (Node | string | null)[]): HTMLElement {
  const [tag, ...classes] = name.split('.');
  const element = document.createElement(tag || 'div');
  if (classes.length > 0) element.className = classes.join(' ');
  for (const [key, value] of Object.entries(about ?? {})) {
    if (key === 'style') element.style.cssText = value;
    else if (key.startsWith('aria') || key === 'role' || key === 'lang') element.setAttribute(key, value);
    else element.dataset[key] = value;
  }
  element.append(...children.filter((child) => child !== null));
  return element;
}

/** Turkish names have an İ, English words don't. */
export const caps = (name: string): string => name.toLocaleUpperCase('tr');
