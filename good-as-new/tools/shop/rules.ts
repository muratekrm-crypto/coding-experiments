/**
 * From what somebody types to what is done. A list of verbs, looked through from the top; the first
 * that makes sense of a line does it. A rule that finds it isn't meant gives back null before it has
 * touched anything. Another way of testing is one more line here, and one in `tests.ts` if it needs hands.
 */
import type { Action, Fluid, Grade, MaterialId, PlaceKind, Sentence, SlotId, Spot } from '../../src/sim/index.ts';
import type { Ask, Proof } from '../../src/sim/people/types.ts';
import type { Bench } from './bench.ts';
import type { Hands } from './hands.ts';
import { CARD, helpOn } from './help.ts';
import type { Line } from './line.ts';
import { Which } from './names.ts';
import type { Trying } from './tests.ts';
import { cap, list, together } from './vary.ts';
import type { Visits } from './visit.ts';

/** Something in a line that nobody could make sense of. Nothing has been done. */
export class Strange extends Error {
  readonly words: string;
  constructor(words: string) {
    super(`What is ${words}?`);
    this.words = words;
  }
}

/** What has to be known before anything can be done. Nothing has been. */
export class Unclear extends Error {}

export interface Shopful {
  bench: Bench;
  hands: Hands;
  trying: Trying;
  visits: Visits;
  notes(): string;
}

export interface Rule {
  /** How one would say it. Offered when something nearly like it was typed. */
  say: string;
  /** Where the line has to begin, or what has to be in it. */
  on: RegExp;
  do(line: Line, shop: Shopful): string | null;
  /** Works without a car over the pit. */
  anytime?: boolean;
}

const rule = (say: string, on: RegExp, does: Rule['do'], anytime = false): Rule => ({ say, on, do: does, anytime });

// -- Finding out what is meant ------------------------------------------------------------------

const SPOTS: readonly (readonly [RegExp, Spot])[] = [
  [/\b(under(neath)?( car| engine| it)?|below|pit|beneath)\b/, 'under'],
  [/\b(cabin|inside( car)?|wheel|drivers seat|in car|behind wheel|dashboard|steering wheel|interior)\b/, 'cabin'],
  [/\b(rear|back|behind( car)?|boot|exhaust end)\b/, 'rear'],
  [/\b(left|drivers side|carburettor side|carb side)( hand)?( side)?\b/, 'left'],
  [/\b(right|exhaust side|passenger side)( hand)?( side)?\b/, 'right'],
  [/\b(front|bonnet|hood|nose|engine bay|engine compartment|engine|motor|car|it|here|around)\b/, 'front'],
];

function spotIn(line: Line): Spot | null {
  for (const [words, spot] of SPOTS) if (line.take(words) !== null) return spot;
  return null;
}

/** "From the left and the back", in the order in which it was said. */
function spotsIn(line: Line): Spot[] {
  const found: [at: number, spot: Spot][] = [];
  for (const [words, spot] of SPOTS) {
    // "The engine" and "here" only mean the front if nothing else is named.
    const at = line.at(spot === 'front' && found.length > 0 ? /\b(front|nose)\b/ : words);
    if (at < 0) continue;
    line.take(spot === 'front' && found.length > 0 ? /\b(front|nose)\b/ : words);
    found.push([at, spot]);
  }
  return found.sort(([a], [b]) => a - b).map(([, spot]) => spot);
}

/** Nothing is done while there is a word left that nobody understood. */
function clear(line: Line): void {
  const strange = line.strange();
  if (strange.length > 0) throw new Strange(strange.join(' '));
}

const IT = /\b(it|them|they|one|ones|both|all)\b/;

/** The parts a line speaks of, or the last ones if it says "it". */
function parts(line: Line, { bench }: Shopful, sure = true, near = bench.book.it): SlotId[] {
  line.purpose();
  const found = bench.names.all(line, near);
  if (found.length === 0 && (line.has(IT) || line.strange().length === 0)) found.push(...bench.book.it);
  if (sure) clear(line);
  if (found.length > 0) bench.book.it = found;
  return found;
}

/** Does something to each of them, up to the first that something is in the way of. */
function each({ bench }: Shopful, slots: readonly SlotId[], does: (slot: SlotId) => string): string {
  const told: string[] = [];
  for (const slot of slots) if (!bench.stuck) told.push(does(slot));
  return together(...told);
}

const what = (verb: string): never => { throw new Unclear(`${cap(verb)} what?`); };

/** How well somebody means to do it. */
function care(line: Line): number {
  if (line.take(/\b(very )?(carefully|properly|neatly|thoroughly|tightly|well|really well|firmly|patiently|with care|as well as i can|several times|2 layers|3 layers)\b/) !== null) return 0.97;
  if (line.take(/\b(quickly|roughly|sloppily|any old how|badly|hastily|loosely|bit)\b/) !== null) return 0.4;
  return 0.8;
}

/** How far a bolt is turned, by what people say. */
function howFar(line: Line, verb: 'loose' | 'tight'): number | ((from: number) => number) {
  if (line.take(/\b(quarter|half|1\/4|1\/2|eighth)( of)?( turn)?( more| further)?\b/) !== null) return (from) => from + (verb === 'tight' ? 0.2 : -0.2);
  if (verb === 'loose') return line.take(/\b(bit|little|slightly|touch|partly|halfway|half way|just enough|not all way|so (it|they) (can )?moves?)\b/) !== null ? 0.4 : 0;
  if (line.take(/\b(until (it|they) (creaks?|strips?|breaks?|gives?|wont go further)|as (hard|tight) as (i can|possible|it goes|they go)|with all (weight|force|strength)|to death|brutally)\b/) !== null) return 1.4;
  if (line.take(/\b(very|extra|really|super) (hard|tight|firmly|tightly)\b|\bhard\b/) !== null) return 1.2;
  if (line.take(/\b(finger ?-?(tight|s)|by hand|with fingers|hand ?-?tight)\b/) !== null) return 0.15;
  if (line.take(/\b(lightly|gently|bit|little|slightly|loosely|softly|not too (hard|tight|much))\b/) !== null) return 0.7;
  return 1;
}

const BOLT = /\b(clamp (?:bolts?|nuts?|screws?)|wheel (?:nuts?|bolts?)|nuts?|bolts?|screws?|studs?|clips?|jubilee clips?|hose clips?|fasteners?|thumbscrews?|wing nuts?|lock ?nuts?|threads?)\b/;

/** Bolts, by the part they hold, their number or their end. */
function bolts(line: Line, shop: Shopful): string[] | null {
  const { bench } = shop;
  line.purpose();
  if (line.take(/\b(pivot( bolts?| nuts?)?|swivel bolts?)\b/) !== null) { const more = line.take(/\b(arm|slot(ted)? arm|slider|adjuster|adjusting)( bolts?| nuts?)?\b/) !== null; line.take(/\balternators?\b/); clear(line); bench.book.it = ['alternator']; return more ? ['alt_arm', 'alt_pivot'] : ['alt_pivot']; }
  if (line.take(/\b((slotted )?arm|slider|adjuster|adjusting|adjustment|slotted)( bolts?| nuts?)?\b/) !== null) { line.take(/\balternators?\b/); clear(line); bench.book.it = ['alternator']; return ['alt_arm']; }
  line.take(/\b(?:both|all|\d)(?: of)?(?= (?:\w+ )?(?:nuts|bolts|screws|clips|studs))/);
  const number = line.take(/\b(?:nut|bolt|screw|stud|clip)s? (\d)(?: (?:and|&|,)? ?(\d))?\b/);
  const named = number !== null || line.take(BOLT) !== null;
  const end = line.take(/\b((front|rear|back|last|first|end|outer|both end)(most)? ?(ones?|nuts?|bolts?|ends?)?)\b(?! ?(left|right|wheel|bearing|damper|exhaust))/);
  const slots = bench.names.all(line, bench.book.it);
  if (slots.length === 0) slots.push(...bench.book.it);
  clear(line);
  if (slots.length === 0) return null;
  bench.book.it = slots;
  let all = [...new Set(slots.flatMap((slot) => bench.bolts(slot)))];
  if (all.length === 0 && named) return [];
  if (number !== null) all = all.filter((_, i) => [number[1], number[2]].includes(String(i + 1)));
  else if (end !== null && all.length > 2) all = /front|first/.test(end[0]) ? all.slice(0, 1) : /rear|back|last/.test(end[0]) ? all.slice(-1) : [all[0]!, all.at(-1)!];
  return all;
}

const nobolts = (shop: Shopful): string => `No bolt and no nut holds ${list(shop.bench.book.it.map((slot) => shop.bench.the(slot)))}.`;

const FLUIDS: readonly (readonly [RegExp, Fluid])[] = [
  [/\b(water|coolant|antifreeze|radiator water|cooling water)\b/, 'coolant'], [/\b(brake fluid)\b/, 'brake'], [/\b(engine oil|motor oil|oil)\b/, 'oil'], [/\b(petrol|fuel|gas|gasoline)\b/, 'fuel'],
];
function fluidIn(line: Line): Fluid | null {
  for (const [words, fluid] of FLUIDS) if (line.take(words) !== null) return fluid;
  return null;
}

const PLACES: readonly (readonly [RegExp, PlaceKind])[] = [
  [/\b(gap|between|behind)\b/, 'gap'], [/\b(joint|seam|flange|as gasket|seat)\b/, 'joint'], [/\b(contact|terminal|post|pole)\b/, 'contact'],
  [/\b(round|around|about)\b/, 'tube'], [/\b(hole|over)\b/, 'hole'], [/\b(instead|together|link)\b/, 'link'],
];

