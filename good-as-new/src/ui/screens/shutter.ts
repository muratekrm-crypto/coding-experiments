/**
 * The inside of the shop's shutter: forty steel slats that hang in each other, painted blue once,
 * with light coming through where a stone has hit them. The title is painted across it and wears
 * off first where the slats stand out.
 */
import { h } from '../desk.ts';
import type { Desk } from '../desk.ts';
import { TITLE } from '../../content/ui.ts';
import { clear, hex, mix } from '../look/colours.ts';
import { between, dice, wander } from '../look/dice.ts';
import type { Pen } from '../look/sheet.ts';
import { drops, leaves } from '../motion.ts';

/** Height of a slat, in units. */
export const SLAT = 31;

export interface ShutterOptions {
  /** How much of the height it covers, 0 to 1. */
  down: number;
  /** With the name of the game on it, and as many slats above as the window has room for. */
  painted?: boolean;
}

/** How far down the title hangs: under it one sees who is in the shop already. */
export const TITLE_DOWN = 0.62;

/** Letters as a sign painter sets them: each a little its own, on a line that climbs. */
function letters(pen: Pen, text: string, x: number, y: number, size: number, roll: () => number, draw: (letter: string) => void): number {
  pen.font = `${size}px "Shutter Sign"`;
  pen.textBaseline = 'alphabetic';
  let at = x;
  for (const letter of text) {
    pen.save();
    pen.translate(at, y + between(roll, -0.008, 0.008) * size);
    pen.rotate(between(roll, -0.014, 0.014));
    pen.scale(1, between(roll, 0.985, 1.02));
    draw(letter);
    pen.restore();
    at += pen.measureText(letter).width + size * 0.012;
  }
  return at;
}

function sign(pen: Pen, width: number, height: number, unit: number): void {
  const [good, as, fresh] = TITLE.name.map((word) => word.toUpperCase()) as [string, string, string];
  const size = 236 * unit;
  pen.font = `${size}px "Shutter Sign"`;
  const small = size * 0.4;
  const [one, three] = [pen.measureText(good).width * 1.05, pen.measureText(fresh).width * 1.05];
  const gap = 142 * unit;
  const left = (width - one - three - gap) / 2;
  const base = Math.min(height * 0.47, 332 * unit);
  pen.save();
  pen.translate(width / 2, base);
  pen.rotate(-0.026);
  pen.translate(-width / 2, -base);

  /** Shade first, a finger's breadth away from the letter, then the letter, then a lighter lick on top. */
  const word = (text: string, x: number, y: number, tall: number, face: string, shade: string) => {
    const off = tall * 0.042;
    letters(pen, text, x, y, tall, dice(text.length * 7 + 1), (letter) => {
      pen.fillStyle = pen.strokeStyle = shade;
      pen.lineWidth = tall * 0.012;
      // Close enough together that nobody sees steps in the shade.
      const [near, far] = [off * 0.48, off * 1.68];
      const steps = Math.ceil((far - near) * 2.5);
      for (let i = 0; i <= steps; i++) {
        const away = near + ((far - near) * i) / steps;
        pen.fillText(letter, away, away);
      }
    });
    letters(pen, text, x, y, tall, dice(text.length * 7 + 1), (letter) => {
      // The gap that a careful painter leaves between letter and shade.
      pen.strokeStyle = mix(hex('sanayi_blue'), hex('soot'), 0.38);
      pen.lineWidth = tall * 0.034;
      pen.lineJoin = 'round';
      pen.strokeText(letter, 0, 0);
      pen.fillStyle = face;
      pen.fillText(letter, 0, 0);
    });
  };
  word(good, left, base, size, hex('cream'), hex('tomato'));
  word(fresh, left + one + gap, base, size, hex('cream'), hex('tomato'));

  // The small word sits in a disc, like the price of melons.
  const [cx, cy] = [left + one + gap * 0.47, base - size * 0.3];
  const wave = wander(dice(3), 0.6);
  pen.beginPath();
  for (let a = 0; a < Math.PI * 2; a += 0.1) pen.lineTo(cx + Math.cos(a) * (61 + wave(a) * 1.5) * unit, cy + Math.sin(a) * (59 + wave(a + 9) * 1.5) * unit);
  pen.closePath();
  pen.fillStyle = hex('mustard');
  pen.fill();
  // With air on both sides.
  pen.font = `${small}px "Shutter Sign"`;
  const fits = small * Math.min(1, (74 * unit) / pen.measureText(as).width);
  pen.font = `${fits}px "Shutter Sign"`;
  pen.fillStyle = hex('ink');
  pen.textAlign = 'center';
  pen.fillText(as, cx, cy + fits * 0.35);
  pen.textAlign = 'left';

  // One long stroke under it all, thick where the brush was full.
  pen.fillStyle = hex('mustard');
  pen.beginPath();
  const [from, to, line] = [left + 6 * unit, left + one + gap + three - 24 * unit, base + 46 * unit];
  pen.moveTo(from, line + 3 * unit);
  pen.bezierCurveTo(from + (to - from) * 0.3, line - 9 * unit, from + (to - from) * 0.7, line - 9 * unit, to, line - 3 * unit);
  pen.bezierCurveTo(from + (to - from) * 0.72, line + 1 * unit, from + (to - from) * 0.3, line + 6 * unit, from + 9 * unit, line + 12 * unit);
  pen.closePath();
  pen.fill();
  pen.fillStyle = hex('cream');
  pen.font = `${35 * unit}px "Shutter Sign"`;
  const trade = [...TITLE.trade];
  let at = left + 10 * unit;
  for (const letter of trade) {
    pen.fillText(letter, at, line + 53 * unit);
    at += pen.measureText(letter).width + 1.6 * unit;
  }
  pen.font = `${24 * unit}px "Marker"`;
  pen.fillText(TITLE.signed, to - pen.measureText(TITLE.signed).width - 8 * unit, line + 47 * unit);
  pen.restore();
}

