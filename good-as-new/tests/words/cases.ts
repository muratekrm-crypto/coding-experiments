/** Every line with every sort of facts it can carry, and who can come to say it. */
import { demirkuyu } from '../../src/content/people/index.ts';
import type { About, Before } from '../../src/content/words/index.ts';
import { LINES } from '../../src/sim/index.ts';
import type { Character, LineId, PersonId, Said } from '../../src/sim/index.ts';
import { whyOf } from '../../src/sim/people/thanks.ts';
import { TUNE } from '../../src/sim/people/tune.ts';
import type { StoryKind } from '../../src/sim/people/types.ts';

export const { people } = demirkuyu;
export const IDS = Object.keys(LINES) as LineId[];

export const ABOUT: About = {
  seed: 1,
  names: Object.fromEntries(Object.entries(people).map(([id, { name }]) => [id, name])),
  day: 9, minute: 14 * 60 + 10, weather: 'sun', car: 'Keklik', siftah: false, back: false, last: null, visit: 3, drove: true, since: 6,
  around: { car: true, theirs: true, degrees: 22, waits: false, towed: false, tea: false, gone: [], dear: [], said: [], untrue: [], amends: false, feast: false },
};
/** What else there is to know. The lines have to be enough in all of it. */
export const ABOUTS: readonly About[] = [
  ABOUT,
  { ...ABOUT, weather: 'rain', siftah: true, back: true, last: { say: 'new', tea: true, settled: false }, around: { ...ABOUT.around, degrees: 11 } },
  { ...ABOUT, weather: 'rain', last: { say: 'holds', tea: false, settled: true } },
  // On the hook since yesterday, at thirty degrees.
  { ...ABOUT, drove: false, since: 1, around: { ...ABOUT.around, degrees: 30 } },
];

/** Somebody stands there in a white dress. */
export const FEAST: About = { ...ABOUT, weather: 'rain', around: { ...ABOUT.around, degrees: 11, feast: true } };
/** And weeks later, in a jumper. */
export const SINCE: About = { ...ABOUT, back: true, last: { say: 'new', tea: false, settled: false, feast: true } };

const PARTS = ['belt', 'pads', 'alternator', 'water_pump', 'lead'];
const GAPS = ['danger', 'patch', 'unchanged', 'used', 'broken', 'needless', 'waved off', 'invented', 'loose', 'tool'];
/** What is wrong with one part, and with nothing else. */
const PLACED = ['danger', 'patch', 'unchanged', 'used', 'broken', 'needless'];
const SIGNS = ['noise', 'start', 'steam', 'thirst', 'smell', 'limp', 'flat', 'lamp', 'died'];
const WHENS = ['always', 'start', 'cold', 'warm', 'lights', 'revs', 'hill', 'road', 'standing', 'rain', 'bends', 'bumps', 'stopping', 'speed', 'lifting', 'rolling', 'sometimes', null];
const LOUD = [0.2, 0.5, 1].map((loud) => ({ kind: 'squeal', rhythm: 'even', rate: 4, loud, sure: 0.9 }));

const VALUES: Record<string, readonly unknown[]> = {
  visits: [1, 2, 7], days: [1, 2, 6, 9, 30], well: [true, false], when: WHENS, place: [null, "the baker's"], impression: LOUD,
  key: ['clicks', 'nothing', 'slow', 'long'], times: [1, 2, 7], smell: ['rubber', 'petrol', 'sweet', 'oil', 'exhaust'],
  what: SIGNS, since: [1, 4, 7], rain: [true, false], part: PARTS, also: [null, 'lights', 'warm'],
  who: ['you', 'cengiz', 'riza'], act: ['fluid.pour', 'bolt.turn', 'part.fit', 'patch.put'], ask: ['what', 'when', 'who', 'smell', 'did'], until: [null, 0, 1, 3, 4, 7], slip: ['belt', 'battery', 'hub_fl'],
  action: ['replace', 'adjust', 'clean', 'mend'], why: ['knows', 'feels'], price: [40, 75, 775], stays: [true, false], apart: [false, true], need: [null, 'wedding', 'trip', 'sale'], found: [true, false], minds: [false, true], less: [false, true],
  count: [1, 2, 3, 5, 8], yours: [40, 175, 1075], theirs: [35, 130, 850], opened: [200], whose: ['yours', 'theirs', 'middle'],
  say: ['new', 'holds', 'more', 'free'], agreed: [175], with: [null], how: ['wheels', 'pushed', 'towed'],
  material: ['tape', 'tights', 'gum'], grade: ['used', 'copy'], fair: [40, 125], promised: [5], want: ['fix', 'money', 'sorry', 'heart'],
  wanted: ['fix', 'heart'], matched: [true, false], to: ['melek', 'seref', 'riza', 'zeki'],
  story: ['lie', 'danger', 'denied', 'insult', 'dear', 'failed', 'held', 'free', 'amends', 'praise', 'unfound'], whom: ['hayri', 'fikret', null],
  kerb: [false, true], denied: [false, true], waved: [true, false], more: [0, 3], again: [true, false], mended: [true, false], thing: ['spanner', 'rag'], struck: [null, 'fan'],
  gone: [null, ...SIGNS], uses: [true, false], manner: ['soft', 'fair', 'sport', 'stone', 'hurried'], done: [false, true], seen: [true, false],
};

