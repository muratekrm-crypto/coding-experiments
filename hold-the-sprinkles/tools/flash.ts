// Flashes on captured frames, for the reduced-flashing tests (docs/SPEC.md,
// "Reduce flashing"): no more than three flashes in any second, where a flash
// is a pair of opposite swings of 10% or more of full relative luminance across
// more than a quarter of a 10-degree field of view (about 341 x 256 px on a
// 1024 x 768 view).
//
// Each pixel's relative luminance is followed frame by frame. A pixel swings
// when it has moved at least FLASH_SWING from its last turning point, the
// other way from its swing before. A field-sized window swings when more than
// FLASH_SHARE of its pixels swung the same way within CONCURRENT seconds of
// each other, and it too must swing the other way before it can swing again.
// A flash is a pair of opposite window swings, so the meter reports the most
// swings any window made in any one second, and half that as flashes. A
// spreading change (a cleared patch of glaze appearing ring by ring) swings each
// pixel once and is not a flash; a large area going bright and dark again is.

export const FLASH_SWING = 0.1;
export const FLASH_SHARE = 0.25;
export const FLASHES_PER_SECOND = 3;
/** The 10-degree field on a 1024 x 768 view, pixels. */
export const FIELD_W = 341;
export const FIELD_H = 256;
/** Pixels that swing within this many seconds of each other swing together. */
export const CONCURRENT = 0.1;

export interface FlashReport {
  frames: number;
  /** The most swings any window made in any one second. */
  maxSwings: number;
  /** maxSwings / 2: pairs of opposite swings. */
  flashesPerSecond: number;
  /** The window (top left, pixels) and the frame that ended its worst second, or null when nothing swung. */
  worst: { x: number; y: number; frame: number } | null;
  /** The largest share of any window that swung the same way together, 0..1. */
  maxShare: number;
}

/** sRGB byte to linear light. */
const LINEAR = Float32Array.from({ length: 256 }, (_, i) => {
  const c = i / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});

/** Relative luminance of an sRGB colour given as bytes. */
export function luminance(r: number, g: number, b: number): number {
  return 0.2126 * LINEAR[r] + 0.7152 * LINEAR[g] + 0.0722 * LINEAR[b];
}

export interface FlashOptions {
  fieldW?: number;
  fieldH?: number;
  /** Step between window positions, pixels. */
  step?: number;
}

export class FlashMeter {
  readonly width: number;
  readonly height: number;
  readonly fps: number;
  private readonly fw: number;
  private readonly fh: number;
  private readonly step: number;
  private readonly lo: Float32Array;
  private readonly hi: Float32Array;
  private readonly dir: Int8Array;
  private readonly lastUp: Int32Array;
  private readonly lastDown: Int32Array;
  private readonly sumUp: Int32Array;
  private readonly sumDown: Int32Array;
  private readonly winX: number[] = [];
  private readonly winY: number[] = [];
  private readonly winDir: Int8Array;
  private readonly winSwings: number[][];
  private frame = 0;
  private maxSwings = 0;
  private maxShare = 0;
  private worst: FlashReport['worst'] = null;

  constructor(width: number, height: number, fps: number, opts: FlashOptions = {}) {
    this.width = width;
    this.height = height;
    this.fps = fps;
    this.fw = Math.min(width, opts.fieldW ?? FIELD_W);
    this.fh = Math.min(height, opts.fieldH ?? FIELD_H);
    this.step = opts.step ?? 16;
    const n = width * height;
    this.lo = new Float32Array(n);
    this.hi = new Float32Array(n);
    this.dir = new Int8Array(n);
    this.lastUp = new Int32Array(n).fill(-1e9);
    this.lastDown = new Int32Array(n).fill(-1e9);
    this.sumUp = new Int32Array((width + 1) * (height + 1));
    this.sumDown = new Int32Array((width + 1) * (height + 1));
    const xs: number[] = [];
    for (let x = 0; x + this.fw <= width; x += this.step) xs.push(x);
    if (xs[xs.length - 1] !== width - this.fw) xs.push(width - this.fw);
    const ys: number[] = [];
    for (let y = 0; y + this.fh <= height; y += this.step) ys.push(y);
    if (ys[ys.length - 1] !== height - this.fh) ys.push(height - this.fh);
    for (const y of ys) {
      for (const x of xs) {
        this.winX.push(x);
        this.winY.push(y);
      }
    }
    this.winDir = new Int8Array(this.winX.length);
    this.winSwings = this.winX.map(() => []);
  }

