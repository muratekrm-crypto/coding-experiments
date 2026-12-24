/**
 * Going over all of it once more: what lies on the cloth, what is still slack, what isn't there. It
 * finds what a careful look and a spanner would, and has no list of what is right.
 */
import type { BoltId, SlotId } from '../../src/sim/index.ts';
import type { Bench } from './bench.ts';
import { rule } from './reading.ts';
import type { Rule, Shopful } from './reading.ts';
import { cap, count, list, together } from './vary.ts';

/** Below this it moves under the spanner. */
const SLACK = 0.8;
/** So many minutes it takes to go over a whole car. */
const ROUND = 10;

/** Every nut and bolt a spanner gets at: whatever holds something that is on, with nothing in front of it. */
function inReach(bench: Bench): BoltId[] {
  return Object.keys(bench.spec.bolts).filter((id) => {
    const { slot, holds } = bench.spec.bolts[id]!;
    return !bench.isOwn(id) && bench.covers(slot).length === 0 && holds.every((one) => bench.on(one));
  });
}

const turnOf = (bench: Bench, id: BoltId): number => bench.car.bolts[id]!.turn;
const gone = (bench: Bench, id: BoltId): boolean => bench.car.bolts[id]!.missing;

const cloth = (bench: Bench): string => {
  const off = bench.onCloth.map((slot) => bench.the(slot));
  return off.length === 0 ? '' : `On the cloth ${off.length === 1 ? 'lies' : 'lie'} ${list(off)}.`;
};

/** Nuts one sees without a spanner: those that aren't there, and those that stand at the end of their thread. */
function seen(bench: Bench): string {
  const all = inReach(bench);
  const bare = all.filter((id) => gone(bench, id));
  const out = all.filter((id) => !gone(bench, id) && turnOf(bench, id) < 0.15);
  return together(
    out.length === 0 ? '' : `${cap(list(bench.boltList(out)))} ${out.length === 1 ? 'stands' : 'stand'} at the end of the thread.`,
    bare.length === 0 ? '' : `Where ${list(bench.boltList(bare))} should be, there is a bare thread.`,
  );
}

/** What you have undone yourself and can't get at any more. You know that without a spanner. */
function hidden(bench: Bench): string {
  const all = Object.keys(bench.spec.bolts).filter((id) => {
    const { slot, holds } = bench.spec.bolts[id]!;
    return bench.undone(id) && !bench.isOwn(id) && !gone(bench, id) && turnOf(bench, id) < SLACK && bench.covers(slot).length > 0 && holds.every((one) => bench.on(one));
  });
  if (all.length === 0) return '';
  const covers = [...new Set(all.flatMap((id) => bench.covers(bench.spec.bolts[id]!.slot)))];
  return `You can't get at ${list(bench.boltList(all))}, and you undid ${all.length === 1 ? 'it' : 'them'} yourself: ${list(covers.map((one) => bench.the(one)))} ${covers.length === 1 ? 'is' : 'are'} in front.`;
}

function tighten(shop: Shopful): string {
  const { bench, hands } = shop;
  const stopped = hands.stop();
  const all = inReach(bench);
  const loose = all.filter((id) => !gone(bench, id) && turnOf(bench, id) < SLACK);
  bench.send({ type: 'clock.wait', minutes: ROUND });
  for (const id of loose) bench.act({ type: 'bolt.turn', bolt: id, to: 1 });
  const bare = all.filter((id) => gone(bench, id));
  return together(
    stopped, bench.say('over all', 'You take the spanner and go over everything you can get at, from the number plate to the silencer.', 'Spanner in hand, once round the car, over the engine, and down into the pit.'),
    loose.length === 0 ? bench.say('all tight', 'Nothing gives. All of it was tight.', 'Not one of them moves.') : `These took a turn: ${list(bench.boltList(loose))}. The rest was tight.`,
    bare.length === 0 ? '' : `Where ${list(bench.boltList(bare))} should be, there is a bare thread. (put a new nut on it)`, hidden(bench), cloth(bench),
  );
}

function anyLoose(shop: Shopful): string {
  const { bench, hands } = shop;
  const stopped = hands.stop();
  bench.send({ type: 'clock.wait', minutes: ROUND });
  const all = inReach(bench);
  const loose = all.filter((id) => !gone(bench, id) && turnOf(bench, id) < SLACK);
  const bare = all.filter((id) => gone(bench, id));
  return together(
    stopped, bench.say('try all', 'You put the spanner on everything you can get at, a short pull each.', 'Once round with the spanner. A short pull, and on to the next.'),
    loose.length === 0 ? (bare.length === 0 ? bench.say('all tight', 'Nothing gives. All of it was tight.', 'Not one of them moves.') : '') : `${cap(list(bench.boltList(loose)))} ${loose.length === 1 ? 'gives' : 'give'} when you lean on ${loose.length === 1 ? 'it' : 'them'}. (tighten everything)`,
    bare.length === 0 ? '' : `Where ${list(bench.boltList(bare))} should be, there is a bare thread.`,
    hidden(bench),
  );
}

