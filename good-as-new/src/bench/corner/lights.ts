/**
 * The light of the corner. Two times of day, and each baked component by itself to look at the bake.
 * What the four components are here is said in assets-src/light/corner.py: sky, sun off the floor,
 * the tube, and the two warm bulbs. The stove is cold in week 1.
 */
import { DAYLIGHT } from '../../world/render/daylight.ts';
import type { Daylight, Glow } from '../../world/render/daylight.ts';
import { GRADES } from '../../world/render/grade.ts';
import { GLOWS_IN_ORDER } from '../../world/render/place.ts';
import type { GlowName } from '../../world/render/place.ts';

const glow = (colour: string, strength: number): Glow => ({ colour, strength });
const { morning, evening } = DAYLIGHT;

/** Cool sky against the warm sun off the floor: the deeper into the room, the bluer. */
const LATE_MORNING: Daylight = {
  ...morning,
  inside: { door: glow('#9fc0f2', 5.2), bounce: glow('#ffb878', 7.4), tubes: glow('#fff0d2', 0), fire: glow('#ffb066', 0) },
  exposure: { inside: 2.7, outside: 0.8 },
};

/** The sky over the roofs is still blue, the tube is on, and the bulbs burn yellow against both. */
const EVENING: Daylight = {
  ...evening,
  inside: { door: evening.inside.door, bounce: glow('#ff8a4a', 0), tubes: glow('#e2efe6', 0.85), fire: glow('#ff9d4e', 1.0) },
};

/** One component in white, nothing else: what the baker made, and only that. */
function alone(shown: readonly GlowName[]): Daylight {
  const four = Object.fromEntries(GLOWS_IN_ORDER.map((name) => [name, glow('#ffffff', shown.includes(name) ? { door: 2.5, bounce: 5, tubes: 1, fire: 1 }[name] : 0)])) as Daylight['inside'];
  const none = glow('#ffffff', 0);
  return {
    inside: four, outside: { door: none, bounce: none, tubes: none, fire: none },
    sun: { ...none, towards: 152, height: 24 }, sky: { top: glow('#ffffff', 0.05), rim: glow('#ffffff', 0.05), ground: glow('#ffffff', 0.05), clouds: 0, haze: 0 },
    air: { ...none, density: 0 }, exposure: { inside: 2.2, outside: 1 }, wet: 0, grade: GRADES.neutral,
  };
}

export const LIGHTS = {
  morning: LATE_MORNING,
  evening: EVENING,
  door: alone(['door']),
  bounce: alone(['bounce']),
  tubes: alone(['tubes']),
  fire: alone(['fire']),
  all: alone(GLOWS_IN_ORDER),
  /** Late morning with the sun alone, to see what the bake adds. */
  without: { ...LATE_MORNING, inside: alone([]).inside },
} as const satisfies Record<string, Daylight>;

export type LightName = keyof typeof LIGHTS;
export const LIGHT_NAMES = Object.keys(LIGHTS) as LightName[];