/** Water has stood in a hook and taken the rust down with it: a blot, and out of it one tear or two. */
function weep(pen: Pen, x: number, y: number, unit: number, roll: () => number): void {
  const colour = mix(hex('rust'), hex('soot'), 0.25);
  for (let i = 0; i < 16; i++) {
    pen.fillStyle = clear(colour, between(roll, 0.05, 0.16));
    pen.beginPath();
    pen.ellipse(x + between(roll, -15, 15) * unit, y + between(roll, -3, 5) * unit, between(roll, 3, 13) * unit, between(roll, 1.5, 4) * unit, 0, 0, Math.PI * 2);
    pen.fill();
  }
  for (let tear = roll() < 0.5 ? 1 : 2; tear > 0; tear--) {
    const from = x + between(roll, -9, 9) * unit;
    const long = between(roll, 0.8, 4.2) * SLAT * unit;
    const wide = between(roll, 2.4, 4.6) * unit;
    const sway = wander(roll, 38 * unit);
    for (let down = 0; down < long; down += unit) {
      const left = 1 - down / long;
      pen.fillStyle = clear(colour, 0.17 * left);
      pen.beginPath();
      pen.ellipse(from + sway(down) * 2.6 * unit, y + down, wide * (0.35 + 0.65 * left), 2.2 * unit, 0, 0, Math.PI * 2);
      pen.fill();
    }
  }
}

