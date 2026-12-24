/**
 * Draws a piece of paper, card or box cardboard as it lies there: cut or torn, creased, thumbed,
 * with what a printer has put on it. The text on top of it is ordinary text; it only says where a
 * printed line belongs (`data-rule`), so a longer word moves the lines along with it.
 */
import { clear, hex, ink, mix } from './colours.ts';
import { between, dice, wander } from './dice.ts';
import type { Dice } from './dice.ts';

export type Side = 'top' | 'right' | 'bottom' | 'left';
/** `teeth`: the saw blade of a till. `perf`: torn along a printer's holes. */
export type Edge = 'cut' | 'torn' | 'teeth' | 'perf';
export type Pen = CanvasRenderingContext2D;

export interface Stain {
  kind: 'tea' | 'thumb' | 'oil' | 'fold' | 'fold-across';
  /** Shares of the width and the height. */
  x: number;
  y: number;
  size?: number;
}

export interface SheetSpec {
  colour: string;
  seed: number;
  /** What it is made of. `board` is the corrugated side of a box. */
  body?: 'paper' | 'card' | 'board';
  edges?: Partial<Record<Side, Edge>>;
  /** Corners cut off, as on a parts tag. In units. */
  clipped?: Partial<Record<'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight', number>>;
  /** In units; negative counts from the right or from the bottom. */
  holes?: readonly { x: number; y: number; r: number; ring?: string }[];
  stains?: readonly Stain[];
  /** The colour of printed lines, and what else the printer has put there. */
  rule?: string;
  print?: (pen: Pen, width: number, height: number, unit: number) => void;
  /** Things written or stamped later, over the print. */
  over?: (pen: Pen, width: number, height: number, unit: number) => void;
  /** How far it is off what it lies on. 0 is glued down. */
  lift?: number;
}

/** Room round a sheet for its shadow, in units. */
export const MARGIN = 26;

const canvasOf = (width: number, height: number): HTMLCanvasElement => {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(width));
  canvas.height = Math.max(1, Math.ceil(height));
  return canvas;
};

let fibres: HTMLCanvasElement | null = null;
let specks: HTMLCanvasElement | null = null;

/** Fibres and dust, the same tile for everything made of wood pulp. */
function fibreTile(): HTMLCanvasElement {
  if (fibres !== null) return fibres;
  const size = 320;
  fibres = canvasOf(size, size);
  const pen = fibres.getContext('2d')!;
  const roll = dice(11);
  const image = pen.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const value = 128 + (roll() + roll() + roll() - 1.5) * 46;
    image.data[i * 4] = image.data[i * 4 + 1] = image.data[i * 4 + 2] = value;
    image.data[i * 4 + 3] = 255;
  }
  pen.putImageData(image, 0, 0);
  // Blurred onto itself, the noise gets clouds as well as grains.
  pen.globalAlpha = 0.5;
  pen.imageSmoothingEnabled = true;
  pen.drawImage(fibres, 0, 0, size / 5, size / 5, 0, 0, size, size);
  pen.globalAlpha = 1;
  for (let i = 0; i < 260; i++) {
    const [x, y, turn, length] = [roll() * size, roll() * size, roll() * Math.PI, between(roll, 5, 17)];
    pen.strokeStyle = roll() < 0.6 ? 'rgba(70,60,50,.2)' : 'rgba(255,255,255,.3)';
    pen.lineWidth = between(roll, 0.4, 0.9);
    pen.beginPath();
    pen.moveTo(x, y);
    pen.quadraticCurveTo(x + Math.cos(turn) * length, y + Math.sin(turn) * length, x + Math.cos(turn + 0.6) * length * 1.6, y + Math.sin(turn + 0.6) * length * 1.6);
    pen.stroke();
  }
  return fibres;
}

/** Holes in the ink: a plate never touches a cheap paper everywhere. */
function speckTile(): HTMLCanvasElement {
  if (specks !== null) return specks;
  const size = 256;
  specks = canvasOf(size, size);
  const pen = specks.getContext('2d')!;
  const roll = dice(29);
  for (let i = 0; i < 2600; i++) {
    pen.fillStyle = `rgba(0,0,0,${between(roll, 0.1, 0.75)})`;
    const r = between(roll, 0.25, 0.9);
    pen.fillRect(roll() * size, roll() * size, r, r);
  }
  return specks;
}

