/**
 * While somebody has your hand. Short words mean the hand, a number is the number that was said and no
 * other, and "his", "hers", "theirs" and "mine" are whose they are.
 */
import { round } from '../../src/sim/job/shake.ts';
import { TUNE } from '../../src/sim/people/tune.ts';
import type { Line } from './line.ts';
import { copy, haggling } from './reading.ts';
import type { Shopful } from './reading.ts';

type Whose = 'yours' | 'theirs' | 'middle';

const MINE = 'my|mine|our|own';
const THEIRS = "his|hers|her|theirs|their|them|him|customers|owners|(?:\\w+ )?(?:bey|hanim|usta)s?|others?|lower";
const MIDDLE = 'seref|serefs|middle|third|between';
const NUMBER = 'number|price|offer|sum|figure|one|hand';

/** Whose number is meant. Null: that wasn't said. `your`: whoever types it may be talking to me or to them. */
export function whose(said: string, name = ''): Whose | 'your' | null {
  const theirs = name === '' ? THEIRS : `${THEIRS}|${name}s?`;
  const all: readonly (readonly [Whose | 'your', string])[] = [['middle', MIDDLE], ['yours', MINE], ['theirs', theirs], ['your', 'yours?']];
  // "Put my hand on his number": the number counts, not the hand.
  for (const after of [` (?:\\w+ )?(?:${NUMBER.replace('|hand', '')})\\b`, '$', '\\b']) {
    for (const [who, words] of all) if (new RegExp(`\\b(?:${words})${after}`).test(said)) return who;
  }
  return null;
}

/** What the next step down comes to. */
const below = (price: number): number => Math.min(price, round(price * (1 - TUNE.shake.step)));

/** Null: this isn't about the hand. */
export function grip(line: Line, shop: Shopful): string | null {
  if (!haggling(shop)) return null;
  // Ten minutes aren't a price.
  if (line.has(/^ ?wait\b.*\d|\b(minutes?|days?|hours?|nights?)\b/)) return null;
  const { bench, visits } = shop;
  const { said } = line;
  const { yours, theirs, middle } = bench.job!.shake!;
  if (line.has(/\b(meet|middle|halfway|half way|split|difference|halves)\b/) && middle === null) return `Halfway is where a third hand comes in, if Şeref walks past. Until then a hand comes down one step at a time. ${numbers(shop)}`;
  // "Tell them 70 is fair" is a number, and "tell them it's the pump, 70" something else.
  if (line.has(/^ ?(tell|say|come on|its|it is|that|thats|for|but|really|only|just|look|listen|\d+ is)\b/) && namesNothing(line, shop)) {
    const n = copy(line).number();
    if (n !== null && n >= theirs && n <= yours) return say(shop, n);
    if (n !== null) return `${bench.person(bench.job!.who)} has heard you, and looks at the two hands. ${numbers(shop)}`;
  }
  if (line.has(/^ ?(show|let \w+ (hear|see|feel|listen|touch|smell)|point|hand (him|her|them)|ask|tell|tea|offer (him|her|them|\w+) (tea|glass)|give .*(tea|cay|glass|money|part|old|box|new|used|strip|rag|rod|motor|key))\b/)) return null;
  if (line.has(/^ ?(let go|walk away|(pull|take) (hand )?(away|back|out)|break off|forget it|refuse|no deal)\b/)) return visits.shake({ move: 'let go' });

  if (line.has(/^ ?(clap|slap|seal|deal|agree[ds]?|accept|done|settle|its deal|take (it|offer|price|number|theirs|his|hers|\d+)|hand on top|yes|yeah|ok|okay|alright|fine|sure|shake on|put .*\bon top)\b/) || /^(ok |okay |fine |alright |well |then )*(take )?(his|her|hers|their|theirs)\b/.test(said)) {
    const n = line.number();
    const name = bench.person(bench.job!.who).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(' ').find((one) => one.length > 3) ?? '';
    const who = whose(said, name);
    if (n !== null) {
      if (n === theirs) return visits.shake({ move: 'clap', on: 'theirs' });
      if (n === middle || (n === yours && middle === null)) return visits.shake({ move: 'clap', on: 'yours' });
      return `Nobody has said ${n}. ${numbers(shop)}`;
    }
    if (who === 'theirs') return visits.shake({ move: 'clap', on: 'theirs' });
    if (who === 'middle') return middle === null ? `There is no third hand yet. ${numbers(shop)}` : visits.shake({ move: 'clap', on: 'yours' });
    if (who === 'yours') return middle === null ? visits.shake({ move: 'clap', on: 'yours' }) : `Yours has gone under. ${numbers(shop)}`;
    // Whoever says "deal" takes what has been offered to them.
    if (who === null && !line.has(/^ ?(clap|slap|seal|hand|put)\b/)) return visits.shake({ move: 'clap', on: middle === null ? 'theirs' : 'yours' });
    if (who === null && middle !== null) return visits.shake({ move: 'clap', on: 'yours' });
    return `On which number? ${numbers(shop)}`;
  }

  if (line.has(/^ ?(give|drop|lower|come down|go down|down|reduce|less|step|discount|knock|make it|say|offer|how about|what about|name|stay|stick|hold|keep|insist|no|then|\d+)\b/)) {
    const n = line.number();
    if (n !== null) return line.has(/\b(off|less|discount)\b/) || (n < 20 && theirs >= 20) ? say(shop, yours - n) : say(shop, n);
  }
  if (line.has(/^ ?(give|drop|lower|come down|go down|down|reduce|less|step|discount|knock)\b/)) return visits.shake({ move: 'give' });
  if (line.has(/^ ?(hold|stay|stick|no|keep|stand|pump|shake|insist|repeat|same|firm|dont move|say nothing|wait|nod|go on|continue)\b/) && !line.has(/\b(scribbler|needle|rod)\b/)) return visits.shake({ move: 'hold' });
  return null;
}

