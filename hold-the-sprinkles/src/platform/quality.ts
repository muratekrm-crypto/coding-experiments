// The graphics preset Automatic stands for, and the resolution it draws at
// (docs/SPEC.md, "Performance": "Provide Low, Medium and High presets, choose
// one on first run from a two-second benchmark, and scale the resolution down
// automatically if frames run long"; job M7-8). Here is the choosing, as plain
// arithmetic on measured times: no page, no clock, no renderer. What measures
// and what applies the answer is src/app/autoquality.ts.
//
// Three times are read, all in milliseconds:
// - the interval: from the start of one display frame to the next. It is never
//   shorter than the display's refresh, so it says when frames run long and
//   nothing about how much room there is;
// - the script: the frame's own work on the page's thread;
// - the picture: one more draw of the frame just drawn, made to finish. It has
//   no display's rhythm in it, so it does say how much room there is.

import type { KeyValueStore } from './settings.ts';

/** What the benchmark chooses between. */
export type QualityChoice = 'low' | 'medium' | 'high';

/** A frame at 60 a second, "the aim" (docs/SPEC.md). */
const FRAME_MS = 1000 / 60;

/** Every threshold of the choosing and the scaling, in one place. */
export const QUALITY = {
  // --- the benchmark ---
  /** Two looks of this long each: two seconds. */
  lookMs: 1000,
  /** At the start of a look at a preset nothing is kept: shaders compile, targets are made, a sleeping graphics chip wakes. */
  warmMs: 300,
  warmFrames: 3,
  /** A look is not over with fewer measures than this, however long it has taken. */
  minMeasures: 3,
  /**
   * A preset passes when a frame of it (script and picture, one after the other) takes no more than half a frame at
   * 60 a second: the other half is for what the title's view does not have (the rules' ticks, tools, crew, effects).
   */
  frameMs: FRAME_MS / 2,
  /** And its script alone no more than half of the brief's 8 ms for a late scene. */
  scriptMs: 4,
  /** Two measures in a row over this (four frames of 60) settle it at once: Low. */
  hopelessMs: FRAME_MS * 4,

  // --- the resolution ---
  /** Shares of the preset's own resolution, percent of each side. The last is the floor: a quarter of the pixels. */
  steps: [100, 90, 80, 70, 60, 50] as readonly number[],
  /** Frames are judged over this long, and at least this many. */
  windowMs: 2000,
  windowFrames: 6,
  /** A frame ran long: a 60 Hz display missed at least one refresh (50 Hz displays, at 20 ms, do not). */
  longFrameMs: 21,
  /** Frames run long when at least this share of a window's did. */
  longShare: 1 / 3,
  /** The picture is then measured on this many frames, and the middle one taken. */
  measures: 3,
  /** Lowered only if script and picture together take more than this (a frame at 60 less the browser's own share of it) ... */
  lowerOverMs: 14,
  /** ... and raised a step only if they would take less than this there. The gap between the two is the hysteresis. */
  raiseUnderMs: 10,
  /** At least this long after any change, or after looking in vain, before looking whether there is room for a raise. */
  raiseAfterMs: 10_000,
  /** A raise taken back within this long doubles that wait, up to the longest. */
  regretMs: 60_000,
  raiseAfterMaxMs: 160_000,
  /** Frames ran long and it was not the picture (the script, or a display held to fewer frames): not looked at again for this long. */
  notThePictureMs: 10_000,
} as const;

/** The middle value (the lower of the two in an even list); 0 for none. */
export function median(list: readonly number[]): number {
  if (list.length === 0) return 0;
  const s = list.slice().sort((a, b) => a - b);
  return s[(s.length - 1) >> 1];
}

/** One frame's cost: its script and its picture, milliseconds. */
export interface FrameCost {
  script: number;
  picture: number;
}

/** Whether a preset with this cost at the title leaves the room a shift needs. */
export function fits(c: FrameCost): boolean {
  return c.script + c.picture <= QUALITY.frameMs && c.script <= QUALITY.scriptMs;
}