type Point = [number, number];

/** One side as points from its beginning to its end, with `out` pointing away from the paper. */
function edge(roll: Dice, from: Point, to: Point, kind: Edge, unit: number, rim: number): Point[] {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const along: Point = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
  const out: Point = [along[1], -along[0]];
  const bow = between(roll, -0.0035, 0.0035) * length;
  const slow = wander(roll, 42 * unit);
  const quick = wander(roll, 6 * unit);
  const fine = wander(roll, 1.7 * unit);
  const step = kind === 'cut' ? 14 * unit : kind === 'torn' ? 1.6 * unit : 2.2 * unit;
  const steps = Math.max(2, Math.round(length / step));
  const points: Point[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = t * length;
    let off = bow * 4 * t * (1 - t);
    if (kind === 'cut') off += slow(x) * 0.5 * unit;
    if (kind === 'torn') off += (slow(x) * 4.2 + quick(x) * 1.9 + fine(x) * 0.8) * unit - rim * (1 + 0.55 * quick(x + 300) + 0.3 * fine(x + 90));
    if (kind === 'teeth') off += (Math.abs(((x / (5.2 * unit)) % 1) - 0.5) * 2 - 0.5) * 3.2 * unit + slow(x) * 0.6 * unit - rim * 0.4;
    if (kind === 'perf') off += (Math.sin((x / (4.6 * unit)) * Math.PI * 2) > 0.1 ? 0.9 : -0.9) * unit + quick(x) * 0.6 * unit - rim * 0.5;
    points.push([from[0] + along[0] * x + out[0] * off, from[1] + along[1] * x + out[1] * off]);
  }
  return points;
}

function outline(spec: SheetSpec, width: number, height: number, unit: number, rim: number): Path2D {
  const roll = dice(spec.seed);
  const cut = (at: keyof NonNullable<SheetSpec['clipped']>) => (spec.clipped?.[at] ?? 0) * unit;
  const [tl, tr, bl, br] = [cut('topLeft'), cut('topRight'), cut('bottomLeft'), cut('bottomRight')];
  const kind = (side: Side): Edge => spec.edges?.[side] ?? 'cut';
  const skew = () => between(roll, -0.9, 0.9) * unit;
  const points: Point[] = [
    ...edge(roll, [tl, skew()], [width - tr, skew()], kind('top'), unit, rim),
    ...edge(roll, [width + skew(), tr], [width + skew(), height - br], kind('right'), unit, rim),
    ...edge(roll, [width - br, height + skew()], [bl, height + skew()], kind('bottom'), unit, rim),
    ...edge(roll, [skew(), height - bl], [skew(), tl], kind('left'), unit, rim),
  ];
  const path = new Path2D();
  points.forEach(([x, y], i) => (i === 0 ? path.moveTo(x, y) : path.lineTo(x, y)));
  path.closePath();
  for (const hole of spec.holes ?? []) {
    const [x, y] = [hole.x < 0 ? width + hole.x * unit : hole.x * unit, hole.y < 0 ? height + hole.y * unit : hole.y * unit];
    path.moveTo(x + hole.r * unit, y);
    path.arc(x, y, hole.r * unit, 0, Math.PI * 2, true);
  }
  return path;
}

/**
 * The ring a glass leaves. It never closes: the glass stood in a drop, was lifted at a slant and put
 * down again a little further on, so there is one long piece, a shorter one beside it, and a tear.
 */
