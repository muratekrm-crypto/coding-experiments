/**
 * The engine as a plate in a workshop manual, seen from the driver's side with the nose to the
 * left. Every piece of metal the simulation knows by name can be touched with the rod. What lies on
 * the far side is dashed, as such plates do it.
 */
import type { NodeId } from '../sim/index.ts';

interface Part {
  readonly node: NodeId;
  readonly label: string;
  /** Where its name stands, and where the line to it ends. No line: the name stands on the part. */
  readonly name: readonly [x: number, y: number];
  readonly line?: readonly [x: number, y: number];
  readonly far?: true;
  readonly draw: (path: Path2D) => void;
}

export interface PlateView {
  rpm: number;
  /** Turns of crank and belt. */
  crank: number;
  belt: number;
  /** Where the rod stands. */
  touching: NodeId | null;
  /** How loud the loudest noise is in each piece, 0 to 1, for whoever wants to be told. */
  answer: ReadonlyMap<NodeId, number> | null;
}

const PAPER = '#e9dfc6';
const INK = '#24222c';
const SOFT = '#8d8268';
const TOMATO = '#c4412e';
const STEEL = '#5d6a70';
const WOOD = '#a8662e';
const FONT = '"Avenir Next", "Gill Sans", "Trebuchet MS", "Noto Sans", sans-serif';
export const PLATE = { width: 1100, height: 440 } as const;

const outline = (...points: readonly (readonly [number, number])[]) => (path: Path2D): void => {
  points.forEach(([x, y], i) => (i === 0 ? path.moveTo(x, y) : path.lineTo(x, y)));
  path.closePath();
};
const box = (x: number, y: number, w: number, h: number, round = 0) => (path: Path2D): void => path.roundRect(x, y, w, h, round);

