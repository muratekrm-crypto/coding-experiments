// The performance overlay (a setting, off by default; its key is the backquote).
// A small box in the right-hand column with what the brief asks of it ("frame
// time (median and 95th percentile), tick time, draw calls, triangles, live
// instances, long frames") and what a player reporting a slow game, or a
// tester, also wants to read: frames a second, the frame's script time and the
// renderer's part of it, the picture's size in pixels, the quality preset and
// the render scale in use.
// The data attributes (below) also carry the rules' ticks a second and how
// many of the instances are the near field's sprinkle pieces.
//
// Frame time is the time between one display frame and the next, as the player
// sees it. The figures are over the last PERF_WINDOW_MS of frames (at most
// PERF_CAP of them), kept in fixed rings; the numbers are worked out and
// redrawn twice a second, so they do not flicker. A long frame is one over
// LONG_FRAME_MS; they are counted in the window and since the overlay was
// turned on. Frames on the title (drawn a few times a second on purpose) and
// the first frame after the page was hidden are not timed. The same figures are
// written on the box as data attributes, for a test or a tester's script to
// read as plain numbers. It only reads; nothing is measured while it is off,
// and nothing grows while it is on.

import { fmtCount, fmtFixed, fmtInt, t } from '../i18n/index.ts';
import { el } from './dom.ts';

/** What the game hands the overlay each frame while it is on. */
export interface PerfReading {
  /** Milliseconds since the frame before began (0 for the first). */
  frameMs: number;
  /** The frame before's own work, start to end (milliseconds). */
  workMs: number;
  /** Time spent in the rules' step this frame (milliseconds), and the ticks it ran. */
  tickMs: number;
  ticks: number;
  /** The title is up: the world is drawn a few times a second on purpose. */
  quiet: boolean;
  /** Draw calls and triangles of the frame, and the renderer's CPU time for it (milliseconds). */
  calls: number;
  triangles: number;
  cpuMs: number;
  /** Instances of every instanced draw in the frame, and of them the near field's sprinkle pieces. */
  instances: number;
  pieces: number;
  /** The drawing buffer, pixels. */
  width: number;
  height: number;
  preset: string;
  /** The render scale in use, percent (the player's own, or what Automatic has come to). */
  scale: number;
}

/** The figures are over the frames of the last this many milliseconds. */
export const PERF_WINDOW_MS = 5000;
/** At most this many frames are kept (five seconds at about 200 frames a second). */
export const PERF_CAP = 1024;
/** A frame longer than this is a long frame (milliseconds). */
export const LONG_FRAME_MS = 50;
/** Milliseconds between two redraws of the numbers. */
const EVERY_MS = 500;
const LINES = 8;

/** The overlay's figures as last worked out. */
export interface PerfFigures {
  /** Frames in the window, and the time they cover (milliseconds). */
  frames: number;
  windowMs: number;
  /** Frame time, median and 95th percentile (nearest rank), milliseconds; frames a second. */
  medianMs: number;
  p95Ms: number;
  fps: number;
  /** Long frames in the window, and since the overlay was turned on. */
  long: number;
  longAll: number;
  /** The rules: milliseconds a tick, their share of the frame time (percent), ticks a second. */
  tickMs: number;
  tickShare: number;
  tps: number;
  /** A frame's script time and the renderer's part of it, milliseconds (means over the window). */
  scriptMs: number;
  drawMs: number;
  calls: number;
  triangles: number;
  instances: number;
  pieces: number;
}

export class PerfOverlay {
  readonly root: HTMLElement;
  private readonly lines: HTMLElement[] = [];
  private on = false;
  private readonly frame = new Float32Array(PERF_CAP);
  private readonly tick = new Float32Array(PERF_CAP);
  private readonly tickN = new Uint8Array(PERF_CAP);
  private readonly work = new Float32Array(PERF_CAP);
  private readonly draw = new Float32Array(PERF_CAP);
  private readonly sorted = new Float32Array(PERF_CAP);
  private head = 0;
  private count = 0;
  private acc = 0;
  private longAll = 0;
  private skipNext = false;
  private last: PerfReading | null = null;
  readonly figures: PerfFigures = { frames: 0, windowMs: 0, medianMs: 0, p95Ms: 0, fps: 0, long: 0, longAll: 0, tickMs: 0, tickShare: 0, tps: 0, scriptMs: 0, drawMs: 0, calls: 0, triangles: 0, instances: 0, pieces: 0 };