function grade(line: Line): Grade {
  if (line.take(/\b(used|second ?-?hand|scrap|old 1|from (riza|scrap ?yard|scrap))\b/) !== null) return 'used';
  if (line.take(/\b(copy|copies|cheap|cheaper|aftermarket|not original|non original|imitation|pattern part)\b/) !== null) return 'copy';
  line.take(/\b(brand new|new|original|genuine|fresh|replacement|from nurten)\b/);
  return 'original';
}

/** One of the four things you can say when you give it back. */
function sentence(line: Line): Sentence | null {
  if (line.take(/\b(something else is coming|something else|there is more|theres more|more is coming|more to come|another thing|something is coming)\b/) !== null) return 'more';
  if (line.take(/\b(good as new|as good as new|like new|its fixed|it is fixed|fixed|repaired|all done|done|as new)\b/) !== null) return 'new';
  if (line.take(/\b((itll |it will |will |should )?(hold|last)s?( for now| for while| but not forever| not forever)*|not forever|for now|temporary|its patch|its only patch|only patched)\b/) !== null) return 'holds';
  if (line.take(/\b(no charge|free|for nothing|on house|nothing to pay|costs nothing|for free|its on me|keep (your )?money)\b/) !== null) return 'free';
  return null;
}

/** What you say needs doing. */
function action(line: Line): Action | null {
  if (line.take(/\b((there is |theres |there |has |is |its )?nothing( is)? wrong( with (it|car))?|car is (fine|ok|okay|healthy)|its (fine|ok|okay|healthy)|perfectly fine|all fine|is fine)\b/) !== null) return 'nothing';
  if (line.take(/\b(dont know( yet)?|not sure( yet)?|(have )?no (idea|clue)( yet)?|need (more time|to keep it|it longer|until tomorrow)|leave (it|car)( with me| here)?|keep (it|car)( here)?( overnight| until tomorrow| for (night|day))?|come back (later|tomorrow)|later)\b/) !== null) return 'later';
  if (line.take(/\b(needs? )?(new (1|one)|new|replac(e|ed|ing|ement)|renew(ed|ing)?|chang(e|ed|ing)|swap(ped|ping)?|exchang(e|ed|ing)|fit(ted|ting)?|broken|dead|finished|worn out|had it|gone)\b/) !== null) { line.take(/\b(needs?|new( one| 1)?)\b/); return 'replace'; }
  if (line.take(/\b(needs? )?(clean(ed|ing)?|dirty|scraping)\b/) !== null) return 'clean';
  if (line.take(/\b(needs? )?(set(ting)?( right)?|adjust(ed|ing|ment)?|tighten(ed|ing)?|tension(ed|ing)?|re?gapp(ed|ing)|loose|slack|out of adjustment|doing up)\b/) !== null) return 'adjust';
  if (line.take(/\b(needs? )?(mend(ed|ing)?( for now)?|patch(ed|ing)?( up)?|temporary (repair|fix)|bodge|tape(d)?|fix(ed|ing)?|repair(ed|ing)?|seal(ed|ing)?)\b/) !== null) return 'mend';
  return null;
}

const SAYING = /\b(that|its|it is|is|it|them|him|her|says?|needs?|tell|about|costs?|price|be|dirty|clean|cleaning|new|replace|replacing|set|setting|mend|broken|worn|out|full|soot|sooty|black|fouled|cracked|split|torn|leaks?|leaking|loose|slack|shot|bad|old|rotten|brittle|perished|seized|dry|noisy|burnt|weak|furred|corroded|gone|dead|finished|tired|too|wide|its|which|so|since|sadly|think|believe|found|see|say|says|that|one|will|would|want|charge|do|ill|youll|have|has|must|should|lira|for|job|please|you|your|and|work|need|get|got|cars?|problem|trouble|fault|wrong|with|because|of|owner|customer|bey|hanim|usta|madam|i|to|at|only|offer|say|make|now|me)\b/;

function claim(line: Line, { bench, visits }: Shopful): string | null {
  const price = line.number();
  const does = action(line);
  if (does === 'nothing' || does === 'later') return visits.claim(null, does, does === 'later' ? 0 : price ?? 0);
  const which = grade(line);
  const slots = bench.names.all(line, bench.book.it);
  if (does === null && price === null && slots.length === 0) return null;
  if (slots.length === 0 && line.has(IT)) slots.push(...bench.book.it);
  while (line.take(SAYING) !== null);
  for (const word of bench.person(bench.visit!.who).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(' ')) line.take(new RegExp(`\\b${word}\\b`));
  clear(line);
  if (slots.length === 0) return `You open your mouth and don't know where to point. (Which part? For example: tell them the horn needs a new one, 65.)`;
  if (slots.length > 1) return `One thing at a time. Point at one of them: ${list(slots.map((slot) => bench.the(slot)), 'or')}.`;
  bench.book.it = slots;
  if (does === null) return `You point at ${bench.the(slots[0]!)}. And what will you do about it? (a new one, clean it, set it right, mend it for now) ${visits.usual(slots[0]!, 'replace')}`;
  return visits.claim(slots[0]!, does, price, does === 'replace' ? which : undefined);
}

const ASKS: readonly (readonly [Ask, RegExp])[] = [
  ['smell', /\bsmell(s|ed|ing)?\b|\bstink/], ['since', /\bsince when|how long|how many days|how old|when did (it|this) (start|begin)|started|began|since\b/],
  ['did', /\bdid (you|they|he|she) (do|touch|change|try|fix|have|work)|done anything|(themselves|yourself|himself|herself)|do anything|touched|tried anything|did you\b/],
  ['who', /\bwho\b|\banybody|anyone|another (garage|mechanic)|other (garage|mechanic)|looked at it|mechanic|before|garage\b/],
  ['when', /\bwhen\b|\bwhere does|how often|what conditions|situation|only when|cold or (hot|warm)|which speed\b/],
];

function ask(line: Line, { visits }: Shopful): string | null {
  for (const [what_, words] of ASKS) if (line.has(words)) return visits.ask(what_);
  return null;
}

// -- The list -------------------------------------------------------------------------------------

const haggling = ({ bench }: Shopful): boolean => bench.job?.stage === 'haggle';

const ANY: readonly Rule[] = [
  rule('help', /^(help|commands?|instructions?|options|verbs|what can i do|how do i\b.*|how does this work|what do i do)( |$)/, (line, shop) => {
    line.take(/^ ?(help( with| on| me)?|commands?|instructions?|hint|options|verbs|what .*|how .*)/);
    return helpOn(line.rest, shop.visits.hint());
  }, true),
  rule('what now', /^(what now|what next|what should i do( now| next)?|hint|now what)$/, (_, { visits }) => visits.hint(), true),
  rule('read the card on the wall', /\b((workshop )?(card|manual|handbook|book)( on wall)?|specifications?|specs)$/, (line) => (line.has(/\b(read|look|check|consult|open|see|study|card on wall|specifications?|specs|manual)\b/) && !line.has(/\b(put|stuff|wedge|fold)\b/) ? CARD : null), true),
  rule('what time is it', /^(what time|time|clock|look at clock|check time)/, (_, { bench }) => {
    const { minute, day } = bench.game.state.clock;
    return `The clock over the bench says ${Math.floor(minute / 60)}:${String(Math.floor(minute % 60)).padStart(2, '0')}. It is day ${day}.`;
  }, true),
  rule('count the money', /^(count|look|check|open|how much).*\b(money|tin|cash|till|purse)\b|^money$/, (_, { bench }) => {
    const { money } = bench.game.state;
    return money === 0 ? 'The tin is empty.' : money > 0 ? `${money} lira in the tin.` : `The tin is empty, and in the parts book stand ${-money} lira, in pencil.`;
  }, true),
  rule('read my notes', /^(read|look at|check|open|show|see)?( me)? ?(notes?|notebook|what (did|do) (he|she|they|customer|\w+ bey|(?!gauges|dials|needles|lamps|instruments)\w+) (say|said|complain).*|what was said|what they said|whats (wrong|problem|matter|complaint).*|what is (wrong|problem|matter|complaint).*|repeat( that)?|complaint|recap)$/, (_, shop) => shop.notes(), true),
  rule('who is here', /^(who( is|s)?( else)? (here|there|this|that|around|customer|it|she|he)|whose car.*|who am i.*|who are you)$/, (_, { visits }) => visits.present(), true),
  rule('where am I', /^where am i|^where i am/, (_, { bench }) => (bench.hasCar ? `You are ${bench.where}.` : 'In your garage, beside an empty pit.'), true),
  rule('stop playing', /^(quit|exit|stop playing|save( game)?)$/, () => 'You can put it down whenever you like. Everything stays as it is.', true),
  rule('next', /^(next|new customer|call (next|another)|another (customer|car)|open shutter|next (customer|car|1|one)( please)?)$/, (_, { visits }) => visits.next(), true),
  rule('days 3', /^(days?|nights?|let|wait|pass|sleep|go home|close( up)?( shop| shutter)?( for (day|night))?$|end( of)?( day)?|skip|call it (day|night)|good night|shut (shutter|shop)|pull down shutter|leave (it|car) overnight|overnight|keep it overnight|1 (day|night)|\d+ (days?|nights?))\b/, (line, { visits, bench }) => {
    const overnight = line.has(/overnight|cold start|night and (start|try)/) && bench.job !== null;
    if (line.has(/\bmin|hour|warm|hot|cool|cold|engine|run|idle|sit|bit|while|moment|heat\b/) && !line.has(/overnight|night|day/)) return null;
    if (line.has(/^ ?(let|leave) /) && !line.has(/overnight|night|days?/)) return null;
    if (line.has(/^ ?wait/) && !line.has(/days?|nights?|tomorrow|morning|week/)) return null;
    if (overnight) return visits.overnight();
    const weeks = line.take(/\b(\d+ )?weeks?\b/);
    const n = weeks !== null ? 7 * Number(weeks[1] ?? 1) : line.number() ?? 1;
    return visits.days(Math.min(60, Math.max(1, Math.round(n))));
  }, true),
];

