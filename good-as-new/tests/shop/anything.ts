/** Things to type for somebody who has no plan whatsoever. */
import { RULES } from '../../tools/shop/rules.ts';
import { WEEK } from '../../tools/shop/week.ts';

const PARTS = ('belt, alternator, water pump, fan, radiator cap, radiator, top hose, bottom hose, heater hose, hoses, positive clamp, negative clamp, battery clamps, plug 1, plug 3, spark plugs, lead 2, leads, '
  + 'coil lead, distributor cap, points, rotor, carburettor, air filter, air filter lid, rocker cover, tappet 4, tappets, manifold, manifold gasket, heat shield, downpipe, thermostat, sump, battery, starter motor, '
  + 'earth strap, oil cap, dipstick, drain plug, gearbox, silencer, propshaft, front left wheel, rear right brake shoes, front left brake pads, handbrake, bonnet, driver\'s seat, bulkhead, fuel filter').split(', ');
const WITH = ('look at, feel, feel the heat of, feel for wet on, rock, rod on, scribbler on, spin, squeeze, twist, take off, take off, remove, put back, put back, undo, slacken, tighten, tighten hard, clean, wipe, set, fit a new, fit a used, '
  + 'wrap tape round, tie wire round, put chewing gum on, stuff cardboard in the gap of, put foil on, take the tape off, check the nuts on').split(', ');
const ALONE = ('start the engine, start the engine, stop the engine, listen, listen on the left, listen at the back, listen inside, under the car, go to the front, look, look inside, look under the car, smell, dash, rev it, clutch, lights on, warm it up, '
  + 'wait 10 minutes, let it cool down, press the belt, feeler gauge, splash water on the belt, mist the leads, pull the leads, pull lead 3, swap plugs 1 and 4, swap leads 2 and 3, wipe everything dry and watch, run it without the belt, tea on the engine, '
  + 'jump lead across the clamps, try another battery, check the oil, check the water, look for leaks, top up the water, fill up with oil, drain the oil, drain the water, an egg into the water, molasses into the oil, lever the alternator out, let the alternator back, '
  + 'tighten the belt until it gives a finger, turn the idle screw up, turn the distributor a bit, ask when, ask since when, ask who, any smell, did they do anything, tea, send them for a walk, call them back, notes, tin, card, help, '
  + 'tell them nothing is wrong, I don\'t know yet, hold, hold, give, clap on mine, clap on theirs, let go, show the old part, show the strip, good as new, good as new, it will hold, no charge, something else is coming: the belt, '
  + 'sorry, give the money back, fix it, it wasn\'t me, overnight, days 1, days 3, days 7, next, next, put everything back, again, send them home, 60, dance').split(', ');

const HANDS = ['hold', 'hold', 'give', 'show the old part', 'show the rag', 'clap on mine', 'clap on theirs', 'clap on theirs', 'let go', '40'];

/** No plan, but eyes: with nobody there one calls for somebody, and a hand that is held has to be shaken. */
export function anything(roll: { int(to: number): number }, seen: string): string {
  const of = <T>(from: readonly T[]): T => from[roll.int(from.length)]!;
  if (seen.includes('the pit is empty') && roll.int(4) > 0) return of(['next', 'next', 'days 1', 'days 3']);
  if (/You say \d+/.test(seen) && roll.int(4) > 0) return of(HANDS);
  const kind = roll.int(10);
  if (kind < 4) return of(ALONE);
  if (kind < 9) return `${of(WITH)} the ${of(PARTS)}`.replace(/a (new|used) the/, 'a $1');
  return `tell them the ${of(PARTS)} needs ${of(['a new one', 'cleaning', 'setting right', 'mending for now'])}, ${10 * (3 + roll.int(12))}`;
}

/** What the help names has to be there. */
/** And what only means something to somebody who lives by the calendar. */
export const OF_THE_WEEK: readonly string[] = WEEK.map(({ say }) => say);
export const SAYINGS: readonly string[] = RULES.map(({ say }) => say);
