// The performance overlay (a setting, off by default; its key is the backquote).
// A small box at the left edge with what a player reporting a slow game, or a
// tester, wants to read: frames a second, the frame time (mean and worst of the
// last second), the renderer's own CPU time, draw calls and triangles, the
// rules' ticks a second, the picture's size in pixels and the quality preset.
// It only reads; it is updated twice a second, so it does not flicker or cost.
// Job M7-7 grows it (the run-log export beside it).

import { fmtFixed, fmtInt, t } from '../i18n/index.ts';
import { el } from './dom.ts';

/** What the game hands the overlay each frame while it is on. */
export interface PerfReading {
  /** Draw calls and triangles of the frame, and the renderer's CPU time for it (milliseconds). */
  calls: number;
  triangles: number;
  cpuMs: number;
  /** Ticks the rules have run since the page opened (the overlay counts the ones in each second). */
  ticks: number;
  /** The drawing buffer, pixels. */
  width: number;
  height: number;
  preset: string;
}

/** Seconds between two redraws of the numbers. */
const EVERY = 0.5;

export class PerfOverlay {
  readonly root: HTMLElement;
  private readonly lines: HTMLElement[] = [];
  private on = false;
  private acc = 0;
  private frames = 0;
  private worst = 0;
  private cpu = 0;
  private ticks0 = -1;
  private last: PerfReading | null = null;

  constructor(parent: HTMLElement) {
    this.root = el('div', 'hud-perf hidden', parent);
    this.root.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 4; i++) this.lines.push(el('div', 'perf-line', this.root));
  }

  relabel(): void {
    if (this.on && this.last) this.draw(this.last, Math.max(this.acc, EVERY));
  }

  /** Every display frame: `r` is null while the overlay is off. */
  update(dt: number, r: PerfReading | null): void {
    if (!r) {
      if (this.on) {
        this.on = false;
        this.root.classList.add('hidden');
      }
      return;
    }
    if (!this.on) {
      this.on = true;
      this.acc = 0;
      this.frames = 0;
      this.worst = 0;
      this.cpu = 0;
      this.ticks0 = r.ticks;
      this.root.classList.remove('hidden');
      this.draw(r, 0);
    }
    this.acc += dt;
    this.frames++;
    this.worst = Math.max(this.worst, dt);
    this.cpu += r.cpuMs;
    this.last = r;
    if (this.acc >= EVERY) {
      this.draw(r, this.acc);
      this.acc = 0;
      this.frames = 0;
      this.worst = 0;
      this.cpu = 0;
      this.ticks0 = r.ticks;
    }
  }

  private draw(r: PerfReading, span: number): void {
    const n = Math.max(1, this.frames);
    const fps = span > 0 ? this.frames / span : 0;
    const mean = span > 0 ? (span / n) * 1000 : 0;
    const tps = span > 0 ? (r.ticks - this.ticks0) / span : 0;
    this.lines[0].textContent = t('perf.fps', { v: fmtInt(Math.round(fps)), ms: fmtFixed(mean, 1), worst: fmtFixed(this.worst * 1000, 1) });
    this.lines[1].textContent = t('perf.cpu', { ms: fmtFixed(this.cpu / n, 1), ticks: fmtInt(Math.round(tps)) });
    this.lines[2].textContent = t('perf.draw', { calls: fmtInt(r.calls), tris: fmtInt(Math.round(r.triangles / 1000)) });
    const preset = r.preset === 'low' || r.preset === 'medium' || r.preset === 'high' ? t(`set.preset.${r.preset}`) : r.preset;
    this.lines[3].textContent = t('perf.size', { w: String(r.width), h: String(r.height), preset });
  }
}