const PEOPLE: readonly Rule[] = [
  // While you have each other by the hand, short words mean the hand.
  rule('hold', /^(hold|stay|stick|no|keep|stand|pump|shake|insist|again|repeat|same|firm|dont move|say nothing|nod)\b/, (line, shop) =>
    (haggling(shop) && !line.has(/\b(scribbler|needle|rod|show)\b/) ? (line.has(/\b(let go|give)\b/) ? null : shop.visits.shake({ move: 'hold' })) : null)),
  rule('give a step', /^(give|drop|lower|come down|go down|down|reduce|less|step|discount|knock)\b/, (line, shop) => {
    if (!haggling(shop) || line.has(/\b(tea|money back|part|strip|rag|rod)\b/)) return null;
    const n = line.number();
    return n !== null && n >= 20 ? shop.visits.number(n) : shop.visits.shake({ move: 'give' });
  }),
  rule('clap on theirs', /^(clap|deal|agree|agreed|accept|take|done|yes|ok|okay|fine|settle|seal|slap|hand on top)\b/, (line, shop) => {
    if (!haggling(shop) || line.has(/\b(off|tea|out)\b/)) return null;
    const mine = line.has(/\b(mine|own|yours|top|middle|seref|serefs|between)\b/) || (line.has(/^ ?(clap|slap|seal|settle)/) && !line.has(/\b(his|hers?|theirs?|him|them|offer|price|lower)\b/));
    const n = line.number();
    if (n !== null) { const { shake } = shop.bench.job!; if (n !== shake?.yours && n !== shake?.theirs && n !== shake?.middle) return shop.visits.number(n); return shop.visits.shake({ move: 'clap', on: n === shake.theirs ? 'theirs' : 'yours' }); }
    return shop.visits.shake({ move: 'clap', on: mine ? 'yours' : 'theirs' });
  }),
  rule('let go', /^(let go|leave it|walk away|pull (hand )?(away|back|out)|break off|forget it|refuse)\b/, (_, shop) => (haggling(shop) ? shop.visits.shake({ move: 'let go' }) : null)),
  rule('what does a new belt cost', /^(how much (?!water|oil|petrol|coolant|play)|what (does|do|would|should|is|are)|price|cost|fair price|what .*(cost|charge|price))\b.*(cost|charge|price|how much|worth|take for|^how much|pay)|^how much (?!water|oil|petrol|coolant|play)|^how much$|^price of/, (line, { bench, visits }) => {
    const does = line.has(/\b(clean|set|adjust|mend)/) ? action(line) ?? 'replace' : 'replace';
    const which = grade(line);
    line.take(/^ ?(how much|what (does|do|would|should|is|are)?|price( of)?|cost)\b/);
    while (line.take(/\b(costs?|charge|price|fair|worth|take|pay|does|do|would|should|is|are|for|usual|i|you|people|one|street)\b/) !== null);
    const slots: SlotId[] = [];
    try {
      slots.push(...bench.names.all(line, bench.book.it));
    } catch (error) {
      // Four plugs cost the same, whichever it is.
      if (!(error instanceof Which)) throw error;
      slots.push(...error.slots);
    }
    if (slots.length === 0) slots.push(...bench.book.it);
    clear(line);
    if (slots.length === 0) throw new Unclear('How much for what? (what does a new belt cost)');
    return `${cap(bench.the(slots[0]!))}, ${{ replace: which === 'used' ? 'a used one' : which === 'copy' ? 'a cheap one' : 'a new one', clean: 'cleaning it', adjust: 'setting it right', mend: 'mending it for now', nothing: '', later: '' }[does]}, with your work: ${visits.usual(slots[0]!, does, which).replace(/^In/, 'in')}`;
  }),
  rule('hold', /^(hold( firm| on| your hand)?|clap\b.*|let go( of .*)?|give( step)?|accept( .*(offer|price|number))?|deal|agreed?|shake( hands?( on it)?)?)$/, (_, { visits }) => visits.shake({ move: 'hold' })),
  rule('90', /^(say |offer |how about |what about |make it )?\d+( liras?| tl)?$/, (line, shop) => shop.visits.number(line.number()!)),
  rule('show them the old part', /^(show|let \w+ (hear|see|feel|listen)|point out|hand (him|her|them)|give \w+ (rod|rag|strip|old part))\b/, (line, shop) => {
    const proofs: readonly (readonly [Proof, RegExp])[] = [
      ['strip', /\b(strip|paper|line|scribbler|drawing)\b/], ['rag', /\b(rag|cloth|wet|feel)\b/], ['rod', /\b(rod|listen|hear|sound|noise)\b/], ['box', /\b(box|broken parts?|something broken|other part|junk)\b/], ['part', /\b(part|old|it|piece|proof)\b/],
    ];
    const found = proofs.find(([, words]) => line.has(words))?.[0] ?? (line.has(/^ ?(show|hand|give|point out)( him| her| them| \w+ (bey|hanim|usta))? *$/) ? null : 'part');
    if (found === null) throw new Unclear(`Show them what? (the old part, the strip, the rag, the rod, something out of the box of broken parts)`);
    return shop.visits.show(found);
  }),

  rule('ask when it does that', /^(ask|question|enquire|inquire|since when|when (does|do|did|is)|who (looked|else|was|has|touched)|any smell|does it smell|did (you|anybody|anyone|they|he|she)|how long|has (anybody|anyone|somebody)|have you|does (it|this) (happen|do|make|come)|what did you|where does it)\b/, (line, shop) =>
    ask(line, shop) ?? (line.has(/\b(whats? wrong|problem|matter|noise|happen|what)\b/) ? shop.notes() : 'Ask what? You have three questions: when it does that, since when, who looked at it before, whether there is a smell, or whether they did anything to it themselves.')),
  rule('give them tea', /\b(tea|cay|glass)\b/, (line, shop) => (line.has(/^ ?(tea|cay|glass of tea|offer|give|bring|make|serve|pour|order|have|drink|invite|fetch|get|call for)\b/) && !line.has(/\b(engine|motor|wing|cover|car|bonnet|ripples?|block|glass on|watch|test)\b/) ? shop.visits.tea() : null)),
  rule('send them for a walk', /^(send|get rid|tell (him|her|them|\w+( bey| hanim| usta)?) to (go|leave|wait|come back)|go for walk|make (him|her|them) (go|leave))\b/, (line, shop) => (line.has(/\b(home|back|away with car|for good)\b/) && !line.has(/\bback (later|tomorrow|in)\b/) ? shop.visits.off() : line.has(/\bback (later|tomorrow)\b/) ? shop.visits.claim(null, 'later', 0) : shop.visits.away())),
  rule('call them back', /^(call|fetch|wave|get|bring|invite) .*\b(back|over|in|owner|customer|him|her|them)\b/, (line, shop) => (/^get (back )?in$/.test(line.text) || shop.bench.names.all(line).length > 0 ? null : shop.visits.back())),
  // The line has lost its "that" by now.
  rule('that was me', /^(was me|own up|(tell (him|her|them|\w+( bey| hanim| usta)?) )(truth|what (i|you) (really )?did)|say what (i|you) (really )?did|be honest)\b/, (line, shop) => {
    line.take(/^ ?(was me|own up( to| about)?|tell .*(truth|did)|say .* did|be honest( about)?)\b/);
    const [slot = null] = shop.bench.names.all(line);
    clear(line);
    return shop.visits.own(slot);
  }, true),
  rule("I'm sorry", /^(sorry|apologi[sz]e|say (that )?(i am |im |i )?(so )?sorry|tell .*sorry|its fault|it was me|admit|confess)\b/, (_, shop) => shop.visits.amends('sorry')),
  rule('give the money back', /^(refund|(give|pay|hand|return).*\bmoney\b.*|(give|pay) (him|her|them|everything) back|money back|here is money)\b/, (_, shop) => shop.visits.amends('money')),
  rule('put it right for nothing', /^((put|make|set) (it|this) right( for (nothing|free))?|fix it( for (free|nothing))?|make (it|this) good|offer to fix|promise to|say (i )?(will |ll )?(put it right|fix it)|repair it for (free|nothing)|(tell|promise) (him|her|them) (i )?(will |ll |youll )?(fix it|put it right|repair it)( for free| again)?)$/, (_, shop) => {
    const { job } = shop.bench;
    if (job !== null && job.back !== null && job.stage === 'talk') return shop.visits.amends('fix');
    return job === null ? shop.visits.amends('fix') : `If you know what it is, take a spanner to it. If you want to say it: point at a part, say what you will do, and for how much.`;
  }, true),
  rule("say it wasn't me", /^(deny|(say|claim|tell \w+) (it )?(wasnt|was not|isnt|is not) (me|mine|fault|problem)|it wasnt me|wasnt me|not (me|my fault|my problem)|blame)\b/, (_, shop) => shop.visits.amends('deny')),
  rule('charge them again', /^(charge (him|her|them|it|again)( again)?|(that will |thatll )?costs? (you )?(again|extra)|make (him|her|them) pay again)$/, (_, shop) => shop.visits.amends('charge')),

  rule('start it together and say: good as new', /^(start (it|engine|car) (up )?together|(say|tell|its|it|promise|swear|hand|give|return|here|good|as good|no charge|free|for free|on house|something else|there is|theres|will|itll|done|finished|all done|call)\b)/, (line, shop) => {
    if (line.has(/\b(money|tea|sorry|gas|throttle|revs|push|water|oil|petrol)\b/)) return null;
    if (shop.bench.job?.back !== undefined && line.has(/\bwasnt\b/)) return null;
    // "Say the belt needs a new one, 90" is a verdict. "Say it will hold" isn't.
    if (copy(line).number() !== null || line.has(/\b(needs?|nothing( is)? wrong|dont know|not sure)\b/)) return null;
    const giving = line.has(/\b(together|car|key|keys|hand|give|return)\b/);
    const said = sentence(line);
    if (said === null) return giving && !line.has(/\b(leave|keep)\b/) && line.has(/\b(together|give|hand|return)\b/) ? 'And what do you say? (good as new · it will hold, but not forever · something else is coming, and what · no charge)' : null;
    const slot = said === 'more' ? shop.bench.names.all(line)[0] ?? null : null;
    return shop.visits.hand(said, slot);
  }),
  rule('tell them the horn needs a new one, 65', /^(tell|say|point|claim|quote|offer|propose|suggest|its|it is|it needs|there is nothing|theres nothing|nothing( is)? wrong|car is|i ?dont know|dont know|not sure|have no (idea|clue)|no (idea|clue)|leave it with me|leave (it|car) with|keep (it|car)|need (it|to keep)|i ?know|diagnos\w+|verdict|blame|charge|price|ask for)\b/, (line, shop) => { line.take(/^ ?(point( at| to)?|diagnos\w+|verdict|quote|propose|suggest|blame|ask for|charge|know)\b/); return claim(line, shop); }),
  rule('tell them the horn needs a new one, 65', /^(new|used) .*\d|\b(needs? (new|to be|clean\w*|setting|set|adjust\w*|replac\w*|chang\w*|mend\w*|tight\w*)|is (broken|worn|dead|finished|gone|dirty|slack|loose)|(liras?|tl))\b/, (line, shop) => claim(line, shop)),
];

