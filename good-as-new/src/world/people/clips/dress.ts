/**
 * What hands do with a skirt that is as wide as a table: pick it up, let it fall, and get it into a car. How the cloth
 * itself hangs is `puppet-drape.ts`; whoever has no such skirt goes through all of this without one.
 */
import { Vector3 } from 'three';
import { cabin, type Drape } from '../puppet-drape.ts';
import type { Seat } from '../puppet-moves.ts';
import type { Side } from '../puppet-rig.ts';
import type { Actor, Script } from './actor.ts';
import type { Spot } from './spots.ts';

export const SIDES = ['r', 'l'] as const;
export const skirt = (a: Actor): Drape | undefined => a.puppet.drapes.get('skirt');

// ---- The skirt in both hands

/** Where a hand finds the cloth, and where it is held then: beside the thigh, and in front of the belt. */
const GRASPS: Spot = { from: 'hips', at: [21, -20, 9], fingers: [-0.15, -0.9, 0.4], palm: [-0.55, -0.1, -0.8], elbow: [0.9, -0.2, -0.6], grip: 'open' };
const HOLDS: Spot = { from: 'hips', at: [20, 9, 13], fingers: [-0.75, -0.25, 0.6], palm: [-0.35, -0.25, -0.9], elbow: [1, -0.25, -0.5], grip: 'fist' };

/** Bends for it, takes two fists of it and comes up with them. `high`: centimetres more than usual. */
export function* gathers(a: Actor, sides: readonly Side[] = SIDES, high = 0): Script {
  const cloth = skirt(a);
  sides.forEach((side, i) => a.hand(side, GRASPS, { over: 5, at: i * 0.6 }));
  a.bend({ waist: [-9, 0, 0], chest: [-8, 0, 0], neck: [4, 0, 0], shoulders: [-1.5, -1.5, 1] }, { over: 5 });
  yield 5;
  for (const side of sides) {
    a.grip(side, 'fist', { over: 2 });
    cloth?.hold(side, 0.6);
  }
  yield 1;
  for (const side of sides) cloth?.hold(side, 1);
  yield 1;
  sides.forEach((side, i) => a.hand(side, { ...HOLDS, at: [HOLDS.at[0], HOLDS.at[1] + high, HOLDS.at[2]] }, { over: 5, at: i * 0.8, how: 'wind' }));
  a.bend({ waist: [2, 0, 0], chest: [4, 0, 0], neck: [0, 0, 0], shoulders: [2, 2, 0] }, { over: 5 });
  yield 5;
  a.bend({ shoulders: [0.6, 0.6, 0] }, { over: 4 });
}

/** It falls, and she shakes the last of it straight. */
export function* drops(a: Actor): Script {
  const cloth = skirt(a);
  for (const side of SIDES) {
    cloth?.hold(side, 0);
    a.grip(side, 'open', { over: 1.5 });
    a.nudge(side, [5, -4, 0, 0, 0, 0], { over: 2, how: 'quick' });
  }
  a.bend({ shoulders: [-0.8, -0.8, 0] }, { over: 4 });
  yield 3;
  for (const side of SIDES) {
    a.nudge(side, [0, 0, 0, 0, 0, 0], { over: 3 });
    a.hand(side, null, { over: 7 });
  }
  a.ease(['waist', 'chest', 'neck', 'shoulders'], 7);
  yield 4;
}

/** Whatever happens, nothing stays pinned to a hand that has gone elsewhere. */
export function* holding(a: Actor, script: Script): Script {
  try {
    yield* script;
  } finally {
    const cloth = skirt(a);
    for (const side of SIDES) cloth?.hold(side, 0);
  }
}

// ---- In a car

/** From here on the car is round it, and `out` of it, 0 to 1, still hangs over the sill. */
export function housed(a: Actor, seat: Seat, out: number): void {
  // Her veil as well: it is long enough to be shut in the door.
  for (const cloth of a.puppet.drapes.values()) cloth.room = cabin(seat);
  const cloth = skirt(a);
  if (cloth !== undefined) cloth.spill = out;
}

export function outdoors(a: Actor): void {
  for (const cloth of a.puppet.drapes.values()) [cloth.room, cloth.spill] = [null, 0];
}

/** She is in. Her dress isn't. Three armfuls over the sill, and the last one with the flat of both hands. */
export function* stuffs_in(a: Actor, by: string): Script {
  const cloth = skirt(a);
  if (cloth === undefined || cloth.spill === 0) return;
  const sill = a.where(`${by}.window`).setY(cloth.room?.at.y ?? 0.4);
  a.look(() => sill);
  a.mouth('pressed');
  a.hand('r', null, { over: 5 });
  for (const [left, high] of [[0.68, 0], [0.34, 0.1], [0, 0.16]] as const) {
    const began = cloth.spill;
    a.bend({ waist: [-12, 9, 12], chest: [-10, 9, 9], neck: [-3, 0, 0], head: [-6, 5, 0], shift: [-4, 0, 0] }, { over: 5 });
    a.hand('l', { on: sill.clone().add(new Vector3(0, high, 0)), fingers: [0.3, -0.85, 0.3], palm: [-0.9, 0, 0.2], elbow: [0.6, 0.8, -0.3], grip: 'open' }, { over: 5 });
    if (left === 0) a.hand('r', { on: sill.clone().add(new Vector3(0, 0.06, 0)), fingers: [-0.8, -0.4, 0.4], palm: [0.1, -0.6, 0.6], elbow: [0.8, 0.4, 0], grip: 'open' }, { over: 5 });
    yield 5;
    a.grip('l', 'fist', { over: 1.5 });
    yield 1.5;
    a.hand('l', { from: 'hips', at: [6, 12, 20], fingers: [-0.8, -0.3, 0.5], palm: [-0.3, -0.7, -0.5], elbow: [1, 0.2, -0.3], grip: 'fist' }, { over: 4, how: 'wind' });
    if (left === 0) a.hand('r', { from: 'hips', at: [5, 14, 19], fingers: [-0.8, -0.4, 0.4], palm: [0, -1, 0], elbow: [1, 0, -0.2], grip: 'flat' }, { over: 4 });
    a.bend({ waist: [-2, -3, -3], chest: [-2, -4, -2], neck: [0, 0, 0], shift: [0, 0, 0] }, { over: 4 });
    a.hit({ shoulders: [2, 3, 0], head: [3, 0, 0] });
    for (let i = 1; i <= 4; i++) {
      cloth.spill = began + ((left - began) * i) / 4;
      yield 1;
    }
  }
  // It comes up again. Down with it.
  for (let i = 0; i < 2; i++) {
    a.nudge('r', [0, -6, 0, 0, 0, 0], { over: 1.5, how: 'quick' });
    a.nudge('l', [0, -6, 0, 0, 0, 0], { over: 1.5, how: 'quick', at: 0.5 });
    a.hit({ head: [-4, 0, 0], shoulders: [1.5, 1.5, 0] });
    yield 2.5;
    a.nudge('r', [0, 0, 0, 0, 0, 0], { over: 2 });
    a.nudge('l', [0, 0, 0, 0, 0, 0], { over: 2 });
    yield 2.5;
  }
  a.mouth('small');
  a.hand('r', null, { over: 6 });
  yield 4;
  a.mouth(null);
}