export function teaRing(pen: Pen, x: number, y: number, radius: number, roll: Dice): void {
  const colour = hex('tea');
  const wide = wander(roll, 0.35);
  const shape = wander(roll, 0.9);
  const lies = roll() * Math.PI;
  const piece = (cx: number, cy: number, from: number, length: number, strong: number) => {
    for (let a = from; a < from + length; a += 0.035) {
      // Thin where it begins and ends, blotted where the drop was.
      const along = (a - from) / length;
      const ends = Math.min(1, Math.min(along, 1 - along) * 5);
      const thick = (0.028 + 0.075 * Math.max(0, wide(a)) ** 1.4 + 0.02 * Math.abs(wide(a * 5))) * ends;
      const far = radius * (1 + 0.035 * shape(a));
      const [px, py] = [Math.cos(a) * far, Math.sin(a) * far * 0.93];
      pen.fillStyle = clear(colour, strong * ends * (0.75 + 0.25 * wide(a * 3)));
      pen.beginPath();
      pen.ellipse(cx + px * Math.cos(lies) - py * Math.sin(lies), cy + px * Math.sin(lies) + py * Math.cos(lies), radius * (0.012 + thick), radius * 0.035, a + lies, 0, Math.PI * 2);
      pen.fill();
    }
  };
  const from = roll() * Math.PI * 2;
  piece(x, y, from, between(roll, 3.4, 4.3), 0.13);
  piece(x + radius * 0.13, y - radius * 0.07, from + between(roll, 1.6, 2.6), between(roll, 0.9, 1.5), 0.09);
  const drop = from + between(roll, 4.8, 5.4);
  pen.fillStyle = clear(colour, 0.2);
  pen.beginPath();
  pen.ellipse(x + Math.cos(drop) * radius * 1.24, y + Math.sin(drop) * radius * 1.16, radius * 0.06, radius * 0.045, drop, 0, Math.PI * 2);
  pen.fill();
}

/** A black thumb: ridges that follow each other, with a piece missing. */
function thumb(pen: Pen, x: number, y: number, size: number, roll: Dice): void {
  pen.save();
  pen.translate(x, y);
  pen.rotate(between(roll, -0.7, 0.7));
  pen.strokeStyle = clear(hex('oil_black'), 0.2);
  pen.lineWidth = size * 0.045;
  const wobble = wander(roll, 0.7);
  for (let r = size * 0.08; r < size; r += size * 0.115) {
    pen.beginPath();
    for (let a = 0; a < Math.PI * 2; a += 0.16) {
      const [px, py] = [Math.cos(a) * r * 0.68, Math.sin(a) * r + r * 0.12];
      const broken = wobble(a * 2 + r) > 0.42 || (py > size * 0.55 && px > 0);
      if (a === 0 || broken) pen.moveTo(px, py);
      else pen.lineTo(px, py);
    }
    pen.stroke();
  }
  pen.restore();
}

function stain(pen: Pen, { kind, x, y, size = 1 }: Stain, width: number, height: number, unit: number, roll: Dice): void {
  const [px, py] = [x * width, y * height];
  if (kind === 'tea') teaRing(pen, px, py, 27 * size * unit, roll);
  else if (kind === 'thumb') thumb(pen, px, py, 12 * size * unit, roll);
  else if (kind === 'oil') {
    for (let i = 0; i < 9; i++) {
      pen.fillStyle = clear(hex('oil_old'), between(roll, 0.03, 0.1));
      pen.beginPath();
      const r = between(roll, 1, 9) * size * unit;
      pen.ellipse(px + between(roll, -9, 9) * unit, py + between(roll, -6, 6) * unit, r, r * between(roll, 0.5, 1), roll() * 3, 0, Math.PI * 2);
      pen.fill();
    }
  } else {
    // A crease has a lit side and a shaded one, and the paper has lost its skin along the middle.
    const across = kind === 'fold-across';
    const wave = wander(roll, 60 * unit);
    for (const [off, colour, wide] of [[-1.1, 'rgba(255,252,240,.5)', 1.6], [0.7, 'rgba(60,40,20,.13)', 2.2], [0, 'rgba(255,255,250,.3)', 0.5]] as const) {
      pen.strokeStyle = colour;
      pen.lineWidth = wide * unit;
      pen.beginPath();
      const length = across ? width : height;
      for (let at = 0; at <= length; at += 9 * unit) {
        const away = (across ? py : px) + off * unit + wave(at) * 0.8 * unit;
        if (across) pen.lineTo(at, away);
        else pen.lineTo(away, at);
      }
      pen.stroke();
    }
  }
}