  /** Add the next frame: four bytes a pixel (sRGB), top row first, the meter's size. */
  push(rgba: Uint8Array): void {
    const { width: w, height: h } = this;
    if (rgba.length < w * h * 4) throw new Error(`frame ${this.frame} is smaller than ${w} x ${h}`);
    const f = this.frame;
    const near = Math.max(1, Math.round(CONCURRENT * this.fps));
    const { lo, hi, dir, lastUp, lastDown, sumUp, sumDown } = this;
    const W1 = w + 1;
    for (let y = 0; y < h; y++) {
      let rowUp = 0;
      let rowDown = 0;
      for (let x = 0; x < w; x++) {
        const p = y * w + x;
        const q = p * 4;
        const lum = 0.2126 * LINEAR[rgba[q]] + 0.7152 * LINEAR[rgba[q + 1]] + 0.0722 * LINEAR[rgba[q + 2]];
        if (f === 0) {
          lo[p] = lum;
          hi[p] = lum;
        } else {
          if (lum < lo[p]) lo[p] = lum;
          if (lum > hi[p]) hi[p] = lum;
          if (dir[p] !== 1 && lum - lo[p] >= FLASH_SWING) {
            dir[p] = 1;
            lastUp[p] = f;
            lo[p] = lum;
            hi[p] = lum;
          } else if (dir[p] !== -1 && hi[p] - lum >= FLASH_SWING) {
            dir[p] = -1;
            lastDown[p] = f;
            lo[p] = lum;
            hi[p] = lum;
          }
        }
        rowUp += f - lastUp[p] < near ? 1 : 0;
        rowDown += f - lastDown[p] < near ? 1 : 0;
        const at = (y + 1) * W1 + (x + 1);
        sumUp[at] = sumUp[at - W1] + rowUp;
        sumDown[at] = sumDown[at - W1] + rowDown;
      }
    }
    const area = this.fw * this.fh;
    const window = this.fps;
    for (let k = 0; k < this.winX.length; k++) {
      const x0 = this.winX[k];
      const y0 = this.winY[k];
      const x1 = x0 + this.fw;
      const y1 = y0 + this.fh;
      const box = (s: Int32Array): number => s[y1 * W1 + x1] - s[y0 * W1 + x1] - s[y1 * W1 + x0] + s[y0 * W1 + x0];
      const up = box(sumUp) / area;
      const down = box(sumDown) / area;
      if (up > this.maxShare) this.maxShare = up;
      if (down > this.maxShare) this.maxShare = down;
      let swung = 0;
      if (this.winDir[k] !== 1 && up > FLASH_SHARE) swung = 1;
      else if (this.winDir[k] !== -1 && down > FLASH_SHARE) swung = -1;
      if (swung === 0) continue;
      this.winDir[k] = swung;
      const s = this.winSwings[k];
      s.push(f);
      while (s.length > 0 && s[0] <= f - window) s.shift();
      if (s.length > this.maxSwings) {
        this.maxSwings = s.length;
        this.worst = { x: x0, y: y0, frame: f };
      }
    }
    this.frame++;
  }

  report(): FlashReport {
    return { frames: this.frame, maxSwings: this.maxSwings, flashesPerSecond: this.maxSwings / 2, worst: this.worst, maxShare: this.maxShare };
  }
}