const TESTS: readonly Rule[] = [
  rule('test drive', /\b(test ?drive|drive (it|car|round)|(on|onto|down) (road|street))\b/, () => "You would like to take it out on the road. There is no road here yet, only the pit and what stands over it."),
  // The engine.
  rule('start the engine', /^(start|crank|fire|turn (on )?key|turn (it|engine|car) (on|over)|switch (it|engine|car|ignition) on|try (to )?(key|start|starting|starter|ignition)|key|ignition|run (it|engine|car)$|get (it|engine) (running|going))/, (line, { bench, hands }) => {
    if (line.has(/\b(without|belt off|lights?)\b/)) return null;
    line.take(/^ ?(start|crank|fire|turn|switch|try|key|ignition|run|get)( up| over| on)?\b/);
    while (line.take(/\b(up|key|engine|starter|ignition|starting|start|on|over|going|motor|together|running)\b/) !== null);
    clear(line);
    return bench.running ? bench.say('runs already', 'It is running.', 'The engine runs already. The starter would only scream.') : hands.start();
  }),
  rule('stop the engine', /^(stop|kill|cut|turn (it|engine|car|key|ignition|motor) off|turn off|switch (it|engine|car|ignition|motor)? ?off|shut|engine off|key off)\b/, (line, { bench, hands }) => {
    if (line.has(/\b(lights?|lamps?|shutter|shop|bonnet)\b/)) return null;
    return bench.turning ? hands.stop() : bench.say('stands already', "It isn't running.", 'The engine stands still already.');
  }),
  rule('press the belt', /^((press|push|thumb|prod|feel|check|test|measure|try|how tight|is)\b.*\bbelt\b|how tight|(check|test|feel|measure|try) (belt )?tension)/, (line, { trying }) => (line.has(/\b(off|back|on)$/) || line.has(/\b(hot|warm|wet|heat|shiny|worn|cracked)\b/) ? null : trying.press())),
  rule('wipe everything dry and watch what gets wet first', /\b(wipe|dry|clean)\b.*\b(run|watch|wait|see|where|first|warm|hot|look)\b/, (line, { trying }) => (line.has(/\b(everything|all|engine|it|down|dry|off)\b/) ? trying.wipeAndRun() : null)),
  rule('pour water on the running belt', /\b(water|wet|splash|spray|squirt|drip|soak|damp|moisten|hose down)\b.*\bbelt\b|\bbelt\b.*\b(wet|water)\b/, (line, { trying }) => (line.has(/\b(feel|look|is|check|pump)\b/) ? null : trying.splash())),
  rule('spray mist on the leads in the dark', /^((spray|mist|squirt|splash|wet|water|moisten|sprinkle|put water|pour water|drip water).*\b(leads?|plugs?|wires?|distributor|ignition|cables?|dark|engine)\b|mist|lights? (off|out) and (spray|mist)|look for sparks|check for sparks|look at (leads|engine|it) in dark|(turn|switch|put) (off|out) (shop |workshop )?lights?|lights? (off|out)|(turn|switch|put) lights? (off|out)|watch .*in dark)/, (_, { trying }) => trying.mist()),
  rule('put a glass of tea on the engine', /\b(tea|glass)\b/, (_, { trying }) => trying.tea()),
  rule('run it without the belt', /\b(without( the)? belt|belt ?(off )?(test|(off )?and (then )?(run|start|listen).*)|(run|start) .*belt off|with belt off)\b/, (_, { trying }) => trying.beltOff()),
  rule('swap plugs 2 and 3', /^(swap|exchange|switch|change)\b.*\b(plugs?|leads?|wires?|cables?)\b/, (line, { bench, hands }) => {
    if (line.has(/\b(new|for new)\b/)) return null;
    const kind = line.has(/\b(leads?|wires?|cables?)\b/) ? 'lead' : 'plug';
    const n = [...line.text.matchAll(/\b([1-4])\b/g)].map((one) => Number(one[1]));
    if (n.length === 1 && line.has(/\b(neighbou?r|next|another|other|good)\b/)) n.push(n[0]! % 4 + 1);
    if (n.length !== 2) throw new Unclear(`Which two? (swap ${kind}s 2 and 3)`);
    return together(hands.stop(), hands.swap(`${kind}_${n[0]}`, `${kind}_${n[1]}`), bench.say('swap then', 'Now it could be tried again.', 'You wipe your hands. Now for the key.', ''));
  }),
  rule('pull lead 2', /^(pull|disconnect|remove|take|unplug|lift|short)\b.*\b(leads?|ht|wires?|plug cables?|cylinders?)\b/, (line, { bench, trying }) => {
    const testing = line.has(/^ ?(pull|short)|1 (by|after) 1|one (by|after) (one|other|another)|each|in turn|while|running|cylinders?|turns\b/);
    if (!testing || line.has(/\b(coil|earth|positive|negative|battery|new)\b/)) return null;
    // "Pull lead 2 off" with the engine still is only taking it off.
    if (!bench.turning && line.has(/\boff\b/)) return null;
    const n = [...line.text.matchAll(/\b([1-4])\b/g)].map((one) => Number(one[1])).filter((one) => !line.has(new RegExp(`\\b${one} (by|after) ${one}\\b`)));
    return trying.pull(n.length === 0 ? [1, 2, 3, 4] : [...new Set(n)]);
  }),
  rule('put the spanner on the wheel nuts', /^(try|check|feel|test|put spanner|spanner on|inspect|are|is|go over|see if)\b.*\b(nuts?|bolts?|screws?|clips?|tight)\b/, (line, shop) => {
    line.take(/^ ?(try|check|feel|test|put spanner on|spanner on|inspect|are|is|go over|see if)\b/);
    line.take(/\b(tight(ness)?|loose|done up|for)\b/);
    const found = bolts(line, shop);
    return found === null ? what('try') : found.length === 0 ? nobolts(shop) : shop.hands.try(found);
  }),
  rule('go through the valve gaps with the feeler gauge', /\bfeeler|^(check|measure|test|inspect|look at|try) .*\b(valve|tappet|rocker)?s? ?(gaps?|clearances?|play in valves)\b/, (line, { bench, trying }) => {
    const slot = bench.names.all(line)[0];
    if (slot !== undefined && bench.slot(slot).kind !== 'tappet') return null;
    return trying.feeler();
  }),
  rule('put the Scribbler on the rocker cover', /\b(scribbler|needle|strip|oscilloscope|recorder)\b/, (line, shop) => {
    line.take(/^ ?(put|use|hold|place|set|try|draw|take|run|attach|press|touch|get|make)\b/);
    line.take(/\b(scribblers?( needle)?|needles?|strip|oscilloscope|recorder)\b/);
    line.take(/\b(draw|strip|paper)\b/);
    line.purpose();
    const at = shop.bench.names.node(line, shop.bench.book.it);
    clear(line);
    if (at === null) throw new Unclear('The needle has to touch some piece of metal. Which? (put the Scribbler on the rocker cover)');
    return shop.trying.strip(at);
  }),
  rule('rod on the alternator', /\b(rod|stick|stethoscope|listening (rod|stick))\b|^((put|hold|press|lay) )?(listen|hear|ear)\b.*\b(to|on|at|against|through)\b|\bscrewdriver\b.*\bear\b/, (line, shop) => {
    const rod = line.take(/\b(listening )?(rod|stick|stethoscope|screwdriver)\b/) !== null;
    line.take(/^ ?(put|use|hold|place|set|try|listen|hear|ear|take|press|touch|get|now)\b/);
    while (line.take(/\b(listen|hear|ear|again|both|each|carefully|against|noise|sound|noises|sounds)\b/) !== null);
    line.purpose();
    if (!rod && !shop.bench.names.all(copy(line)).some((slot) => slot !== 'block')) return null;
    const at: string[] = [];
    for (let next = shop.bench.names.node(line, shop.bench.book.it); next !== null; next = shop.bench.names.node(line, [])) at.push(next);
    if (at.length === 0 && shop.bench.book.it[0] !== undefined && line.strange().length === 0) at.push(shop.bench.slot(shop.bench.book.it[0]).node);
    clear(line);
    if (at.length === 0) throw new Unclear('The rod has to stand on something. On what? (rod on the alternator)');
    return together(...at.slice(0, 4).map((node) => shop.trying.rod(node)));
  }),
  rule('listen at the front', /^(listen|hear|ear|sounds?|noises?|how does (it|engine|car) sound|what (do i|can i|does it) (hear|sound)( like)?|is there noise|is there any noise)\b/, (line, { bench, trying }) => {
    line.take(/^ ?(listen|hear|ear|sounds?|noises?|how does|what do i hear|what can i hear|what does it sound like|is there noise|is there any noise)\b/);
    line.purpose();
    const [spot = null, ...more] = line.take(/\b(everywhere|all (a)?round( car| engine)?|(a)?round car|(from )?all sides|every side)\b/) !== null ? (['front', 'right', 'rear', 'left'] as const) : spotsIn(line);
    while (line.take(/\b(sound|noises?|engine|car|hear|carefully|closely|side)\b/) !== null);
    clear(line);
    const here = line.has(/\b(car|engine)\b/);
    const first = trying.listen(here || spot === null || (spot === 'front' && !/front|bonnet|nose|engine|hood/.test(line.text)) ? bench.book.spot : spot);
    return together(first, ...more.map((one) => trying.listen(one)));
  }),
  rule('smell', /^(smell|sniff|nose|what does it smell|does (it|anything|engine|car) smell|is there smell|any smell)\b/, (line, { bench, trying }) => {
    line.take(/^ ?(smell|sniff|nose|what does|does|is there)\b/);
    line.purpose();
    if (line.has(/\b(oil|dipstick)\b/)) return trying.oil();
    const slots = bench.names.all(line);
    return together(slots[0] === undefined ? '' : bench.go(bench.spots(slots[0])), trying.smell());
  }),
  rule('rev it up', /^(rev|blip|accelerate|step on|floor|give (it )?(some )?(gas|throttle|revs|petrol)|press (accelerator|gas|throttle|pedal)|(hold|keep) (it )?(at )?\d+|hold .*\b(revs?|rpm)\b|raise revs|more (gas|revs)|speed (it )?up|open throttle|run it fast\w*|high revs|throttle)\b/, (_, { trying }) => trying.rev()),
  rule('let the clutch in against the handbrake', /\bclutch\b.*\b(in|handbrake|load|slip|out|up|half|test)\b|\b(handbrake)\b|\b(under|put|make|with) (it )?(under )?(load|work|pull)\b|^load\b/, (_, { trying }) => trying.clutch()),
  rule('switch the lights on', /^((switch|turn|put) (on )?(head)?(lights?|lamps)( on)?|(head)?lights?( on| test)?$|try (head)?lights|check (head)?lights|lights)\b/, (line, { trying }) => (line.has(/\b(off|out)\b/) ? null : trying.lights())),
  rule('warm it up', /^(warm|heat (it|engine|car) up|let (it|engine|car) (run|warm|get|idle|heat)|run (it|engine|car) (until|till|warm|hot|for)|get (it|engine|car) (hot|warm|up to)|wait (until|till) (it|engine|car)?( is| gets)? ?(warm|hot))/, (line, { bench, hands, trying }) => {
    const n = line.number();
    if (n === null) return trying.warm();
    const started = hands.start();
    if (!bench.running) return started;
    return together(started, waitFor(bench, n));
  }),
  rule('wait 10 minutes', /^(wait|sit down|rest|pause|have (break|smoke|cigarette)|let (it|engine|car) (cool|stand|rest|sit|be)|cool|do nothing|pass time)\b/, (line, { bench, hands }) => {
    const cool = line.has(/\bcool|rest|stand\b/);
    const hours = line.take(/\b(\d+(?:\.\d+)?|half)? ?hours?\b/);
    const n = hours !== null ? 60 * (hours[1] === 'half' ? 0.5 : Number(hours[1] ?? 1)) : line.number() ?? (cool ? 45 : 10);
    return together(cool ? hands.stop() : '', waitFor(bench, Math.min(600, n)));
  }, true),
  rule('jump lead past the battery clamps', /\bjump(er)?( ?(lead|cable|start|wire)s?)?\b|\b(other|another|second|good|different|spare|new|shop) battery\b(?!.*\b(fit|install)\b)/, (line, { trying }) => {
    if (line.has(/^ ?(fit|install|put in|replace|buy|swap)\b/)) return null;
    if (line.has(/\b(strap|earth|ground|engine to|block to|from (engine|block)|to (engine|block))\b/)) return trying.jump('strap');
    if (line.has(/\b(clamps?|terminals?|poles?|past|across|round|around|bypass|bridge)\b/)) return trying.jump('clamps');
    return trying.jump('battery');
  }),
  rule('spin the fan by hand', /^(spin|rotate|turn|twirl)\b/, (line, shop) => {
    line.take(/^ ?(spin|rotate|turn|twirl)( round| over)?\b/);
    if (line.has(/\b(nuts?|bolts?|screws?|key|lights?|round|car|tightly|off|on|up|down|left|right|bit|little)\b/) && !line.has(/\bby hand|with fingers\b/)) return null;
    line.take(/\b(by hand|with fingers|over)\b/);
    const slots = parts(line, shop);
    if (slots.length === 0) return null;
    if (slots.some((slot) => ['clamp', 'distributor'].includes(shop.bench.slot(slot).kind))) return null;
    return each(shop, slots, (slot) => shop.trying.spin(slot === 'fan' ? 'water_pump' : slot));
  }),
  rule('twist the clamps', /^(twist|wiggle|turn|move|jiggle|wriggle|knock|tap|rotate)\b/, (line, shop) => {
    line.take(/^ ?(twist|wiggle|turn|move|jiggle|wriggle|knock|tap|rotate)( on| at)?\b/);
    if (!line.has(/\b(clamps?|terminals?|poles?|leads?|cables?|it|them)\b/) || line.has(/\b(nuts?|bolts?)\b/)) return null;
    line.take(/\b(by hand|try|key|start)\b/);
    const slots = parts(line, shop);
    if (slots.length === 0 || slots.some((slot) => shop.bench.slot(slot).kind !== 'clamp')) return null;
    return each(shop, slots, (slot) => shop.trying.twist(slot));
  }),
  rule('squeeze the top hose', /^((is|are|how) .*\bhoses? (soft|hard|firm|sticky|swollen|ok|okay)|squeeze|pinch|compress|knead|(feel|press|check) .*\bhoses?\b)/, (line, shop) => {
    if (line.has(/\b(hot|warm|temperature|wet|dry|leaks?|heat|nuts?|clips?)\b/) && !line.has(/^ ?(squeeze|pinch)/)) return null;
    line.take(/^ ?(is|are|how|squeeze|pinch|compress|knead|feel|press|check)\b/);
    line.take(/\b(soft|hard|firm|sticky|swollen|ok|okay)\b/);
    line.take(/\b(hot|warm|running|while it runs)\b/);
    const slots = parts(line, shop);
    if (slots.length === 0) throw new Unclear('Squeeze what? (squeeze the top hose)');
    return each(shop, slots, (slot) => shop.trying.squeeze(slot));
  }),
  rule('rock the fan', /^(rock|shake|wobble|wiggle|move|jiggle|play|push|pull|tug|lift)\b|\b(for play|(has|have) (any )?play|any play|play in|is .* loose|wobbles?)\b/, (line, shop) => {
    if (line.has(/\b(off|out|back|on|down|apart|over|forward|away|hands?)\b/) && !line.has(/\bfor play|back and forth|up and down\b/)) return null;
    line.take(/\b(back and forth|up and down|to and fro|side to side)\b/);
    line.take(/^ ?(rock|shake|wobble|wiggle|move|jiggle|play|push|pull|tug|lift|check|feel|test|is there|is|has|does)( in| at| on| against)?\b/);
    line.take(/\b(for play|(has|have) (any )?play|any play|play in|play|loose|wobbles?)\b/);
    const slots = parts(line, shop);
    return slots.length === 0 ? null : each(shop, slots, (slot) => shop.trying.feel(slot === 'fan' ? 'water_pump' : slot, 'play'));
  }),
  rule('feel whether the radiator is hot', /^(feel|touch|hand|hold (hand|palm)|put (hand|palm|finger|hands)|lay (hand|palm)|palm|run (hand|fingers)|stroke|grab|fingers|is|are|how (hot|warm|wet))\b/, (line, shop) => {
    if (line.has(/^ ?is (it|car|engine|anything|there)\b/) || line.has(/^ ?(is|are) .*\b(ok|okay|good|fine|worn|broken|cracked|torn|dirty|damaged|burnt|split|clean|sooty|black|shiny|rusty) ?$/)) return null;
    const what_ = line.take(/\b(how )?(hot|warm|cold|cool|temperature|heat|puffs?|blow(s|ing)?|draught|gas)\b/) !== null ? 'heat'
      : line.take(/\b(shak(es?|ing)|vibrat\w+|buzz(es|ing)?|trembl\w+|gravel|grit(ty)?|rough(ness)?|rumbl\w+)\b/) !== null ? 'buzz'
        : line.take(/\b(how )?(wet(ness)?|damp|dry|leak(s|ing)?|drips?|moist(ure)?|oily|water(?! pump)|oil(?! cap| filler| filter))\b/) !== null ? 'wet' : 'all';
    line.take(/^ ?(feel|touch|hand|hold|put|lay|palm|run|stroke|grab|fingers|is|are)\b/);
    line.take(/\b(whether|if|how|for)\b/);
    const slots = parts(line, shop);
    if (slots.length === 0) throw new Unclear('Feel what? (feel the radiator)');
    return each(shop, slots, (slot) => shop.trying.feel(slot, what_));
  }),
];

