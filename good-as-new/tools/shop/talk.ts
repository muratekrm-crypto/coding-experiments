/** What somebody means to say to whoever has brought the car: what it is, what it costs, what they did. */
import type { Action, Sentence, SlotId } from '../../src/sim/index.ts';
import type { Ask, Proof } from '../../src/sim/people/types.ts';
import type { Bench } from './bench.ts';
import { grip } from './grip.ts';
import { Line } from './line.ts';
import { Which } from './names.ts';
import { clear, copy, grade, IT, rule, Strange, Unclear } from './reading.ts';
import type { Rule, Shopful } from './reading.ts';
import { confession } from './truth.ts';
import { cap, list } from './vary.ts';

/** One of the four things you can say when you give it back. */
function sentence(line: Line): Sentence | null {
  if (line.take(/\b(something else is coming|something else|there is more|theres more|more is coming|more to come|another thing|something is coming)\b/) !== null) return 'more';
  if (line.take(/\b(good as new|as good as new|like new|its fixed|it is fixed|fixed|repaired|all done|done|as new|(im|i am|we are|its|it is|car is) finished|(works|runs|running) (again|now|fine))\b|^ ?finished *$/) !== null) return 'new';
  if (line.take(/\b((itll |it will |will |should )?(hold|last)s?( for now| for while| but not forever| not forever)*|not forever|for now|temporary|its patch|its only patch|only patched)\b/) !== null) return 'holds';
  if (line.take(/\b(no charge|free|for nothing|on house|nothing to pay|costs nothing|for free|its on me|keep (your )?money)\b/) !== null) return 'free';
  return null;
}

/** What you say needs doing. */
function action(line: Line): Action | null {
  if (line.take(/\b((there is |theres |there |has |is |its )?nothing( is)? wrong( with (it|car))?|car is (fine|ok|okay|healthy)|its (fine|ok|okay|healthy)|perfectly fine|all fine|is fine)\b/) !== null) return 'nothing';
  if (line.take(/\b(dont know( yet)?|not sure( yet)?|(couldnt|could not|cant|cannot|didnt) (find|see|hear) (it|anything|what)( yet)?|(have )?no (idea|clue)( yet)?|need (more time|to keep it|it longer|until tomorrow)|leave (it|car)( with me| here)?|keep (it|car)(?! (running|going|idling|on|warm|hot|cool|dry))( here)?( overnight| until tomorrow| for (night|day))?|(come|wait)( back)? (later|(until )?tomorrow)|later)\b/) !== null) return 'later';
  if (line.take(/\b(needs? )?(new (1|one)|new|replac(e|ed|ing|ement)|renew(ed|ing)?|chang(e|ed|ing)|swap(ped|ping)?|exchang(e|ed|ing)|fit(ted|ting)?|broken|dead|finished|worn out|had it|gone)\b/) !== null) { line.take(/\b(needs?|new( one| 1)?)\b/); return 'replace'; }
  if (line.take(/\b(needs? )?(clean(ed|ing)?|dirty|scraping|rusty|rusted|stuck|sticks|sticking)\b/) !== null) return 'clean';
  if (line.take(/\b(needs? )?(set(ting)?( right)?|adjust(ed|ing|ment)?|tighten(ed|ing)?|tension(ed|ing)?|re?gapp(ed|ing)|loose|slack|out of adjustment|doing up)\b/) !== null) return 'adjust';
  if (line.take(/\b(needs? )?(mend(ed|ing)?( for now)?|patch(ed|ing)?( up)?|temporary (repair|fix)|bodge|tape(d)?|fix(ed|ing)?|repair(ed|ing)?|seal(ed|ing)?)\b/) !== null) return 'mend';
  return null;
}

const FREE = /\b(no charge|(for )?free( of charge)?|for nothing|on (the )?house|costs? nothing|its on me|no (money|cost))\b/;

const SAYING = /\b(he|she|they|what|everything|inside|really|completely|here|there|that|its|it is|is|it|them|him|her|says?|needs?|tell|about|costs?|price|be|dirty|clean|cleaning|new|replace|replacing|set|setting|mend|broken|worn|out|full|soot|sooty|black|fouled|cracked|split|torn|leaks?|leaking|loose|slack|shot|bad|old|rotten|brittle|perished|seized|dry|noisy|burnt|weak|furred|corroded|gone|dead|finished|tired|too|wide|its|which|so|since|sadly|think|believe|found|see|say|says|that|one|will|would|want|charge|do|ill|youll|have|has|must|should|lira|for|job|please|you|your|and|work|need|get|got|cars?|problem|trouble|fault|wrong|with|because|of|owner|customer|bey|hanim|usta|madam|i|to|at|only|offer|say|make|now|me)\b/;

