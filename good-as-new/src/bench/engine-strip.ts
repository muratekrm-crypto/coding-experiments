/**
 * The last seconds of sound as ink on a strip of paper. Low pitches are at the bottom, with as
 * much room for each octave as the ear gives it.
 */
const SECONDS = 9;
const LOW = 20;
const HIGH = 14000;
const PAPER = [233, 223, 198] as const;
const INK = [36, 34, 44] as const;
const MARKS = [50, 100, 200, 400, 800, 1600, 3200, 6400] as const;
/** dB that leave the paper white, and that make it black. */
const WHITE = -88;
const BLACK = -40;
const MARGIN = 58;

export class Strip {
  readonly #canvas: HTMLCanvasElement;
  readonly #pen: CanvasRenderingContext2D;
  #levels = new Float32Array(0);
  #at = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.#canvas = canvas;
    this.#pen = canvas.getContext('2d', { alpha: false })!;
  }

  draw(tap: AnalyserNode | null, dt: number, rpm: number): void {
    const canvas = this.#canvas;
    const pen = this.#pen;
    const dense = Math.min(2, devicePixelRatio);
    const width = Math.round(canvas.clientWidth * dense);
    const height = Math.round(canvas.clientHeight * dense);
    if (canvas.width !== width || canvas.height !== height) {
      Object.assign(canvas, { width, height });
      pen.fillStyle = `rgb(${PAPER.join()})`;
      pen.fillRect(0, 0, width, height);
      this.#labels(dense, height);
    }
    if (!tap || tap.context.state !== 'running') return;
    if (this.#levels.length !== tap.frequencyBinCount) this.#levels = new Float32Array(tap.frequencyBinCount);
    const levels = this.#levels as Float32Array<ArrayBuffer>;
    tap.getFloatFrequencyData(levels);

    // Whole pixels only, or the paper would blur as it moves.
    const room = width - MARGIN * dense;
    this.#at += (dt * room) / SECONDS;
    const move = Math.floor(this.#at);
    if (move === 0) return;
    this.#at -= move;
    const left = Math.round(MARGIN * dense);
    pen.drawImage(canvas, left + move, 0, room - move, height, left, 0, room - move, height);
    const column = pen.createImageData(1, height);
    const step = tap.context.sampleRate / tap.fftSize;
    for (let y = 0; y < height; y++) {
      const hz = LOW * (HIGH / LOW) ** (1 - (y + 0.5) / height);
      const bin = hz / step;
      const i = Math.floor(bin);
      // Complete silence is minus infinity.
      const low = Math.max(-200, levels[i]!);
      const db = low + (Math.max(-200, levels[i + 1]!) - low) * (bin - i);
      // Higher up a strip of paper covers more bins, and the energy in them adds up.
      const lifted = db + 2 * Math.max(0, Math.log2(hz / 200));
      const dark = Math.max(0, Math.min(1, (lifted - WHITE) / (BLACK - WHITE))) ** 2;
      for (let c = 0; c < 3; c++) column.data[y * 4 + c] = PAPER[c]! + (INK[c]! - PAPER[c]!) * dark;
      column.data[y * 4 + 3] = 255;
    }
    for (let k = 1; k <= move; k++) pen.putImageData(column, width - k, 0);
    // A fine red line where the firing beat has to be, to see that it is.
    if (rpm > 640) {
      const y = height * (1 - Math.log(rpm / 30 / LOW) / Math.log(HIGH / LOW));
      pen.fillStyle = '#c4412e';
      pen.fillRect(width - move, Math.round(y), move, Math.round(dense));
    }
  }

  #labels(dense: number, height: number): void {
    const pen = this.#pen;
    pen.fillStyle = `rgb(${INK.join()})`;
    pen.font = `${11.5 * dense}px "Avenir Next", "Gill Sans", "Trebuchet MS", "Noto Sans", sans-serif`;
    pen.textAlign = 'right';
    pen.textBaseline = 'middle';
    for (const hz of MARKS) {
      const y = height * (1 - Math.log(hz / LOW) / Math.log(HIGH / LOW));
      pen.fillText(hz === 50 ? '50 Hz' : String(hz), (MARGIN - 12) * dense, y);
      pen.fillRect((MARGIN - 7) * dense, Math.round(y), 4 * dense, Math.max(1, dense / 2));
    }
  }
}
