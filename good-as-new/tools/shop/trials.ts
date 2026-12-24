/** What comes of the ways of testing that need a finger, soap, a boot or a neighbour's part. */
import type { Heard, Lying, Mood, Observation } from '../../src/sim/index.ts';
import type { Bench } from './bench.ts';
import { grade } from './ears.ts';
import type { Ears } from './ears.ts';
import { theName } from './names.ts';
import { tellDrive } from './road.ts';
import { enough } from './stops.ts';
import { cap, list, many, together } from './vary.ts';

type Seen<T extends Observation['test']> = Extract<Observation, { test: T }>;
type Here = 'wait' | 'drive' | 'shake' | 'finger' | 'boot' | 'soap' | 'pinch' | 'dist' | 'swap';
type Shows = Seen<'wait'>['shows'][number];
export type Trials = { [T in Here]: (seen: Seen<T>) => string };

const SHOWN: Record<Shows['of'], string> = { water: 'something wet', crust: 'something white', oil: 'something dark and shining', soot: 'something black', dust: 'dust' };

export const shown = ({ of, where }: Shows): string => `${SHOWN[of]} ${where}`;

/** What the idle does when a hand is laid on something. */
function answers(bench: Bench, was: Mood, is: Mood, sinks: number): string {
  if (was.runs && !is.runs) return 'The engine dies.';
  const turns = grade(sinks, 'drops', [-40, 'picks up'], [40, '']);
  const evener = was.uneven > is.uneven + 0.12;
  if (turns === '') return evener ? 'The engine runs rounder at once.' : bench.say('idle same', "The engine doesn't mind.", 'It idles on as if nobody had touched anything.', 'No difference to be heard.');
  return `The engine ${turns} at once${evener ? ', and runs rounder' : ''}.`;
}

export function trials(bench: Bench, ears: Ears, off: (mood: Mood) => string | null): Trials {
  const say = (key: string, ...shapes: readonly string[]): string => bench.say(key, ...shapes);
  const things = (all: readonly Lying[]): string => all.map((one) => bench.thing(one)).join(' ');
  const change = (before: readonly Heard[], after: readonly Heard[]): string => ears.changes(before, after, 1);
  return {
    wait: ({ mood, minutes, shows, heard, stopped }) => together(
      stopped !== null ? enough(say, stopped) : say('waited beside', `You stay beside it for ${many(minutes, 'minute')}.`, `${cap(many(minutes, 'minute'))} on the tyre stack, with an eye on it.`),
      shows.length === 0 ? '' : `Where it was dry there is now ${list(shows.slice(0, 2).map(shown))}.`,
      stopped === null && mood.runs ? together(ears.engine(mood), ears.noises(heard, 1)) : '',
    ),
    drive: (seen) => tellDrive(bench, ears, seen, Object.keys(seen.places).length === 1 ? Object.keys(seen.places)[0]! : null),
    shake: ({ name, gives, knocks }) => {
      const how = grade(gives, `swings by ${many(gives / 10, 'centimetre')}`, [0.6, 'sits firmly'], [15, 'gives a little, and comes back']);
      const what = theName(name);
      return `${say('shaken', `You take hold of ${what} and shake. It ${how}`, `${cap(what)}, in both hands: it ${how}`, `A good shake at ${what}. It ${how}`)}${knocks > 0.3 ? ', and knocks against the floor' : knocks > 0.05 ? ', and rattles' : ''}.`;
    },
    finger: ({ name, mood, rpm, before, after }) => off(mood) ?? together(
      say('finger', `You find the revs at which it is loudest, about ${Math.round(rpm / 100) * 100}, and press a finger on ${theName(name)}.`, `Foot at about ${Math.round(rpm / 100) * 100} revs, finger on ${theName(name)}.`), change(before, after),
      say('finger off', 'You let go again.', 'Finger away.', ''),
    ),
    boot: ({ things: all }) => together(say('boot', 'You lift the lid of the boot. The spare wheel, the jack, a blanket.', 'In the boot: a spare wheel, a jack, crumbs.'), all.length === 0 ? say('boot empty', 'Nothing else.', 'Beside them there is only the smell of rubber.') : things(all)),
    soap: ({ name, mood, then, sinks, bubbles }) => off(mood) ?? together(
      say('soap', `Soapy water on ${theName(name)}, with the engine running.`, `You brush soapy water over ${theName(name)}.`),
      bubbles > 0.06 ? grade(bubbles, 'Big bubbles, in beats, and they burst as fast as they come.', [0.3, 'Small bubbles, one after the other, in the same place.']) : say('no bubbles', 'It runs down, and that is all.', 'No bubble grows on it.'),
      answers(bench, mood, then, sinks),
    ),
    pinch: ({ name, mood, then, sinks, before, after }) => off(mood) ?? together(
      say('pinch', `You pinch ${theName(name)} shut with your fingers.`, `${cap(theName(name))}, squeezed flat between finger and thumb.`), answers(bench, mood, then, sinks), before.length + after.length === 0 ? '' : change(before, after),
    ),
    dist: ({ mood, early, late }) => {
      const how = (much: number): string => grade(much, 'faster', [-40, 'slower'], [40, 'the same']);
      return off(mood) ?? together(say('dist', 'You turn the distributor by the width of a finger while it runs, one way and then the other.', 'Clamp slack, engine running, and the distributor a little to the left, a little to the right.'),
        how(early) === how(late) ? `Both ways the engine turns ${how(early)}.` : `Against the turn of the engine: ${how(early)}. With it: ${how(late)}.`, 'Then you set it back where it was.');
    },
    swap: ({ mood, what, before, after }) => off(mood) ?? together(
      say('swapping', `Two ${what}s change places.`, `You swap one ${what} with its neighbour and start it again.`),
      before === 0 && after === 0 ? 'All four work, before and after.' : before === 0 ? `Now cylinder ${after} leaves out its beat.` : after === 0 ? `Before, cylinder ${before} left out its beat. Now all four are there.`
        : after === before ? `Cylinder ${before} left out its beat, and still does, with the other ${what} in it.` : `Before, it was cylinder ${before} that left out its beat. Now it is cylinder ${after}.`,
      'Then everything goes back where it was.',
    ),
  };
}