const NEEDS: Readonly<Record<Action, string>> = { replace: 'needs a new one', clean: 'needs cleaning', adjust: 'needs setting', mend: 'needs mending', nothing: '', later: '' };

/** A bill has one part on every line of it. Whoever says "the tappets" is asked for the worst one. */
function several(slots: readonly SlotId[], does: Action, price: number | null, bench: Bench): string {
  const [first] = slots as [SlotId];
  const kinds = [...new Set(slots.map((slot) => bench.the(slot).replace(/ \d+$/, '')))];
  const which = slots.length >= 4 && kinds.length > 1 ? `${list(kinds, 'or')}, with a number` : slots.length < 4 ? list(slots.map((slot) => bench.the(slot)), 'or') : `${bench.the(first)} to ${bench.the(slots.at(-1)!).match(/\d+$/)?.[0] ?? bench.the(slots.at(-1)!)}`;
  const example = `(tell them ${bench.the(first)} ${NEEDS[does]}, ${price === 0 ? 'no charge' : bench.fair(first, does)})`;
  return bench.say('several', `One thing at a time, each with a price of its own. Which: ${which}? ${example}`, `They want to know which: ${which}? ${example}`);
}

function claim(line: Line, { bench, visits }: Shopful): string | null {
  const price = line.take(FREE) !== null ? 0 : line.number();
  const does = action(line);
  if (does === 'nothing' || does === 'later') return visits.claim(null, does, does === 'later' ? 0 : price ?? 0);
  const which = grade(line);
  const slots = bench.names.all(line, bench.book.it);
  if (does === null && price === null && slots.length === 0) return null;
  if (slots.length === 0 && line.has(IT)) slots.push(...bench.book.it);
  while (line.take(SAYING) !== null);
  // A cap's ring, a joint's gasket: they belong to the part.
  if (slots.length > 0) line.take(/\b(rubber|sealing)?( ?ring| ?seal| ?gasket| ?washer| ?rubber)\b/);
  for (const word of bench.person(bench.visit!.who).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(' ')) line.take(new RegExp(`\\b${word}\\b`));
  clear(line);
  if (slots.length === 0) throw new Unclear("You open your mouth and don't know where to point. (Which part? For example: tell them the horn needs a new one, 65.)");
  // Whoever has come back is offered all of it for nothing: that is making good, and no new bill.
  if (price === 0 && visits.owing) {
    bench.book.it = slots;
    return `You point at ${list(slots.map((slot) => bench.the(slot)))}.\n${visits.amends('fix')}`;
  }
  if (slots.length > 1) return several(slots, does ?? 'replace', price, bench);
  bench.book.it = slots;
  if (does === null) return `You point at ${bench.the(slots[0]!)}. And what will you do about it? (a new one, clean it, set it right, mend it for now) ${visits.usual(slots[0]!, 'replace', which)}`;
  return visits.claim(slots[0]!, does, price, does === 'replace' ? which : undefined);
}

const ASKS: readonly (readonly [Ask, RegExp])[] = [
  ['smell', /\bsmell(s|ed|ing)?\b|\bstink/], ['since', /\bsince when|how long(?!.*\b(take|need|will|would)\b)|how many days|how old|when did (it|this) (start|begin)|started|began|since\b/],
  ['did', /\bdid (you|they|he|she) (do|touch|change|try|fix|have|work)|\b(he|she|they|you) (did|done|do|touched|changed|tried) (anything|something|it)|(whether|if) (did|has|have) |done anything|(themselves|yourself|himself|herself)|do anything|touched|tried anything|did you\b/],
  ['who', /\bwho\b(?!.*\btoday\b)|\banybody|anyone|another (garage|mechanic)|other (garage|mechanic)|looked at it|mechanic|before|garage\b/],
  ['why', /\bwhat (do|does) (you|he|she|they|\w+) need (it|car)|need (it|car) for|what for\b|where do you (drive|go)|use it for\b/],
  ['when', /\bwhen\b|\bwhere does|how often|what conditions|situation|only when|cold or (hot|warm)|which speed\b/],
];

