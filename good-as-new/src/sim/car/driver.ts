/**
 * Somebody at the wheel: you, Zeyno on "rev it!", a customer on the way home. They have a wish, and
 * hands and feet that know how to get it: how much choke for this weather, how long to hold the key,
 * how much pedal for so many revs. What the machine does with that is its own business.
 */
import { clamp, line } from '../num.ts';
import type { CarRun } from './run.ts';

/** Seconds on the key before giving it a rest, seconds of rest, and attempts before giving up. */
const HOLDS = 5;
const RESTS = 1.5;
const TRIES = 4;
/** rpm at which it has caught for good. One cylinder's cough gets it to 500, and letting go then kills it. */
const CAUGHT = 700;

/** How far out the choke belongs at this engine temperature, in °C. */
export function chokeFor(degrees: number): number {
  return line(degrees, 66, 5) ** 0.9;
}

export function drive(run: CarRun, dt: number): void {
  const { live, car } = run;
  const { wheel, controls } = live;
  if (wheel.wish === 'nothing') return;
  wheel.time += dt;
  if (wheel.wish === 'stop') {
    controls.key = 'off';
    controls.throttle = 0;
    controls.choke = 0;
    wheel.wish = 'nothing';
    return;
  }
  controls.choke = chokeFor(car.heat.engine);
  if (!live.running || controls.key === 'start') return crankIt(run);
  if (wheel.wish === 'start') {
    wheel.wish = 'idle';
    wheel.time = 0;
    wheel.foot = 0;
  }
  if (wheel.wish === 'idle') controls.throttle = 0;
  else hold(run, dt);
}

/** Key, listen, let go. Again, if it didn't. */
function crankIt(run: CarRun): void {
  const { live, car } = run;
  const { wheel, controls } = live;
  if (controls.key === 'off') {
    controls.key = 'on';
    wheel.time = 0;
    wheel.tries = 0;
  }
  if (controls.key === 'on') {
    if (wheel.time < (wheel.tries === 0 ? 0.4 : RESTS)) return;
    if (wheel.tries >= TRIES) {
      wheel.wish = 'nothing';
      return;
    }
    controls.key = 'start';
    controls.throttle = car.heat.engine > 60 ? 0.12 : 0;
    wheel.time = 0;
    wheel.tries++;
  } else if (wheel.time > HOLDS || live.rpm > CAUGHT) {
    controls.key = 'on';
    wheel.time = 0;
  }
}

/** A foot that holds a speed: quick to notice, slow to settle. */
function hold(run: CarRun, dt: number): void {
  const { live } = run;
  const { wheel, controls } = live;
  const rolling = wheel.wish === 'drive';
  const off = rolling ? (wheel.aim - live.speed * 3.6) / 25 : (wheel.aim - live.rpm) / 3000;
  wheel.foot = clamp(wheel.foot + off * dt * (rolling ? 0.35 : 0.9), 0, 1);
  controls.throttle = clamp(wheel.foot + off * (rolling ? 1.2 : 0.45));
}
