/**
 * From "who does what, where, with what in their hand" to a movement: which clip it is, and what that
 * has to be told. An act nobody has thought of here is played all the same. Its `like` says which
 * movement it is, the place says what is in reach, `looks` says whom or what it is about, and `with`
 * what is in the hand. That is all there is to it, and so a new scene needs nothing but words.
 */
import { ACTS } from '../../../content/story/acts.ts';
import type { ActId } from '../../../content/story/acts.ts';
import type { SpotId } from '../../../content/story/places.ts';
import type { Thing } from '../../../content/story/types.ts';
import { CLIPS } from '../../people/clips/index.ts';
import type { ClipName } from '../../people/clips/index.ts';
import type { Args, At } from '../../people/clips/actor.ts';
import { THING_NAMES } from '../../people/clips/things.ts';
import type { ThingName } from '../../people/clips/things.ts';
import { REACH } from './reach.ts';

export interface Movement {
  readonly clip: ClipName;
  readonly args: Args;
}

/** Things of the story that are something else in a hand. */
const IN_HAND: Readonly<Partial<Record<Thing, ThingName>>> = {
  glass: 'tea', money: 'notes', wallet: 'notes', shell: 'seed', 'shutter key': 'key', patch: 'part',
};
export function thingOf(thing: Thing | null): ThingName | null {
  if (thing === null) return null;
  const name = IN_HAND[thing] ?? thing;
  return (THING_NAMES as readonly string[]).includes(name) ? name as ThingName : null;
}

/** Movements that find what they need by themselves, and know where it belongs afterwards. */
const FINDS: ReadonlySet<string> = new Set(['takes', 'drinks', 'puts', 'hands_over', 'receives', 'tray', 'tea_watched', 'thermos']);
export const finds = (does: ActId): boolean => FINDS.has(ACTS[does].like);
/** Where somebody gets what he takes along, if he is near it. */
export const HOMES: Readonly<Partial<Record<ThingName, string>>> = { tea: 'tea', newspaper: 'tea', rod: 'bench_top', spanner: 'bench_top' };

/** Nothing one does: one is there, or gets there, or opens one's mouth, and the voice does the rest. */
const NOTHING: ReadonlySet<string> = new Set(['stands', 'talks', 'goes', 'world']);
/** What takes one's feet. Whoever sits gets up for it. */
export const ON_FEET: ReadonlySet<string> = new Set([
  'goes', 'gets_up', 'leans', 'looks_into', 'crouches', 'pushes', 'steps_back', 'lets_pass', 'kicks', 'peers', 'palm', 'calendar', 'laces', 'heels', 'tyre', 'stretches',
  'in_rain', 'broom', 'draws', 'shutter', 'boot', 'touches_you', 'raps', 'tray', 'drops', 'handle', 'feels_wall', 'gets_in', 'startled', 'caught',
]);
/** Of those, the ones that know that somebody has to get up first, and sit down again afterwards. */
export const ITSELF: ReadonlySet<string> = new Set(['palm', 'calendar', 'tyre', 'gets_up', 'gets_in']);
/** They go on until something else comes. */
export const HOLDS: ReadonlySet<string> = new Set(['leans', 'looks_into', 'pushes', 'in_rain', 'listens', 'hears', 'holds_dress']);
/** Done where one is, and only then does one go: somebody is startled, or puts something down for you and leaves you alone with it. */
const FIRST: ReadonlySet<string> = new Set(['startled', 'caught', 'steps_back', 'lets_pass', 'thermos offers']);
export const isFirst = (does: ActId): boolean => FIRST.has(ACTS[does].like) || FIRST.has(`${ACTS[does].like} ${ACTS[does].how ?? ''}`);
/** These walk by themselves to where they are done. */
export const GOES_ITSELF: ReadonlySet<string> = new Set(['pushes', 'gets_in']);
/** What is about whoever or whatever one looks at, and not about what is in reach. */
const ABOUT: ReadonlySet<string> = new Set(['turns', 'points', 'listens', 'nods', 'crouches', 'peers', 'startled']);
/** What is given to somebody, or got from them. */
export const TO_YOU: ReadonlySet<string> = new Set(['hands_over', 'receives', 'pays', 'drops', 'touches_you']);

/** Seconds that one round takes of what goes round and round: a scene says how long somebody is at it. */
const ROUND: Readonly<Record<string, number>> = { hat_brim: 2 };

/** What a scene calls something, and where that is for a pair of eyes. What it calls `hands` are yours. */
const AIMS: Readonly<Record<string, At>> = { hands: 'your hands', car: 'car.bonnet', engine: 'car.engine', street: [0.3, 1.35, 13], glass: 'tea', part: 'your hands', spanner: 'your hands', key: 'car.key', card: 'card', cat: 'cat' };
export const aim = (looks: string): At => AIMS[looks] ?? looks;

export function movementOf(does: ActId, at: SpotId, thing: Thing | null, looks: string | null): Movement | null {
  const { like, how, takes } = ACTS[does];
  if (like === 'talks' && how !== undefined) return { clip: 'behind_hand', args: { how } };
  if (NOTHING.has(like) || !(like in CLIPS)) return null;
  const { hand, seat, lean } = REACH[at] ?? {};
  const clip = like as ClipName;
  if (clip === 'sits') return seat === undefined ? null : { clip, args: { at: seat } };
  if (clip === 'leans') return lean === undefined ? null : { clip, args: { at: lean } };
  const held = thingOf(thing);
  const args: Args = {
    ...(how !== undefined && { how }), ...(clip in ROUND && { times: Math.max(1, Math.round(takes / ROUND[clip]!)) }), ...(held !== null && { with: held }),
    ...(TO_YOU.has(clip) ? { at: 'you' } : ABOUT.has(clip) ? (looks === null ? {} : { at: aim(looks) }) : hand === undefined ? {} : { at: hand }),
  };
  // Out of whose way that is says whoever comes.
  if (clip === 'lets_pass') return { clip, args: {} };
  if (clip === 'looks_into') return { clip, args: { ...args, at: 'car.engine' } };
  if (clip === 'pushes') return { clip, args: { at: 'car.tail' } };
  // Getting out of a car is how one gets to where one is wanted, and that is done when one is there.
  if (clip === 'gets_out') return null;
  if (clip === 'gets_in') return { clip, args: {} };
  return { clip, args };
}
