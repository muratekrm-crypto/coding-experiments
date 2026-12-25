/**
 * The palm on the back of an animal: down between its ears, along to the tail, up, and once more for as long as somebody
 * likes. An animal that looks at one has its head before its back: then it is the head that is stroked, for no arm goes
 * through a face.
 */
import { Line3, Vector3 } from 'three';
import type { Goal } from '../limb';
import { shapeOf } from '../shape';
import { secondsTo } from '../timing';
import type { Fur } from '../types';
import { ease, type Maker } from './work';

/** Seconds of the way along the whole back, and of the way through the air to the brow; and the shares of them, and of the height, that the shortest way still takes. */
const GOES = { whole: 1.35, least: 0.5 } as const;
const COMES = { whole: 0.62, least: 0.68 } as const;
/** Metres: how high the hand comes back. */
const HIGH = { whole: 0.085, least: 0.36 } as const;
/** Where the middle of the palm begins and ends; how far it always comes, which is over the head; and how far at most with an animal that looks straight at one. */
const ALONG = { from: 0.03, to: 0.93, head: 0.15, neck: 0.27 } as const;
/** The cosine of the angle up to which it does. */
const STRAIGHT = 0.88;
/** Metres: the skin above the ends of the hairs. */
const OFF = 0.003;
/** Metres: a head and the arm that goes past it, how far under its brow the middle of a head is, and from the palm to the wrist. */
const PAST = { head: 0.078, under: 0.055, wrist: 0.07 } as const;
/** From a wrist to its elbow, in metres: towards whoever it belongs to, to the side of that hand, and up. */
const FORE = { near: 0.225, side: 0.11, up: -0.03 } as const;
/** How much fingers that go over a back turn towards the head. */
const TURNS = 0.35;
/** A hand that follows something round, and does not grip it. */
const SOFT = shapeOf({ index: [-3, 17, 16, 9], middle: [0, 20, 18, 10], ring: [2, 21, 19, 10], little: [7, 19, 18, 10], thumb: [-2, -14, 6, 4, 8], cup: 5 });
/** The same in the air. */
const LOOSE = shapeOf({ index: [-3, 24, 22, 12], middle: [0, 28, 24, 13], ring: [3, 30, 25, 13], little: [8, 29, 24, 13], thumb: [0, -8, 6, 6, 10], cup: 4 });

/** One stroke: when its palm comes down, how far it goes along the back, and how long that and the way back take. */
interface Stroke {
  begins: number;
  to: number;
  goes: number;
  comes: number;
  high: number;
}

const [ahead, out, head, skull, wrist] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()];
const reach = new Line3();

function strokeOf(begins: number, to: number): Stroke {
  const share = (to - ALONG.from) / (ALONG.to - ALONG.from);
  const [goes, comes, high] = [GOES, COMES, HIGH].map(({ whole, least }) => whole * (least + (1 - least) * share)) as [number, number, number];
  return { begins, to, goes, comes, high };
}

/** Where the palm is on the back, or how much of the way back to the brow it has behind it, and how far above it is. */
function where({ begins, to, goes, comes, high }: Stroke, seconds: number): { along: number; back: number; high: number } {
  const { from } = ALONG;
  const t = Math.min(seconds - begins, goes + comes);
  if (t <= 0) return { along: from, back: 0, high: 0 };
  // Slowly off the brow, and off the tail without stopping there.
  if (t < goes) return { along: from + (to - from) * (t / goes) ** 1.35, back: 0, high: 0 };
  const share = (t - goes) / comes;
  return { along: to, back: ease(share), high: high * Math.sin(Math.PI * share) ** 0.8 };
}