/** `above`: so much of the height is over the edge of the window when the shutter hangs where it belongs. */
function draw(canvas: HTMLCanvasElement, width: number, height: number, unit: number, painted: boolean, above: number): void {
  const density = Math.min(1.5, window.devicePixelRatio || 1);
  canvas.width = Math.ceil(width * density);
  canvas.height = Math.ceil(height * density);
  Object.assign(canvas.style, { width: `${width}px`, height: `${height}px` });
  const pen = canvas.getContext('2d')!;
  pen.scale(density, density);
  const roll = dice(400);
  const paint = mix(hex('sanayi_blue'), hex('soot'), 0.5);
  pen.fillStyle = paint;
  pen.fillRect(0, 0, width, height);

  // Older paint shows in patches, and hands have rubbed it thin at the height of hands.
  for (let i = 0; i < 70; i++) {
    pen.fillStyle = clear(roll() < 0.5 ? hex('soot') : hex('sanayi_blue'), between(roll, 0.03, 0.1));
    pen.beginPath();
    pen.ellipse(roll() * width, roll() * height, between(roll, 30, 190) * unit, between(roll, 10, 60) * unit, 0, 0, Math.PI * 2);
    pen.fill();
  }
  if (painted) {
    const layer = document.createElement('canvas');
    [layer.width, layer.height] = [canvas.width, canvas.height];
    const brush = layer.getContext('2d')!;
    brush.scale(density, density);
    brush.save();
    brush.translate(0, above);
    sign(brush, width, height - above, unit);
    brush.restore();
    brush.globalCompositeOperation = 'destination-out';
    const slat = SLAT * unit;
    // Worn along the ridges, more towards the bottom where the thing is grabbed.
    for (let y = 0; y < height; y += slat) {
      const count = 24 + (y / height) * 46;
      for (let i = 0; i < count; i++) {
        brush.fillStyle = `rgba(0,0,0,${between(roll, 0.2, 0.85)})`;
        brush.fillRect(roll() * width, y + slat * between(roll, 0.3, 0.52), between(roll, 3, 46) * unit, between(roll, 0.6, 2.6) * unit);
      }
      brush.fillStyle = 'rgba(0,0,0,.22)';
      brush.fillRect(0, y + slat * 0.36, width, slat * 0.1);
    }
    for (let i = 0; i < 240; i++) {
      brush.fillStyle = `rgba(0,0,0,${between(roll, 0.3, 1)})`;
      brush.beginPath();
      const r = between(roll, 0.8, 5) * unit;
      brush.ellipse(roll() * width, roll() * height, r * 1.6, r, roll() * 3, 0, Math.PI * 2);
      brush.fill();
    }
    pen.globalAlpha = 0.93;
    pen.drawImage(layer, 0, 0, width, height);
    pen.globalAlpha = 1;
  }

  // Rust, before the slats are shaded, so that it goes over them and into the hooks between them.
  for (let i = 0; i < 6; i++) weep(pen, roll() * width, Math.floor(between(roll, 0, height / (SLAT * unit) - 2)) * SLAT * unit, unit, roll);

  // Every slat is a shallow curl: dark in the hook above, lit where it bulges.
  const slat = SLAT * unit;
  for (let y = 0, i = 0; y < height; y += slat, i++) {
    const sway = between(roll, -0.6, 0.6) * unit;
    const curl = pen.createLinearGradient(0, y, 0, y + slat);
    const dark = (alpha: number) => clear(hex('soot'), alpha);
    curl.addColorStop(0, dark(0.85));
    curl.addColorStop(0.07, dark(0.55));
    curl.addColorStop(0.2, dark(0.16));
    curl.addColorStop(0.42, clear(hex('cream'), 0.13 + roll() * 0.04));
    curl.addColorStop(0.62, dark(0.05));
    curl.addColorStop(0.93, dark(0.5));
    curl.addColorStop(1, dark(0.9));
    pen.fillStyle = curl;
    pen.fillRect(0, y, width, slat + 1);
    pen.strokeStyle = dark(0.8);
    pen.lineWidth = 1.5 * unit;
    pen.beginPath();
    pen.moveTo(0, y + sway);
    pen.quadraticCurveTo(width * 0.5, y - sway * 2, width, y + sway);
    pen.stroke();
  }
  // Two dents, from a car that was sure it was in reverse.
  for (const [x, y, r] of [[0.86, 0.72, 62], [0.1, 0.24, 40]] as const) {
    const dent = pen.createRadialGradient(x * width - r * 0.2 * unit, y * height - r * 0.3 * unit, 0, x * width, y * height, r * unit);
    dent.addColorStop(0, clear(hex('soot'), 0.42));
    dent.addColorStop(0.75, clear(hex('soot'), 0.1));
    dent.addColorStop(1, clear(hex('soot'), 0));
    pen.fillStyle = dent;
    pen.fillRect(x * width - r * unit, y * height - r * unit, r * 2 * unit, r * 2 * unit);
  }
  // Daylight, where there are holes.
  for (const [x, y, r] of [[0.31, 0.11, 2.2], [0.327, 0.128, 1.2], [0.74, 0.86, 1.8], [0.93, 0.42, 1.4], [0.055, 0.66, 1.6]] as const) {
    const [px, py] = [x * width, y * height];
    const shine = pen.createRadialGradient(px, py, 0, px, py, r * 9 * unit);
    shine.addColorStop(0, clear(hex('glow_warm'), 0.95));
    shine.addColorStop(0.12, clear(hex('glow_warm'), 0.8));
    shine.addColorStop(0.2, clear(hex('glow_warm'), 0.2));
    shine.addColorStop(1, clear(hex('glow_warm'), 0));
    pen.fillStyle = shine;
    pen.fillRect(px - r * 9 * unit, py - r * 9 * unit, r * 18 * unit, r * 18 * unit);
  }
  // It gets darker towards the drum, and lighter from the gap below.
  const falls = pen.createLinearGradient(0, 0, 0, height);
  falls.addColorStop(0, clear(hex('soot'), 0.6));
  falls.addColorStop(0.25, clear(hex('soot'), 0.12));
  falls.addColorStop(0.8, clear(hex('soot'), 0.1));
  falls.addColorStop(1, clear(hex('soot'), 0.34));
  pen.fillStyle = falls;
  pen.fillRect(0, 0, width, height);
}