/** Where a fact means something else in one line. */
const OTHERS: { readonly [L in LineId]?: Record<string, readonly unknown[]> } = {
  'telling.hides': { what: ['work', 'sign', 'since'] },
  'answer.since': { days: [1, 4, 7, null], what: ['you', 'work', 'road', 'sudden', 'slow', null] },
  'answer.now': { impression: [LOUD[0], null], smell: ['petrol', null], key: ['clicks', null] },
  'answer.about': { about: [...GAPS, 'dear', 'died', 'failed', 'still', 'worse', 'asked'], part: ['belt', null], days: [1, 6], action: ['replace', 'clean', 'nothing', null], say: ['new', 'free', null] },
  'answer.who': { days: [0, 1, 4, 30], part: ['belt', null] },
  'answer.did': { part: ['belt', 'pads', null] },
  'answer.unnoticed': { ask: ['when', 'who', 'smell'] },
  'answer.needs': { what: ['daily', 'wedding', 'trip', 'sale'] },
  'answer.mine': { thing: ['bottle', 'melon', 'marble', 'tin_can', 'tins'], was: [true, false] }, 'answer.not_mine': { thing: ['bottle', 'spanner', 'rag', 'tins'], was: [true, false] },
  'deal.done_already': { part: ['belt', 'pads'] },
  'comeback.not_done': { action: ['adjust', 'clean', 'mend'] },
  'claim.believes': { part: PARTS }, 'telling.wants': { action: ['replace', 'adjust', 'clean', 'mend'], from: ['bayram'] },
  'proof.convinces': { what: ['part', 'strip', 'rag', 'rod', 'box'] }, 'proof.shrugs': { what: ['part', 'strip', 'rag', 'rod', 'box'] },
  'proof.backfires': { what: ['box'] },
  'claim.relieved': { price: [0, 10], shown: [false, true] },
  'hand.takes': { price: [0, 175] },
  'hand.pays': { price: [0, 40, 175], with: [null, 'fish', 'labour', 'the roll'] },
  'amends.accepts': { how: ['fix', 'money', 'sorry'] }, 'amends.surprised': { how: ['fix', 'money', 'sorry'] }, 'amends.refuses': { how: ['deny', 'charge'] },
  'own.hears': { what: ['nothing', 'failed', ...GAPS], here: [false, true], grade: [null, 'used', 'copy'] }, 'comeback.and': { what: GAPS, part: ['belt', 'lead', null], grade: [null, 'used', 'copy'] },
  'street.gift': { with: ['a barometer', 'sunflower seeds', 'cheese'] },
  'gossip.tells': { part: ['belt', null], price: [175, null] },
  'arrive.across': { part: [...PARTS, null] },
};

/** Things the rules never say together. */
function possible(line: LineId, facts: Record<string, unknown>): boolean {
  if (facts['place'] != null && facts['when'] !== 'cold' && facts['when'] !== 'warm') return false;
  if (facts['also'] != null && facts['also'] === facts['when']) return false;
  if (line === 'answer.since' && facts['days'] === null) return facts['what'] === null;
  if (line === 'answer.about') return facts['part'] !== null || !PLACED.includes(facts['about'] as string);
  if (line === 'answer.now') return (facts['what'] === 'noise') === (facts['impression'] !== null) && (facts['what'] === 'smell') === (facts['smell'] !== null) && (facts['what'] === 'start') === (facts['key'] !== null);
  if (line === 'answer.needs') return (facts['what'] === 'daily') === (facts['until'] === null) && (facts['what'] !== 'trip' || facts['until'] === TUNE.needs.trip) && (facts['what'] !== 'sale' || facts['until'] !== 0);
  if ((line === 'own.hears' || line === 'comeback.and') && (facts['grade'] !== null) !== (facts['what'] === 'used')) return false;
  if (line === 'hand.takes') return facts['found'] === true ? facts['minds'] === false : facts['say'] === 'free' && facts['price'] === 0 && facts['seen'] === false;
  if (line === 'hand.pays') return (facts['less'] === true) === (facts['price'] === 40);
  if (line === 'claim.overnight') return facts['stays'] === true ? facts['need'] === null : facts['apart'] === false || facts['need'] === null;
  if (line === 'own.hears' && facts['what'] === 'nothing') return facts['mended'] === false;
  // What was left in there, or only said, has no part to it.
  if (line === 'comeback.and' && facts['part'] === null) return ['tool', 'waved off'].includes(facts['what'] as string);
  if (line === 'gossip.tells') return (facts['whom'] === null) === (facts['price'] === null);
  return true;
}

