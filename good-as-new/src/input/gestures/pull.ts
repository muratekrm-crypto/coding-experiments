import { Plane, Vector2, Vector3 } from 'three';
import type { MakeRecogniser, PullReport, Recogniser, Sample } from './types.ts';
import { Pace } from './pace.ts';

/** With others wanting the same press, this many pixels in one direction are a pull. */
const CLEARLY = 24;
/** After so many pixels one can tell which way somebody goes. */
const SHOWS = 8;

/** How far along the line `at + s · axis` the point is that comes closest to the ray. */
function alongLine(at: Vector3, axis: Vector3, { ray }: Sample): number | null {
  const between = at.clone().sub(ray.origin);
  const slant = axis.dot(ray.direction);
  const flat = 1 - slant * slant;
  // Looking right along the line, a pixel would be a mile.
  if (flat < 0.02) return null;
  return (slant * ray.direction.dot(between) - axis.dot(between)) / flat;
}

export const pull: MakeRecogniser<'pull'> = (spec, press): Recogniser<PullReport> => {
  const pace = new Pace(press);
  const at = spec.at?.clone() ?? null;
  const axis = spec.axis?.clone().normalize() ?? null;
  const plane = spec.plane ?? (at === null ? null : new Plane().setFromNormalAndCoplanarPoint(press.ray.direction, at));
  // The press is rarely exactly on the point, and what was grabbed must not jump to the cursor.
  const from = plane === null ? null : press.ray.intersectPlane(plane, new Vector3());
  const start = at !== null && axis !== null ? alongLine(at, axis, press) ?? 0 : 0;
  let last: Sample = press;
  let moved = at === null ? null : new Vector3();
  let along = 0;
  return {
    get begun() {
      return last !== press;
    },
    get sure() {
      return last.at.distanceTo(press.at) > CLEARLY;
    },
    get complete() {
      return last !== press;
    },
    over: false,
    add(sample) {
      last = sample;
      pace.add(sample);
      if (spec.towards !== undefined) {
        const went = sample.at.clone().sub(press.at);
        if (went.length() > SHOWS && went.normalize().dot(spec.towards) < Math.SQRT1_2) return false;
      }
      if (at === null) return true;
      if (axis !== null) {
        const now = alongLine(at, axis, sample);
        if (now !== null) along = now - start;
        moved = axis.clone().multiplyScalar(along);
      } else if (plane !== null && from !== null) {
        const now = sample.ray.intersectPlane(plane, new Vector3());
        if (now !== null) moved = now.sub(from);
      }
      return true;
    },
    report(base) {
      const offset = last.at.clone().sub(press.at);
      return {
        ...base, offset, distance: offset.length(), angle: Math.atan2(-offset.y, offset.x),
        velocity: pace.velocity(base.press.t + base.t, new Vector2()), moved: moved?.clone() ?? null, along,
      };
    },
  };
};