/**
 * The two-second benchmark. The first second draws Medium. If it passes, the second one draws High, and High is
 * chosen if it passes too, Medium if not. If Medium does not pass, it gets the second second as well, for a chip
 * that was still waking up in the first: then it is Medium or Low. Low is what is left, so it is never measured.
 */
export class Benchmark {
  /** The preset to draw now. */
  drawing: 'medium' | 'high' = 'medium';
  /** The preset chosen, once it is over. */
  result: QualityChoice | null = null;
  /** The middle cost of each preset looked at (Medium's from its last look). */
  readonly costs: { medium?: FrameCost; high?: FrameCost } = {};
  private again = false;
  private ms = 0;
  private frames = 0;
  private slow = 0;
  private script: number[] = [];
  private picture: number[] = [];

  /** One display frame, `ms` after the one before; `measure` is asked for its cost once the look has warmed up. */
  frame(ms: number, measure: () => FrameCost): void {
    if (this.result) return;
    this.ms += ms;
    this.frames++;
    if (this.frames <= QUALITY.warmFrames || this.ms < QUALITY.warmMs) return;
    const c = measure();
    this.script.push(c.script);
    this.picture.push(c.picture);
    this.slow = c.script + c.picture > QUALITY.hopelessMs ? this.slow + 1 : 0;
    if (this.slow >= 2) {
      this.close();
      this.result = this.drawing === 'high' ? 'medium' : 'low';
      return;
    }
    if (this.ms < QUALITY.lookMs || this.script.length < QUALITY.minMeasures) return;
    const ok = fits(this.close());
    if (this.drawing === 'high') this.result = ok ? 'high' : 'medium';
    else if (this.again) this.result = ok ? 'medium' : 'low';
    else if (ok) this.drawing = 'high';
    else this.again = true;
  }

  /** The best that can be said if it ends here (the player has clocked in): what has passed so far, Medium when nothing is known. */
  soFar(): QualityChoice {
    if (this.result) return this.result;
    const c = this.script.length >= QUALITY.minMeasures ? this.middle() : this.costs[this.drawing];
    if (!c) return 'medium';
    if (this.drawing === 'high') return fits(c) ? 'high' : 'medium';
    return fits(c) ? 'medium' : 'low';
  }

  private middle(): FrameCost {
    return { script: median(this.script), picture: median(this.picture) };
  }

  /** The look is over: its middle cost is kept, and the next starts afresh. */
  private close(): FrameCost {
    const c = this.middle();
    this.costs[this.drawing] = c;
    this.ms = 0;
    this.frames = 0;
    this.slow = 0;
    this.script = [];
    this.picture = [];
    return c;
  }
}

/**
 * The resolution's share of the preset's own while the setting is on Automatic. Frames that run long are looked into
 * (is it the picture?) and the share goes down as far as the measure says it must; with room again it goes up a
 * step at a time, each only when the picture would still be well inside its frame there.
 */
export class Scaler {
  /** Percent of each side of the picture. */
  scale: number = QUALITY.steps[0];
  private ms = 0;
  private frames = 0;
  private long = 0;
  private script: number[] = [];
  /** Looking: the picture is measured on the next frames, to see whether to go down or up. */
  private look: 'down' | 'up' | null = null;
  private lookScript = 0;
  private picture: number[] = [];
  /** Milliseconds since the last change or look in vain; since the last raise; and until a slow frame is looked into again. */
  private since = 0;
  private sinceRaise = Infinity;
  private leaveBe = 0;
  private wait: number = QUALITY.raiseAfterMs;

  /** One display frame at work. True when the picture should be measured now and handed to measured(). */
  frame(ms: number, script: number): boolean {
    this.since += ms;
    this.sinceRaise += ms;
    this.leaveBe = Math.max(0, this.leaveBe - ms);
    // the frames being measured are longer for it: they are not judged
    if (this.look) return true;
    this.ms += ms;
    this.frames++;
    if (ms > QUALITY.longFrameMs) this.long++;
    this.script.push(script);
    if (this.ms < QUALITY.windowMs || this.frames < QUALITY.windowFrames) return false;
    const slow = this.long / this.frames >= QUALITY.longShare;
    this.lookScript = median(this.script);
    this.clearWindow();
    if (slow && this.leaveBe === 0 && this.scale > QUALITY.steps[QUALITY.steps.length - 1]) this.look = 'down';
    else if (this.scale < QUALITY.steps[0] && this.since >= this.wait) this.look = 'up';
    return this.look !== null;
  }

