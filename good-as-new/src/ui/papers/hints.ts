/**
 * Sabri can't hear, so there is a slate and a piece of chalk in this shop. When somebody hesitates,
 * a hand or a key is drawn on it: one drawing, two words, once. Whoever does it by themselves in the
 * meantime never sees it.
 */
import { h, Paper } from '../desk.ts';
import type { Desk } from '../desk.ts';
import { HINTS, KEYS } from '../../content/ui.ts';
import type { HintName } from '../../content/ui.ts';
import { clear, hex, stock } from '../look/colours.ts';
import { between, dice } from '../look/dice.ts';
import { byHand, drawing, drawn, SVG } from '../look/strokes.ts';
import type { Point } from '../look/strokes.ts';
import { steady } from '../motion.ts';

export type Gesture = 'press' | 'pull' | 'sweep' | 'move' | 'roll';

export interface Hint {
  name: HintName;
  /** The keys that do it now, as in `Bindings.keys`. The first two are drawn. */
  keys: readonly string[];
  gesture?: Gesture;
}

export interface HintMemory {
  load(): unknown;
  save(names: readonly string[]): void;
}

const roll = () => dice(6);

/** A mouse from above, with one part of it filled in. */
function mouseDrawing(part: string): string[] {
  const r = roll();
  const paths = [
    byHand([[36, 4], [16, 8], [7, 28], [6, 62], [14, 88], [36, 96], [58, 88], [66, 62], [65, 28], [56, 8], [36, 4], [30, 5]], r, 1.6),
    byHand([[7, 42], [36, 46], [65, 41]], r, 1.2),
    byHand([[36, 6], [36, 26], [36, 45]], r, 1),
  ];
  const fill = (from: number, to: number) => {
    for (let y = 14; y < 42; y += 6) paths.push(byHand([[from, y + 3], [(from + to) / 2, y], [to, y - 3]], r, 1));
  };
  if (part === 'Mouse0') fill(13, 32);
  if (part === 'Mouse2') fill(40, 60);
  if (part === 'Mouse1' || part.startsWith('Wheel')) paths.push(byHand([[31, 16], [36, 13], [41, 17], [41, 31], [36, 35], [31, 31], [31, 15]], r, 0.8), byHand([[34, 21], [38, 20]], r, 0.5), byHand([[34, 27], [38, 26]], r, 0.5));
  return paths;
}

function arrow(from: Point, to: Point, bend = 0): string[] {
  const r = roll();
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const length = Math.hypot(dx, dy);
  const [ux, uy] = [dx / length, dy / length];
  const middle: Point = [(from[0] + to[0]) / 2 - uy * bend, (from[1] + to[1]) / 2 + ux * bend];
  const side = (s: number): Point => [to[0] - ux * 13 + uy * 9 * s, to[1] - uy * 13 - ux * 9 * s];
  return [byHand([from, middle, to], r, 1), byHand([side(1), to, side(-1)], r, 0.6)];
}

/** A fist round a rod, seen from the front: four fingers, the thumb across them, and the wrist. */
const HAND: readonly (readonly Point[])[] = [
  [[0, 40], [10, 39], [19, 40]], [[0, 53], [10, 52], [19, 53]],
  [[85, 39], [93, 40], [100, 39]], [[85, 52], [93, 53], [100, 52]],
  ...[0, 1, 2, 3].map((i): Point[] => {
    const x = 20 + i * 16;
    const top = [30, 26, 27, 32][i]!;
    return [[x + 1, 60], [x, 44], [x + 1, top + 6], [x + 8, top], [x + 15, top + 6], [x + 16, 44], [x + 15, 58], [x + 9, 64], [x + 2, 61]];
  }),
  [[22, 63], [14, 70], [18, 80], [34, 81], [50, 77], [58, 70], [52, 65], [40, 69]],
  [[22, 81], [29, 90], [29, 99]], [[82, 62], [80, 78], [74, 88], [74, 99]],
];

function handDrawing(): string[] {
  const r = roll();
  return HAND.map((points) => byHand(points, r, 0.8));
}

export function keyDrawing(): string[] {
  const r = roll();
  return [
    byHand([[4, 8], [30, 4], [58, 6], [63, 12], [62, 40], [60, 58], [54, 62], [28, 63], [7, 61], [3, 54], [4, 30], [5, 6]], r, 1),
    byHand([[6, 62], [9, 74], [30, 77], [55, 75], [61, 62]], r, 0.8),
  ];
}

const placed = (svg: SVGSVGElement, width: number, height: number) => {
  svg.setAttribute('viewBox', `-4 -4 ${width + 8} ${height + 8}`);
  svg.style.cssText = `width:calc(${width + 8} * var(--u));height:calc(${height + 8} * var(--u));position:relative`;
  return svg;
};

export class Hints {
  on = true;
  readonly #desk: Desk;
  readonly #label: (binding: string) => string | null;
  readonly #memory: HintMemory | null;
  readonly #known: Set<string>;
  #waiting: { hint: Hint; left: number } | null = null;
  #slate: { name: HintName; paper: Paper; left: number } | null = null;

  constructor(desk: Desk, label: (binding: string) => string | null, memory: HintMemory | null = null) {
    this.#desk = desk;
    this.#label = label;
    this.#memory = memory;
    const kept = memory?.load();
    this.#known = new Set(Array.isArray(kept) ? kept.filter((name): name is string => typeof name === 'string') : []);
  }

  get shown(): HintName | null {
    return this.#slate?.name ?? null;
  }

