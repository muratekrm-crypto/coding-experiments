// The stub gamepad of the browser tests (TECH-039; docs/SPEC.md: "Gamepads do not exist in a headless browser.
// Replace `navigator.getGamepads` with a stub pad from an init script to test controller play."). One standard-mapping
// pad, plugged in before the page loads (`page.addInitScript(plugInPad)`), that a test presses, holds and lets go,
// tilts and pulls. The game reads it once a display frame (platform/input.ts poll), so a change shows at the next
// frame: with the clock frozen (`__hts.freeze`), the helpers that end in a frame run `__hts.advance` for it, and
// `padFrames` paces a whole sequence frame by frame inside one call (nothing waits on the browser's own clock).

import type { Page } from '@playwright/test';

/** The buttons of the standard mapping (W3C Gamepad, "standard" layout), by their common names (D325). */
export const PAD = {
  A: 0,
  B: 1,
  X: 2,
  Y: 3,
  LB: 4,
  RB: 5,
  LT: 6,
  RT: 7,
  VIEW: 8,
  MENU: 9,
  LS: 10,
  RS: 11,
  UP: 12,
  DOWN: 13,
  LEFT: 14,
  RIGHT: 15,
} as const;

/** The axes of the standard mapping: left stick x and y, right stick x and y (y down is +). */
export const AXIS = { LX: 0, LY: 1, RX: 2, RY: 3 } as const;

export interface FakePad {
  id: string;
  index: number;
  connected: boolean;
  mapping: string;
  timestamp: number;
  axes: number[];
  buttons: { pressed: boolean; touched: boolean; value: number }[];
}

/** What a test sets on the pad: buttons by index (a value; above 0.5 is pressed) and axes by index. */
export interface PadSet {
  buttons?: Record<number, number>;
  axes?: Record<number, number>;
}

/**
 * A step of a paced sequence: what to set, then how many display frames to run (at `fps`, default 60). The picture is
 * drawn once, on the last frame of the sequence (software drawing is slow), unless `drawEvery` asks for it more often
 * within a step. Everything else of every frame runs.
 */
export interface PadStep extends PadSet {
  frames: number;
  fps?: number;
  drawEvery?: number;
}

type PadWindow = Window & { __pad?: FakePad; __padSet?: (s: PadSet) => void };

/** In the page, before it loads: one standard gamepad, connected and idle, and the setter the helpers use. */
export function plugInPad(): void {
  const pad = {
    id: 'Stub pad (STANDARD GAMEPAD)',
    index: 0,
    connected: true,
    mapping: 'standard',
    timestamp: 0,
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })),
  };
  const w = window as PadWindow;
  w.__pad = pad;
  w.__padSet = (s) => {
    for (const [k, v] of Object.entries(s.buttons ?? {})) pad.buttons[Number(k)] = { pressed: v > 0.5, touched: v > 0, value: v };
    for (const [k, v] of Object.entries(s.axes ?? {})) pad.axes[Number(k)] = v;
    pad.timestamp = performance.now();
  };
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [pad, null, null, null] });
}

/** Set buttons and axes now (seen at the game's next frame, whatever drives it). */
export function padSet(page: Page, s: PadSet): Promise<void> {
  return page.evaluate((s) => (window as PadWindow).__padSet!(s), s);
}

/** A sequence paced by display frames, with the clock frozen: each step's settings, then its frames run. */
export function padFrames(page: Page, steps: readonly PadStep[]): Promise<void> {
  return page.evaluate((steps) => {
    const w = window as PadWindow;
    steps.forEach((s, i) => {
      w.__padSet!(s);
      const last = i === steps.length - 1;
      if (s.frames > 0) window.__hts!.advance(s.frames / (s.fps ?? 60), s.fps ?? 60, { drawEvery: s.drawEvery ?? 1e9, noDraw: !last && s.drawEvery === undefined });
    });
  }, steps);
}

/** Press a button: down for `frames` frames (one by default), then up for one (the clock frozen). */
export function padPress(page: Page, button: number, frames = 1): Promise<void> {
  return padFrames(page, [
    { buttons: { [button]: 1 }, frames },
    { buttons: { [button]: 0 }, frames: 1 },
  ]);
}

/** Press a run of buttons one after another, each as padPress does. */
export async function padPresses(page: Page, buttons: readonly number[]): Promise<void> {
  await padFrames(
    page,
    buttons.flatMap((b) => [
      { buttons: { [b]: 1 }, frames: 1 },
      { buttons: { [b]: 0 }, frames: 1 },
    ]),
  );
}

/** Hold a button down (until padRelease); runs one frame so the press is read. */
export function padHold(page: Page, button: number, value = 1): Promise<void> {
  return padFrames(page, [{ buttons: { [button]: value }, frames: 1 }]);
}

/** Let a held button go; runs one frame so the release is read. */
export function padRelease(page: Page, button: number): Promise<void> {
  return padFrames(page, [{ buttons: { [button]: 0 }, frames: 1 }]);
}

/** Tilt a stick (left: 'L', right: 'R') to x, y in [-1, 1] and keep it there; runs one frame. */
export function padStick(page: Page, stick: 'L' | 'R', x: number, y: number): Promise<void> {
  const [ax, ay] = stick === 'L' ? [AXIS.LX, AXIS.LY] : [AXIS.RX, AXIS.RY];
  return padFrames(page, [{ axes: { [ax]: x, [ay]: y }, frames: 1 }]);
}

/** Pull a trigger ('LT' or 'RT') to `value` in [0, 1] and keep it there; runs one frame. */
export function padTrigger(page: Page, trigger: 'LT' | 'RT', value: number): Promise<void> {
  return padFrames(page, [{ buttons: { [PAD[trigger]]: value }, frames: 1 }]);
}

/** Make the pad the device in use without doing anything: a nudge of the right stick, one frame out and one back. */
export function padWake(page: Page): Promise<void> {
  return padFrames(page, [
    { axes: { [AXIS.RX]: 0.5 }, frames: 1 },
    { axes: { [AXIS.RX]: 0 }, frames: 1 },
  ]);
}

/** Everything let go and centred; runs one frame. */
export function padIdle(page: Page): Promise<void> {
  const buttons: Record<number, number> = {};
  for (let b = 0; b < 17; b++) buttons[b] = 0;
  return padFrames(page, [{ buttons, axes: { 0: 0, 1: 0, 2: 0, 3: 0 }, frames: 1 }]);
}