  constructor(parent: HTMLElement) {
    this.root = el('div', 'hud-perf hidden', parent);
    this.root.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < LINES; i++) this.lines.push(el('div', 'perf-line', this.root));
    // the first frame after the page comes back measures the time it was hidden, not a frame
    document.addEventListener('visibilitychange', () => {
      this.skipNext = true;
    });
  }

  relabel(): void {
    if (this.on && this.last) this.show(this.last);
  }

  /** Every display frame: `r` is null while the overlay is off. */
  update(_dt: number, r: PerfReading | null): void {
    if (!r) {
      if (this.on) {
        this.on = false;
        this.root.classList.add('hidden');
      }
      return;
    }
    this.last = r;
    if (!this.on) {
      this.on = true;
      this.head = 0;
      this.count = 0;
      this.acc = 0;
      this.longAll = 0;
      this.root.classList.remove('hidden');
      this.compute(r);
      this.show(r);
      // the interval up to this frame began while the overlay was off: it is not one of its frames
      return;
    }
    if (r.quiet) {
      this.count = 0;
      this.head = 0;
    } else if (this.skipNext || r.frameMs <= 0) {
      this.skipNext = false;
    } else {
      const h = this.head;
      this.frame[h] = r.frameMs;
      this.tick[h] = r.tickMs;
      this.tickN[h] = Math.min(255, r.ticks);
      this.work[h] = r.workMs;
      this.draw[h] = r.cpuMs;
      this.head = (h + 1) % PERF_CAP;
      if (this.count < PERF_CAP) this.count++;
      if (r.frameMs > LONG_FRAME_MS) this.longAll++;
    }
    this.acc += Math.max(0, r.frameMs);
    if (this.acc >= EVERY_MS) {
      this.acc = 0;
      this.compute(r);
      this.show(r);
    }
  }

  /** Work the figures out over the window: the newest frames back to PERF_WINDOW_MS. */
  private compute(r: PerfReading): void {
    const f = this.figures;
    let n = 0;
    let span = 0;
    let tickMs = 0;
    let ticks = 0;
    let work = 0;
    let draw = 0;
    let long = 0;
    let i = this.head;
    while (n < this.count && span < PERF_WINDOW_MS) {
      i = (i + PERF_CAP - 1) % PERF_CAP;
      const ms = this.frame[i];
      this.sorted[n] = ms;
      span += ms;
      tickMs += this.tick[i];
      ticks += this.tickN[i];
      work += this.work[i];
      draw += this.draw[i];
      if (ms > LONG_FRAME_MS) long++;
      n++;
    }
    // the slots not in the window sort to the end
    this.sorted.fill(Number.POSITIVE_INFINITY, n);
    this.sorted.sort();
    f.frames = n;
    f.windowMs = span;
    f.medianMs = n > 0 ? this.sorted[Math.ceil(0.5 * n) - 1] : 0;
    f.p95Ms = n > 0 ? this.sorted[Math.ceil(0.95 * n) - 1] : 0;
    f.fps = span > 0 ? (n * 1000) / span : 0;
    f.long = long;
    f.longAll = this.longAll;
    f.tickMs = ticks > 0 ? tickMs / ticks : 0;
    f.tickShare = span > 0 ? (tickMs / span) * 100 : 0;
    f.tps = span > 0 ? (ticks * 1000) / span : 0;
    f.scriptMs = n > 0 ? work / n : 0;
    f.drawMs = n > 0 ? draw / n : 0;
    f.calls = r.calls;
    f.triangles = r.triangles;
    f.instances = r.instances;
    f.pieces = r.pieces;
    // the figures as plain numbers, unrounded, for a test or a tester's script
    const d = this.root.dataset;
    d.frames = String(n);
    d.windowMs = String(span);
    d.medianMs = String(f.medianMs);
    d.p95Ms = String(f.p95Ms);
    d.fps = String(f.fps);
    d.long = String(long);
    d.longAll = String(this.longAll);
    d.tickMs = String(f.tickMs);
    d.tickShare = String(f.tickShare);
    d.tps = String(f.tps);
    d.scriptMs = String(f.scriptMs);
    d.drawMs = String(f.drawMs);
    d.calls = String(r.calls);
    d.triangles = String(r.triangles);
    d.instances = String(r.instances);
    d.pieces = String(r.pieces);
    d.scale = String(r.scale);
  }

  private show(r: PerfReading): void {
    const f = this.figures;
    const ms1 = (x: number): string => fmtFixed(x, 1);
    this.lines[0].textContent = t('perf.frame', { med: ms1(f.medianMs), fps: fmtInt(Math.round(f.fps)) });
    this.lines[1].textContent = t('perf.p95', { ms: ms1(f.p95Ms) });
    this.lines[2].textContent = t('perf.long', { ms: fmtInt(LONG_FRAME_MS), n: fmtInt(f.long), secs: fmtInt(Math.max(1, Math.round(f.windowMs / 1000))), all: fmtInt(f.longAll) });
    // a tick early in a shift takes microseconds, late in one about a millisecond
    this.lines[3].textContent = t('perf.tick', { ms: fmtFixed(f.tickMs, f.tickMs < 0.1 ? 3 : 2), share: ms1(f.tickShare) });
    this.lines[4].textContent = t('perf.cpu', { ms: ms1(f.scriptMs), draw: ms1(f.drawMs) });
    this.lines[5].textContent = t('perf.draw', { calls: fmtInt(r.calls), tris: fmtCount(r.triangles) });
    this.lines[6].textContent = t('perf.inst', { n: fmtCount(r.instances) });
    const preset = r.preset === 'low' || r.preset === 'medium' || r.preset === 'high' ? t(`set.preset.${r.preset}`) : r.preset;
    this.lines[7].textContent = t('perf.size', { w: String(r.width), h: String(r.height), preset, scale: t('unit.pct', { v: fmtInt(r.scale) }) });
  }
}