/** `nothing` is claimed about no part. */
const EXTRA: { readonly [L in LineId]?: readonly Record<string, unknown>[] } = {
  'claim.doubts': [{ part: null, action: 'nothing', why: 'feels' }, { part: null, action: 'nothing', why: 'knows' }],
  // The road doesn't always leave a culprit.
  'comeback.repair_failed': [{ part: null, price: 175, days: 3, how: 'towed', denied: false }],
  'comeback.still_there': [{ part: null, price: 0, days: 1, how: 'wheels', denied: false, what: 'noise' }],
  'comeback.worse': [{ part: null, price: 0, days: 1, how: 'wheels', denied: false, what: 'steam', waved: false }],
};

/** What somebody thanks you for: every sentence of yours with everything you can say you did. */
const THANKED = (['replace', 'adjust', 'clean', 'mend', 'nothing'] as const).flatMap((action) => (['new', 'holds', 'more', 'free'] as const)
  .filter((say) => action !== 'nothing' || say === 'new' || say === 'free')
  .flatMap((say) => (action === 'nothing' ? [null] : ['belt', 'pads']).flatMap((part) => [1, 3, 26].map((days) => ({ why: whyOf({ action, say }), part, action, say, days })))));

/** A story as it is after no, some, and many mouths. */
const HEARSAY = (VALUES['story'] as StoryKind[]).flatMap((story) => {
  const all = { story, from: 'bayram', whom: 'anahit', part: 'belt', price: 175, what: null, material: null, action: 'replace', grade: null, denied: story === 'denied', thanked: false };
  const bad = story === 'lie' || story === 'danger' || story === 'denied';
  const found = story === 'danger' ? [{ what: 'danger' }] : bad ? [{ what: 'patch', material: 'tape' }, { what: 'unchanged' }, { what: 'unchanged', action: 'adjust' }, { what: 'needless' }, { what: 'needless', action: 'clean' }, { what: 'used', grade: 'used' }, { what: 'used', grade: 'copy' }, { what: 'invented' }] : [];
  return [all, { ...all, from: 'anahit' }, ...found.map((one) => ({ ...all, ...one })), { ...all, part: null, action: null }, { ...all, part: null, action: null, price: null, whom: null }]
    .flatMap((one) => (bad ? [one, { ...one, thanked: true }] : [{ ...one, price: story === 'free' || story === 'unfound' ? null : one.price }]));
});

/** Lines whose facts hang together so closely that they are easier to list than to rule out. */
const LISTED: { readonly [L in LineId]?: readonly Record<string, unknown>[] } = {
  'thanks.says': THANKED.flatMap((one) => [null, 'wedding', 'trip', 'sale'].flatMap((need) => [null, 'noise', 'start'].flatMap((gone) => (one.why === 'nothing' ? [false] : [false, true]).map((ails) => ({ ...one, need, gone, ails }))))),
  'thanks.through': THANKED.map((one) => ({ ...one, from: 'bayram' })),
  'arrive.heard': HEARSAY,
  // By the third mouth it is mostly his own that it went through.
  'street.seref': [...HEARSAY, ...HEARSAY.filter(({ whom }) => whom === null).map((one) => ({ ...one, from: 'seref' }))],
};

export function factsOf(line: LineId): Record<string, unknown>[] {
  const listed = LISTED[line];
  if (listed !== undefined) return [...listed];
  const names = LINES[line] as readonly string[];
  const all = names.reduce<Record<string, unknown>[]>((so, name) => {
    const values = OTHERS[line]?.[name] ?? VALUES[name];
    if (values === undefined) throw new Error(`No values for ${line}.${name}`);
    return so.flatMap((one) => values.map((value) => ({ ...one, [name]: value })));
  }, [{}]);
  return [...all.filter((facts) => possible(line, facts)), ...(EXTRA[line] ?? [])];
}

/** What may have been said before it, as far as it changes what comes next. */
export function before(line: LineId, facts: Record<string, unknown>): Before[] {
  if (line === 'shake.offers') {
    const gap = facts['yours'] as number > 3 * (facts['theirs'] as number);
    return facts['count'] as number > 2 ? [{ gap }, { moved: false }, { gap, event: true }] : [{ gap }, { moved: false }];
  }
  if (line === 'hand.pays') return [{ taught: true }, { taught: false }];
  if (line === 'shake.deal' && facts['whose'] !== 'middle') return [{}, { far: true }];
  // Only the lamp ever comes first where there is something else as well, and only for the lamp is it a question when.
  if (line === 'telling.also' && facts['what'] === 'lamp') return [{ lamp: 'after' }, { lamp: 'first', first: true }, { lamp: 'last' }];
  if (line === 'telling.noise') return [{}, { first: true }];
  return [{}];
}

