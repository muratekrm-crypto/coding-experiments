/** The surface the player's mouth is played on: a map of what is where, a trail, and a mouth instead of a pointer. */
import type { Look } from '../audio/dsp/mouth-face.ts';
import type { MouthShape } from '../audio/voice.ts';
import { drawLips } from './voices-heads.ts';

interface Place {
  /** 0 to 1 from the left, and from the bottom. */
  x: number;
  y: number;
  says: string;
  shape: MouthShape;
  open: number;
  round: number;
}

const MAP: readonly Place[] = [
  { x: 0.035, y: 0.74, says: 'tısss', shape: 'teeth', open: 0.2, round: -0.4 },
  { x: 0.035, y: 0.2, says: 'mmm', shape: 'pressed', open: 0, round: 0 },
  { x: 0.29, y: 0.86, says: 'cıyyk', shape: 'ciyk', open: 0.4, round: -0.8 },
  { x: 0.24, y: 0.2, says: 'vuuu', shape: 'small', open: 0.2, round: 0.9 },
  { x: 0.52, y: 0.55, says: 'ııı', shape: 'open', open: 0.5, round: -0.1 },
  { x: 0.74, y: 0.17, says: 'ooo', shape: 'round', open: 0.55, round: 0.6 },
  { x: 0.92, y: 0.5, says: 'aaa', shape: 'wide', open: 1, round: 0 },
  { x: 0.78, y: 0.86, says: 'eeey', shape: 'smile', open: 0.8, round: -0.5 },
];

interface Mark { x: number; y: number; age: number; loud: number; rough: number; side: 1 | -1; first: boolean }

/** Seconds the ink stays. */
const DRIES = 2.6;
const PAPER = '#e4d8bb';
const INK = '#2a2622';

export class Pad {
  readonly #canvas: HTMLCanvasElement;
  readonly #pen: CanvasRenderingContext2D;
  #marks: Mark[] = [];
  #was = false;

  constructor(canvas: HTMLCanvasElement) {
    this.#canvas = canvas;
    this.#pen = canvas.getContext('2d', { alpha: false })!;
  }

  draw(look: Look, hand: { x: number; y: number; down: boolean; over: boolean }, air: number, rough: number, dt: number, take: number): void {
    const { clientWidth: w, clientHeight: h } = this.#canvas;
    const dense = Math.min(2, devicePixelRatio);
    if (this.#canvas.width !== Math.round(w * dense)) this.#canvas.width = Math.round(w * dense);
    if (this.#canvas.height !== Math.round(h * dense)) this.#canvas.height = Math.round(h * dense);
    const pen = this.#pen;
    pen.setTransform(dense, 0, 0, dense, 0, 0);
    pen.fillStyle = PAPER;
    pen.fillRect(0, 0, w, h);

    // Lungs: the paper gets darker from the left as they empty.
    const empty = (1 - air) * w;
    pen.fillStyle = air < 0.25 ? '#dba089' : '#d3c39d';
    pen.beginPath();
    pen.moveTo(0, 0);
    for (let y = 0; y <= h; y += h / 9) pen.lineTo(empty * (1 + 0.012 * Math.sin(y * 0.09 + empty * 0.02)), y);
    pen.lineTo(0, h);
    pen.fill();

    pen.font = '600 17px "Avenir Next", "Gill Sans", "Trebuchet MS", "Noto Sans", sans-serif';
    pen.textAlign = 'center';
    for (const { x, y, says, ...pose } of MAP) {
      const near = hand.over ? Math.max(0, 1 - Math.hypot((x - hand.x) * w, (y - hand.y) * h) / 120) : 0;
      pen.globalAlpha = 0.72 * (1 - near);
      const at = [Math.max(44, x * w), (1 - y) * h] as const;
      drawLips(pen, at[0], at[1] - 14, 84, pose, 1, true);
      pen.fillStyle = INK;
      pen.fillText(says, at[0], at[1] + 30);
    }
    pen.globalAlpha = 1;

    for (const mark of this.#marks) mark.age += dt;
    this.#marks = this.#marks.filter(({ age }) => age < DRIES);
    if (hand.down) this.#marks.push({ x: hand.x * w, y: (1 - hand.y) * h, age: 0, loud: look.loud, rough, side: this.#marks.at(-1)?.side === 1 ? -1 : 1, first: !this.#was });
    this.#was = hand.down;
    pen.lineCap = 'butt';
    // A tongue that flutters doesn't draw a straight line.
    const shaken = (mark: Mark): number => mark.y + 9 * mark.rough * mark.side;
    this.#marks.forEach((mark, i) => {
      const left = 1 - mark.age / DRIES;
      const before = this.#marks[i - 1];
      pen.strokeStyle = pen.fillStyle = mark.rough > 0.3 ? '#a8432f' : '#29545c';
      pen.globalAlpha = 0.75 * left;
      if (mark.first || !before) {
        pen.beginPath();
        pen.arc(mark.x, mark.y, 5 + 4 * left, 0, 7);
        pen.fill();
        return;
      }
      pen.lineWidth = (2 + 7 * mark.loud * (0.5 + 0.5 * left)) * (1 - 0.35 * mark.rough);
      pen.beginPath();
      pen.moveTo(before.x, shaken(before));
      pen.lineTo(mark.x, shaken(mark));
      pen.stroke();
    });
    pen.globalAlpha = 1;
    if (hand.over || hand.down) drawLips(pen, hand.x * w, (1 - hand.y) * h, hand.down ? 128 : 92, look, hand.down ? take : 0);
  }
}
