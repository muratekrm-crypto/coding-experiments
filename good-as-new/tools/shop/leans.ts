/**
 * Several things in one line: which of them only make sense once an earlier one has been done. Whoever
 * can't get the pump off can still wipe the clamps, but doesn't put the pump back on.
 */
import type { SlotId } from '../../src/sim/index.ts';
import type { Bench } from './bench.ts';
import { begin, Line, plain } from './line.ts';
import { Which } from './names.ts';

type Sort = 'hands' | 'talk' | 'whole' | 'senses';

const TALK = /^(tell|say|point|ask|offer|show|clap|hold|give (?!it (gas|revs|throttle|water|oil))|agree|charge|claim|sorry|apologi)/;
/** Everything that happens to the car as a whole, or that takes it for whole. */
const WHOLE = /^(start|crank|run|drive|take (it|car) (out|for|round)|warm|rev|let (it|engine) (run|idle|warm)|hand (it|car|key)|days?|close|wait|leave (it|car) (here )?(over|for))\b|\b(good as new|together)\b/;
const HANDS = /^(take|remove|pull|undo|loosen|slacken|unscrew|unbolt|fit|put|refit|install|replace|change|swap|tighten|do up|screw|bolt|lever|pry|swing|let alternator|set|adjust|fill|top|pour|drain|stir|wrap|tape|tie|stuff|patch|seal|plug|rub|smear|clean|wipe|open|close|connect|disconnect|reconnect)\b/;

const sort = (text: string): Sort => (WHOLE.test(text) ? 'whole' : TALK.test(text) ? 'talk' : HANDS.test(text) ? 'hands' : 'senses');

/** Words for what a part has to be off or on for. */
const NEEDS: readonly (readonly [RegExp, readonly SlotId[]])[] = [
  [/\b(water|coolant|radiator)\b/, ['rad_cap', 'radiator', 'hose_top', 'hose_bottom']], [/\boil\b/, ['oil_cap', 'dipstick', 'drain_plug']], [/\bgaps?\b/, ['rocker_cover']],
];

function partsOf(text: string, { names }: Bench, needs = true): SlotId[] {
  const more = !needs ? [] : NEEDS.flatMap(([words, slots]) => (words.test(text) ? slots : []));
  try {
    return [...names.all(new Line(text)), ...more];
  } catch (error) {
    if (error instanceof Which) return [...error.slots, ...more];
    throw error;
  }
}

/** Whether `next` can't be done, or would mean something else, because `failed` hasn't been. */
export function leansOn(next: string, failed: string, bench: Bench): boolean {
  const [now, was] = [next, failed].map((one) => begin(plain(one))) as [string, string];
  const [does, did] = [sort(now), sort(was)];
  const mine = partsOf(now, bench);
  // "It" is what the step before was about.
  if (mine.length === 0 && /\b(it|them)\b/.test(now) && does !== 'talk') return did !== 'talk' || does === 'whole';
  if (did === 'talk') return does === 'talk' || /\btogether\b/.test(now);
  if (did === 'senses') return false;
  if (does === 'whole') return true;
  if (did === 'whole') return does === 'senses' && mine.length === 0;
  if (does === 'talk') return false;
  // "Fit new points and set the gap": that is the gap of the new ones.
  if (does === 'hands' && /\bgaps?\b/.test(now) && partsOf(now, bench, false).length === 0) return true;
  const theirs = partsOf(was, bench);
  if (!bench.hasCar) return true;
  const { slots } = bench.spec;
  const touches = (a: SlotId, b: SlotId): boolean => a === b || (slots[a]?.behind ?? []).includes(b) || (slots[a]?.under ?? []).includes(b);
  return theirs.length === 0 || mine.some((a) => theirs.some((b) => touches(a, b) || touches(b, a)));
}
