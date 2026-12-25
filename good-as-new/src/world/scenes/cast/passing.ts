/**
 * You are nothing but a small car: whoever is in the way of your next steps goes aside at once. And nobody is only
 * as wide as his feet: a head that is bent forward is in the way as well, and has a face on it.
 */
import type { Solid, Spot } from '../../camera/floor.ts';

interface Place {
  readonly x: number;
  readonly z: number;
}

/** Somebody who stands about is as wide as that, and one bends as little as one has to round them. */
const BODY = 0.2;
/** So far a head is from the feet before it counts by itself, and so wide it is then: with you round it, an eye stays more than 40 cm away. */
const [LEANS, HEAD] = [0.12, 0.18] as const;
const [TALL, NECK] = [1.8, 1.2] as const;

/** What stops you. */
export function bodyOf(feet: Place, head: Place): Solid[] {
  const at = ({ x, z }: Place): Spot => [x, z];
  const body: Solid = { kind: 'circle', at: at(feet), r: BODY, from: 0, to: TALL };
  return Math.hypot(head.x - feet.x, head.z - feet.z) < LEANS ? [body] : [body, { kind: 'circle', at: at(head), r: HEAD, from: NECK, to: TALL }];
}

/** Metres to each side of your way that belong to you: your shoulder and his, or your eye and his face. */
const [SHOULDERS, FACES] = [0.5, 0.42] as const;
/** So many metres before you somebody has to begin with it, and so many have to be free when he has done it. */
export const MEETS_YOU = 1.35;
export const YOUR_WAY = 2.6;

/** Do your next so many metres lead through here? `stride` is where you want to go, and nothing while you stand. */
export function onYourWay(you: Place, stride: Place, place: Place, far: number, wide: number = SHOULDERS): boolean {
  const speed = Math.hypot(stride.x, stride.z);
  if (speed < 0.3) return false;
  const [dx, dz] = [place.x - you.x, place.z - you.z];
  const along = (dx * stride.x + dz * stride.z) / speed;
  return along > 0 && along < far && Math.abs(dx * stride.z - dz * stride.x) / speed < wide;
}

/** Is somebody in your way who stands there and has his head there? */
export const inYourWay = (you: Place, stride: Place, feet: Place, head: Place): boolean => onYourWay(you, stride, feet, MEETS_YOU) || onYourWay(you, stride, head, MEETS_YOU, FACES);