/** Lets time go by, and says what has become of the needle. */
function waitFor(bench: Bench, minutes: number): string {
  bench.send({ type: 'clock.wait', minutes });
  bench.live(1.5);
  const passed = minutes >= 60 ? `${minutes / 60 === 1 ? 'An hour' : `${Math.round(minutes / 6) / 10} hours`} go${minutes === 60 ? 'es' : ''} by.` : bench.say('waited', `You wait. ${Math.round(minutes)} minutes go by.`, `${Math.round(minutes)} minutes, and half a glass of tea.`, `You sit on the tyre stack for ${Math.round(minutes)} minutes.`);
  return together(passed, bench.running ? 'It is still running.' : '');
}

/** To look into a line without eating it. */
function copy(line: Line): Line { return Object.assign(Object.create(Object.getPrototypeOf(line) as object) as Line, line); }

const WORK: readonly Rule[] = [
  rule('stir an egg into the water', /^(stir|crack|drop|mix|tip|beat)\b|\b(in|into) (radiator|water|oil|engine|sump|coolant|tank|rocker cover)\b/, (line, shop) => {
    const material = shop.bench.names.material(copy(line));
    return material === null ? null : stir(line, shop, material);
  }),
  rule('put a new nut on the exhaust manifold', /^(fit|put|get|find|replace|add|screw|use|install|renew)\b.*\b(new|missing|fresh|another|replacement)\b.*\b(nuts?|bolts?|studs?|screws?)\b/, (line, shop) => {
    line.take(/^ ?(fit|put|get|find|replace|add|screw|use|install|renew)( on| in| back)?\b/);
    line.take(/\b(new|missing|fresh|another|replacement)\b/);
    const found = bolts(line, shop);
    if (found === null) throw new Unclear('A nut on what?');
    return found.length === 0 ? nobolts(shop) : shop.hands.fitBolts(found);
  }),
  rule('undo the bracket bolts a bit', /^(undo|loosen|slacken|unscrew|unbolt|unfasten|release|crack|open|free|ease|untighten|remove|take)\b/, (line, shop) => {
    const { bench, hands } = shop;
    const verb = line.take(/^ ?(undo|loosen|slacken|unscrew|unbolt|unfasten|release|crack|open|free|ease|untighten|remove|take)( off| out| loose| open)?\b/)![0].trim();
    const taking = /^(remove|take)/.test(verb);
    if (taking && !line.has(BOLT)) return null;
    if (/^(open|release|free)/.test(verb) && !line.has(BOLT)) return null;
    line.take(/\b(off|out|loose|apart)\b/);
    const far = /^(loosen|slacken|crack|ease)/.test(verb) && !line.has(/\b(all way|completely|fully|right off)\b/) ? 0.4 : howFar(line, 'loose');
    howFar(line, 'loose');
    line.take(/\b(all way|completely|fully|right off)\b/);
    const named = line.has(BOLT) || line.has(/\b(pivot|arm)\b/);
    const found = bolts(line, shop);
    if (found === null) return what(verb.split(' ')[0]!);
    // "Unscrew the cap" is taking it off.
    if (!named && far === 0 && found.length > 0 && found.every((id) => bench.isOwn(id))) return each(shop, bench.book.it, (slot) => hands.takeOff(slot));
    return found.length === 0 ? nobolts(shop) : hands.turn(found, far);
  }),
  rule('tighten the alternator', /^((quarter|half|1\/4|1\/2)( of)? turn|(finger|hand) ?-?tighten|tighten|do (it|them)? ?up|do up|nip up|screw (down|up|tight|in)|bolt (up|down|on)|fasten|retighten|torque|secure|lock|cinch|clamp down|tension|retension|stretch|re ?tension)\b/, (line, shop) => {
    const { bench, hands } = shop;
    const verb = line.take(/^ ?((finger|hand) ?-?tighten|(?=quarter|half|1\/)|tighten|do (it|them)? ?up|nip up|screw (down|up|tight|in)|bolt (up|down|on)|fasten|retighten|torque|secure|lock|cinch|clamp down|tension|retension|stretch|re ?tension)( up| down| again)*\b/)![0];
    const far = /^ ?(finger|hand)/.test(verb) ? 0.15 : howFar(line, 'tight');
    line.take(/\bup\b/);
    if (line.has(/\bbelt\b/) || /tension|stretch/.test(verb)) return belt(line, shop, 1);
    const found = bolts(line, shop);
    if (found === null) return what('tighten');
    if (found.length === 0) return nobolts(shop);
    const missing = found.filter((id) => !bench.car.bolts[id]!.missing);
    return missing.length === 0 ? together(hands.turn(found, far)) : hands.turn(found, far);
  }),
  rule('lever the alternator out a bit', /^(lever|pry|prise|swing|slide|pull|push|move|let|ease|shift)\b.*\b(alternator|dynamo|generator|it|belt)\b/, (line, shop) => {
    if (line.has(/^ ?(pull|push|move|shift)/) && !line.has(/\b(out|back|in|outwards?|inwards?|away|towards?|against)\b/)) return null;
    if (line.has(/\b(off|on)\b/) && !line.has(/\bon belt\b/)) return null;
    if (line.has(/\bit\b/) && !line.has(/\b(alternator|dynamo|generator|belt)\b/) && !shop.bench.book.it.includes('alternator')) return null;
    if (line.has(/^ ?let\b/) && !line.has(/\b(back|in|out|loose|slack)\b/)) return null;
    return belt(line, shop, line.has(/\b(back|in|inwards?|towards?|slacken|loose|looser)\b/) && !line.has(/\b(out|away)\b/) ? -1 : 1);
  }),
  rule('take the tape off the top hose', /^(peel|take|remove|pull|tear|scrape|strip|unwrap|get)\b.*\b(off|out|patch|away|unwrap|from)\b/, (line, shop) => {
    const { bench } = shop;
    const wants = line.take(/\bpatch\b/) !== null;
    const material = bench.names.material(copy(line));
    if (!wants && material === null) return null;
    const probe = copy(line);
    bench.names.material(probe);
    probe.take(/^ ?(peel|take|remove|pull|tear|scrape|strip|unwrap|get)( off| out| away)?\b/);
    const slots = parts(probe, shop);
    return slots.length === 0 ? null : each(shop, slots, (slot) => shop.hands.peel(slot));
  }),
  rule('fit a new belt', /^(new|used|fit|replace|change|install|renew|buy|mount|exchange|swap|get|put (in|on)?|use|order|insert)\b/, (line, shop) => {
    const verb = (line.take(/^ ?(fit|replace|change|install|renew|buy|mount|exchange|swap|get|put( in| on)?|use|order|insert)( in| on)?\b/)?.[0] ?? 'fit');
    if (/put|get|use|mount|insert|fit|install/.test(verb) && !line.has(/\b(new|used|second ?hand|copy|original|genuine|cheap|aftermarket|scrap|replacement|fresh)\b/)) {
      if (/put|get|use|mount|insert/.test(verb) || line.has(/\bback|again\b/)) return null;
      const slots = parts(copy(line), shop, false);
      // "Fit the belt" with the belt on the cloth is putting it back.
      if (slots.length > 0 && slots.every((slot) => !shop.bench.on(slot))) return null;
    }
    const which = grade(line);
    line.take(/\b(with|for|by|against|in|on)\b/);
    if (shop.bench.names.material(copy(line)) !== null && shop.bench.names.all(copy(line)).length > 0 && line.has(/\bwith\b/)) return null;
    grade(line);
    line.take(/\b(1|one|ones)\b/);
    const slots = parts(line, shop);
    if (slots.length === 0) return what(verb.trim().split(' ')[0]!);
    return each(shop, slots, (slot) => shop.hands.fit(slot, which));
  }),
  rule('put the radiator cap back on', /^(put|refit|reconnect|replace|reattach|reinstall|close|screw|push|place|plug|connect|attach|mount|fit|install|reassemble|slip|hang|lay|insert|seat|press|shut|set)\b/, (line, shop) => {
    const { bench, hands } = shop;
    if (line.has(/^ ?screw (out|off)\b/)) return null;
    const verb = line.take(/^ ?(put|refit|reconnect|replace|reattach|reinstall|close|screw|push|place|plug|connect|attach|mount|fit|install|reassemble|slip|hang|lay|insert|seat|press|shut|set)\b/)![0].trim();
    const back = line.take(/\b(back( on| in| down| together)?|on again|on|in|down|again)\b/) !== null;
    if (bench.names.material(copy(line)) !== null && !line.has(/\btube\b/)) return null;
    if (!back && !/^(refit|reconnect|reattach|reinstall|close|reassemble|connect|attach|seat|shut|mount|fit|install|plug|screw)/.test(verb)) return null;
    const tight = line.take(/\b((and )?(tighten|do|bolt|screw)( it| them)?( up| down)?|tight(ly)?|properly|firmly)\b/) !== null || verb === 'screw';
    if (line.take(/\b(everything|all( parts?)?)\b/) !== null) {
      const off = bench.onCloth;
      if (off.length === 0) return 'There is nothing left on the cloth.';
      return backTogether(shop, off, tight);
    }
    line.take(/\b(back|on|in|down|its|place|post|where it (was|belongs)|again)\b/);
    // Of several caps, the one that lies on the cloth is meant.
    const slots = parts(line, shop, true, [...bench.book.it, ...bench.onCloth]);
    if (slots.length === 0) return what('put back');
    if (slots.every((slot) => bench.slot(slot).kind === 'clamp' && bench.on(slot))) return each(shop, slots, (slot) => hands.push(slot));
    return each(shop, slots, (slot) => hands.putOn(slot, tight));
  }),
  rule('take the radiator cap off', /^(take|remove|pull|open|lift|unplug|disconnect|detach|unclip|slip|get|unmount|dismantle|strip|pop|unhook|dismount|walk|extract|screw (out|off))\b/, (line, shop) => {
    const verb = line.take(/^ ?(take|remove|pull|open|lift|unplug|disconnect|detach|unclip|slip|get|unmount|dismantle|strip|pop|unhook|dismount|walk|extract|screw)\b/)![0].trim();
    line.take(/\b(off|out|away|apart|up|of|from (car|engine|it|pulleys?))\b/);
    if (/^(get|walk|strip)$/.test(verb) && !/\b(off|out)\b/.test(line.text)) return null;
    if (/^open$/.test(verb) && line.has(/\b(bonnet|hood)\b/)) return 'It is open. That was the first thing you did.';
    const slots = parts(line, shop);
    if (slots.length === 0) return what(verb.split(' ')[0]!);
    return each(shop, slots, (slot) => shop.hands.takeOff(slot));
  }),
  rule('clean the plug', /^(clean|brush|scrape|sand|file|polish|scrub|decoke|wire ?brush|rub|burn|degrease)\b/, (line, shop) => {
    line.take(/^ ?(clean|brush|scrape|sand|file|polish|scrub|decoke|wire ?brush|rub|burn|degrease)( up| off| down| out)?\b/);
    const how = care(line);
    line.take(/\bwith .*$/);
    line.take(/\b(clean|shiny|bright|bare)\b/);
    line.take(/\b(fur|soot|crust|rust|dirt|grease|corrosion|off|away|contacts?)\b(?= )/);
    const slots = parts(line, shop);
    if (slots.length === 0) return what('clean');
    return each(shop, slots, (slot) => shop.hands.clean(slot, how < 0.5 ? 0.5 : 1));
  }),
  rule('wipe the water pump dry', /^(wipe|dry|mop|rag|towel|blot|clean up)\b/, (line, shop) => {
    line.take(/^ ?(wipe|dry|mop|rag|towel|blot|clean up)\b/);
    line.take(/\b(off|down|dry|up|clean)\b/);
    if (line.take(/\b(everything|all|engine( bay)?|car|whole)\b/) !== null) return shop.hands.wipe(Object.keys(shop.bench.spec.slots).filter((slot) => shop.bench.spots(slot).includes('front')));
    line.take(/\b(water(?! pump)|soot|oil(?! cap| filter)|crust|dirt|off|from)\b/);
    line.take(/\b(dry|clean)\b/);
    const slots = parts(line, shop);
    return slots.length === 0 ? what('wipe') : shop.hands.wipe(slots);
  }),
  rule('set the gap of plug 2 to 0.7', /^(set|adjust|gap|regap|correct|reset|turn|bend|open|close|pump up|pump tyre|inflate)\b/, (line, shop) => {
    const { bench, hands } = shop;
    const verb = line.take(/^ ?(set|adjust|gap|regap|correct|reset|turn|bend|open|close|pump(?= up)|pump(?= tyre)|inflate)( up| down)?\b/)![0];
    if (line.has(/\bbelt\b/) && !line.has(/\bwater\b/)) return belt(line, shop, line.has(/\b(looser|slacker|less|loosen)\b/) ? -1 : 1);
    const to = line.take(/\b(to|at)? ?(\d+(?:\.\d+)?) ?(mm|bar)?$/);
    const less = line.take(/\b(back|down|left|anticlockwise|counterclockwise|lower|less|retard|later|slower|in)\b/) !== null;
    const bit = line.take(/\b(bit|little|slightly|touch|hair)\b/) !== null;
    line.take(/\b(up|more|right|clockwise|higher|advance|earlier|faster|out)\b/);
    const timing = /timing/.test(line.text), idle = /\bidle\b/.test(line.text);
    while (line.take(/\b(as on card|like on card|by card|gaps?(?! \d)|clearances?(?! \d)|idle( speed)?|timing|pressure|correctly|properly|electrodes?|its|screw|of|on|for)\b/) !== null);
    const slots = timing ? ['dist_body'] : idle ? ['carb'] : parts(line, shop, false);
    clear(line);
    if (slots.length === 0) return /turn|open|close/.test(verb) ? null : what('set');
    if (slots.length > 1 && slots.every((slot) => bench.game.content.kinds[bench.slot(slot).kind]!.adjust === undefined)) return 'There is nothing to set on any of them.';
    return each(shop, slots, (slot) => {
      const { kind } = bench.slot(slot);
      const { adjust } = bench.game.content.kinds[kind]!;
      if (kind === 'clamp') return hands.push(slot);
      if (kind === 'alternator') return hands.lever(slot, (less ? -1 : 1) * (bit ? 0.1 : 0.3));
      if (adjust === undefined || kind === 'gasket' || kind === 'thermostat') return `There is nothing to set on ${bench.the(slot)}.`;
      if (adjust.unit === 'mm') return hands.setGap(slot, to === null ? adjust.right : Number(to[2]));
      if (adjust.unit === 'bar') return hands.adjust(slot, to === null ? adjust.right : Number(to[2]), `You put the air line on ${bench.the(slot)} and bring it to ${to === null ? adjust.right : Number(to[2])}.`);
      const step = (adjust.high - adjust.low) * (bit ? 0.04 : 0.1) * (less ? -1 : 1);
      const said = hands.adjust(slot, bench.car.parts[slot]!.adjust + step, `You turn ${kind === 'carburettor' ? 'the idle screw' : bench.the(slot)} ${bit ? 'by a hair' : 'a little'} ${less ? 'back' : 'further'}.`);
      return bench.running && !bench.stuck ? together(said, shop.trying.listen(bench.book.spot)) : said;
    });
  }),
  rule('fill up the radiator with water', /^(pour|fill|top|add|refill|give (it )?(water|oil)|put (some )?(water|oil|coolant|petrol)|water)\b/, (line, shop) => {
    const { bench, hands } = shop;
    const material = bench.names.material(copy(line));
    if (material !== null && !line.has(/\b(gap|joint)\b/)) return stir(line, shop, material);
    line.take(/^ ?(pour|fill|top|add|refill|give|put|water)( up| off| in)?\b/);
    const fluid = fluidIn(line) ?? (line.has(/\b(radiator|hose|cooling|filler)\b/) ? 'coolant' : line.has(/\b(tank)\b/) ? 'fuel' : line.has(/\b(engine|sump|rocker)\b/) ? 'oil' : null);
    if (fluid === null) throw new Unclear('Pour what, and where? (fill up the radiator with water)');
    const n = line.number();
    const { litres } = bench.spec.fluids[fluid];
    const some = line.take(/\b(bit|little|drop|splash|some)\b/) !== null ? 0.15 : line.take(/\bhalf\b/) !== null ? 0.5 : line.take(/\blitres?\b/) !== null ? 1 / litres : null;
    line.take(/\b(radiator|filler|neck|tank|sump|engine|rocker cover|cooling|brim|top|full|enough|fresh|clean|it is|until)\b/);
    bench.names.all(line, bench.book.it);
    clear(line);
    return hands.pour(fluid, n !== null ? n / litres : some ?? 'full');
  }),
  rule('drain the oil', /^(drain|empty|let out|let (water|oil) out|bleed off)\b/, (line, { hands }) => {
    const fluid = fluidIn(line) ?? (line.has(/\bradiator\b/) ? 'coolant' : line.has(/\bsump\b/) ? 'oil' : null);
    if (fluid === null) throw new Unclear('Drain what? The water or the oil?');
    return hands.drain(fluid);
  }),
  rule('wrap tape round the top hose', /^(wrap|tape|tie|bind|stuff|seal|smear|stick|patch|put|wedge|pack|fold|bodge|cover|mend|plug|lay|slide|push|press|rub|bandage|wind|clamp|fix|insert|use|place|apply|shove|squeeze|jam|strap|hold|glue|spread|wire|repair|line|slip|cut|make|soap|coat|fill|lash|fasten|secure|bung)\b/, (line, shop) => patch(line, shop)),
];

