/**
 * The hand that reaches in at the open window: it turns the key between thumb and finger, holds it
 * against the starter until the engine runs, and pulls the knob for the lights.
 */
import { Vector3 } from 'three';
import { turnedBy } from '../../../hands/elsewhere.ts';
import type { Act, Arm } from '../../../hands/elsewhere.ts';
import { PINCH, STRAP } from '../../../hands/holds.ts';
import type { Cab, Switch } from './cab.ts';
import { WINDOW } from './places.ts';

/** Out of the dashboard, towards whoever sits there. */
const OUT = new Vector3(0, 0.06, 1).normalize();
/** The way the back of a hand faces whose fingers point into the dashboard. At the knob it keeps clear of the rim of the wheel. */
const BACK: Readonly<Record<Switch, Vector3>> = { key: new Vector3(0.15, 0.42, 0.9).normalize(), lights: new Vector3(-0.4, 0.42, 0.8).normalize() };
/** What a wrist does of the turn of a key. The rest is done by the fingers. */
const WRIST = 0.55;
/** Seconds: until nobody waits any longer for the hand to be there, between closing the fingers and turning, and for as long as it stays afterwards. */
const LATE = 0.6;
const CLOSES = 0.07;
const STAYS = 0.42;

export class Switching implements Act {
  readonly side = 'left';
  readonly stand = WINDOW;
  readonly #cab: Cab;
  readonly #name: Switch;
  readonly #turns: () => void;
  /** Whether it has to be held where it is. */
  readonly #holds: () => boolean;
  #phase: 'comes' | 'takes' | 'has' = 'comes';
  #time = 0;

  constructor(cab: Cab, name: Switch, turns: () => void, holds: () => boolean) {
    [this.#cab, this.#name, this.#turns, this.#holds] = [cab, name, turns, holds];
  }

  /** Once more, before the hand has gone. False when it is busy with something else. */
  again(name: Switch): boolean {
    if (name !== this.#name) return false;
    if (this.#phase === 'has') this.#next('takes');
    return true;
  }

  #next(phase: 'takes' | 'has'): void {
    this.#phase = phase;
    this.#time = 0;
  }

  step(dt: number, arm: Arm): boolean {
    this.#time += dt;
    const { at, turned } = this.#cab.held(this.#name);
    const phase = this.#phase;
    arm.puts({
      where: this.#name, at, part: PINCH, back: turnedBy(BACK[this.#name], OUT, -turned * WRIST), hold: STRAP, closed: phase === 'comes' ? 0.1 : 1,
      clear: OUT.clone().multiplyScalar(0.05), elbow: -40,
    });
    if (phase === 'comes') {
      if (this.#time > 0.05 && (arm.left < 0.006 || this.#time > LATE)) this.#next('takes');
    } else if (phase === 'takes') {
      if (this.#time < CLOSES) return true;
      this.#next('has');
      this.#turns();
    } else return this.#time < STAYS || this.#holds();
    return true;
  }
}
