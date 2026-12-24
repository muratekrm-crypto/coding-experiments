/** Small things people try because they are there: the horn, a face, a look round the shop. Most of them teach nothing, and all of them answer. */
import type { PersonId } from '../../src/sim/index.ts';
import { CARD } from './help.ts';
import type { Line } from './line.ts';
import { clear, copy, each, parts, rule } from './reading.ts';
import type { Rule, Shopful } from './reading.ts';
import { cap, list, together } from './vary.ts';

const bare = (name: string): string => name.toLowerCase().replaceAll('ı', 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const NAMELESS = /\b(him|her|them|customer|owner|face|feet|shoulders|eyebrows|eyes|hands?|person|driver)\b/;

/** Somebody by name, or whoever is here. */
function person(line: Line, { bench }: Shopful): PersonId | null {
  const { people } = bench.game.content;
  for (const id of Object.keys(people ?? {})) {
    if (bare(bench.person(id)).split(' ').some((word) => word.length > 3 && !['hanim', 'usta', 'madam'].includes(word) && line.has(new RegExp(`\\b${word}s?\\b`)))) return id;
  }
  return null;
}

/** What you know of somebody: who they are, and when they were here last. */
function news(who: PersonId, { bench, visits }: Shopful): string {
  const name = bench.person(who);
  const known = visits.known(who);
  if (visits.here && bench.job!.who === who) return `${cap(known)}. Right beside you.`;
  const last = bench.game.state.jobs.findLast((job) => job.who === who);
  const { day } = bench.game.state.clock;
  if (last === undefined) return `${cap(known)}. ${bench.say('not been here', 'Has not been here with a car.', 'You know the face, not the car.')}`;
  if (last.stage !== 'done') return `${cap(known)}. The car stands here, and ${name} has gone out.`;
  const ago = day - last.opened.day;
  return `${cap(known)}. ${ago <= 0 ? 'Was here today' : ago === 1 ? 'Was here yesterday' : `Was here ${ago} days ago`}, ${last.paid > 0 ? `and paid ${last.paid}` : 'and paid nothing'}. More than that gets round by itself, or it doesn't.`;
}

/** Questions that sound like something else to the rules further down. */
export const ASIDE: readonly Rule[] = [
  rule('what did we agree on?', /^(what|how much) (did|have|was|were) (we|i|you|agreed)\b.*\b(agree|agreed|promise|promised|say it was|shake|shook|settle)\b|^(show|read|look at|see)( me)? bill$|^whats on bill$/, (_, { bench }) => {
    const { job } = bench;
    if (job === null) return null;
    const lines = [job.claim, ...(job.also ?? [])].flatMap((one) => (one === null ? [] : [one.slot === null ? 'nothing wrong with it' : `${bench.the(one.slot)}, ${DOES[one.action]}`]));
    return lines.length === 0 ? 'Nothing so far. (say what it is, and what it costs)' : job.owed ? 'That you put it right, and for nothing.' : `${cap(list(lines))}. ${job.price === null ? 'About the price you are still talking.' : job.price === 0 ? 'No charge.' : `For ${job.price}.`}`;
  }),
  rule('is the noise gone?', /^(is|has|did|does)\b.*\b((noise|sound|tick|hiss|squeal|knock|whine|clunk|it) (gone|changed?|stopped?|still there|away|better|quieter|louder)|sound (different|better|same))\b|^(compare|listen to) (noise|sound|tick|hiss|squeal|knock|whine)\b/, (_, { bench, trying }) =>
    (bench.running ? trying.listen(bench.book.spot) : 'With the engine off, everything is gone. (start it and listen)')),
  rule('is that normal?', /^(is|are|does|was) ((it|they|one|part) )?(look )?(normal|ok|okay|good|bad|worn|fine|healthy|supposed to|how it should)\b|^how (do|would|can|should) (i|you|one) (know|tell|see)\b|^what (does|do|would|should) .*\b(healthy|good|bad|worn|normal)\b.*\blook( like)?$/, (_, { bench }) =>
    bench.say('normal', 'Nobody in here tells you that. What you can do is hold it against its neighbour. (compare plug 1 with plug 2)', 'That is what the next car is for, and the one after it. One sees a few, and then one sees it.')),
  rule('go and see Doktor Cengiz', /^(go|walk|drive|look|see|visit|spy|peek)\b.*\b(cengiz|across street|other garage|glass door)\b|\bcengiz\b.*\b(charges?|costs?|prices?|asks?)\b/, () => 'Behind the glass door there is a white coat, a machine with a screen, and a plant that is real. You stay on your side of the street.'),
  rule('what do they say about me?', /^(what|who) (do|does|did|is|are|says?)\b.*\b(say|saying|talk|talking|think|says?)\b.*\b(about (me|us)|of me)\b|^what do (people|they) (say|talk about)( in street| in tea house)?$/, () => 'That comes with the tea. Şeref brings both in the morning, and only the tea is hot.'),
];

const DOES = { replace: 'a new one', clean: 'cleaned', adjust: 'set right', mend: 'mended for now', nothing: '', later: '' } as const;

export const SUNDRY: readonly Rule[] = [
  rule('press the horn', /^(press|sound|blow|try|test|hoot|honk|beep|use|check|hit|push|does)\b.*\bhorn\b(?!.*\b(off|on|bolt|bracket)\b)|^(hoot|honk|beep)/, (line, { bench }) => {
    const horn = bench.car.parts['horn'];
    if (horn === undefined || line.has(/\blook\b/)) return null;
    const way = bench.go(['cabin']);
    if (!horn.fitted) return together(way, 'You press, and nothing honks. It lies on the cloth.');
    return together(way, bench.car.battery.charge < 0.15 ? 'It says something, very quietly.' : horn.damage > 0.5 ? 'It croaks like a frog in a bucket.' : bench.say('horn', 'It honks. Across the street somebody lifts a hand.', 'Once, short. A pigeon leaves the roof.', 'It honks. That works.'));
  }),
  rule('try the wipers', /\b(wipers?|windscreen washer|washers? jets?)\b/, (line, { bench }) => (!line.has(/^ ?(try|test|start|turn|switch|run|use|wipers?|check|put)\b/) || line.has(/\b(off|new|fit)\b/) ? null
    : together(bench.go(['cabin']), bench.say('wipers', 'They go left, they go right, and they squeak on the dry glass.', 'Left, right, and back to where they were. One is a little behind the other.')))),
  rule('switch the lights off', /^(switch|turn|put)? ?(off )?(head)?(lights?|lamps|headlamps)( off| out)$|^(switch|turn|put) (off|out) (head)?(lights?|lamps|headlamps)/, (line, { bench }) => {
    if (!line.has(/\b(off|out)\b/) || line.has(/\b(shop|workshop|garage|mist|spray|splash|water|sparks|dark)\b/)) return null;
    const { controls } = bench.car.live;
    if (!controls.lights) return bench.say('lights are off', 'They are off.', 'No lights are on, except the lamp in your hand.');
    bench.act({ type: 'car.controls', set: { lights: false } });
    return 'You push the switch back. The wall goes dark.';
  }),
  rule('switch the lights on', /^(switch|turn|put)? ?(on )?(head)?(lights?|lamps|headlamps)( on)?$/, (_, { bench }) => {
    if (bench.running) return null;
    bench.act({ type: 'car.controls', set: { lights: true } });
    const { charge } = bench.car.battery;
    return together(bench.go(['cabin']), `Two ${charge < 0.15 ? 'brownish' : charge < 0.4 ? 'yellow' : 'white'} patches on the wall. Nothing moves in them while the engine stands still. (try them with the engine running)`);
  }),
  rule('who is Şeref?', /^(who|what|where|is|how|has) .*\b(is|was|are|happened|become|became|here|there|about|doing|heard)\b|^whos\b|^any news of\b/, (line, shop) => {
    const who = person(line, shop);
    if (who === null || line.has(/\b(car|need|say|said|says|think|complain\w*|wrong|problem)\b/)) return null;
    if (/^is .*\bhere$/.test(line.text)) return shop.visits.here && shop.bench.job!.who === who ? `${shop.bench.person(who)} is right beside you.` : `No. ${shop.visits.present()}`;
    return news(who, shop);
  }, true),
  rule('look at them', /^(look|watch|glance|stare|see|observe|study)\b/, (line, shop) => {
    const { bench, visits } = shop;
    const who = person(line, shop);
    if (who === null && !(line.has(NAMELESS) && !line.has(/\b(brake|hand ?brake|clock)\b/))) return null;
    if (bench.names.all(copy(line)).length > 0) return null;
    // Whoever has just taken two plugs out means those.
    if (who === null && line.has(/\bthem\b/) && bench.hasCar && bench.book.it.some((slot) => !bench.on(slot))) return null;
    if (!visits.here || (who !== null && who !== bench.job!.who)) return `${who === null ? 'Nobody' : bench.person(who)} ${who === null ? 'is here' : "isn't here"}.`;
    const name = bench.person(bench.job!.who);
    if (bench.job!.stage === 'haggle') return `${name} looks at you, and has your hand. The next shake says more than the last one.`;
    return bench.say('look at person', `${name} stands beside the wing with both hands behind the back, and looks at the engine as one looks at a sleeping child.`, `${name} looks at your hands, not at your face.`, `${name} reads the calendar on the wall, which is from another year.`, `${name} says nothing, and moves a foot out of the way of a spanner.`);
  }),
  rule('look round the shop', /^(look|search|go|rummage)\b.*\b(round|around|through|in|at|for)\b.*\b(shop|garage|workshop|shelf|shelves|wall|bench|drawer|corner|room|scrap)\b/, (line, { bench }) => (line.has(/\b(card)\b/) ? null
    : `${bench.say('shop', 'On the wall hang the rod, the Scribbler, spanners in a row with one gap in it, the lamp, the card.', 'A bench, a vice, a tin of nuts, a kettle, a calendar from another year.')} On the shelf: tape, inner tube, wire, gum, soap, eggs, and what else the kitchen had. In the box under the bench lie broken parts. What a car needs comes new from Nurten, or used from Rıza.`), true),
  rule('grease the alternator', /\b(grease|greasing|lubricat\w*|oil (bearing|alternator|pump|water pump|hinge))\b/, (line, shop) => {
    if (line.has(/\b(look|wipe|clean|off|away|feel|is there|check)\b/)) return null;
    while (line.take(/^ ?(put|use|get|try|pack|spray)|\b(grease|greasing|lubricat\w*|oil|bearings?|with|in|into|some|hinges?)\b/) !== null);
    const [slot] = shop.bench.names.all(copy(line), shop.bench.book.it);
    return `${slot === undefined ? 'What turns in here' : cap(shop.bench.the(slot))} runs in a bearing that is closed on both sides. Nothing goes in there but Engine Molasses, and what that does it does for a while. (put Molasses in ${slot === undefined ? 'the alternator' : shop.bench.the(slot)})`;
  }),
  rule('look at the gap of plug 2', /\bgaps?\b/, (line, shop) => {
    if (!line.has(/^ ?(measure|check|look|inspect|test|see|put|try|what|how|feeler|is)\b/) || line.has(/\b(in|stuff|card)\b.*\bgap$/)) return null;
    if (line.has(/\b(valves?|tappets?|rockers?)\b/) && !line.has(/\d/)) return null;
    line.take(/^ ?(measure|check|look|inspect|test|see|put|try|what|how (wide|big)|feeler|is)\b/);
    while (line.take(/\b(gaps?|electrodes?|feeler( gauges?)?|gauges?|blades?|with|right|correct|wide|big)\b/) !== null);
    const slots = shop.bench.names.all(copy(line), shop.bench.book.it);
    if (slots.length === 0 || slots.some((slot) => shop.bench.slot(slot).kind === 'tappet')) return null;
    return each(shop, parts(line, shop), (slot) => shop.trying.gap(slot));
  }),
  rule('look into the hole of plug 3', /^(look|shine|peer|lamp|light)\b.*\b(in|into|down)\b.*\b(hole|cylinders?|bore|plug hole)\b/, (line, { bench }) => {
    const n = line.text.match(/\b([1-4])\b/)?.[1];
    if (n === undefined) return 'Into which? They go from 1, at the belt, to 4.';
    const plug = `plug_${n}`;
    if (bench.on(plug)) return `${cap(bench.the(plug))} sits in it. Only when that is out is there a hole.`;
    return bench.say('down the hole', `You hold the lamp to it. Deep down, something round and black, with a bright crescent where the lamp gets at it.`, 'A black well with a lid at the bottom. It smells of petrol, and a little of the last hundred thousand turns.');
  }),
  rule('tell them it will take an hour', /^(tell|say|let \w+ know)\b.*\b((take|need|be|ready|done|finished)\b.*\b(hours?|minutes?|long|while|evening|noon|afternoon|soon)|nothing serious|dont worry|no reason to worry|almost (done|ready|there)|nearly (done|ready|there)|be careful)\b/, (_, { bench, visits }) => (!visits.here ? 'Nobody is here to hear it. (call them back)'
    : bench.say('it takes', `${bench.person(bench.job!.who)} looks at the clock, and then at you, and nods.`, `${bench.person(bench.job!.who)} nods. That is what everybody says, says the nod.`))),
  rule('how long will it take?', /\bhow long\b.*\b(take|need|will|would)\b/, (_, { bench }) => bench.say('how long', 'A plug is a quarter of an hour, a hose half of one, and a manifold the whole afternoon. Whoever hurries does it twice.', 'As long as it takes. The clock over the bench goes on while you work, and says so.')),
  rule('who was here today?', /^who (was|has been|came|is|were) .*\btoday\b/, (_, { bench }) => {
    const { jobs, clock } = bench.game.state;
    const came = [...new Set(jobs.filter(({ opened }) => opened.day === clock.day).map(({ who }) => bench.person(who)))];
    return came.length === 0 ? 'Nobody, so far.' : `${cap(list(came))}.`;
  }),
  rule('wash the car', /^(wash|polish|wax)\b.*\bcar\b/, () => 'The next rain does that for nothing.'),
  rule('jack up the car', /^(jack|lift|raise|push|move|roll|drive|back|take)\b(?=.*\bcar\b).*\b(up|out|off pit|out of pit|aside|outside)$|^jack\b|^move car$/, (line) => (line.has(/\b(boot|bonnet|hill|plug|leads?|alternator|test)\b/) ? null
    : line.has(/^ ?(jack|lift|raise)\b/) ? 'Nobody jacks up a car that stands over a pit. (get under the car)' : 'It stands over the pit until its owner gets it back. (test drive, or: good as new)'), true),
  rule('check for a spark', /^(check|look|test|see|is there|watch)\b.*\bsparks?$|^(check|look|test) for sparks? /, (_, { bench }) => bench.say('spark', 'A good spark is where nobody sees it. A bad one shows itself in the dark. (spray mist on the leads in the dark, or pull lead 3 while it runs)', 'Whether it fires says the engine: with that lead off it sinks, or it does not. (pull the leads one by one)')),
  rule('hold a strip of paper to the exhaust', /^(put|hold|try|use)\b.*\b(paper|rag|hand|palm)\b.*\b(at|to|behind|over|before|in front of|on)\b.*\b(exhaust|tail ?pipe)$/, (_, { bench, trying }) => together(bench.running ? '' : "The engine isn't running. Nothing comes out of anything.", trying.stand('rear'))),
  rule('change the oil', /^(change|renew|replace|swap) oil$/, () => 'Out with the old, and in with the new. (drain the oil; fill up with oil)'),
  rule('have lunch', /\b(lunch|eat|breakfast|sandwich|bread|olives?|simit|hungry)\b/, (_, { bench }) => bench.say('lunch', 'Bread, a tomato, seven olives. The kernels go into the tin without nuts.', 'Half a simit from this morning. The other half was for the cat.')),
  rule('read the newspaper', /\b(newspaper|crossword|cigarette|smoke (1|one)|radio( on)?)\b/, (line, { bench }) => (line.has(/\b(off|out|fuse|behind)\b/) ? null
    : line.has(/\b(newspaper|crossword)\b/) ? bench.say('paper', 'It is yesterday\'s, and Sabri Usta has done the crossword. Three words are not in any language.', 'Page one, page two, and a thumb of oil on page three.')
      : line.has(/\bradio\b/) ? 'Sabri Usta has never needed one, and nobody has bought one since.' : 'Not beside petrol. Even Sabri Usta goes out for that.')),
  rule('shrug', /^(smile|shrug|grin|frown|sigh|wink|whistle|laugh|say nothing|stay (quiet|silent)|nod off|cry|curse|swear)\b/, (_, { bench }) => bench.say('face', 'You do. The cat looks up, and puts its head down again.', 'Nobody has seen it but the cat.')),
  rule('what parts do we have?', /^(buy|order|get|look (on|at)|what|which|do (i|we)|have (i|we)|is there)\b.*\b(new parts?|spare parts?|parts (do|have) (we|i|you)\b.*|parts?|shelf|spares?)$/, (line, { bench }) => (line.has(/\b(old|called|names?|left|right|front|back|under|cloth)\b/) ? null
    : bench.say('parts', 'What a car needs comes new from Nurten, as a copy in a thin box, or used from Rıza. You say what you fit, and it is there. (fit a used horn)', 'Nurten has it new, and Rıza has it off something. Say what goes in. (fit a new horn, a cheap one or a used one)')), true),
  rule('flush the radiator', /^(bleed|flush|rinse|purge)\b.*\b(radiator|water|cooling|system|coolant)\b/, () => 'Out with the old water, and in with the new. (drain the water; fill it up)'),
  rule('what have I found out?', /^(what|whats) (have i|did i|i (have|did)|i ve|ive|do i know)\b.*\b(done|do|found|find|know|learned|learnt|seen|so far)\b/, () => 'What you have seen and heard stands above, line by line. What was said to you is in the notebook. (notes)'),
  // They have spoken of it, so it has to lie there.
  rule('look for the umbrella', /\bumbrella\b/, (_, { bench }) => (bench.book.lines.some(([, came]) => came.includes('umbrella'))
    ? bench.say('umbrella', 'It lies across the back seat, black, with one rib bent. You leave it for whoever comes asking.', 'Only an umbrella. It rattles with nothing, and belongs to nobody.') : 'There is no umbrella in here..')),
  // The answers to these are under the bonnet, and nowhere else.
  rule('ask why', /^(why|what (makes|causes|could|would|can|might) |what (does|do) .*\b(mean|cause)|how come|what if|do you (know|think)|what do you think)\b/, (line, { bench }) => (line.has(/\b(cost|charge|say|need|see)\b/) ? null
    : bench.say('why', 'Good question. The engine knows, and Sabri Usta, and neither of them says it.', 'You say it aloud. The only answer is the kettle. (Look, listen, or try something: pull a lead, swap two, let it get warm.)', "Nobody in here tells you that. What you can take off, you can look at.")), true),
  rule('read the card on the wall', /^(read|look at|check|study|see)\b.*\bcard\b/, (line) => (line.has(/\b(gap|joint|under|behind)\b/) ? null : CARD), true),
  rule('ask at the tea house', /\b(tea ?house|(what|do) .*(people|they|town|street|neighbou?rs) (say|think|talk))\b/, (line, { bench }) => (line.has(/^ ?(what|ask|go|listen|do|hear|walk|sit)\b/) ? bench.say('tea house', 'You would have to sit there, and then nobody would say it. What concerns you comes to the gate by itself.', 'They say it when you are not there. Now and then one of them looks in.') : null), true),
  rule('say goodbye', /^(say )?(good ?bye|bye|farewell|see you)\b/, (_, { bench, visits }) => (visits.here ? `${bench.person(bench.job!.who)} looks at the key in your hand. (Give it back first: start it together, and say what you have done. Or: send them home.)` : 'You say it to the street.'), true),
  rule('spin the wheel', /^(spin|rotate|turn|twirl)\b.*\bwheel\b(?!.*\b(nuts?|steering)\b)/, (line, shop) => {
    line.take(/^ ?(spin|rotate|turn|twirl)( round| over)?\b/);
    line.take(/\b(by hand|and listen.*|round)\b/);
    const slots = parts(line, shop);
    clear(line);
    return each(shop, slots, (slot) => shop.trying.wheel(slot));
  }),
];