/** A printed line: never quite straight, a little fatter where the plate pressed. */
export function printLine(pen: Pen, x1: number, y1: number, x2: number, y2: number, weight: number, roll: Dice, dash = 0): void {
  const length = Math.hypot(x2 - x1, y2 - y1);
  const [dx, dy] = [(x2 - x1) / length, (y2 - y1) / length];
  const wave = wander(roll, 80);
  const press = wander(roll, 24);
  const step = dash > 0 ? dash : 7;
  for (let at = 0; at < length; at += dash > 0 ? dash * 2 : step) {
    const end = Math.min(length, at + (dash > 0 ? dash * 0.55 : step + 0.6));
    pen.lineWidth = weight * (1 + 0.22 * press(at));
    pen.beginPath();
    pen.moveTo(x1 + dx * at - dy * wave(at) * 0.45, y1 + dy * at + dx * wave(at) * 0.45);
    pen.lineTo(x1 + dx * end - dy * wave(end) * 0.45, y1 + dy * end + dx * wave(end) * 0.45);
    pen.stroke();
  }
}

/** Where a sheet sits on the screen before any turning, and how far its parts are from its corner. */
function place(element: HTMLElement, within: HTMLElement): { x: number; y: number; width: number; height: number } {
  let [x, y] = [0, 0];
  let at: HTMLElement | null = element;
  while (at !== null && at !== within) {
    x += at.offsetLeft;
    y += at.offsetTop;
    at = at.offsetParent as HTMLElement | null;
  }
  return { x, y, width: element.offsetWidth, height: element.offsetHeight };
}

/**
 * Printed lines where the text asks for them. `data-rule` lists sides (`top right bottom left`),
 * with `dots` for a dotted line, `bold` for a strong one and `box` for all four.
 */
function rules(pen: Pen, host: HTMLElement, colour: string, unit: number, roll: Dice): void {
  for (const element of host.querySelectorAll<HTMLElement>('[data-rule]')) {
    const words = element.dataset.rule!.split(' ');
    const { x, y, width, height } = place(element, host);
    const has = (side: Side) => words.includes(side) || words.includes('box');
    const weight = (words.includes('bold') ? 2.1 : 1) * unit;
    const dash = words.includes('dots') ? 2 * unit : 0;
    pen.strokeStyle = colour;
    pen.lineCap = 'butt';
    if (has('top')) printLine(pen, x, y, x + width, y, weight, roll, dash);
    if (has('bottom')) printLine(pen, x, y + height, x + width, y + height, weight, roll, dash);
    if (has('left')) printLine(pen, x, y, x, y + height, weight, roll, dash);
    if (has('right')) printLine(pen, x + width, y, x + width, y + height, weight, roll, dash);
  }
}

/**
 * Draws the sheet behind `host` as large as its text has made it. `canvas` hangs out by `MARGIN` on
 * all sides. Cheap enough to be done whenever a text changes, but not in every frame.
 */