  /** Something could be done now. If nobody does it for so long, it is drawn. */
  wait(hint: Hint, seconds = 6): void {
    if (!this.on || this.#known.has(hint.name) || this.#slate !== null || this.#waiting?.hint.name === hint.name) return;
    this.#waiting = { hint, left: seconds };
  }

  /** The chance has gone: nobody stands there any more. */
  never(name: HintName): void {
    if (this.#waiting?.hint.name === name) this.#waiting = null;
    if (this.#slate?.name === name) this.#wipe();
  }

  /** It has been done. It will never be explained again. */
  did(name: HintName): void {
    if (!this.#known.has(name)) {
      this.#known.add(name);
      this.#memory?.save([...this.#known]);
    }
    this.never(name);
  }

  frame(dt: number): void {
    if (this.#waiting !== null) {
      this.#waiting.left -= dt;
      if (this.#waiting.left <= 0) {
        const { hint } = this.#waiting;
        this.#waiting = null;
        this.show(hint);
      }
    }
    if (this.#slate !== null) {
      this.#slate.left -= dt;
      if (this.#slate.left <= 0) this.#wipe();
    }
  }

  #wipe(): void {
    this.#slate?.paper.away('left');
    this.#slate = null;
  }

  show({ name, keys, gesture = 'press' }: Hint): void {
    this.#wipe();
    const desk = this.#desk;
    const paper = new Paper(desk, {
      name: 'slate', turn: -2.2, sound: 'card.lay', weight: 0.5,
      sheet: {
        colour: stock('slate'), seed: 4, body: 'card', holes: [{ x: 16, y: 13, r: 3 }],
        print(pen, width, height, unit) {
          // A wooden frame, and what was wiped off it yesterday.
          const r = dice(8);
          const frame = 11 * unit;
          for (let i = 0; i < 30; i++) {
            pen.fillStyle = clear(hex('chalk'), between(r, 0.012, 0.045));
            pen.beginPath();
            pen.ellipse(r() * width, r() * height, between(r, 20, 90) * unit, between(r, 6, 22) * unit, -0.4, 0, Math.PI * 2);
            pen.fill();
          }
          for (const [x, y, w, tall] of [[0, 0, width, frame], [0, height - frame, width, frame], [0, 0, frame, height], [width - frame, 0, frame, height]] as const) {
            pen.fillStyle = hex('pine');
            pen.fillRect(x, y, w, tall);
            pen.strokeStyle = clear(hex('walnut'), 0.35);
            pen.lineWidth = 0.8 * unit;
            for (let i = 1; i < 4; i++) {
              pen.beginPath();
              if (w > tall) { pen.moveTo(x, y + (i / 4) * tall); pen.lineTo(x + w, y + (i / 4) * tall + between(r, -2, 2) * unit); }
              else { pen.moveTo(x + (i / 4) * w, y); pen.lineTo(x + (i / 4) * w + between(r, -2, 2) * unit, y + tall); }
              pen.stroke();
            }
          }
          pen.strokeStyle = clear(hex('soot'), 0.75);
          pen.lineWidth = 1.6 * unit;
          pen.strokeRect(frame, frame, width - frame * 2, height - frame * 2);
        },
      },
    });
    const picture = h('div.picture');
    const parts: SVGSVGElement[] = [];
    const add = (svg: SVGSVGElement) => {
      parts.push(svg);
      picture.append(svg);
    };
    for (const key of keys.slice(0, 2)) {
      if (/^(?:Mouse|Wheel)/.test(key)) add(placed(drawing(mouseDrawing(key), 'stroke chalk'), 72, 100));
      else {
        const cap = placed(drawing(keyDrawing(), 'stroke chalk'), 67, 80);
        const text = document.createElementNS(SVG, 'text');
        const label = this.#label(key) ?? KEYS[key] ?? key;
        text.setAttribute('x', '33');
        text.setAttribute('y', label.length > 2 ? '43' : '48');
        text.setAttribute('font-size', String(label.length > 4 ? 17 : label.length > 1 ? 23 : 38));
        text.textContent = label;
        cap.append(text);
        add(cap);
      }
    }
    if (gesture === 'pull' || gesture === 'sweep') {
      add(placed(drawing(handDrawing(), 'stroke chalk'), 100, 100));
      add(placed(drawing(gesture === 'pull' ? arrow([14, 14], [12, 92], 8) : [...arrow([4, 60], [62, 52], -16)], 'stroke chalk'), gesture === 'pull' ? 30 : 70, 100));
    } else if (gesture === 'move') add(placed(drawing([...arrow([34, 50], [2, 50]), ...arrow([44, 50], [76, 50])], 'stroke chalk'), 80, 100));
    else if (gesture === 'roll') add(placed(drawing([...arrow([12, 46], [12, 4]), ...arrow([12, 56], [12, 98])], 'stroke chalk'), 26, 100));
    paper.text.append(picture, h('p.chalk', null, HINTS[name]));
    paper.lay('left');
    desk.sound('chalk.draw', paper.element, 0.4);
    const strokes = parts.filter((svg) => svg.querySelector('path') !== null);
    desk.motion.run(paper.text, 'draw', 200, steady, (t) => strokes.forEach((svg, i) => {
      // Letters aren't strokes; they are simply there.
      const text = svg.querySelector('text');
      text?.remove();
      drawn(svg, Math.min(1, Math.max(0, t * strokes.length - i)));
      if (text !== null) svg.append(text);
    }));
    this.#known.add(name);
    this.#memory?.save([...this.#known]);
    this.#slate = { name, paper, left: 9 };
  }
}