function forgotten({ bench }: Shopful): string {
  const yours = bench.car.strangers.filter(({ whose }) => whose === 'you').map((one) => bench.thing({ ...one, name: bench.game.content.things[one.what]!.name, where: bench.spec.regions[one.where]!.where }));
  const all = [cloth(bench), seen(bench), hidden(bench), ...yours].filter((one) => one !== '');
  return together(
    bench.say('look round', 'You step back, and look at the cloth, the tray and the engine.', 'You wipe your hands, and go over it once more with your eyes.'),
    all.length === 0 ? bench.say('nothing left', 'The cloth is empty, and no nut stands out. How tight they are, only the spanner says.', 'Nothing on the cloth, nothing in the tray. (Whether they are tight, the spanner knows: is anything loose?)') : all.join(' '),
    bench.running ? 'And it is still running.' : '',
  );
}

/** Of what is off, the nuts lie in the tray. */
function tray({ bench }: Shopful): string {
  const out = Object.keys(bench.spec.bolts).filter((id) => !bench.isOwn(id) && bench.spec.bolts[id]!.size > 0 && !gone(bench, id) && bench.spec.bolts[id]!.holds.some((slot) => !bench.on(slot)));
  if (out.length === 0) return bench.say('tray empty', 'The tray is empty. All nuts are somewhere on the car.', 'No nut in the tray.');
  const from = new Map<SlotId, number>();
  for (const id of out) from.set(bench.spec.bolts[id]!.slot, (from.get(bench.spec.bolts[id]!.slot) ?? 0) + 1);
  return `In the tray ${out.length === 1 ? 'lies one' : `lie ${count(out.length)}`}: ${list([...from].map(([slot, n]) => `${count(n)} from ${bench.the(slot)}`))}.`;
}

const ALL = '(everything|every (nut|bolt|screw|one)|all( of)?( (nuts?|bolts?|screws?|them|it))?( and (nuts|bolts|screws))?|whole (car|engine))';
/** Without the name of a part, or it would be about that part. */
const whole = (does: (shop: Shopful) => string): Rule['do'] => (line, shop) => {
  const { names } = shop.bench;
  try {
    return names.all(line).some((slot) => slot !== 'block') ? null : does(shop);
  } catch {
    return null;
  }
};

export const CHECK: readonly Rule[] = [
  rule('tighten everything', new RegExp(`^(tighten|do up|retighten|nip up|do|check|go over|put spanner (on|over)|spanner (on|over)|make sure)\\b.*\\b(${ALL.slice(1, -1)})( (up|again|tight|is tight|are tight|with spanner|properly))?$`), whole((shop) => tighten(shop))),
  rule('is anything loose?', new RegExp(`\\b(anything|something|everything|any (nuts?|bolts?|screws?)|${ALL.slice(1, -1)})\\b.*\\b(loose|tight|slack|undone|done up)\\b|^(try|test|feel) (every|all)( of)? (nuts?|bolts?|screws?)$|^(look|check|feel|search) (for|round for) loose|^whats? (is )?loose\\b`), whole((shop) => anyLoose(shop))),
  rule('did I forget anything?', /\b(forget|forgot|forgotten|overlooked)\b|^(did|have) i (miss|missed|leave|left)|^(what|whats|anything|something|is anything|is there anything|is something)( is)?( still)? (missing|left( over)?|still (off|missing|loose|to do)|not (done|on|back))\b|^is everything (back|on|in place|there|together|done)|^look (round |around )?for (leftover|spare|forgotten)|^(what is|whats) not back/, whole((shop) => forgotten(shop))),
  rule("what's on the cloth?", /^(what|whats|look|see|check|show|read|count)?\b.*\b(on|at|in) (cloth|tray|bench)$|^(cloth|tray)$/, (line, shop) => (line.has(/\b(wipe|clean|put|lay|leave)\b/) ? null
    : together(cloth(shop.bench) || shop.bench.say('cloth empty', 'The cloth is empty.', 'Nothing on the cloth but old oil.'), line.has(/\btray\b/) || shop.bench.onCloth.length > 0 ? tray(shop) : ''))),
  rule('count the nuts', /^(count|look (at|for|around for)|how many)\b.*\b(nuts|bolts|screws)( (have i|do i have|there are|are there|left|lie there|in tray|on cloth|left over))*$/, whole((shop) => tray(shop))),
];