function ask(line: Line, { visits }: Shopful): string | null {
  for (const [what_, words] of ASKS) if (line.has(words)) return visits.ask(what_);
  return null;
}

/** What is on the wall, in the tin or on the list, by the word somebody uses for it. */
const SMALL = /\b(nuts?|bolts?|screws?|washers?|studs?)\b/;

/** Two sums, two parts: they are said one after the other. */
function claims(line: Line, shop: Shopful): string | null {
  const both = line.text.match(/^(.*?\b\d+(?: liras?| tl)?) (?:and |plus |also )+(.*\b\d+.*)$/);
  if (both === null || line.has(/\b(plug|lead|tappet|hanger)s? \d+ (and|plus) (plug|lead|tappet|hanger)? ?\d/)) return claim(line, shop);
  const [first, second] = [both[1]!, both[2]!].map((text) => shop.bench.names.all(new Line(text), shop.bench.book.it));
  if (first!.length === 0 || second!.length === 0) return claim(line, shop);
  const one = claim(new Line(both[1]!), shop);
  return one === null ? null : `${one}\n${claim(new Line(both[2]!), shop) ?? ''}`;
}

/** They have asked for the old part, and look at your hands. */
const oldPart = rule('give them the old part', /^(give|show|here|hand|(i |ive |i have )?(threw|thrown|throw|binned|lost)|its (gone|away|in bin|thrown)|(is |was )?gone$|(it )?(went|is) in(to)? (bin|scrap)|dont have it)\b/, (line, shop) => {
  const old = shop.bench.job?.old;
  if (old === undefined || (old.how !== 'asked' && old.how !== 'waits')) return null;
  if (line.has(/\b(tea|cay|glass|money|key|rod|strip|rag)\b/)) return null;
  if (line.has(/\b(threw|thrown|throw|binned|lost|gone|away|bin|dont)\b/)) return shop.visits.old('gone');
  if (line.has(/\b(box|scrap|another|some|any|different|other)\b/)) return shop.visits.old('box');
  return line.has(/\b(old|it|part|1|one)\b/) || shop.bench.names.all(copy(line)).includes(old.slot) ? shop.visits.old('cloth') : null;
}, true);