export const said = (who: PersonId, line: LineId, facts: Record<string, unknown>): Said =>
  ({ type: 'line.said', who, line, facts, job: null }) as unknown as Said;

/** New rules, of which nobody has written what it sounds like in a voice of their own. Until then everybody says it like anybody. */
const UNWRITTEN: readonly LineId[] = ['deal.done_already', 'comeback.not_done', 'answer.now', 'answer.about'];

/** Whether the rules can ever let this person say this in their own words, going by who they are. */
/** What Sabri says about his own car. The rest of that visit is still anybody's. */
const TURNA: readonly LineId[] = ['hand.new', 'leave.whole', 'hand.takes', 'own.hears', 'amends.keeps', 'thanks.says'];

export function can(who: PersonId, line: LineId, facts: Record<string, unknown>): boolean {
  const { from, winks, cousin, expert, boss, lonely, witness, honest, manner, cars, nose, poker, talks, gift, hurry, pays, wants, drama, shares, needs = ['daily'] }: Character = people[who]!;
  // Few have words of their own for these, and everybody else uses everybody's.
  const few = !['hayri', 'fikret'].includes(who) && ((line === 'thanks.says' && facts['ails'] === true) || (line === 'own.hears' && facts['what'] === 'failed') || (line === 'hand.takes' && facts['found'] === false) || facts['less'] === true);
  if (few || UNWRITTEN.includes(line) || (line === 'answer.no' && facts['ask'] === 'what')) return false;
  if (who === 'sabri' && TURNA.includes(line)) return true;
  if (from === 'street') return line === 'gossip.tells' ? facts['whom'] !== who && facts['to'] === 'melek' : who === 'seref' && (line === 'shake.middle' || line === 'street.seref');
  // Nobody brings news of themselves.
  if (facts['from'] === who) return false;
  // Whom nobody tells anything.
  const hears = Object.values(people).some((one) => who in one.talks);
  if ('when' in facts) {
    const fair = witness.when >= 0.4 ? facts['when'] !== null && (facts['when'] !== 'sometimes' || (lonely === true && line === 'telling.noise')) : true;
    if (!fair || (facts['place'] !== null && witness.when < 0.8)) return false;
  }
  switch (line) {
    case 'street.seref': return false;
    case 'arrive.heard': case 'thanks.through': return hears && !poker;
    case 'telling.wants': return hears && !poker && cars < TUNE.echo.wants.knows;
    case 'thanks.says': return !poker && (facts['need'] === null || needs.includes(facts['need'] as 'trip'));
    case 'arrive.quiet': return winks === true;
    case 'arrive.leaves': return !lonely && hurry >= 0.3;
    case 'telling.cousin': return cousin !== undefined;
    case 'telling.expert': return expert === true;
    case 'telling.hides': return boss !== undefined;
    case 'telling.service': return !lonely;
    case 'telling.notes': return witness.when >= 1;
    case 'telling.also': return drama >= 0.5 || (witness.kind >= 0.95 && witness.when >= 0.8);
    case 'answer.since': return (facts['days'] !== null) === (witness.when >= 0.5);
    case 'answer.lies': return honest < 0.9;
    case 'answer.no': return { when: witness.when >= TUNE.senses.when, smell: nose.car >= TUNE.senses.nose, who: !shares }[facts['ask'] as 'when'] ?? true;
    case 'answer.unnoticed': return !can(who, 'answer.no', facts);
    case 'answer.needs': return needs.includes(facts['what'] as 'daily');
    case 'claim.waits': return !lonely || facts['stays'] === true;
    case 'claim.overnight': return facts['need'] === null || needs.includes(facts['need'] as 'trip');
    // Whoever has all the time in the world minds nothing.
    case 'hand.takes': return hurry > 0 || facts['minds'] === false;
    case 'proof.backfires': case 'old_part.wrong': return cars >= TUNE.proof.knows;
    case 'shake.middle': return false;
    case 'shake.usual': return manner !== 'sport';
    case 'hand.senses': return nose.you >= 0.7 && !winks && !poker;
    case 'hand.pays': return (facts['price'] === 0 ? null : pays?.with ?? null) === facts['with'];
    case 'comeback.wants': case 'amends.not_enough': return [wants.cheated, wants.failed, 'money', 'fix'].includes(facts['want'] as 'fix');
    // Whoever wants their money back wants it back.
    case 'amends.keeps': return wants.cheated === 'heart' || wants.cheated === 'sorry';
    case 'gossip.tells': return facts['to'] as string in talks;
    case 'street.gift': return facts['with'] === gift;
    default: return true;
  }
}