/** The alternator pulls the belt tight. By a step, or until the thumb says so. */
function belt(line: Line, shop: Shopful, way: 1 | -1): string {
  const { bench, hands } = shop;
  const arm = bench.spec.belt.arm;
  line.take(/^ ?(lever|pry|prise|swing|slide|pull|push|move|let|ease|shift|tighten|slacken|adjust|set)\b/);
  const go = bench.go(['front', 'left']);
  const n = line.number();
  const goal = n !== null ? n : line.take(/\b(fingers?( breadth| width)?|thumbs?( breadth| width)?|properly|correctly|right|until its right|as it should be|to spec|card)\b/) !== null ? 11
    : line.take(/\b(hard|board|tight as)\b/) !== null ? 5 : null;
  bench.book.it = [arm];
  const still = hands.stop();
  if (goal !== null && way > 0) return together(go, still, hands.tension(arm, Math.min(40, Math.max(3, goal))));
  const by = line.has(/\b(tiny|hair|touch|slightly|bit|little)\b/) ? 0.08 : line.has(/\b(lot|much|far|way|long)\b/) ? 0.6 : 0.2;
  return together(go, still, hands.lever(arm, way * by));
}

/** What sits deepest goes in first. */
function backTogether(shop: Shopful, off: readonly SlotId[], tight: boolean): string {
  const { bench, hands } = shop;
  const told = each(shop, [...off].sort((a, b) => depth(bench, b, off) - depth(bench, a, off)), (slot) => hands.putOn(slot, tight));
  // "Tighten it" means all of it now.
  bench.book.it = [...off];
  return told;
}