export const PEOPLE: readonly Rule[] = [
  // While you have each other by the hand, short words mean the hand.
  rule('hold', /./, grip, true),
  oldPart,
  rule('tell them it was only a bottle in the boot', /\b(only (that|this|it)|that was (all|it|only thing)|bottle|melon|marble|tin of paint|paint( tin)?|spanner|screwdriver|loose bolt|tool)\b/, (line, { bench, visits }) =>
    (bench.job?.stage !== 'talk' || bench.job.claim !== null || !/^(tell|say|it|its|there|that|thats|only|just|somebody)\b/.test(line.text) || copy(line).number() !== null || line.has(/\b(needs?|new|was me)\b/)
      ? null : `${visits.claim(null, 'nothing', 0)}${line.has(/\b(free|charge|nothing)\b/) ? `\n${visits.hand('free', null)}` : ''}`)),
  rule('that was me, it boiled while I was testing', /./, confession, true),
  rule('what does a nut cost', /^(how much|what (does|do|would|is|are)|price|cost)\b.*\b(nuts?|bolts?|screws?|washers?|studs?)( cost| worth)?$/, (line, { bench }) => (line.has(SMALL)
    ? bench.say('nuts are free', 'Nuts and bolts come out of the tin by the vice. Nobody has ever asked money for one.', 'A nut? That is what the tin by the vice is for. What you take for the work is another matter: about 50 for a small job.') : null), true),
  rule('what does a new belt cost', /^(how much (?!water|oil|petrol|coolant|play)|what (does|do|would|should|is|are)|price|cost|fair price|what .*(cost|charge|price))\b.*(cost|charge|price|how much|worth|take for|^how much|pay)|^how much (?!water|oil|petrol|coolant|play)|^how much$|^price of|^what (can|could|should|do|would|may) i (charge|ask|take|get|want|say)\b.*\bfor\b/, (line, { bench, visits }) => {
    const does = line.has(/\b(clean|set|adjust|mend|tighten|tension|patch|fix)/) ? action(line) ?? 'replace' : 'replace';
    const which = grade(line);
    line.take(/^ ?(what (can|could|should|do|would|may) i (charge|ask|take|get|want|say)( him| her| them)?|how much (can|could|should|do) i (charge|ask|take|get)( him| her| them)?|how much|what (does|do|would|should|is|are)?|price( of)?|cost)\b/);
    while (line.take(/\b((?:clean|sett?|adjust|mend|tighten|tension|patch|fix|replac|chang)ing|costs?|charge|price|fair|worth|take|pay|does|do|would|should|is|are|for|usual|i|you|people|one|street)\b/) !== null);
    const slots: SlotId[] = [];
    try {
      slots.push(...bench.names.all(line, bench.book.it));
    } catch (error) {
      // Four plugs cost the same, whichever it is.
      if (!(error instanceof Which)) throw error;
      slots.push(...error.slots);
    }
    if (slots.length === 0 && line.strange().length === 0) slots.push(...bench.book.it);
    if (line.strange().length > 0) return `There is no ${line.strange().join(' ')} on the price list. What a car has a name for costs something there. (what does a new belt cost)`;
    if (slots.length === 0) throw new Unclear('How much for what? (what does a new belt cost)');
    return `${cap(bench.the(slots[0]!))}, ${{ replace: which === 'used' ? 'a used one' : which === 'copy' ? 'a cheap one' : 'a new one', clean: 'cleaning it', adjust: 'setting it right', mend: 'mending it for now', nothing: '', later: '' }[does]}, with your work: ${visits.usual(slots[0]!, does, which).replace(/^In/, 'in')}`;
  }),
  rule('hold', /^(hold( firm| on| your hand)?|clap\b.*|let go( of .*)?|give( step)?|accept( .*(offer|price|number))?|deal|agreed?|shake( hands?( on it)?)?)$/, (_, { visits }) => visits.shake({ move: 'hold' })),
  rule('90', /^(say |offer |how about |what about |make it )?\d+( liras?| tl)?$/, () => 'A number by itself. Say first what it is for: which part, and what you will do with it.'),
  rule('show them the old part', /^(show|let \w+ (hear|see|feel|listen)|point out|hand (him|her|them)|give \w+ (rod|rag|strip|old part))\b/, (line, shop) => {
    const proofs: readonly (readonly [Proof, RegExp])[] = [
      ['strip', /\b(strip|paper|line|scribbler|drawing)\b/], ['rag', /\b(rag|cloth|wet|feel)\b/], ['rod', /\b(rod|listen|hear|sound|noise)\b/], ['box', /\b(box|broken parts?|something broken|other part|junk)\b/], ['part', /\b(part|old|it|piece|proof)\b/],
    ];
    const found = proofs.find(([, words]) => line.has(words))?.[0] ?? (line.has(/^ ?(show|hand|give|point out)( him| her| them| \w+ (bey|hanim|usta))? *$/) ? null : 'part');
    if (found === null) throw new Unclear(`Show them what? (the old part, the strip, the rag, the rod, something out of the box of broken parts)`);
    return shop.visits.show(found);
  }),

  rule('ask when it does that', /^ask\b.*\b(money|pay|afford|rich|purse)\b/, (_, { visits }) => (visits.here ? "One doesn't ask that. One says a number, and watches the hand." : null)),
  rule('read my notes', /^ask\b.*\bwhy\b.*\b(brought|bring|came|come|here)\b/, (_, shop) => (shop.visits.here ? shop.notes() : null)),
  rule('ask when it does that', /^(ask|question|enquire|inquire|since when|when (does|do|did|is)|who (looked|else|was|has|touched)|any smell|does it smell|did (you|anybody|anyone|they|he|she)|how long|has (anybody|anyone|somebody)|have you|does (it|this) (happen|do|make|come)|what did you|where does it)\b/, (line, shop) => (line.has(/^ ?(how long\b.*\b(take|need|will|would)|who (was|has been|is|were)\b.*\btoday)\b/) ? null
    : ask(line, shop) ?? (line.has(/\b(whats? wrong|problem|matter|noise|happen|what)\b/) ? shop.notes() : 'Ask what? You have three questions: when it does that, since when, who looked at it before, whether there is a smell, or whether they did anything to it themselves.'))),
  rule('give them the old part', /^(give|hand) (?!money|key|tea)(him |her |them |\w+ (bey |hanim |usta )?)?.*\b(old|scrap|box|from riza)\b/, () => 'Nobody has asked you for an old part. When somebody does, there are three answers: the one from the cloth, any one out of the box, or that you have thrown it away.'),
  rule('call them back', /^(run|go|chase|walk|hurry) after\b/, (_, { bench, visits }) => (visits.here ? `${bench.person(bench.job!.who)} is right here.` : bench.say('runs after', 'You run as far as the corner. There is only dust.', 'You stand in the street with a spanner in your hand. The car is gone.')), true),
  rule('count the money', /^take (money|cash)$/, () => "Whatever is yours is in the tin already.", true),
  rule('give them tea', /\b(tea|cay|glass)\b/, (line, shop) => (line.has(/^ ?(tea|cay|glass of tea|offer|give|bring|make|serve|pour|order|have|drink|invite|fetch|get|call for)\b/) && !line.has(/\b(engine|motor|wing|cover|car|bonnet|ripples?|block|glass on|watch|test)\b/) ? shop.visits.tea() : null)),
  rule('send them for a walk', /^(send|get rid|tell (him|her|them|\w+( bey| hanim| usta)?) to (go|leave|wait|come back)|go for walk|make (him|her|them) (go|leave))\b/, (line, shop) => (line.has(/\b(home|back|away with car|for good)\b/) && !line.has(/\bback (later|tomorrow|in)\b/) ? shop.visits.off() : line.has(/\bback (later|tomorrow)\b/) ? shop.visits.claim(null, 'later', 0) : shop.visits.away())),
  rule('call them back', /^(call|fetch|wave|get|bring|invite) .*\b(back|over|in|owner|customer|him|her|them)\b/, (line, shop) => (/^get (back )?in$/.test(line.text) || shop.bench.names.all(line).length > 0 ? null : shop.visits.back())),
  rule("I'm sorry", /^(sorry|apologi[sz]e|say (that )?(i am |im |i )?(so )?sorry|tell .*sorry|its fault|it was me|admit|confess)\b/, (_, shop) => shop.visits.amends('sorry')),
  rule('give the money back', /^(give|pay|offer|hand|refund|return)\b.*\b(half|some|part|\d+)\b.*\b(back|money|refund)$|^refund (half|some|\d+)/, (line, { bench, visits }) => {
    const old = bench.game.state.jobs.find(({ id }) => id === bench.job?.back);
    if (!visits.owing || old === undefined) return null;
    if (copy(line).number() === old.paid) return visits.amends('money');
    return `Half a refund is something nobody in this street has heard of. It is all ${old.paid}, or none of it. (give the money back)`;
  }),
  rule('give the money back', /^(refund|(give|pay|hand|return).*\bmoney\b.*|(give|pay) (him|her|them|everything) back|money back|here is money)\b/, (_, shop) => shop.visits.amends('money')),
  rule('put it right for nothing', /^((put|make|set) (it|this) right( for (nothing|free))?|fix it( for (free|nothing))?|make (it|this) good|offer to fix|promise to|say (i )?(will |ll )?(put it right|fix it)|repair it for (free|nothing)|(tell|promise) (him|her|them) (i )?(will |ll |youll )?(fix it|put it right|repair it)( for free| again)?)$/, (_, shop) => {
    const { job } = shop.bench;
    if (job !== null && job.back !== null && job.stage === 'talk') return shop.visits.amends('fix');
    return job === null ? shop.visits.amends('fix') : `If you know what it is, take a spanner to it. If you want to say it: point at a part, say what you will do, and for how much.`;
  }, true),
  rule('lower the price', /^(lower|raise|reduce|drop|cut|offer|give|increase)\b.*\b(price|discount|cheaper|better price)\b/, (_, { visits }) => visits.shake({ move: 'hold' })),
  // To whoever stands there about the last time.
  rule("say it wasn't me", /^((say|claim|swear|insist|tell \w+|no|but|of course)( that)? )*((you|he|she|they) (must have|must ve|misheard|heard wrong|is wrong|are wrong|re wrong|is mistaken|are mistaken|re mistaken)\b.*|((i|we) )?(did|really|definitely|certainly) (did )?(change|changed|replace|replaced|fit|fitted|swap|do|did)\b.*|(it|that|part|they) (is|was|were|are|s) (perfectly |brand |all )?new\b[^0-9]*|i never said .*)$/, (_, shop) => (shop.bench.job?.stage === 'talk' && shop.bench.job.came !== undefined ? shop.visits.amends('deny') : null)),
  rule("say it wasn't me", /^(deny|(say|claim|tell \w+) (it )?(wasnt|was not|isnt|is not) (me|mine|fault|problem)|it wasnt me|wasnt me|not (me|my fault|my problem)|blame)\b/, (_, shop) => shop.visits.amends('deny')),
  rule('charge them again', /^(charge( \w+)?( for)?( it| this| that| them)? again|charge again|(that will |thatll )?costs? (you )?(again|extra)|make (him|her|them) pay again)$/, (_, shop) => shop.visits.amends('charge')),

  rule("give it back and say: I couldn't find it", /\b(couldnt|could not|cant|cannot|didnt|did not|havent|have not) (find|found|work(ed)? out|figure(d)? out)\b|\b(dont|do not) know what (it is|is wrong|the)\b/, (line, shop) => {
    const { job } = shop.bench;
    if (job === null || job.stage !== 'talk' || job.claim !== null || job.going !== undefined) return null;
    // The first time it means that you need longer.
    return job.later === true || line.has(/\b(give|hand|return|back|take)\b/) ? shop.visits.unfound() : shop.visits.claim(null, 'later', 0);
  }),
  rule('start it together and say: good as new', /^(start (it|engine|car) (up )?together|(say|tell|its|it|promise|swear|hand|give|return|here|good|as good|no charge|free|for free|on house|something else|there is|theres|will|itll|done|finished|all done|call)\b)/, (line, shop) => {
    if (line.has(/\b(money|tea|sorry|gas|throttle|revs|push|water|oil|petrol)\b/)) return null;
    if (shop.bench.job?.back !== undefined && line.has(/\bwasnt\b/)) return null;
    // "Say the belt needs a new one, 90" is a verdict. "Say it will hold" isn't.
    if (copy(line).number() !== null || line.has(/\b(needs?|nothing( is)? wrong|dont know|not sure)\b/)) return null;
    const giving = line.has(/\b(together|car|key|keys|hand|give|return)\b/);
    const whole = copy(line);
    const said = sentence(line);
    if (said === null && giving && shop.visits.even) return shop.visits.hand('free', null);
    if (said === null) return giving && !line.has(/\b(leave|keep)\b/) && line.has(/\b(together|give|hand|return)\b/) ? 'And what do you say? (good as new · it will hold, but not forever · something else is coming, and what · no charge)' : null;
    const slots = said === 'new' || said === 'holds' ? [] : shop.bench.names.all(copy(line));
    if (said === 'free' && (slots.length > 1 || (slots.length === 1 && shop.visits.owing))) return claim(whole, shop);
    const [slot = null] = slots;
    // One part for nothing isn't all of it for nothing.
    if (said === 'free' && slot !== null && !line.has(/\b(start|together|hand)\b/)) return shop.visits.claim(slot, action(line) ?? (shop.bench.job?.removed[slot] === undefined ? 'mend' : 'replace'), 0);
    return shop.visits.hand(said, said === 'more' ? slot : null);
  }),
  rule('tell them the horn needs a new one, 65', /^(tell|say|point|claim|quote|offer|propose|suggest|its|it is|it needs|there is nothing|theres nothing|nothing( is)? wrong|car is|i ?dont know|dont know|not sure|have no (idea|clue)|no (idea|clue)|leave it with me|leave (it|car) with|keep (it|car)|need (it|to keep)|i ?know|diagnos\w+|verdict|blame|charge|price|ask for)\b/, (line, shop) => {
    line.take(/^ ?(point( at| to)?|diagnos\w+|verdict|quote|propose|suggest|blame|ask for|charge|know)\b/);
    try {
      return claims(line, shop);
    } catch (error) {
      if (!(error instanceof Strange) || !/^(tell|say) /.test(line.text)) throw error;
      throw new Unclear(shop.bench.say('no words', `You look for the words, and they don't come. (You can say what it needs and what it costs, or what you did yourself: that was me, the belt.)`, `That stays unsaid. (What gets said here: which part, what you will do, how much. Or: that was me, and what.)`));
    }
  }),
  rule('tell them the horn needs a new one, 65', /^(new|used) .*\d|\b(needs? (new|to be|clean\w*|setting|set|adjust\w*|replac\w*|chang\w*|mend\w*|tight\w*)|is (broken|worn|dead|finished|gone|dirty|slack|loose)|(liras?|tl))\b/, (line, shop) => claims(line, shop)),
];
