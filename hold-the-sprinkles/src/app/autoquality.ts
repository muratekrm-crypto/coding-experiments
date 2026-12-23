// What the graphics settings' Automatic does (docs/SPEC.md, "Performance"; job
// M7-8): runs the two-second benchmark behind the title the first time, keeps
// what it chose for this device, and while the player works lowers and raises
// the resolution. The choosing itself is arithmetic in src/platform/quality.ts;
// here is when to measure, when to let go of what was measured, and when the
// answer reaches the picture.
//
// A new preset or scale is handed to the renderer only at the start of a frame,
// before it is drawn: changing the canvas's size empties it, and a frame drawn
// before the change would be shown empty.

import { Benchmark, QualityRecord, Scaler, deviceKey, isSoftware, type FrameCost, type QualityChoice } from '../platform/quality.ts';
import type { KeyValueStore, Settings } from '../platform/settings.ts';
import type { PresetId } from '../render/renderer.ts';

/** Where the player is: on the title, on a break (the world stands still behind the card), or at work. */
export type Place = 'title' | 'break' | 'work';

/** What the three times are read with; the tests put their own in its place. */
export interface Meter {
  /** Milliseconds from the start of the last frame to the start of this one. */
  interval(measured: number): number;
  /** The frame's own work on the page's thread, milliseconds. */
  script(measured: number): number;
  /** One draw of the picture made to finish, milliseconds. */
  picture(): number;
}

export interface QualityHost {
  store: KeyValueStore | null;
  settings: () => Settings;
  /** The graphics device's name, as the browser gives it. */
  device: string;
  /** Milliseconds for `n` draws of the last frame's picture, made to finish. */
  timePicture: (n: number) => number;
  /** The WebGL context is lost: nothing can be drawn, measured or changed. */
  lost: () => boolean;
  /** Draw with this preset for Automatic, at this share of its resolution (percent). */
  apply: (auto: PresetId, scale: number) => void;
  /** Draw every display frame, though the title is up (while the benchmark runs), or a few a second again. */
  fullRate: (on: boolean) => void;
  /** The benchmark has chosen (or a software renderer's name has): say so where the player is. */
  chosen: (preset: QualityChoice, place: Place) => void;
  /** Tests: nothing is measured, chosen or scaled, and Automatic is this preset. */
  fixed?: PresetId;
}

/** What the title and the settings show. */
export interface QualityView {
  measuring: boolean;
  /** What Automatic chose for this device, null before it has. */
  chosen: QualityChoice | null;
  /** The resolution's share while it is on Automatic, percent. */
  scale: number;
}

/** A measure of the picture shorter than this is made of more draws, up to this many: the browsers' clocks are coarse. */
const COARSE_MS = 4;
const MOST_DRAWS = 8;

export class AutoQuality {
  meter: Meter;
  /** The benchmark's costs, as last measured (for tests). */
  costs: Benchmark['costs'] = {};
  private readonly host: QualityHost;
  private readonly record: QualityRecord;
  private readonly key: string;
  private readonly scaler = new Scaler();
  private bench: Benchmark | null = null;
  private auto: PresetId;
  private picked: QualityChoice | null;
  /** The benchmark waits for the title (or a break) to run in. */
  private due = false;
  private isReady = false;
  /** The preset or the scale has changed since the picture was last told. */
  private pending = false;
  /** When the last frame began (-1: it does not count), and how long before this one that was (-1: not known). */
  private last = -1;
  private ms = -1;
  private draws = 1;

  constructor(host: QualityHost) {
    this.host = host;
    this.record = new QualityRecord(host.store);
    this.key = deviceKey(host.device);
    this.meter = { interval: (ms) => ms, script: (ms) => ms, picture: () => this.timed() };
    this.picked = host.fixed ? null : this.record.get(this.key);
    if (host.fixed) this.auto = host.fixed;
    else if (this.picked) this.auto = this.picked;
    else {
      this.due = true;
      // until it has been measured: the middle one, but the least for a processor that draws every pixel itself
      this.auto = isSoftware(host.device) ? 'low' : 'medium';
    }
  }

  /** The preset Automatic stands for now. */
  get preset(): PresetId {
    return this.auto;
  }

  get scale(): number {
    return this.scaler.scale;
  }

  view(): QualityView {
    return { measuring: this.bench !== null, chosen: this.picked, scale: this.scaler.scale };
  }

