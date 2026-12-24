/** The tape recorder on the bench. Its needle shows what really leaves for the loudspeakers. */
import type { Lang, Tape } from '../content/listen.ts';
import { board, cutOut, dusty, OAK, penFor, seedOf } from './paint.ts';
import type { Pen } from './paint.ts';

const HEIGHT = 158;
/** dB at the left and the right end of the needle's way. */
const QUIET = -54;
const LOUD = -4;
const NEEDLE = 2048;

export class Recorder {
  readonly #canvas: HTMLCanvasElement;
  readonly #body = document.createElement('canvas');
  #wave = new Float32Array(0);
  #needle = 0;
  #turn = 0;
  #shown = '';
  /** The loudest sample since this tape began, and how loud it is just now, in dB. */
  peak = 0;
  level = -Infinity;

  constructor(canvas: HTMLCanvasElement) {
    this.#canvas = canvas;
  }

  draw(dt: number, tap: AnalyserNode | null, runs: boolean, tape: Tape, look: { paper: string; brand: string }, lang: Lang): void {
    const width = this.#canvas.clientWidth;
    if (width === 0) return;
    const wanted = [width, tape.id, lang, devicePixelRatio, document.fonts.status].join();
    if (wanted !== this.#shown) {
      this.#shown = wanted;
      this.#paint(width, tape.name[lang], look, seedOf(tape.id));
      penFor(this.#canvas, width, HEIGHT);
      this.#canvas.style.width = '';
    }
    let power = 0;
    if (tap) {
      if (this.#wave.length !== tap.fftSize) this.#wave = new Float32Array(tap.fftSize);
      tap.getFloatTimeDomainData(this.#wave);
      // The needle follows the last twentieth of a second. A peak may have passed between two frames.
      const latest = this.#wave.length - NEEDLE;
      this.#wave.forEach((x, i) => {
        if (i >= latest) power += (x * x) / NEEDLE;
        this.peak = Math.max(this.peak, Math.abs(x));
      });
    }
    this.level = power > 0 ? 10 * Math.log10(power) : -Infinity;
    const goal = Math.min(1, Math.max(0, (Math.max(-120, this.level) - QUIET) / (LOUD - QUIET)));
    this.#needle += (goal - this.#needle) * Math.min(1, dt * (goal > this.#needle ? 22 : 7));
    if (runs) this.#turn += dt * 2.6;

    const dense = this.#canvas.width / width;
    const pen = this.#canvas.getContext('2d')!;
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.drawImage(this.#body, 0, 0);
    pen.setTransform(dense, 0, 0, dense, 0, 0);
    const { x, y, w } = this.#cassette(width);
    this.#reel(pen, x + w * 0.31, y + 62, 1);
    this.#reel(pen, x + w * 0.69, y + 62, 0.86);
    this.#meter(pen, 74, 62);
  }

  #cassette(width: number): { x: number; y: number; w: number } {
    const w = Math.min(214, width - 176);
    return { x: width - w - 26, y: 22, w };
  }

  #paint(width: number, name: string, { paper, brand }: { paper: string; brand: string }, seed: number): void {
    const pen = penFor(this.#body, width, HEIGHT);
    // A grey-green box that has been knocked off this bench more than once.
    const body = pen.createLinearGradient(0, 0, 0, HEIGHT);
    body.addColorStop(0, '#59605a');
    body.addColorStop(0.08, '#454b46');
    body.addColorStop(1, '#2d312e');
    pen.fillStyle = body;
    pen.fill(cutOut(2, 3, width - 4, HEIGHT - 4, 5, 1.6));
    dusty(pen, 3, 4, width - 6, HEIGHT - 6, 0.7);
    pen.fillStyle = '#1b1d1b';
    pen.fillRect(12, 108, 126, 38);
    pen.fillStyle = '#0a0b0a';
    for (let row = 0; row < 5; row++) for (let k = 0; k < 17; k++) {
      pen.beginPath();
      pen.arc(18 + k * 7.1 + (row % 2) * 3, 114 + row * 6.6, 1.9, 0, 7);
      pen.fill();
      pen.fillStyle = row === 2 && k === 9 ? '#6b6558' : '#050605';
    }
    // The meter's face.
    pen.fillStyle = '#0e0c0a';
    pen.fillRect(12, 14, 126, 86);
    pen.fillStyle = '#ecdca8';
    pen.fillRect(16, 18, 118, 78);
    dusty(pen, 16, 18, 118, 78);
    pen.lineWidth = 1.4;
    for (let k = 0; k <= 10; k++) {
      const a = -2.42 + (k / 10) * 1.7;
      pen.strokeStyle = k > 7 ? '#c4412e' : '#24303f';
      const long = k % 5 === 0 ? 9 : 5;
      pen.beginPath();
      pen.moveTo(74 + Math.cos(a) * 54, 92 + Math.sin(a) * 58);
      pen.lineTo(74 + Math.cos(a) * (54 + long), 92 + Math.sin(a) * (58 + long));
      pen.stroke();
    }
    // The door, with the cassette behind it.
    const { x, y, w } = this.#cassette(width);
    pen.fillStyle = '#0c0b0a';
    pen.fillRect(x - 10, y - 10, w + 20, 136);
    pen.fillStyle = '#25211e';
    pen.fill(cutOut(x, y, w, 116, 8, 0.5));
    pen.fillStyle = paper;
    pen.fill(cutOut(x + 9, y + 8, w - 18, 80, seed, 1));
    dusty(pen, x + 9, y + 8, w - 18, 80);
    pen.fillStyle = brand;
    pen.fillRect(x + 9, y + 34, w - 18, 5);
    pen.fillRect(x + 9, y + 82, w - 18, 5);
    pen.fillStyle = '#1a1714';
    pen.fillRect(x + w * 0.16, y + 46, w * 0.68, 32);
    pen.fillStyle = '#4a2f1c';
    for (const [at, r] of [[0.31, 22], [0.69, 17]] as const) {
      pen.save();
      pen.beginPath();
      pen.rect(x + w * 0.16, y + 46, w * 0.68, 32);
      pen.clip();
      pen.beginPath();
      pen.arc(x + w * at, y + 62, r, 0, 7);
      pen.fill();
      pen.restore();
    }
    pen.fillStyle = '#24303f';
    pen.font = '19px Marker, sans-serif';
    pen.textBaseline = 'alphabetic';
    pen.save();
    pen.translate(x + 16, y + 29);
    pen.rotate(-0.012);
    pen.scale(Math.min(1, (w - 34) / pen.measureText(name).width), 1);
    pen.fillText(name, 0, 0);
    pen.restore();
    for (const [a, b] of [[7, 7], [w - 7, 7], [7, 109], [w - 7, 109]] as const) {
      pen.fillStyle = '#5b5349';
      pen.beginPath();
      pen.arc(x + a, y + b, 2.4, 0, 7);
      pen.fill();
    }
    pen.fillStyle = 'rgba(255,255,255,.055)';
    pen.beginPath();
    pen.moveTo(x + w * 0.5, y - 10);
    pen.lineTo(x + w * 0.76, y - 10);
    pen.lineTo(x + w * 0.44, y + 126);
    pen.lineTo(x + w * 0.18, y + 126);
    pen.fill();
    board(pen, 0, HEIGHT - 5, width, 5, OAK, 3);
  }

  #reel(pen: Pen, x: number, y: number, pace: number): void {
    pen.fillStyle = '#e9dfc6';
    pen.beginPath();
    pen.arc(x, y, 9.5, 0, 7);
    pen.fill();
    pen.fillStyle = '#17120f';
    pen.beginPath();
    pen.arc(x, y, 6, 0, 7);
    pen.fill();
    pen.strokeStyle = '#e9dfc6';
    pen.lineWidth = 2.2;
    for (let k = 0; k < 6; k++) {
      const a = this.#turn * pace + (k * Math.PI) / 3;
      pen.beginPath();
      pen.moveTo(x + Math.cos(a) * 3.6, y + Math.sin(a) * 3.6);
      pen.lineTo(x + Math.cos(a) * 7, y + Math.sin(a) * 7);
      pen.stroke();
    }
  }

  #meter(pen: Pen, x: number, top: number): void {
    const a = -2.42 + this.#needle * 1.7;
    pen.save();
    pen.beginPath();
    pen.rect(16, 18, 118, 78);
    pen.clip();
    pen.strokeStyle = 'rgba(60,40,10,.25)';
    pen.lineWidth = 2;
    pen.beginPath();
    pen.moveTo(x + 2, top + 38);
    pen.lineTo(x + 2 + Math.cos(a) * 60, top + 33 + Math.sin(a) * 64);
    pen.stroke();
    pen.strokeStyle = '#1d1b1a';
    pen.lineWidth = 1.6;
    pen.beginPath();
    pen.moveTo(x, top + 36);
    pen.lineTo(x + Math.cos(a) * 60, top + 30 + Math.sin(a) * 64);
    pen.stroke();
    pen.fillStyle = '#1d1b1a';
    pen.beginPath();
    pen.arc(x, top + 36, 9, 0, 7);
    pen.fill();
    pen.restore();
  }
}
