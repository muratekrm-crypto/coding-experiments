/**
 * The engine from the side, drawn from the same crank position the sound is locked to. What is
 * heard and what is seen can so be held against each other: a dead cylinder doesn't light up, and
 * there is a hole in the row of puffs that leave through the exhaust.
 */
import { CHARACTERS, FIRES } from '../audio/dsp/engine.ts';

export interface EngineView {
  rpm: number;
  crank: number;
  push: readonly number[];
  burning: boolean;
  gap: number;
  hole: number;
  slip: number;
  wet: number;
  starter: boolean;
}

interface Point { x: number; y: number }
interface Pulley extends Point { r: number }
interface Puff extends Point { vx: number; vy: number; age: number; size: number }

const CREAM = '#ede0c2';
const DIM = '#9c9078';
const LINE = '#5a4f42';
const MUSTARD = '#d8a02a';
const TOMATO = '#d4553f';
const BLUE = '#6fb1ae';
const FONT = '"Avenir Next", "Gill Sans", "Trebuchet MS", "Noto Sans", sans-serif';

// The drawing is 270 units high, whatever the screen.
const HEIGHT = 270;
const DECK = 100;
const CROWN = 106;
const AXIS = 214;
const THROW = 24;
const PIN = 14;
const ROD = AXIS - THROW - CROWN - PIN;
const BORE = 27;
const cylinderX = (k: number): number => 190 + k * 84;

const PULLEYS: readonly Pulley[] = [{ x: 102, y: AXIS, r: 26 }, { x: 44, y: 142, r: 14 }, { x: 108, y: 118, r: 18 }];
const PIPE: readonly Point[] = [
  { x: 202, y: 82 }, { x: 500, y: 82 }, { x: 540, y: 92 }, { x: 562, y: 128 }, { x: 580, y: 206 }, { x: 606, y: 232 },
  { x: 640, y: 236 }, { x: 1010, y: 236 },
];
const SILENCER = { from: 780, to: 916, y: 236, half: 21 } as const;
/** Units per second a puff travels in the pipe. */
const DRIFT = 900;

const lengths = PIPE.slice(1).map((p, i) => Math.hypot(p.x - PIPE[i]!.x, p.y - PIPE[i]!.y));
const pipeLength = lengths.reduce((a, b) => a + b, 0);

function along(distance: number): Point {
  let left = distance;
  for (let i = 0; i < lengths.length; i++) {
    const length = lengths[i]!;
    if (left <= length) {
      const [a, b] = [PIPE[i]!, PIPE[i + 1]!];
      return { x: a.x + ((b.x - a.x) * left) / length, y: a.y + ((b.y - a.y) * left) / length };
    }
    left -= length;
  }
  return PIPE.at(-1)!;
}

/** What a tight belt around the pulleys looks like: the outline of all their edges together. */
function outline(pulleys: readonly Pulley[]): Point[] {
  const points = pulleys.flatMap(({ x, y, r }) => Array.from({ length: 40 }, (_, i) => {
    const a = (i / 40) * 2 * Math.PI;
    return { x: x + Math.cos(a) * r, y: y + Math.sin(a) * r };
  })).sort((a, b) => a.x - b.x || a.y - b.y);
  const half = (list: Point[]): Point[] => {
    const hull: Point[] = [];
    for (const p of list) {
      while (hull.length > 1) {
        const [a, b] = [hull.at(-2)!, hull.at(-1)!];
        if ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x) > 0) break;
        hull.pop();
      }
      hull.push(p);
    }
    return hull.slice(0, -1);
  };
  return [...half(points), ...half([...points].reverse())];
}

const BELT = outline(PULLEYS);

