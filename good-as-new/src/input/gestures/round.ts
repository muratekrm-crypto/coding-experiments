/** The two gestures that go in circles: `turn` around an exact axis, `wrap` around nothing exact. */
import { Plane, Vector3 } from 'three';
import type { MakeRecogniser, Recogniser, Sample, TurnReport, WrapReport } from './types.ts';
import { Rate } from './pace.ts';

const TAU = Math.PI * 2;

/** The same angle between −π and π. */
const nearest = (angle: number) => angle - TAU * Math.round(angle / TAU);

export const turn: MakeRecogniser<'turn'> = ({ centre, axis, dead = 6 }, press, pointer): Recogniser<TurnReport> => {
  const normal = axis.clone().normalize();
  // Any two directions across the axis do, as only differences between angles count.
  const across = Math.abs(normal.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0);
  const u = across.cross(normal).normalize();
  const v = normal.clone().cross(u);
  const plane = new Plane().setFromNormalAndCoplanarPoint(normal, centre);

  let radius = 0;
  /** The angle on the plane across the axis, or null where it means nothing. */
  const angleOf = ({ at, ray }: Sample): number | null => {
    const middle = pointer.screen(centre);
    if (middle === null || middle.distanceTo(at) < dead) return null;
    const facing = -normal.dot(ray.direction);
    const hit = Math.abs(facing) > 0.25 ? ray.intersectPlane(plane, new Vector3()) : null;
    if (hit !== null) {
      hit.sub(centre);
      radius = hit.length();
      return Math.atan2(hit.dot(v), hit.dot(u));
    }
    // Seen from the side the plane is a line, so what counts is the circle the hand draws on the screen.
    radius = ray.distanceToPoint(centre);
    return Math.atan2(middle.y - at.y, at.x - middle.x) * (facing < 0 ? -1 : 1);
  };

  const rate = new Rate(press.t);
  let last = angleOf(press);
  let angle = 0;
  let told = 0;
  let moved = false;
  return {
    get begun() {
      return moved;
    },
    get sure() {
      return Math.abs(angle) > 0.2;
    },
    get complete() {
      return moved;
    },
    over: false,
    add(sample) {
      moved = true;
      const now = angleOf(sample);
      if (now === null) return true;
      if (last !== null) angle += nearest(now - last);
      last = now;
      rate.add(sample.t, angle);
      return true;
    },
    report(base) {
      const delta = angle - told;
      told = angle;
      return { ...base, angle, delta, rate: rate.at(base.press.t + base.t), radius };
    },
  };
};

/** Shorter steps than this say more about the grid of pixels than about the hand. */
const STEP = 5;
/** A sharper corner is somebody going back and forth. */
const CORNER = 2.1;

export const wrap: MakeRecogniser<'wrap'> = ({ rounds: enough }, press): Recogniser<WrapReport> => {
  const rate = new Rate(press.t);
  let from = press.at;
  let heading: number | null = null;
  let turned = 0; // How far the direction of the movement has turned, which needs no centre.
  let told = 0;
  const lengths: { length: number; angle: number }[] = []; // About one round, for the radius.
  let moved = false;
  return {
    get begun() {
      return moved;
    },
    get sure() {
      return Math.abs(turned) > TAU * 0.6;
    },
    get complete() {
      return moved;
    },
    get over() {
      return enough !== undefined && Math.abs(turned) >= enough * TAU;
    },
    add(sample) {
      moved = true;
      const length = sample.at.distanceTo(from);
      if (length < STEP) return true;
      const now = Math.atan2(from.y - sample.at.y, sample.at.x - from.x);
      const bend = heading === null ? 0 : nearest(now - heading);
      if (Math.abs(bend) < CORNER) {
        turned += bend;
        lengths.push({ length, angle: Math.abs(bend) });
      }
      while (lengths.length > 4 && lengths.reduce((sum, { angle }) => sum + angle, 0) > TAU) lengths.shift();
      heading = now;
      from = sample.at;
      rate.add(sample.t, turned / TAU);
      return true;
    },
    report(base) {
      const rounds = turned / TAU;
      const delta = rounds - told;
      told = rounds;
      const [length, angle] = lengths.reduce(([l, a], entry) => [l + entry.length, a + entry.angle], [0, 0]);
      return { ...base, rounds, delta, rate: rate.at(base.press.t + base.t), radius: length / Math.max(angle, 0.05) };
    },
  };
};