export function drawSheet(canvas: HTMLCanvasElement, host: HTMLElement, unit: number, spec: SheetSpec): void {
  const [width, height] = [host.offsetWidth, host.offsetHeight];
  if (width === 0 || height === 0) return;
  const density = Math.min(2, window.devicePixelRatio || 1);
  const margin = MARGIN * unit;
  const [w, h] = [width + margin * 2, height + margin * 2];
  canvas.width = Math.ceil(w * density);
  canvas.height = Math.ceil(h * density);
  Object.assign(canvas.style, { width: `${w}px`, height: `${h}px`, left: `${-margin}px`, top: `${-margin}px` });
  const pen = canvas.getContext('2d')!;
  pen.scale(density, density);
  pen.translate(margin, margin);
  const roll = dice(spec.seed + 1);
  const body = spec.body ?? 'paper';
  const torn = Object.values(spec.edges ?? {}).some((kind) => kind === 'torn' || kind === 'perf');
  const whole = outline(spec, width, height, unit, 0);
  const lift = spec.lift ?? 1;

  // The shadow of a thing that lies there: a hard one where it touches, a soft one where it curls.
  const shadow = (blur: number, x: number, y: number, alpha: number) => {
    pen.save();
    pen.shadowColor = clear(hex('soot'), alpha);
    pen.shadowBlur = blur * unit * density;
    pen.shadowOffsetX = x * unit * density;
    pen.shadowOffsetY = y * unit * density;
    pen.fillStyle = spec.colour;
    pen.fill(whole, 'evenodd');
    pen.restore();
  };
  if (lift > 0) {
    shadow(11 * lift, 3 * lift, 6 * lift, 0.42);
    shadow(1.6, 0.6, 1.1, 0.55);
  }

  // Where it is torn, the inside shows: lighter in paper, with the waves of the middle layer in a box.
  pen.fillStyle = torn ? mix(spec.colour, hex(body === 'board' ? 'beige' : 'white'), body === 'board' ? 0.5 : 0.6) : spec.colour;
  pen.fill(whole, 'evenodd');
  pen.save();
  pen.clip(whole, 'evenodd');
  if (torn && body === 'board') {
    pen.strokeStyle = clear(hex('brown'), 0.45);
    pen.lineWidth = 1.1 * unit;
    for (let x = 0; x < width; x += 4.4 * unit) {
      pen.beginPath();
      pen.moveTo(x, 0);
      pen.lineTo(x + between(roll, -0.6, 0.6) * unit, height);
      pen.stroke();
    }
  }
  if (torn) {
    pen.fillStyle = spec.colour;
    pen.fill(outline(spec, width, height, unit, (body === 'board' ? 4.6 : 2.3) * unit), 'evenodd');
  }

  if (body === 'board') {
    // The waves underneath press through the smooth side.
    for (let x = 0; x < width; x += 4.4 * unit) {
      pen.fillStyle = clear(hex('brown'), between(roll, 0.035, 0.1));
      pen.fillRect(x, 0, 1.7 * unit, height);
    }
  }
  pen.globalCompositeOperation = 'soft-light';
  pen.globalAlpha = body === 'paper' ? 0.5 : 0.9;
  const grain = pen.createPattern(fibreTile(), 'repeat')!;
  grain.setTransform(new DOMMatrix().rotate(between(roll, -9, 9)).scale(unit * (body === 'paper' ? 0.8 : 1.15)));
  pen.fillStyle = grain;
  pen.fillRect(-margin, -margin, w, h);
  pen.globalAlpha = 1;

  // The lamp hangs somewhere up on the left, and no sheet lies flat.
  pen.globalCompositeOperation = 'multiply';
  const dim = pen.createLinearGradient(0, 0, width * 0.7, height);
  dim.addColorStop(0, 'rgba(255,255,255,0)');
  dim.addColorStop(1, 'rgba(120,96,66,.16)');
  pen.fillStyle = dim;
  pen.fillRect(-margin, -margin, w, h);
  pen.globalCompositeOperation = 'source-over';
  for (const one of spec.stains ?? []) stain(pen, one, width, height, unit, roll);

  // Everything printed goes on its own sheet first, so that the ink can miss a few spots.
  const printed = canvasOf(w * density, h * density);
  const press = printed.getContext('2d')!;
  press.scale(density, density);
  press.translate(margin, margin);
  spec.print?.(press, width, height, unit);
  rules(press, host, spec.rule ?? ink('carbon'), unit, roll);
  press.globalCompositeOperation = 'destination-out';
  const missing = press.createPattern(speckTile(), 'repeat')!;
  missing.setTransform(new DOMMatrix().scale(Math.max(1, unit * 0.9)));
  press.fillStyle = missing;
  press.fillRect(-margin, -margin, w, h);
  pen.drawImage(printed, -margin, -margin, w, h);
  spec.over?.(pen, width, height, unit);

  // Cut paper has an edge that catches the light above and loses it below.
  pen.lineWidth = 1.1 * unit;
  pen.strokeStyle = clear(hex('walnut'), 0.28);
  pen.stroke(whole);
  pen.restore();

  for (const { x, y, r, ring } of spec.holes ?? []) {
    if (ring === undefined) continue;
    const [px, py] = [x < 0 ? width + x * unit : x * unit, y < 0 ? height + y * unit : y * unit];
    pen.strokeStyle = ring;
    pen.lineWidth = 2.6 * unit;
    pen.beginPath();
    pen.arc(px, py, (r + 1.4) * unit, 0, Math.PI * 2);
    pen.stroke();
    pen.strokeStyle = clear(hex('soot'), 0.4);
    pen.lineWidth = 0.6 * unit;
    pen.beginPath();
    pen.arc(px, py, (r + 2.7) * unit, 0, Math.PI * 2);
    pen.stroke();
  }
}