function stir(line: Line, { bench, hands }: Shopful, material: MaterialId): string {
  bench.names.material(line);
  const fluid = fluidIn(line) ?? (line.has(/\bradiator\b/) ? 'coolant' : line.has(/\b(engine|sump|rocker|filler)\b/) ? 'oil' : line.has(/\btank\b/) ? 'fuel' : null);
  if (fluid === null) throw new Unclear(`Into what? Into the water or into the oil?`);
    return hands.stir(fluid, material);
}

function patch(line: Line, shop: Shopful): string | null {
  const { bench, hands } = shop;
  const verb = line.text.split(' ')[0]!;
  const material: Partial<Record<string, MaterialId>> = { tape: 'tape', soap: 'soap', wire: 'wire' };
  const own = material[verb];
  if (own !== undefined) line.take(new RegExp(`^ ?${verb}\\b`));
  // "Held down with wire", "tied on with rope": that is the tie, and the rest is the patch.
  const tied = line.take(/\b(?:and |, )?(?:tied|held|fixed|secured|fastened|clamped|tie|hold|secure|bind|bound|fasten)(?: (?:it|them))?(?: (?:down|on|up|in place|together))* (?:with|by|using) (.+)$/);
  const named = tied === null ? null : bench.names.material(copyOf(line, tied[1]!));
  if (tied !== null && named === null) throw new Strange(tied[1]!);
  const found = own ?? bench.names.material(line);
  const first = found ?? named;
  if (first === null) {
    const probe = copy(line);
    probe.take(/^ ?\w+/);
    const slots = bench.names.all(probe, bench.book.it);
    return slots.length > 0 && /^(wrap|tape|bind|patch|seal|mend|bodge|bandage|wedge|pack|plug|repair|fix|stuff)$/.test(verb)
      ? `With what? On the shelf lie ${list(Object.values(bench.game.content.materials).map(({ name }) => name))}.` : null;
  }
  const more = found === null || tied !== null ? null : bench.names.material(line);
  const tie = found === null ? undefined : named ?? more ?? undefined;
  if (own === undefined) line.take(/^ ?\w+( up| down| on| in)?\b/);
  const how = care(line);
  const place = PLACES.find(([words]) => line.has(words))?.[1];
  while (line.take(/\b(gap(?! \d)|between|behind|joint|seam|flange|gasket(?= )|contact|post|round|around|about|hole|over|instead|together|link|under|crack|split|leak|with|using|piece|strip|bits?|some|pulleys?|arms?|its|several|times|layers?|housing|it on)\b/) !== null);
  const slots = parts(copyOf(line, line.rest.replace(/\bmanifold$/, 'manifold gasket')), shop);
  if (slots.length === 0) throw new Unclear(`Where does the ${bench.game.content.materials[first]!.name.replace(/^an? /, '')} go?`);
  return each(shop, slots.map((slot) => (slot === 'manifold' && /\b(joint|gasket|flange)\b/.test(line.text) ? 'manifold_gasket' : slot)), (slot) => hands.patch(slot, first, { ...(place === undefined ? {} : { place }), ...(tie === undefined ? {} : { tie }), care: how }));
}