/** Whether a line speaks of no part of the car at all. */
function namesNothing(line: Line, { bench }: Shopful): boolean {
  try {
    return bench.names.all(copy(line)).length === 0;
  } catch {
    return false;
  }
}

/** What has been said so far, for whoever has to choose. */
export function numbers({ bench }: Shopful): string {
  const { yours, theirs, middle } = bench.job!.shake!;
  const name = bench.person(bench.job!.who);
  return middle === null ? `Yours is ${yours}, ${name} says ${theirs}. (clap on ${yours}, or: clap on ${theirs})`
    : `Şeref says ${middle}, ${name} ${theirs}. (clap on ${middle}, or: clap on ${theirs})`;
}

/** A number, and exactly that one, or why it can't be said now. */
export function say(shop: Shopful, price: number): string {
  const { bench, visits } = shop;
  const job = bench.job!;
  const { yours, theirs, middle, count } = job.shake!;
  const name = bench.person(job.who);
  if (price === theirs) return visits.shake({ move: 'clap', on: 'theirs' });
  if (price === middle) return visits.shake({ move: 'clap', on: 'yours' });
  if (middle !== null) return `Too late for numbers of your own. ${numbers(shop)}`;
  if (price === yours) return visits.shake({ move: 'hold' });
  if (price < theirs) return `${name} is at ${theirs} already. You could clap on that.`;
  // Until the hands have gone up and down once, you can still say something else.
  if (count === 1 && job.extra == null && job.shown.length === 0 && (job.also ?? []).length === 0) {
    const { slot, action, grade } = job.claim!;
    return visits.price(slot, action, price, grade);
  }
  if (price > yours) return `You said ${yours}. Nobody goes up again with the hand already in theirs.`;
  const next = below(yours);
  if (price === next) return visits.shake({ move: 'give' });
  return `Not ${price}: a hand comes down one step at a time, and from ${yours} the next step is ${next}. (give, or clap on ${theirs})`;
}