/** From the back to the front, so that the last one under the blade is the one it stands on. */
const PARTS: readonly Part[] = [
  { node: 'floor', label: 'floor', name: [850, 268], draw: outline([700, 214], [711, 214], [716, 234], [756, 284], [1080, 284], [1080, 293], [750, 293], [706, 238]) },
  { node: 'bulkhead', label: 'bulkhead', name: [750, 62], line: [704, 74], draw: outline([697, 34], [711, 34], [711, 222], [697, 222]) },
  { node: 'pipe', label: 'exhaust pipe', name: [770, 392], draw: outline([640, 352], [650, 340], [700, 356], [860, 356], [860, 370], [696, 370]) },
  { node: 'tail', label: 'silencer', name: [918, 368], draw: (path) => { box(860, 338, 128, 50, 20)(path); box(988, 356, 84, 14)(path); } },
  { node: 'battery', label: 'battery', name: [644, 60], far: true, draw: (path) => { box(612, 92, 66, 60)(path); box(622, 84, 10, 8)(path); box(658, 84, 10, 8)(path); } },
  { node: 'gearbox', label: 'gearbox', name: [682, 274], draw: outline([594, 196], [640, 222], [770, 240], [790, 254], [790, 302], [760, 312], [640, 318], [594, 346]) },
  { node: 'radiator', label: 'radiator', name: [68, 346], draw: (path) => { box(48, 96, 40, 226)(path); box(42, 84, 52, 14, 3)(path); box(42, 318, 52, 14, 3)(path); } },
  { node: 'hoses', label: 'top hose', name: [150, 58], line: [152, 104], draw: (path) => {
    path.moveTo(94, 88);
    path.bezierCurveTo(150, 84, 170, 104, 206, 118);
    path.bezierCurveTo(236, 128, 252, 130, 280, 132);
    path.lineTo(280, 152);
    path.bezierCurveTo(244, 150, 226, 146, 196, 136);
    path.bezierCurveTo(164, 124, 146, 106, 94, 108);
    path.closePath();
  } },
  { node: 'sump', label: 'sump', name: [486, 374], draw: outline([286, 338], [584, 338], [580, 356], [540, 362], [520, 394], [330, 394], [300, 362]) },
  { node: 'block', label: 'engine block', name: [462, 308], draw: outline([276, 186], [594, 186], [594, 338], [276, 338]) },
  { node: 'head', label: 'cylinder head', name: [545, 166], draw: box(276, 136, 318, 50) },
  { node: 'rocker', label: 'rocker cover', name: [527, 116], draw: outline([286, 134], [286, 106], [298, 92], [572, 92], [584, 106], [584, 134]) },
  { node: 'front', label: 'timing cover', name: [196, 392], line: [262, 322], draw: outline([250, 152], [276, 152], [276, 346], [250, 346], [246, 330], [246, 168]) },
  { node: 'manifold', label: 'exhaust manifold', name: [500, 214], far: true, draw: outline([420, 196], [584, 196], [588, 214], [640, 262], [652, 338], [636, 344], [618, 270], [572, 228], [420, 226]) },
  { node: 'starter', label: 'starter motor', name: [548, 286], far: true, draw: (path) => { box(500, 260, 92, 34, 5)(path); box(518, 246, 56, 14, 5)(path); } },
  { node: 'pump', label: 'water pump', name: [131, 286], line: [206, 182], draw: outline([198, 158], [246, 150], [246, 196], [198, 188]) },
  { node: 'belt', label: 'belt', name: [146, 368], line: [180, 316], draw: (path) => { box(174, 140, 14, 204)(path); } },
  { node: 'plugs', label: 'plugs', name: [303, 56], line: [302, 148], draw: (path) => {
    for (const x of [302, 364, 426, 488]) { box(x - 5, 146, 10, 22)(path); box(x - 8, 166, 16, 9)(path); }
  } },
  { node: 'alternator', label: 'alternator', name: [218, 280], line: [228, 246], draw: (path) => { box(192, 202, 82, 48, 9)(path); } },
  { node: 'dist', label: 'distributor', name: [366, 270], line: [340, 240], draw: (path) => { box(318, 198, 36, 24, 8)(path); box(324, 222, 24, 24)(path); } },
  { node: 'carb', label: 'carburettor', name: [468, 30], line: [440, 74], draw: (path) => { box(398, 62, 62, 48, 3)(path); box(374, 40, 110, 22, 6)(path); } },
];
/** Where the plugs are, in the order in which they fire. */
const FIRES = [302, 426, 488, 364] as const;

/** Of the rod, handle and all. */
const LENGTH = 238;