function copyOf(line: Line, text: string): Line { return new (line.constructor as new (text: string) => Line)(text); }

/** How many things sit in front of it. */
function depth(bench: Bench, slot: SlotId, among: readonly SlotId[]): number {
  return bench.slot(slot).behind.filter((one) => among.includes(one)).reduce((most, one) => Math.max(most, 1 + depth(bench, one, among)), 0);
}

const LOOK: readonly Rule[] = [
  rule('look for leaks', /^(look|check|search|see|watch|is|any|where|find)\b.*\b(leaks?|leaking|drips?|dripping|puddles?|wet( spots?| patch(es)?)?|stains?|losing water)\b/, (line, { bench, trying }) => (bench.names.all(copy(line)).some((slot) => slot !== 'block') ? null : trying.search(SEEPS.filter((slot) => bench.spec.slots[slot] !== undefined)))),
  rule('look at the smoke from the exhaust', /\b(smoke|fumes|vapou?r)\b/, (line, { bench, trying }) => (line.has(/\b(cigarette|pipe)\b/) ? null : together(bench.running ? '' : "The engine isn't running. Nothing comes out of anything.", trying.stand('rear')))),
  rule('nod', /^(say )?(hello|hi|good (morning|day|evening)|thanks?( you)?|nod|bye|goodbye|merhaba|chat|small talk|talk)\b/, (_, { bench, visits }) => visits.nod() ?? (visits.here ? `You nod. ${bench.person(bench.job!.who)} nods.` : null)),
  rule('look at the gap of plug 2', /^(measure|check|look|inspect|test|see) .*\bgaps?\b/, (line, shop) => {
    line.take(/^ ?(measure|check|look|inspect|test|see)\b/);
    line.take(/\bgaps?\b/);
    const slots = parts(line, shop);
    return slots.length === 0 ? null : each(shop, slots, (slot) => shop.trying.look(slot));
  }),
  rule('look at the needles', /\b(dash(board)?|dials?|gauges?|needles?|warning lamps?|charge lamp|oil lamp|temperature( gauge)?|instruments?)\b/, (line, { trying }) => (line.has(/^ ?(look|check|read|watch|see|what|is|how|dash|dials?|gauges?|needles?|temperature|instruments?)\b/) ? trying.dash() : null)),
  rule('check the oil', /^(does|has|check|look|dip|pull|measure|read|test|how|is|wipe|take|see)\b.*\b(oil( level)?|dipstick)\b(?! (filter|cap|pump|filler|leak))|^(oil|dipstick)$/, (_, { trying }) => trying.oil()),
  rule('check the water', /^(does|has|check|look|measure|test|how|is|see|open)\b.*\b(water|coolant)( level)?\b(?! (pump|hose|leak))|^(water|coolant)( level)?$|^look (in|into|inside|down) (radiator|filler|neck)|^check radiator( water| level)$/, (_, { trying }) => trying.water()),
  rule('go to the front', /^(from|to|at|on|go|walk|stand|move|step|sit|get|climb|lie|crawl|return|come|jack|lift|drive .*pit|enter|leave car|slide)\b/, (line, { bench, trying }) => {
    line.take(/^ ?(from|to|at|on|go|walk|stand|move|step|sit|get|climb|lie|crawl|return|come|jack|lift|enter|slide)\b/);
    if (line.has(/\b(round|around)( car| it| once| whole| slowly)*( $|$)/) && !line.has(/\b(front|back|rear|left|right|side)\b/)) return together(...(['left', 'rear', 'right', 'front'] as const).map((spot) => trying.stand(spot)));
    if (line.has(/\bout\b/)) return bench.go(['front']) || 'You are standing outside already.';
    if (line.has(/\b(in|down|inside)\b/) && !line.has(/\b(pit|front|back|rear|under|left|right)\b/)) return trying.stand('cabin');
    if (line.take(/\b(up)\b/) !== null && line.rest === '') return trying.stand(bench.book.spot === 'under' ? 'front' : bench.book.spot);
    const spot = spotIn(line);
    line.take(/\b(side|of|car|engine|round|around|there)\b/);
    if (spot === null) throw new Unclear('Where to? (front, left, right, inside, under the car, back)');
    return trying.stand(spot);
  }),
  rule('look at the top hose', /^(look|examine|inspect|check|see|view|study|lamp|shine|light|watch|peer|search|observe|x|l|read|show|what (do|can) i see|whats? (there|here|under|on|in)|describe|find|where is|test|have look|take look|hold lamp|is|are|does)\b/, (line, shop) => {
    const { bench, trying } = shop;
    const verb = line.take(/^ ?(look|examine|inspect|check|see|view|study|shine|light|watch|peer|search|observe|x|l|read|show|what (do|can) i see|whats? (there|here|under|on|in)|describe|find|where is|test|have look|take look|hold lamp|over|is|are|does)\b/)?.[0] ?? '';
    line.take(/\b(with|using)? ?(lamp|torch|flashlight|light)\b/);
    line.purpose();
    const near = bench.book.it;
    const slots = bench.names.all(copy(line), near);
    // "Look at the engine" and "look under the bonnet" are about a side, not about a part.
    const side = slots.length === 0 || slots.every((slot) => ['block', 'bonnet', 'boot_lid'].includes(slot) && !line.has(/\bblock\b/));
    if (side) {
      if (line.has(IT) && near.length > 0 && !line.has(/\b(front|left|right|back|rear|under|inside|engine|car)\b/)) return each(shop, near, (slot) => trying.look(slot));
      const spot = spotIn(line);
      while (line.take(/\b(side|car|engine|bay|round|around|here|at|bonnet|hood|motor|about|everything|parts?|it)\b/) !== null);
      clear(line);
      return trying.side(spot === null || (spot === 'front' && !/front|bonnet|hood|nose/.test(line.text)) ? bench.book.spot : spot);
    }
    if (/^ ?(is|are|does)$/.test(verb)) line.take(/\b(worn|cracked|dirty|ok|okay|broken|damaged|clean|shiny|loose|torn|split|burnt|sooty|rusty|good|bad|fine|still|look|there|missing)\b/);
    line.take(/\b(condition|state|surface|edge|edges|closely|crack|of)\b/);
    return each(shop, parts(line, shop), (slot) => trying.look(slot));
  }),
];

/** What holds water or oil, and shows it when it doesn't. */
const SEEPS = ['radiator', 'rad_cap', 'hose_top', 'hose_bottom', 'hose_heater', 'thermostat_housing', 'water_pump', 'rocker_cover', 'oil_filter', 'sump', 'fuel_pump', 'fuel_hose'];

/** One hand is in theirs, and whoever turns to the car now has let go. */
const twoHands = (one: Rule): Rule => ({
  ...one,
  do: (line, shop) => (haggling(shop) ? shop.visits.held() : one.do(line, shop)),
});

export const RULES: readonly Rule[] = [...ANY, ...PEOPLE, ...TESTS.map(twoHands), ...WORK.map(twoHands), ...LOOK.map(twoHands)];
