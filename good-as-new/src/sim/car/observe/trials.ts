/**
 * Trying something out. Every trial is done on a copy of the car, so asking what a test would show
 * changes nothing. A trial runs the same live machine the player hears. What a splash or a blade does
 * is found with two copies side by side, one with and one without: things that come and go by chance
 * come and go in both, and nobody takes them for the answer.
 */
import { clamp } from '../../num.ts';
import { comeIn } from '../../drive/trip.ts';
import { drive } from '../driver.ts';
import { signals, step, stop } from '../machine/index.ts';
import { fork } from '../run.ts';
import type { CarRun } from '../run.ts';
import type { Signals } from '../signals.ts';
import { Beside } from './stops.ts';
import type { Stopped } from './stops.ts';
import type { Cranking, Heard } from './types.ts';

const DT = 1 / 120;

/** Lets a copy live for so many seconds. */
export function live(run: CarRun, seconds: number, until: () => boolean = () => false): number {
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i++) {
    if (until()) return i * DT;
    drive(run, DT);
    step(run, DT);
  }
  return seconds;
}

/** A copy with its engine running, if it will run at all. Somebody sits inside and looks after it. */
export function running(run: CarRun): CarRun {
  const copy = fork(run);
  const { live: now } = copy;
  // Whoever wants to look at something stops for it.
  if (now.road !== null) comeIn(copy);
  if (!now.running) {
    Object.assign(now.wheel, { wish: 'start', time: 0, tries: 0, foot: 0 });
    live(copy, 28, () => now.wheel.wish !== 'start');
    live(copy, now.running ? 3 : 0);
  }
  now.wheel.wish = now.running ? 'idle' : 'nothing';
  return copy;
}

export function hold(run: CarRun, rpm: number, seconds: number): void {
  if (!run.live.running) return;
  Object.assign(run.live.wheel, { wish: 'rev', aim: rpm });
  live(run, seconds);
}

/** Minutes until the top hose has had its share of a warm engine as well. */
export const HOSE = 3;

/**
 * Hot enough for the thermostat, or as hot as it gets in half an hour, unless there is a reason to stop
 * before that. Returns the minutes it took to get there.
 */
export function warmUp(run: CarRun, on = false): { minutes: number; stopped: Stopped | null } {
  const beside = new Beside(run, on ? 'on' : 'fresh');
  let minutes = 0;
  while (run.car.heat.engine < 81 && minutes < 30 && beside.wait(60)) minutes++;
  beside.wait(60 * HOSE);
  if (beside.stopped === null) live(run, 2);
  return { minutes, stopped: beside.stopped };
}

/** Listens for a while instead of for an instant, because nobody hears a thousandth of a second. */
export function during(run: CarRun, seconds: number, listen: (out: Signals) => Heard[]): Heard[] {
  const looks = 6;
  const all = new Map<string, Heard>();
  for (let i = 0; i < looks; i++) {
    live(run, seconds / looks);
    for (const one of listen(signals(run))) {
      const key = `${one.kind}/${one.beat}/${one.from}`;
      const same = all.get(key);
      if (same === undefined) all.set(key, { ...one, loud: one.loud / looks });
      else same.loud += one.loud / looks;
    }
  }
  return [...all.values()].filter(({ loud }) => loud > 0.03).sort((a, b) => b.loud - a.loud);
}

/** Turns the key on a copy that stands still, for at most so many seconds. */
export function crank(run: CarRun, longest = 5): Cranking {
  const copy = fork(run);
  const { live: now } = copy;
  stop(copy);
  now.controls.lights = true;
  live(copy, 0.3);
  const bright = signals(copy).lamps.head;
  Object.assign(now.wheel, { wish: 'start', time: 0, tries: 0 });
  live(copy, 1, () => now.controls.key === 'start');
  let rpm = 0;
  let clicks = 0;
  let light = 0;
  let looks = 0;
  const seconds = live(copy, longest, () => {
    if (now.controls.key !== 'start') return true;
    looks++;
    rpm += Math.max(0, now.rpm);
    clicks = Math.max(clicks, now.pull < 5 ? now.clicks : 0);
    light += clamp((now.volts / 13) ** 3);
    return false;
  });
  live(copy, 1);
  const turns = rpm / Math.max(1, looks);
  return {
    starts: now.running, seconds, rpm: turns, clicks: turns < 30 && clicks > 2.2 ? clicks : 0,
    dims: bright > 0 ? clamp(1 - light / Math.max(1, looks) / bright) : 0,
  };
}