export class Shutter {
  readonly element = h('div.shutter');
  readonly on = h('div.chalked');
  readonly #canvas = document.createElement('canvas');
  readonly #rail = h('div.rail');
  readonly #desk: Desk;
  readonly #options: ShutterOptions;
  #size = '';
  #shut = false;
  /** How far below its place it hangs, in pixels. */
  #low = 0;

  constructor(desk: Desk, options: ShutterOptions) {
    this.#desk = desk;
    this.#options = options;
    this.element.append(this.#canvas, this.#rail, this.on);
  }

  get height(): number {
    return window.innerHeight * this.#options.down;
  }

  /** Only if the window has changed, or `anyway`, when the letters have arrived. */
  draw(anyway = false): void {
    const size = `${window.innerWidth} ${window.innerHeight}`;
    if (size === this.#size && !anyway) return;
    this.#size = size;
    this.element.style.height = `${this.height}px`;
    const painted = this.#options.painted === true;
    const above = painted ? this.#above : 0;
    this.#canvas.style.top = `${-above}px`;
    draw(this.#canvas, window.innerWidth, Math.ceil(this.height) + above, this.#desk.unitOf(this.#desk.screens), painted, above);
    if (this.#shut) this.#hang(this.#above);
  }

  #hang(low: number): void {
    this.#low = low;
    this.element.style.transform = `translateY(${low}px)`;
  }

  get #above(): number {
    return Math.ceil(window.innerHeight - this.height);
  }

  /** Lets it hang down to the floor. */
  shut(): this {
    this.#shut = true;
    return this;
  }

  /** From the floor to where it belongs, by the arms of somebody who has done it every morning. */
  raise(step?: (t: number) => void): void {
    this.#shut = false;
    this.draw();
    this.#desk.sound('shutter.up', this.element, 0.6);
    this.#desk.motion.run(this, 'opening', 620, (t) => 1 - (1 - t) ** 2.4, (t) => {
      this.#hang(this.#above * (1 - t));
      step?.(t);
    });
  }

  down(done?: () => void): void {
    this.draw();
    const { height } = this;
    this.#desk.sound('shutter.down', this.element, this.#options.down);
    this.#desk.motion.run(this, 'pose', 190, drops, (t) => this.#hang(-height * (1 - t)), done);
  }

  /** From where it belongs down to the floor. */
  fall(done?: () => void): void {
    this.#desk.sound('shutter.down', this.element, this.#options.down);
    this.#desk.motion.run(this, 'pose', 170, drops, (t) => this.#hang(this.#above * t), done);
  }

  up(done?: () => void): void {
    // From wherever it hangs, also when it was only just on its way there.
    this.#desk.motion.stop(this);
    this.#shut = false;
    const from = this.#low;
    const way = this.height * 1.04 + from;
    this.#desk.sound('shutter.up', this.element, this.#options.down);
    this.element.classList.add('answered');
    this.#desk.motion.run(this, 'pose', 190, leaves, (t) => this.#hang(from - way * t), () => {
      this.element.remove();
      done?.();
    });
  }
}