export class Plate {
  readonly #canvas: HTMLCanvasElement;
  readonly #pen: CanvasRenderingContext2D;
  readonly #paths = PARTS.map((part) => {
    const path = new Path2D();
    part.draw(path);
    return { part, path };
  });
  /** Where the blade is, in the units of the drawing. */
  #tip: readonly [number, number] = [642, 412];
  #hover: NodeId | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.#canvas = canvas;
    this.#pen = canvas.getContext('2d')!;
  }

  /** Moves the blade there, and says what is under it. */
  point(clientX: number, clientY: number): NodeId | null {
    const box = this.#canvas.getBoundingClientRect();
    const scale = this.#scale(box.width, box.height);
    this.#tip = [(clientX - box.left - this.#left(box.width, scale)) / scale, (clientY - box.top) / scale];
    this.#hover = this.#under(...this.#tip);
    return this.#hover;
  }

  leave(): void {
    this.#hover = null;
  }

  /** Puts the blade in the middle of a part, for those who use the keyboard. */
  put(node: NodeId): void {
    const found = PARTS.find((part) => part.node === node);
    if (found) this.#tip = found.line ?? found.name;
  }

  #scale(width: number, height: number): number {
    return Math.min(width / PLATE.width, height / PLATE.height);
  }

  #left(width: number, scale: number): number {
    return (width - PLATE.width * scale) / 2;
  }

  #under(x: number, y: number): NodeId | null {
    const pen = this.#pen;
    pen.save();
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.lineWidth = 9;
    // Close is good enough: some parts are only as wide as a finger.
    const hit = [...this.#paths].reverse().find(({ path }) => pen.isPointInPath(path, x, y))
      ?? [...this.#paths].reverse().find(({ path }) => pen.isPointInStroke(path, x, y));
    pen.restore();
    return hit?.part.node ?? null;
  }

  draw(view: PlateView): void {
    const canvas = this.#canvas;
    const pen = this.#pen;
    const dense = Math.min(2, devicePixelRatio);
    const [width, height] = [Math.round(canvas.clientWidth * dense), Math.round(canvas.clientHeight * dense)];
    if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
    const scale = this.#scale(width, height);
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.fillStyle = PAPER;
    pen.fillRect(0, 0, width, height);
    pen.setTransform(scale, 0, 0, scale, this.#left(width, scale), 0);
    pen.lineJoin = 'round';
    pen.lineCap = 'round';
    for (const { part, path } of this.#paths) this.#part(part, path, view);
    this.#details(view);
    for (const { part } of this.#paths) this.#name(part, view);
    this.#rod(view.touching !== null);
  }

  #part({ node, far }: Part, path: Path2D, { touching, answer }: PlateView): void {
    const pen = this.#pen;
    if (!far) {
      pen.fillStyle = PAPER;
      pen.fill(path);
    }
    const much = answer?.get(node) ?? 0;
    if (much > 0.02) {
      pen.globalAlpha = 0.75 * much ** 1.3;
      pen.fillStyle = TOMATO;
      pen.fill(path);
      pen.globalAlpha = 1;
    }
    if (node === this.#hover && node !== touching) {
      pen.globalAlpha = 0.09;
      pen.fillStyle = INK;
      pen.fill(path);
      pen.globalAlpha = 1;
    }
    const on = node === touching;
    pen.strokeStyle = on ? TOMATO : far ? SOFT : INK;
    pen.lineWidth = on ? 3 : 1.6;
    pen.setLineDash(far ? [6, 5] : []);
    pen.stroke(path);
    pen.setLineDash([]);
  }

  /** What isn't a place for the rod but tells you what you are looking at. */
  #details({ crank, belt, rpm }: PlateView): void {
    const pen = this.#pen;
    const line = (width: number, colour: string, ...points: readonly (readonly [number, number])[]): void => {
      pen.beginPath();
      points.forEach(([x, y], i) => (i === 0 ? pen.moveTo(x, y) : pen.lineTo(x, y)));
      pen.lineWidth = width;
      pen.strokeStyle = colour;
      pen.stroke();
    };
    for (let y = 108; y < 316; y += 9) line(0.7, SOFT, [53, y], [83, y]);
    for (let x = 336; x < 450; x += 16) line(0.9, SOFT, [x, 366], [x - 4, 388]);
    for (const x of [212, 226, 240, 254]) line(0.9, INK, [x, 210], [x, 242]);
    line(0.9, SOFT, [394, 51], [464, 51]);

    // The leads, and the spark that is just running down one of them.
    const fires = rpm > 30 ? Math.floor((crank % 2) * 2) % 4 : -1;
    FIRES.forEach((x, k) => {
      pen.beginPath();
      pen.moveTo(336 + (x - 395) * 0.08, 198);
      pen.bezierCurveTo(336 + (x - 395) * 0.3, 178, x, 196, x, 175);
      pen.lineWidth = k === fires ? 3.2 : 2;
      pen.strokeStyle = k === fires ? '#d8a02a' : INK;
      pen.stroke();
    });

    // Fan, pulleys and belt from the side: all you see of a turn are marks that wander.
    const pulley = (y: number, r: number, turn: number): void => {
      pen.fillStyle = PAPER;
      pen.strokeStyle = INK;
      pen.lineWidth = 1.6;
      pen.beginPath();
      pen.roundRect(170, y - r, 22, 2 * r, 3);
      pen.fill();
      pen.stroke();
      for (let k = 0; k < 4; k++) {
        const angle = 2 * Math.PI * (turn + k / 4);
        if (Math.cos(angle) > 0) line(1, SOFT, [172, y - Math.sin(angle) * r * 0.94], [190, y - Math.sin(angle) * r * 0.94]);
      }
    };
    pulley(173, 30, belt * 1.14);
    pulley(226, 17, belt * 1.9);
    pulley(316, 34, crank);
    line(1.6, INK, [150, 173], [170, 173]);
    line(1.6, INK, [192, 173], [198, 173]);
    line(5, INK, [192, 316], [246, 316]);
    // Four blades, of which you see how far each reaches up or down.
    for (let k = 0; k < 4; k++) {
      const reach = 74 * Math.sin(2 * Math.PI * (belt * 1.14 + k / 4));
      line(4.5, STEEL, [148 + (k % 2) * 5, 173], [148 + (k % 2) * 5, 173 - reach]);
    }
    line(9, INK, [150, 173], [152, 173]);
  }

  #name({ node, label, name: [x, y], line, far }: Part, { touching }: PlateView): void {
    const pen = this.#pen;
    pen.font = `${node === touching ? 600 : 400} 13.5px ${FONT}`;
    pen.textAlign = 'center';
    pen.textBaseline = 'alphabetic';
    if (line) {
      pen.beginPath();
      pen.moveTo(x, y + (line[1] > y ? 5 : -13));
      pen.lineTo(...line);
      pen.lineWidth = 0.8;
      pen.strokeStyle = SOFT;
      pen.stroke();
    }
    // Names beside a part cut the lines behind them, as on any drawing.
    if (line) {
      pen.lineWidth = 5;
      pen.strokeStyle = PAPER;
      pen.strokeText(label, x, y);
    }
    pen.fillStyle = node === touching ? TOMATO : far ? '#6d644e' : INK;
    pen.fillText(label, x, y);
  }

  #rod(touching: boolean): void {
    const pen = this.#pen;
    const [x, y] = this.#tip;
    pen.save();
    pen.translate(x, y);
    // Held in the air it hangs a little off the metal.
    if (!touching) pen.translate(5, -7);
    // It leans over where there is no room above, and to the other side where there is none beside it.
    const lean = Math.max(0.62, Math.acos(Math.min(1, Math.max(0.02, (y - 16) / LENGTH))));
    pen.rotate(x > PLATE.width - LENGTH ? -lean : lean);
    pen.strokeStyle = PAPER;
    pen.lineWidth = 8;
    pen.beginPath();
    pen.moveTo(0, -8);
    pen.lineTo(0, -170);
    pen.stroke();
    pen.fillStyle = STEEL;
    pen.strokeStyle = INK;
    pen.lineWidth = 1.2;
    pen.beginPath();
    pen.moveTo(-3.6, 0);
    pen.lineTo(3.6, 0);
    pen.lineTo(2.2, -18);
    pen.lineTo(2.2, -166);
    pen.lineTo(-2.2, -166);
    pen.lineTo(-2.2, -18);
    pen.closePath();
    pen.fill();
    pen.stroke();
    pen.fillStyle = WOOD;
    pen.beginPath();
    pen.moveTo(-5, -164);
    pen.bezierCurveTo(-12, -176, -9, -190, -10, -206);
    pen.bezierCurveTo(-12, -232, -6, -238, 0, -238);
    pen.bezierCurveTo(6, -238, 12, -232, 10, -206);
    pen.bezierCurveTo(9, -190, 12, -176, 5, -164);
    pen.closePath();
    pen.fill();
    pen.stroke();
    pen.restore();
  }
}

export const TOUCHABLE: readonly { node: NodeId; label: string }[] = PARTS.map(({ node, label }) => ({ node, label }));