  /** The picture's cost at the scale in use, one of the few asked for. True when the scale changed. */
  measured(picture: number): boolean {
    if (!this.look) return false;
    this.picture.push(picture);
    if (this.picture.length < QUALITY.measures) return false;
    const p = median(this.picture);
    const s = this.lookScript;
    const dir = this.look;
    this.look = null;
    this.picture = [];
    // the pixels go with the square of the scale; what does not shrink with them the next look finds
    const at = (scale: number): number => s + p * (scale / this.scale) ** 2;
    if (dir === 'down') {
      if (at(this.scale) <= QUALITY.lowerOverMs || p < s) {
        this.leaveBe = QUALITY.notThePictureMs;
        return false;
      }
      const lower = QUALITY.steps.filter((x) => x < this.scale);
      this.wait = this.sinceRaise < QUALITY.regretMs ? Math.min(this.wait * 2, QUALITY.raiseAfterMaxMs) : QUALITY.raiseAfterMs;
      this.scale = lower.find((x) => at(x) <= QUALITY.lowerOverMs) ?? lower[lower.length - 1];
      this.since = 0;
      return true;
    }
    this.since = 0;
    const next = QUALITY.steps[QUALITY.steps.indexOf(this.scale) - 1];
    if (at(next) > QUALITY.raiseUnderMs) return false;
    this.scale = next;
    this.sinceRaise = 0;
    return true;
  }

  /** What the last frames showed no longer holds (a staged moment, a menu, the tab hidden, the window resized): judge afresh. The scale stays. */
  forget(): void {
    this.clearWindow();
    this.look = null;
    this.picture = [];
  }

  /** Another preset, or the player's own scale: begin again at full. */
  reset(): void {
    this.forget();
    this.scale = QUALITY.steps[0];
    this.since = 0;
    this.sinceRaise = Infinity;
    this.leaveBe = 0;
    this.wait = QUALITY.raiseAfterMs;
  }

  private clearWindow(): void {
    this.ms = 0;
    this.frames = 0;
    this.long = 0;
    this.script = [];
  }
}

/** A software renderer by its name: every frame is drawn by the processor. */
export function isSoftware(name: string): boolean {
  return /swiftshader|llvmpipe|software|basic render/i.test(name);
}

/**
 * The graphics device by its name, without the version numbers in it: some browsers name the driver's version, and on
 * Linux the system's, and an update of either is not another device.
 */
export function deviceKey(name: string): string {
  return name
    .replace(/\d+(?:\.\d+)+[\w.-]*/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export const QUALITY_KEY = 'hts.quality.v1';

/**
 * What Automatic chose, kept on this device beside the settings (never in a save), with the device it was chosen for:
 * with another graphics device the choice no longer counts.
 */
export class QualityRecord {
  private readonly store: KeyValueStore | null;

  constructor(store: KeyValueStore | null) {
    this.store = store;
  }

  /** The choice made for this device, or null. */
  get(device: string): QualityChoice | null {
    try {
      const raw = JSON.parse(this.store?.getItem(QUALITY_KEY) ?? 'null') as { preset?: unknown; device?: unknown } | null;
      if (!raw || typeof raw !== 'object' || raw.device !== device) return null;
      return raw.preset === 'low' || raw.preset === 'medium' || raw.preset === 'high' ? raw.preset : null;
    } catch {
      return null;
    }
  }

  set(device: string, preset: QualityChoice): void {
    try {
      this.store?.setItem(QUALITY_KEY, JSON.stringify({ preset, device }));
    } catch {
      // chosen for this visit; the next one measures again
    }
  }
}
