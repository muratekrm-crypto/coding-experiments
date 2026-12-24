/** Wood, paper and plastic, drawn once by hand of a fixed chance, so nothing changes when it is drawn again. */

export type Pen = CanvasRenderingContext2D;
export type Dice = () => number;

export function dice(seed: number): Dice {
  let a = (seed * 2654435761) >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t = (t + Math.imul(t ^ (t >>> 7), t | 61)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const between = (roll: Dice, low: number, high: number): number => low + (high - low) * roll();

export function seedOf(text: string): number {
  let sum = 7;
  for (let i = 0; i < text.length; i++) sum = (Math.imul(sum, 31) + text.charCodeAt(i)) >>> 0;
  return sum % 100003;
}

/** Smooth noise along a line, from -1 to 1. */
function wander(roll: Dice, step: number): (x: number) => number {
  const values = Array.from({ length: 64 }, () => roll() * 2 - 1);
  return (x) => {
    const i = Math.floor(x / step);
    const f = x / step - i;
    const s = f * f * (3 - 2 * f);
    const [a, b] = [values[((i % 64) + 64) % 64]!, values[(((i + 1) % 64) + 64) % 64]!];
    return a + (b - a) * s;
  };
}

/** Sizes a canvas to its box, at most twice as dense, and gives a pen in CSS pixels. */
export function penFor(canvas: HTMLCanvasElement, width: number, height: number): Pen {
  const dense = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.max(1, Math.round(width * dense));
  canvas.height = Math.max(1, Math.round(height * dense));
  Object.assign(canvas.style, { width: `${width}px`, height: `${height}px` });
  const pen = canvas.getContext('2d')!;
  pen.scale(dense, dense);
  return pen;
}

let grains: HTMLCanvasElement | null = null;
/** Dust and fibres. Laid over any flat colour, it stops being flat. */
function grain(): HTMLCanvasElement {
  if (grains) return grains;
  const size = 256;
  grains = document.createElement('canvas');
  grains.width = grains.height = size;
  const pen = grains.getContext('2d')!;
  const roll = dice(11);
  const image = pen.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const dark = roll() < 0.5;
    image.data.set([dark ? 40 : 255, dark ? 26 : 246, dark ? 14 : 225, 26 * roll() ** 2], i * 4);
  }
  pen.putImageData(image, 0, 0);
  for (let i = 0; i < 120; i++) {
    const [x, y, turn, long] = [roll() * size, roll() * size, roll() * 6.3, between(roll, 4, 14)];
    pen.strokeStyle = roll() < 0.6 ? 'rgba(60,44,28,.14)' : 'rgba(255,250,235,.18)';
    pen.lineWidth = between(roll, 0.4, 0.8);
    pen.beginPath();
    pen.moveTo(x, y);
    pen.quadraticCurveTo(x + Math.cos(turn) * long, y + Math.sin(turn) * long, x + Math.cos(turn + 0.7) * long * 1.5, y + Math.sin(turn + 0.7) * long * 1.5);
    pen.stroke();
  }
  return grains;
}
export function dusty(pen: Pen, x: number, y: number, width: number, height: number, strength = 1): void {
  pen.save();
  pen.globalAlpha = strength;
  pen.fillStyle = pen.createPattern(grain(), 'repeat')!;
  pen.fillRect(x, y, width, height);
  pen.restore();
}

export interface Wood {
  /** Of the wood itself, and of its rings. */
  light: string;
  dark: string;
}
export const OAK: Wood = { light: '#8f6239', dark: '#5a3a20' };
export const WALNUT: Wood = { light: '#543722', dark: '#2d1c11' };

/** A board with its grain along the longer side, some knots, and worn edges. */
export function board(pen: Pen, x: number, y: number, width: number, height: number, { light, dark }: Wood, seed: number): void {
  const roll = dice(seed);
  const upright = height > width;
  const [long, wide] = upright ? [height, width] : [width, height];
  pen.save();
  pen.translate(x, y);
  if (upright) {
    pen.rotate(Math.PI / 2);
    pen.translate(0, -width);
  }
  pen.beginPath();
  pen.rect(0, 0, long, wide);
  pen.clip();
  pen.fillStyle = light;
  pen.fillRect(0, 0, long, wide);
  const drift = wander(roll, 260);
  const fine = wander(roll, 55);
  const knots = Array.from({ length: Math.round(long / 700 + roll()) }, () => ({ at: roll() * long, off: roll() * wide, size: between(roll, 3, 7) }));
  pen.strokeStyle = dark;
  for (let line = -8; line < wide + 8; line += between(roll, 1.3, 4.6)) {
    pen.globalAlpha = between(roll, 0.12, 0.55);
    pen.lineWidth = between(roll, 0.4, 1.7);
    pen.beginPath();
    for (let at = 0; at <= long + 12; at += 12) {
      let off = line + drift(at) * 5 + fine(at + line * 3) * 1.2;
      for (const knot of knots) {
        const away = line - knot.off;
        off += Math.sign(away || 1) * knot.size * Math.exp(-(((at - knot.at) / (knot.size * 3.2)) ** 2) - Math.abs(away) / 14);
      }
      if (at === 0) pen.moveTo(at, off);
      else pen.lineTo(at, off);
    }
    pen.stroke();
  }
  for (const { at, off, size } of knots) {
    pen.globalAlpha = 0.75;
    pen.fillStyle = dark;
    pen.beginPath();
    pen.ellipse(at, off, size * 1.5, size * 0.75, 0.1, 0, 7);
    pen.fill();
  }
  // Light from above on one edge, and hands on the other for thirty years.
  pen.globalAlpha = 1;
  pen.fillStyle = 'rgba(255,226,178,.2)';
  pen.fillRect(0, upright ? wide - 1.2 : 0, long, 1.2);
  pen.fillStyle = 'rgba(10,5,2,.45)';
  pen.fillRect(0, upright ? 0 : wide - 1.6, long, 1.6);
  for (let i = 0; i < long / 90; i++) {
    pen.strokeStyle = roll() < 0.5 ? 'rgba(255,230,190,.2)' : 'rgba(15,8,4,.4)';
    pen.lineWidth = 0.7;
    const [a, b] = [roll() * long, roll() * wide];
    pen.beginPath();
    pen.moveTo(a, b);
    pen.lineTo(a + between(roll, -22, 22), b + between(roll, -5, 5));
    pen.stroke();
  }
  pen.restore();
}

/** The outline of something cut out with scissors. */
export function cutOut(x: number, y: number, width: number, height: number, seed: number, rough = 0.8): Path2D {
  const roll = dice(seed);
  const path = new Path2D();
  const corners: [number, number][] = [[x, y], [x + width, y], [x + width, y + height], [x, y + height]];
  const moved = corners.map(([a, b]) => [a + between(roll, -rough, rough), b + between(roll, -rough, rough)] as const);
  moved.forEach(([a, b], k) => {
    const [c, d] = moved[(k + 1) % 4]!;
    if (k === 0) path.moveTo(a, b);
    const steps = Math.max(2, Math.round(Math.hypot(c - a, d - b) / 45));
    for (let i = 1; i <= steps; i++) {
      const off = i === steps ? 0 : between(roll, -0.45, 0.45) * rough;
      path.lineTo(a + ((c - a) * i) / steps + (k % 2 ? off : 0), b + ((d - b) * i) / steps + (k % 2 ? 0 : off));
    }
  });
  path.closePath();
  return path;
}

/** The ring of a glass of tea that stood in a drop, and never quite closes. */
export function teaRing(pen: Pen, x: number, y: number, radius: number, seed: number): void {
  const roll = dice(seed);
  const wide = wander(roll, 0.4);
  const from = roll() * 6.3;
  pen.save();
  for (let a = 0; a < 4.6; a += 0.04) {
    const ends = Math.min(1, Math.min(a, 4.6 - a) * 1.6);
    pen.fillStyle = `rgba(116,62,20,${0.13 * ends})`;
    pen.beginPath();
    pen.arc(x + Math.cos(from + a) * radius, y + Math.sin(from + a) * radius * 0.95, 0.9 + 1.7 * Math.max(0, wide(a)) * ends, 0, 7);
    pen.fill();
  }
  pen.restore();
}