  /** The benchmark runs, or starts with the next frame drawn while the player is not at work. */
  get timing(): boolean {
    return this.bench !== null || (this.due && !this.host.fixed && this.host.settings().preset === 'auto');
  }

  /** The game is up (its buttons work, its picture is drawn): from now on frames are worth measuring. */
  ready(): void {
    this.isReady = true;
  }

  /** The player asks for it again (the settings' button). A software renderer is measured too, when asked. */
  ask(): void {
    if (this.host.fixed || this.bench) return;
    this.start();
  }

  /** The start of a display frame, `now` on the page's clock: what was decided since the last one reaches the picture. */
  begin(now: number): void {
    this.ms = this.last < 0 ? -1 : now - this.last;
    this.last = now;
    if (!this.pending || this.host.lost()) return;
    this.pending = false;
    this.host.apply(this.auto, this.scaler.scale);
  }

  /** The end of a display frame: where the player is, whether a staged moment is on, and how long the frame's script has taken. */
  end(place: Place, staged: boolean, scriptMs: number): void {
    if (this.host.fixed || !this.isReady) return;
    const s = this.host.settings();
    if (this.host.lost()) {
      this.interrupt();
      return;
    }
    // clocked in, back to work, or a preset chosen by hand: nobody waits for the benchmark
    if (this.bench && (place === 'work' || staged || s.preset !== 'auto')) this.leave();
    if (this.due && !this.bench && place !== 'work' && !staged && s.preset === 'auto') {
      if (isSoftware(this.host.device)) this.choose('low', place);
      else this.start();
      return;
    }
    // the first frame after a pause has no frame before it
    if (this.ms < 0) return;
    const ms = this.meter.interval(this.ms);
    const script = this.meter.script(scriptMs);
    if (this.bench) {
      const drawing = this.bench.drawing;
      this.bench.frame(ms, (): FrameCost => ({ script, picture: this.meter.picture() }));
      this.costs = this.bench.costs;
      if (this.bench.result) this.choose(this.bench.result, place);
      else if (this.bench.drawing !== drawing) {
        this.auto = this.bench.drawing;
        this.draws = 1;
        this.pending = true;
      }
      return;
    }
    if (place !== 'work' || staged || s.renderScale > 0) {
      this.scaler.forget();
      return;
    }
    // (each look starts with a single draw: at work a measure must not hold a frame up for longer than one)
    if (!this.scaler.frame(ms, script)) this.draws = 1;
    else if (this.scaler.measured(this.meter.picture())) this.pending = true;
  }

  /** The tab was hidden, the window resized or the picture lost: what was being measured is not measured by it. */
  interrupt(): void {
    this.last = -1;
    this.scaler.forget();
    if (!this.bench) return;
    this.bench = new Benchmark();
    this.draws = 1;
    if (this.auto !== this.bench.drawing) {
      this.auto = this.bench.drawing;
      this.pending = true;
    }
  }

  /** A setting changed (null: all of them), before the renderer is told: another preset or a scale of the player's own starts the scaling again. */
  changed(key: keyof Settings | null): void {
    if (key === 'preset' || key === 'renderScale' || key === null) this.scaler.reset();
  }

  private start(): void {
    this.bench = new Benchmark();
    this.due = true;
    this.draws = 1;
    this.scaler.reset();
    this.auto = this.bench.drawing;
    this.pending = true;
    this.host.fullRate(true);
  }

  /** It ends before it is over: Automatic draws the best it can say so far, and measures again another time. */
  private leave(): void {
    if (!this.bench) return;
    // asked for again and cut short: what was chosen before still holds
    this.auto = this.picked ?? this.bench.soFar();
    this.due = this.picked === null;
    this.stop();
  }

  private choose(preset: QualityChoice, place: Place): void {
    this.auto = preset;
    this.picked = preset;
    this.due = false;
    this.record.set(this.key, preset);
    this.stop();
    this.host.chosen(preset, place);
  }

  private stop(): void {
    if (this.bench) this.host.fullRate(false);
    this.bench = null;
    this.pending = true;
  }

  /** The picture's time, from as many draws as the clock needs to tell it: more next time if this was too quick. */
  private timed(): number {
    const n = this.draws;
    const ms = this.host.timePicture(n);
    if (ms < COARSE_MS) this.draws = Math.min(MOST_DRAWS, n * 2);
    return ms / n;
  }
}