export const stroke: Maker = ({ eye, spot }, { target, fur }, hand) => {
  const lands = secondsTo('stroke', 'lands');
  const place = spot(target);
  /** Without an animal once, somewhere in the air: the clock goes on all the same. */
  const animal: Fur = fur ?? { at: () => ({ at: place.read().at.toArray(), out: [0, 1, 0] }), lies: () => undefined, goesOn: () => false };
  let seconds = -lands;
  let isOver = false;
  /** It has been asked for once more, and is on its way to the brow. */
  let isBack = false;
  /** 1 for an animal that looks at whoever strokes it, -1 for one that looks away. */
  let looks = look();
  let now = strokeOf(0, freeTo());

  /** Fingers go over it, away from whoever strokes, and turn a little towards the head, as a hand does that is drawn after its arm. */
  function lie(along: number, at: Vector3): void {
    const { at: skin, out: up } = animal.at(along);
    at.fromArray(skin);
    out.fromArray(up);
    ahead.subVectors(at, eye.position).setY(0).normalize();
    head.fromArray(animal.at(Math.max(0, along - 0.12)).at).sub(at);
    // Not where it looks at one: there the head is where the hand comes from.
    if (head.lengthSq() > 1e-6) ahead.addScaledVector(head.normalize(), TURNS * Math.min(1, 1 - looks));
    ahead.addScaledVector(out, -ahead.dot(out)).normalize();
  }

  /** Whether the arm of a hand there goes past its head and not through it. */
  function isFree(along: number): boolean {
    skull.fromArray(animal.at(0).at).y -= PAST.under;
    lie(along, wrist);
    const { start, end } = reach;
    start.copy(wrist).addScaledVector(out, 0.015).addScaledVector(ahead, -PAST.wrist);
    ahead.subVectors(eye.position, start).setY(0).normalize();
    end.copy(start).addScaledVector(ahead, FORE.near);
    // To the right of somebody who looks there.
    end.addScaledVector(out.set(ahead.z, 0, -ahead.x), hand === 'left' ? -FORE.side : FORE.side).y += FORE.up;
    return reach.closestPointToPoint(skull, true, head).distanceTo(skull) > PAST.head;
  }

  /** How far along its back a hand comes from here. */
  function freeTo(): number {
    const most = looks > STRAIGHT ? ALONG.neck : ALONG.to;
    let free: number = ALONG.head;
    while (free < most && isFree(Math.min(free + 0.03, most))) free = Math.min(free + 0.03, most);
    return free;
  }

  function look(): number {
    const [brow, tail] = [animal.at(0).at, animal.at(1).at];
    head.set((tail[0] as number) - (brow[0] as number), 0, (tail[2] as number) - (brow[2] as number)).normalize();
    return head.dot(ahead.set(brow[0] as number, 0, brow[2] as number).sub(eye.position).setY(0).normalize());
  }

  function aim(goal: Goal, passed: number): void {
    const { along, back, high } = where(now, passed - lands);
    lie(along, goal.at);
    if (back > 0) {
      // Through the air it goes straight.
      const [at, up, way] = [goal.at.clone(), out.clone(), ahead.clone()];
      lie(ALONG.from, goal.at);
      goal.at.lerpVectors(at, goal.at, back);
      out.lerpVectors(up, out, back).normalize();
      ahead.lerpVectors(way, ahead, back).addScaledVector(out, -ahead.dot(out)).normalize();
    }
    goal.socket = 'palm';
    // One leans over an animal: the hand is really on it, for the fur gives way.
    goal.isThere = fur !== undefined;
    goal.at.addScaledVector(out, OFF + high);
    goal.fingers.copy(ahead);
    goal.palm.copy(out).negate();
    goal.shape = high > 0.012 ? LOOSE : SOFT;
    // Over a head the arm comes from above.
    if (now.to < 0.5) goal.rise = 0.4;
  }

  return {
    steps: { [hand]: [{ takes: lands, bow: [0.03, 0.02], aim }] },
    frame(dt) {
      seconds += dt;
      looks += (look() - looks) * Math.min(1, dt * 5);
      // It turns its head to the hand: then that is as far as the hand goes.
      const { along: at } = where(now, seconds);
      if (!isBack && !isOver && at > ALONG.head && seconds < now.begins + now.goes && !isFree(at)) now = { ...strokeOf(now.begins, at), goes: seconds - now.begins };
      // At the end of a stroke it either comes back or goes, and for the next one it looks again how the animal sits.
      if (!isOver && !isBack && seconds >= now.begins + now.goes) {
        isBack = animal.goesOn();
        isOver = !isBack;
      }
      if (isBack && seconds >= now.begins + now.goes + now.comes) {
        now = strokeOf(now.begins + now.goes + now.comes, freeTo());
        isBack = false;
      }
      const { along, back } = where(now, seconds);
      animal.lies(!isOver && seconds >= 0 && back === 0 ? along : null);
    },
    isOver: () => isOver,
    ends: () => animal.lies(null),
  };
};