export class EnginePicture {
  readonly #canvas: HTMLCanvasElement;
  readonly #pen: CanvasRenderingContext2D;
  readonly #glow = [0, 0, 0, 0];
  #train: number[] = [];
  #puffs: Puff[] = [];
  #crank = 0;
  #travel = 0;
  #time = 0;
  #shown = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.#canvas = canvas;
    this.#pen = canvas.getContext('2d')!;
  }

  draw(view: EngineView, dt: number): void {
    this.#time += dt;
    this.#advance(view, dt);

    const canvas = this.#canvas;
    const pen = this.#pen;
    const dense = Math.min(2, devicePixelRatio);
    const width = Math.round(canvas.clientWidth * dense);
    const height = Math.round(canvas.clientHeight * dense);
    if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
    const scale = Math.min(height / HEIGHT, width / 1040);
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect(0, 0, width, height);
    pen.setTransform(scale, 0, 0, scale, 0, 0);
    pen.lineJoin = 'round';
    pen.lineCap = 'round';

    this.#exhaust(view);
    this.#block(view);
    for (let k = 0; k < 4; k++) this.#cylinder(k, view);
    this.#belt(view);
    this.#smoke();
    this.#numbers(view, width / scale, dense / scale);
  }

  #advance({ rpm, crank, push, burning, gap, hole, slip }: EngineView, dt: number): void {
    const moved = (crank - this.#crank + 2) % 2;
    const passed = (k: number, angle: number): boolean => {
      const at = (((this.#crank - FIRES[k]! - angle) % 2) + 2) % 2;
      return at + moved >= 2;
    };
    for (let k = 0; k < 4; k++) {
      this.#glow[k] = this.#glow[k]! * Math.exp(-dt / 0.045);
      if (!burning || push[k] === 0) continue;
      if (passed(k, 0)) this.#glow[k] = 1;
      if (!passed(k, CHARACTERS.saloon.cam[0] / 360)) continue;
      this.#train.push(cylinderX(k) - PIPE[0]!.x + 12);
      if (k === 2 && gap > 0.02) this.#puff(cylinderX(k) + 14, 78, 20, -150, gap);
      if (hole > 0.02) this.#puff(SILENCER.from + 34, SILENCER.y + SILENCER.half, -30, 90, hole);
    }
    this.#crank = crank;
    this.#travel += moved * 2 * Math.PI * PULLEYS[0]!.r;
    this.#train = this.#train.map((at) => at + DRIFT * dt).filter((at) => {
      if (at < pipeLength) return true;
      this.#puff(PIPE.at(-1)!.x + 4, PIPE.at(-1)!.y, 120, 0, 0.8);
      return false;
    });
    this.#puffs = this.#puffs.filter((puff) => {
      puff.age += dt;
      puff.x += puff.vx * dt;
      puff.y += puff.vy * dt;
      puff.vx *= Math.exp(-dt * 4);
      puff.vy *= Math.exp(-dt * 4);
      return puff.age < 0.4;
    });
    // A slipping belt leaves the pulley behind. The number is calmed, or nobody could read it.
    this.#travel -= moved * slip * 20;
    this.#shown += (rpm - this.#shown) * (rpm < 1 ? 1 : 1 - Math.exp(-dt / 0.12));
  }

  #puff(x: number, y: number, vx: number, vy: number, size: number): void {
    if (this.#puffs.length > 80) return;
    const spread = Math.sin(this.#travel * 7.3) * 25;
    this.#puffs.push({ x, y, vx: vx + spread, vy: vy + spread * 0.6, age: 0, size });
  }

  #stroke(colour: string, width: number, points: readonly Point[], closed = false): void {
    const pen = this.#pen;
    pen.beginPath();
    points.forEach(({ x, y }, i) => (i === 0 ? pen.moveTo(x, y) : pen.lineTo(x, y)));
    if (closed) pen.closePath();
    pen.strokeStyle = colour;
    pen.lineWidth = width;
    pen.stroke();
  }

  #exhaust({ hole }: EngineView): void {
    const pen = this.#pen;
    this.#stroke(LINE, 15, PIPE);
    this.#stroke('#14110f', 12, PIPE);
    pen.fillStyle = '#14110f';
    pen.strokeStyle = LINE;
    pen.lineWidth = 1.5;
    pen.beginPath();
    pen.roundRect(SILENCER.from, SILENCER.y - SILENCER.half, SILENCER.to - SILENCER.from, SILENCER.half * 2, 12);
    pen.fill();
    pen.stroke();
    pen.fillStyle = CREAM;
    for (const at of this.#train) {
      const { x, y } = along(at);
      const inside = x > SILENCER.from && x < SILENCER.to;
      pen.globalAlpha = inside ? 0.35 : 0.9;
      pen.beginPath();
      pen.arc(x, y, inside ? 7 : 3.6, 0, 2 * Math.PI);
      pen.fill();
    }
    pen.globalAlpha = 1;
    if (hole > 0.02) {
      pen.fillStyle = TOMATO;
      pen.beginPath();
      pen.ellipse(SILENCER.from + 34, SILENCER.y + SILENCER.half, 3 + hole * 9, 2.5, 0, 0, 2 * Math.PI);
      pen.fill();
    }
  }

  #block({ gap }: EngineView): void {
    const [left, right] = [cylinderX(0) - 42, cylinderX(3) + 42];
    const pen = this.#pen;
    // Rocker cover, head, block and sump
    this.#stroke(DIM, 1.5, [{ x: left + 10, y: 60 }, { x: left + 16, y: 40 }, { x: right - 16, y: 40 }, { x: right - 10, y: 60 }]);
    this.#stroke(DIM, 1.5, [{ x: left, y: 60 }, { x: right, y: 60 }, { x: right, y: DECK }, { x: left, y: DECK }], true);
    this.#stroke(DIM, 1.5, [
      { x: left, y: DECK }, { x: left, y: AXIS + 6 }, { x: left + 22, y: 256 }, { x: right - 60, y: 256 }, { x: right, y: AXIS + 6 }, { x: right, y: DECK },
    ]);
    // Flywheel
    pen.fillStyle = LINE;
    pen.fillRect(right + 8, AXIS - 44, 11, 88);
    if (gap > 0.02) {
      const x = cylinderX(2) + 12;
      this.#stroke(TOMATO, 2 + gap * 2, [{ x: x - 9, y: 74 }, { x: x - 3, y: 71 }, { x: x + 3, y: 75 }, { x: x + 9, y: 71 }]);
    }
  }

  #cylinder(k: number, { crank, push }: EngineView): void {
    const pen = this.#pen;
    const x = cylinderX(k);
    const turn = (((crank - FIRES[k]!) % 2) + 2) % 2;
    const swing = Math.cos(2 * Math.PI * turn);
    const crown = CROWN + THROW * (1 - swing);
    const dead = push[k] === 0;

    if (dead) {
      pen.save();
      pen.beginPath();
      pen.rect(x - BORE, DECK, BORE * 2, crown - DECK);
      pen.clip();
      for (let d = -60; d < 120; d += 9) this.#stroke(TOMATO, 1.2, [{ x: x - BORE + d, y: DECK }, { x: x - BORE + d - 60, y: DECK + 60 }]);
      pen.restore();
    } else if (this.#glow[k]! > 0.01) {
      pen.globalAlpha = this.#glow[k]!;
      pen.fillStyle = MUSTARD;
      pen.fillRect(x - BORE, DECK, BORE * 2, crown - DECK);
      pen.globalAlpha = 1;
    }

    // Bore, piston with two rings, rod, crank
    this.#stroke(DIM, 1.5, [{ x: x - BORE, y: DECK }, { x: x - BORE, y: 186 }]);
    this.#stroke(DIM, 1.5, [{ x: x + BORE, y: DECK }, { x: x + BORE, y: 186 }]);
    pen.fillStyle = CREAM;
    pen.fillRect(x - BORE + 2, crown, BORE * 2 - 4, 27);
    pen.fillStyle = '#14110f';
    pen.fillRect(x - BORE + 2, crown + 5, BORE * 2 - 4, 1.6);
    pen.fillRect(x - BORE + 2, crown + 10, BORE * 2 - 4, 1.6);
    const end = crown + PIN + ROD;
    this.#stroke(CREAM, 5, [{ x, y: crown + 27 }, { x, y: end }]);
    this.#stroke(CREAM, 3.5, [
      { x: x - 42, y: AXIS }, { x: x - 16, y: AXIS }, { x: x - 16, y: end }, { x: x + 16, y: end }, { x: x + 16, y: AXIS }, { x: x + 42, y: AXIS },
    ]);

    // Valves: intake on the left, exhaust on the right
    const [exhaustOpens, exhaustShuts, intakeOpens, intakeShuts] = CHARACTERS.saloon.cam;
    const degrees = turn * 360;
    const lift = (from: number, to: number): number =>
      degrees > from && degrees < to ? 9 * Math.sin((Math.PI * (degrees - from)) / (to - from)) ** 2 : 0;
    for (const [side, open] of [[-12, lift(intakeOpens, intakeShuts)], [12, lift(exhaustOpens, exhaustShuts)]] as const) {
      this.#stroke(open > 0 ? CREAM : DIM, 2, [{ x: x + side, y: 50 + open }, { x: x + side, y: DECK + open }]);
      this.#stroke(open > 0 ? CREAM : DIM, 3, [{ x: x + side - 8, y: DECK + open }, { x: x + side + 8, y: DECK + open }]);
    }
    pen.fillStyle = dead ? TOMATO : DIM;
    pen.font = `14px ${FONT}`;
    pen.textAlign = 'center';
    pen.fillText(dead ? `${k + 1} dead` : String(k + 1), x, 32);
  }

  #belt({ slip, wet, rpm }: EngineView): void {
    const pen = this.#pen;
    const travel = this.#travel;
    PULLEYS.forEach(({ x, y, r }, i) => {
      pen.strokeStyle = DIM;
      pen.lineWidth = 1.5;
      pen.beginPath();
      pen.arc(x, y, r - 3, 0, 2 * Math.PI);
      pen.stroke();
      const angle = travel / r + i;
      this.#stroke(DIM, 1.5, [
        { x: x - Math.cos(angle) * (r - 6), y: y - Math.sin(angle) * (r - 6) },
        { x: x + Math.cos(angle) * (r - 6), y: y + Math.sin(angle) * (r - 6) },
      ]);
    });
    // Long free stretches swing when the belt slips.
    const shake = rpm > 60 ? slip * 5 * Math.sin(this.#time * 90) : 0;
    pen.beginPath();
    BELT.forEach((p, i) => {
      const last = BELT[(i + BELT.length - 1) % BELT.length]!;
      const [dx, dy] = [p.x - last.x, p.y - last.y];
      const span = Math.hypot(dx, dy);
      if (i === 0) pen.moveTo(p.x, p.y);
      else if (span > 25) pen.quadraticCurveTo((p.x + last.x) / 2 - (dy / span) * shake, (p.y + last.y) / 2 + (dx / span) * shake, p.x, p.y);
      else pen.lineTo(p.x, p.y);
    });
    pen.closePath();
    pen.strokeStyle = wet > 0 ? BLUE : slip > 0.02 ? TOMATO : CREAM;
    pen.lineWidth = 4;
    pen.stroke();
    pen.strokeStyle = '#14110f';
    pen.lineWidth = 1.5;
    pen.setLineDash([3, 9]);
    pen.lineDashOffset = -travel;
    pen.stroke();
    pen.setLineDash([]);
  }

  #smoke(): void {
    const pen = this.#pen;
    pen.fillStyle = CREAM;
    for (const { x, y, age, size } of this.#puffs) {
      pen.globalAlpha = 0.5 * (1 - age / 0.4) ** 2;
      pen.beginPath();
      pen.arc(x, y, 2 + size * (2 + age * 26), 0, 2 * Math.PI);
      pen.fill();
    }
    pen.globalAlpha = 1;
  }

  #numbers({ rpm, burning, starter }: EngineView, width: number, unit: number): void {
    const pen = this.#pen;
    const x = width - 4;
    pen.textAlign = 'right';
    pen.fillStyle = CREAM;
    pen.font = `600 68px ${FONT}`;
    const shown = this.#shown < 1 ? 0 : Math.round(this.#shown / 10) * 10;
    pen.fillText(shown.toLocaleString('en'), x, 74);
    pen.fillStyle = DIM;
    // Small print keeps its size, however small the drawing gets.
    pen.font = `${14 * unit}px ${FONT}`;
    pen.fillText('turns a minute', x, 80 + 18 * unit);
    const state = starter ? 'the starter is turning it'
      : burning ? `${Math.round(rpm / 30)} firings a second`
      : rpm > 0 ? 'running down' : 'standing still';
    pen.fillText(state, x, 80 + 37 * unit);
  }
}
