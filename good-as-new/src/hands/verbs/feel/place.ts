/** Where one leans in at a car, and places on its parts that one sees from there, for scripts and tests that point at them as an eye would. */
import { Ray, Vector3 } from 'three';
import type { SlotId } from '../../../sim/index.ts';
import type { Under } from '../verb.ts';
import type { Verbs } from '../verbs.ts';

const TRIES = 160;
/** Metres from one try to the next, going round the middle of the part. */
const APART = 0.011;
/** A mouse knows only whole pixels, so not on its very edge. As a share of the way there. */
const EDGE = 0.0016;

/** Metres from a place to lean in at within which it is the same one. */
const SAME = 0.25;

/** The name of the place where somebody leans in at this car. Null for whoever doesn't, or still does so where the last one stood. */
export function leansAt({ docks, player: { rig: { dock } } }: Verbs): string | null {
  return docks.find(({ id, at }) => id === dock?.id && new Vector3(...at).distanceTo(new Vector3(...dock.at)) < SAME)?.id ?? null;
}

/** `middle`: where to begin looking, if not in the middle of the part. */
export function placeOn(verbs: Verbs, slot: SlotId, fits: (under: Under) => boolean, middle = verbs.view.at(slot, new Vector3())): Vector3 | null {
  const { eye } = verbs.player.rig;
  const ahead = middle.clone().sub(eye).normalize();
  const right = ahead.clone().cross(new Vector3(0, 1, 0)).normalize();
  const up = right.clone().cross(ahead);
  const seen = (way: Vector3): Under => verbs.under(new Ray(eye.clone(), way.clone().normalize()));
  let edge: Vector3 | null = null;
  for (let i = 0; i < TRIES; i++) {
    const [r, a] = [APART * Math.sqrt(i), i * 2.39996];
    const way = middle.clone().addScaledVector(right, r * Math.cos(a)).addScaledVector(up, r * Math.sin(a)).sub(eye).normalize();
    const under = seen(way);
    if (under.slot !== slot || !fits(under)) continue;
    if ([right, up].every((off) => [-1, 1].every((much) => seen(way.clone().addScaledVector(off, much * EDGE)).slot === slot))) return under.at;
    edge ??= under.at;
  }
  return edge;
}
