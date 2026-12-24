/**
 * From what somebody types to what is done. A list of verbs, looked through from the top; the first
 * that makes sense of a line does it. A rule that finds it isn't meant gives back null before it has
 * touched anything. Another way of testing is one more line here, and one in `tests.ts` if it needs hands.
 */
import type { SlotId } from '../../src/sim/index.ts';
import type { Bench } from './bench.ts';
import { BODY, FOUND } from './body.ts';
import { CHECK } from './check.ts';
import { CARD, helpOn } from './help.ts';
import { clear, copy, each, bolts, haggling, IT, nobolts, parts, rule, spotIn, spotsIn, them, Unclear, what } from './reading.ts';
import type { Rule, Shopful } from './reading.ts';
import { Line, plain } from './line.ts';
import { ASIDE, SUNDRY } from './sundry.ts';
import { PEOPLE } from './talk.ts';
import { cap, list, together } from './vary.ts';
import { WEEK } from './week.ts';
import { STUFFING, WORK } from './work.ts';

/** What is in the way, and what is in the way of that. */
function before(bench: Bench, slot: SlotId, seen: Set<SlotId> = new Set()): string[] {
  if (seen.has(slot)) return [];
  seen.add(slot);
  const them = [...new Set([...bench.slot(slot).behind.filter((one) => bench.on(one)), ...bench.covers(slot)])];
  return them.length === 0 ? [] : [`In front of ${bench.the(slot)}: ${list(them.map((one) => bench.the(one)))}.`, ...them.flatMap((one) => before(bench, one, seen))];
}

const ANY: readonly Rule[] = [
  rule('what is in the way', /\b(in (the )?way|blocking|(holds?|holding) (it|\w+( \w+)?)( on| in| back)?$)|^how (do|can) i (get|reach|remove|take|undo)\b/, (line, shop) => {
    if (!line.has(/^ ?(what|whats|which|how|is)\b/)) return null;
    line.take(/^ ?(what|whats|which|how (do|can) i|is)\b.*?(in way|blocking|holds?|holding|get|reach|remove|take|undo)\b/);
    const [slot] = [...shop.bench.names.all(line, shop.bench.book.it), shop.bench.book.wanted ?? null, ...shop.bench.book.it];
    if (slot == null) throw new Unclear('In the way of what? (what is in the way of the starter)');
    const bolts = shop.bench.bolts(slot);
    const all = before(shop.bench, slot);
    return [all.length === 0 ? `Nothing is in the way of ${shop.bench.the(slot)}.` : all.join(' '), bolts.length === 0 ? '' : `${cap(shop.bench.the(slot))} is held by ${list(shop.bench.boltList(bolts))}.`].filter((one) => one !== '').join(' ');
  }),
  rule('help', /^(help|commands?|instructions?|options|verbs|what can i do|how do i\b(?! (know|tell|see)).*|how does this work|what do i do)( |$)/, (line, shop) => {
    line.take(/^ ?(help( with| on| me)?|commands?|instructions?|hint|options|verbs|what .*|how .*)/);
    return helpOn(line.rest, shop.week?.hint() ?? shop.visits.hint(), shop.week !== null);
  }, true),
  rule('what now', /^(what now|what next|what should i do( now| next)?|hint|now what)$/, (_, { visits, week }) => week?.hint() ?? visits.hint(), true),
  rule('read the card on the wall', /\b((workshop )?(card|manual|handbook|book)( on wall)?|specifications?|specs)$/, (line) => (line.has(/\b(read|look|check|consult|open|see|study|card on wall|specifications?|specs|manual)\b/) && !line.has(/\b(put|stuff|wedge|fold)\b/) ? CARD : null), true),
  rule('read the card on the wall', /^(how (tight|far|wide|big|much play|much slack) should|what (should|is) .*\b(gap|clearance|tension)\b.*\b(be|have)\b|what (gap|clearance|tension)\b)/, () => CARD, true),
  rule('what time is it', /^(what time|time|clock|look at clock|check time)/, (_, { bench }) => {
    const { minute, day } = bench.game.state.clock;
    return `The clock over the bench says ${Math.floor(minute / 60)}:${String(Math.floor(minute % 60)).padStart(2, '0')}. ${bench.book.week === null ? `It is day ${day}` : `The calendar beside it: ${bench.date(day)}`}.`;
  }, true),
  rule('count the money', /^(how much|what) (have|did|do) (i|we) (earn|earned|make|made|take|taken)\b.*|^(count|look|check|open|how much|what|whats|is|how).*\b(money|in tin|tin box|cash|till|purse|tin)( do i have| have i| is there| i have| left)?$|^money$|^(count|look at|look into|open|check) (money|tin|cash|till|purse)\b/, (_, { bench }) => {
    const { money } = bench.game.state;
    return money === 0 ? 'The tin is empty.' : money > 0 ? `${money} lira in the tin.` : `The tin is empty, and in the parts book stand ${-money} lira, in pencil.`;
  }, true),
  rule('read my notes', /^(read|look at|check|open|show|see)?( me)? ?(notes?|(notebook|diary|notes|log)( .*)?|(\w+ to see )?(seven|7) days.*|what (did|do) (he|she|they|customer|\w+ bey|(?!people|gauges|dials|needles|lamps|instruments)\w+) (say|said|complain).*|what was said|what they said|what (does|do|did) (he|she|they|\w+ (bey|hanim)) want.*|what(s| is| are) (he|she|they|\w+ (bey|hanim)) (worried|unhappy|upset|complaining|on|saying|here).*|whats (wrong|problem|matter|complaint).*|what is (wrong|problem|matter|complaint).*|repeat( that)?|complaint|recap)$|\b(7 days|notebook|diary)\b/, (_, shop) => shop.notes(), true),
  rule('who is here', /^(who( is|s)?( else)? (here|there|this|that|around|customer|it|she|he)|whose car.*|who am i.*|who are you)$/, (_, { visits }) => visits.present(), true),
  rule('where am I', /^where am i|^where i am/, (_, { bench }) => (bench.hasCar ? `You are ${bench.where}.` : 'In your garage, beside an empty pit.'), true),
  rule('stop playing', /^(quit|exit|stop playing|save( game)?|(start|begin) (over|again from (start|beginning))|restart)$/, () => 'You can put it down whenever you like. Everything stays as it is.', true),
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

/** With the nose on it, or with rag and fingers. */
const CLOSER: readonly Rule[] = [
  // Whoever has just taken a lid off doesn't mean the seats.
  rule('look inside', /^(look|check|see|peer|shine( lamp)?)( what is)? (inside|in|into it|in it|under it|underneath|behind it|in there|under there|below)$/, (_, shop) => {
    const { bench } = shop;
    const lid = bench.book.it.find((slot) => !bench.on(slot));
    if (lid === undefined) return null;
    if (lid === bench.spec.cooling.cap) return shop.trying.water();
    const below = Object.keys(bench.spec.slots).filter((slot) => bench.on(slot) && [...bench.slot(slot).under, ...bench.slot(slot).behind].includes(lid) && bench.covers(slot).length === 0);
    return below.length === 0 ? null : shop.trying.lookAll(below);
  }),
  rule('compare plug 4 with plug 1', /^(compare|hold (it|them) (beside|next to|against))\b/, (line, shop) => {
    const it = them(shop);
    line.take(/^ ?(compare|hold (it|them) (beside|next to|against))\b/);
    const both = [...new Set([...(line.has(/\b(it|them)\b/) || !line.has(/\b(with|to|and)\b/) ? it : []), ...shop.bench.names.all(line)])];
    clear(line);
    if (both.length < 2) throw new Unclear('With which? (compare plug 4 with plug 1)');
    return shop.trying.lookAll(both);
  }),
  rule('look closely at the top hose', /^(((look|examine|inspect|check|see|study) )?(at |over )?(very )?(closer|closely|close up|again|carefully|properly)|lean in|go closer|nose|bend|flex|(wipe|rub|clean|turn|hold|scrape) .*\b(and|then) (look|see|check|inspect)|turn over|scratch|run (nail|fingernail|finger|thumb)|hold .*\b(to|against|up to|under) (lamp|light))\b/, (line, shop) => {
    // "Wipe everything and look" is waiting for what gets wet first.
    if (line.has(/\b(everything|all|engine|watch|run)\b/)) return null;
    const handled = line.has(/\b(bend|flex|wipe|rub|clean|turn|scrape|scratch|nail|fingernail|finger|thumb|against|hold)\b/);
    line.take(/^ ?((look|examine|inspect|check|see|study) )?(at |over )?(very )?(closer|closely|close up|again|carefully|properly|lean in|go closer|nose|bend|flex|wipe|rub|clean|turn|hold|scrape|scratch|run)( over| in)?\b/);
    line.take(/\b(and|then) (look|see|check|inspect).*$/);
    while (line.take(/\b(nail|fingernail|finger|thumb|lamp ?light|lamp|light|against|clean|dry|backwards?|over|up|look|double)\b/) !== null);
    if (line.has(/\b(front|left side|right side|back|rear|under|inside)\b/) && shop.bench.names.all(copy(line)).length === 0) return null;
    const slots = parts(line, shop);
    return slots.length === 0 ? null : shop.trying.lookAll(slots, handled ? 2 : 1);
  }),
];

const TESTS: readonly Rule[] = [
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
  rule('spray mist on the leads in the dark', /^((turn|switch|put) (.*lights? (off|out)|(off|out) .*lights?).*\b(mist|spray|splash|water)\b|(spray|mist|squirt|splash|wet|water|moisten|sprinkle|put water|pour water|drip water).*\b(leads?|plugs?|wires?|distributor|ignition|cables?|dark|engine)\b|mist|(spray|use|make) (fine )?(mist|water)( of water)?$|lights? (off|out) and (spray|mist)|look for sparks|check for sparks|look at (leads|engine|it) in dark|(turn|switch|put) (off|out) (shop |workshop )lights?|(turn|switch|put) (shop |workshop )lights? (off|out)|(shop|workshop) lights? (off|out)|look at .*in dark|watch .*in dark)/, (_, { trying }) => trying.mist()),
  rule('put a glass of tea on the engine', /\b(tea|glass)\b/, (_, { trying }) => trying.tea()),
  rule('run it without the belt', /\b(without( the)? belt|belt ?(off )?(test|(off )?and (then )?(run|start|listen).*)|(run|start) .*belt off|with belt off)\b/, (_, { trying }) => trying.beltOff()),
  rule('swap plugs 2 and 3', /^(swap|exchange|switch|change)\b.*\b(plugs?|leads?|wires?|cables?)\b/, (line, { bench, hands }) => {
    if (line.has(/\b(new|copy|used|original|cheap|spare|second hand|not original)\b/)) return null;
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
  rule('go through the valve gaps with the feeler gauge', /\bfeeler|^(check|measure|test|inspect|look at|try) .*\b(valve|tappet|rocker)?s? ?(gaps?|clearances?|play in valves)\b|^(check|measure|test|try|go through|do) (all |8 )*(valves|tappets|rockers)$/, (line, { bench, trying }) => {
    const slot = bench.names.all(line)[0];
    if (slot !== undefined && bench.slot(slot).kind !== 'tappet') return null;
    return trying.feeler();
  }),
  rule('put the Scribbler on the rocker cover', /\b(scribbler|needle|strip|oscilloscope|recorder)\b|^draw\b/, (line, shop) => {
    // The needle on the dashboard is another one.
    if (line.has(/\b(look|watch|read|see|check|what|where|is|mind|eye on)\b/) && !line.has(/\bscribbler\b/)) return null;
    line.take(/\b(noises?|sounds?|picture)( (it|engine|car) makes)?\b/);
    line.take(/^ ?(put|use|hold|place|set|try|draw|take|run|attach|press|touch|get|make)\b/);
    line.take(/\b(scribblers?( needle)?|needles?|strip|oscilloscope|recorder)\b/);
    line.take(/\b(draw|strip|paper)\b/);
    line.purpose();
    const at = shop.bench.names.node(line, shop.bench.book.it);
    clear(line);
    if (at === null) throw new Unclear('The needle has to touch some piece of metal. Which? (put the Scribbler on the rocker cover)');
    return shop.trying.strip(at);
  }),
  rule('rod on the alternator', /^(hold|put|set|press) (screwdriver|ear) (to|on|against)\b|\b(rod|stick|stethoscope|listening (rod|stick))\b|^((put|hold|press|lay) )?(listen|hear|ear)\b.*\b(to|on|at|against|through)\b|\bscrewdriver\b.*\bear\b/, (line, shop) => {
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
  // Whoever wants to know goes round with their ears open.
  rule('where does the noise come from', /^(what|whats|where|wheres|find|locate|which part)\b.*\b(rattl|squeak|squeal|nois|knock|tick|hiss|whin|growl|sound|clunk|hum|rumbl)\w*\b/, (line, { bench, trying }) => {
    if (line.has(/\b(say|said|mean|kind|like|cost|causes?|makes? it)\b/) || bench.names.all(copy(line)).length > 0) return null;
    return bench.running ? trying.around() : bench.say('no noise', 'With the engine off, nothing makes a noise by itself. (start it and listen, drive it, or shake something)', 'It is quiet. (start it and listen, or: is anything loose?)');
  }),
  rule('listen at the front', /^(listen|hear|ear|sounds?|noises?|how does (it|engine|car) sound|what (do i|can i|does it) (hear|sound)( like)?|is there noise|is there any noise)\b/, (line, { bench, trying }) => {
    line.take(/^ ?(listen|hear|ear|sounds?|noises?|how does|what do i hear|what can i hear|what does it sound like|is there noise|is there any noise)\b/);
    line.purpose();
    const round = line.take(/\b(everywhere|all (a)?round( car| engine)?|(a)?round car|(from )?all sides|every side)\b/) !== null;
    const [spot = null, ...more] = round ? [] : spotsIn(line);
    while (line.take(/\b(sound|noises?|engine|car|hear|carefully|closely|side)\b/) !== null);
    clear(line);
    if (round && bench.running) return trying.around();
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
    // Whoever waits for something to happen waits for an hour.
    const n = line.number() ?? (line.has(/\b(boil\w*|steam\w*|happens|stops|dies|leaks?|breaks?|gives up)\b/) ? 60 : null);
    const look = line.has(/\b(needles?|gauges?|temperature|lamps?|dials?|dashboard)\b/);
    const started = hands.start();
    if (!bench.running) return started;
    const told = together(started, n === null ? trying.warm() : trying.wait(n));
    return look && bench.running ? together(told, trying.dash()) : told;
  }),
  rule('wait 10 minutes', /^(wait|sit down|rest|pause|have (break|smoke|cigarette)|let (it|engine|car) (cool|stand|rest|sit|be)|cool|do nothing|pass time)\b/, (line, { hands, trying }) => {
    const cool = line.has(/\bcool|rest|stand\b/);
    const hours = line.take(/\b(\d+(?:\.\d+)?|half)? ?hours?\b/);
    const n = hours !== null ? 60 * (hours[1] === 'half' ? 0.5 : Number(hours[1] ?? 1)) : line.number() ?? (cool ? 45 : 10);
    return together(cool ? hands.stop() : '', trying.wait(Math.min(600, n)));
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
  // A cable has no play worth speaking of. Whoever pulls at it looks along it.
  rule('pull the choke and look at it', /^(pull|push|work|move|operate|try|test|check|is|are|does|do|has|see|let go|wiggle)\b.*\b(cables?|choke|throttle)\b/, (line, shop) => {
    // "Pull the choke out" is what one does with a choke. The cable stays where it is.
    if (line.has(/\b(off|back|on|coil|hot|warm|wet|dry|brake|battery|earth|clutch)\b/) || (line.has(/\bout\b/) && !line.has(/\bchoke\b(?! cable)/))) return null;
    const slots = shop.bench.names.all(copy(line)).filter((slot) => shop.bench.slot(slot).kind === 'cable');
    return slots.length === 0 ? null : together(shop.bench.say('cable', 'You pull it out, let go, and follow it with the lamp.', 'Out, and let go, and out again, with an eye on the far end.'), shop.trying.lookAll(slots, 1));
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
    // "For hot gas" is one thing in two words.
    if (what_ === 'heat') while (line.take(/\b(hot|gas(es)?|fumes|air|puffs?|draught|breath|small|little)\b/) !== null);
    line.take(/^ ?(feel|touch|hand|hold|put|lay|palm|run|stroke|grab|fingers|is|are)\b/);
    line.take(/\b(whether|if|how|for)\b/);
    const slots = parts(line, shop);
    if (slots.length === 0) throw new Unclear(what_ === 'heat' ? 'Feel for it where? (put your hand to the exhaust manifold)' : 'Feel what? (feel the radiator)');
    return each(shop, slots, (slot) => shop.trying.feel(slot, what_));
  }),
];

const LOOK: readonly Rule[] = [
  rule('look for leaks', /^(look|check|search|see|watch|is|any|where|find)\b.*\b(leak(s|ing)?|steam(s|ing)?|drip(s|ping)?|seep(s|ing)?|puddles?|wet( spots?| patch(es)?)?|stains?|losing water)\b/, (line, { bench, trying }) => (bench.names.all(copy(line)).some((slot) => slot !== 'block') ? null : trying.search(SEEPS.filter((slot) => bench.spec.slots[slot] !== undefined)))),
  rule('look at the floor under the car', /\b(floor|ground|puddles?|concrete|under(neath)? car for (drips|puddles))\b/, (line, { bench, hands, trying }) => {
    if (line.has(/\b(mats?|wipe|lie|sweep|clean|throw|put|lay)\b/)) return null;
    const way = trying.squat();
    const { stains } = bench.test<'stand'>({ kind: 'stand', from: 'under' });
    const wet = stains.filter(({ of }) => of === 'water' || of === 'oil');
    return together(way, wet.length === 0 ? bench.say('dry floor', 'Under the car there is only the old concrete, with the stains of thirty years.', 'Old stains on the floor, all of them dry.') : `On the concrete there are drops. Above them, ${hands.senses.lamp.stains(wet)}.`);
  }),
  rule('look at the nuts of the manifold', /^(look|examine|inspect|see|check|study)\b.*\b(nuts?|bolts?|screws?|clips?|studs?)\b/, (line, shop) => {
    line.take(/^ ?(look|examine|inspect|see|check|study)( at| over| closely)*\b/);
    line.take(/\b(with|using)? ?(lamp|torch)\b/);
    line.purpose();
    const found = bolts(line, shop);
    if (found === null) return null;
    return found.length === 0 ? nobolts(shop) : shop.hands.eye(found);
  }),
  // A mark they have been told of: nobody says what it is, but one can look closer.
  rule('look at that spot', /^(what|whats|what sort|look|inspect|examine|check|touch|feel|wipe|see)\b.*\b(spot|ring|mark|scratch(es)?|dent|patch|shadow|bloom|groove|stripe|blob|lines?|film|crust)$/, (line, { bench, trying }) =>
    (bench.names.all(copy(line)).length > 0 ? null : look(marked(line, bench), trying)
      ?? (/^look (at )?(spot|mark|scratch|dent|shadow)$/.test(line.text) ? bench.say('no mark', 'You have seen none so far. (look round the engine)', 'Which? None has met your eye yet. (look at a part, or round the engine)') : null))),
  rule('look at the smoke from the exhaust', /\b(smoke|fumes|vapou?r)\b/, (line, { bench, trying }) => (line.has(/\b(cigarette|pipe)\b/) ? null : together(bench.running ? '' : "The engine isn't running. Nothing comes out of anything.", trying.stand('rear')))),
  rule('nod', /^(say )?(hello|hi|good (morning|day|evening)|thanks?( you)?|nod|bye|goodbye|merhaba|chat|small talk|talk)\b/, (_, { bench, visits }) => visits.nod() ?? (visits.here ? `You nod. ${bench.person(bench.job!.who)} nods.` : null)),
  rule('look at the needles', /^is (it|engine|car) (hot|warm|cold)( yet| enough| now)?$|\b(dash(board)?|dials?|gauges?|needles?|warning lamps?|charge lamp|oil lamp|temperature( gauge)?|instruments?)\b/, (line, { trying }) => (line.has(/^ ?(look|check|read|watch|see|what|is|how|dash|dials?|gauges?|needles?|temperature|instruments?)\b/) ? trying.dash() : null)),
  rule('check the oil', /^(does|has|check|look|dip|pull|measure|read|test|how|is|wipe|take|see)\b.*\b(oil( level)?|dipstick)\b(?! (filter|cap|pump|filler|leak))|^(oil|dipstick)$/, (_, { trying }) => trying.oil()),
  rule('check the water', /^(does|has|check|look|measure|test|how|is|see|open)\b.*\b(water|coolant)( level)?\b(?! (pump|hose|leak))|^(water|coolant)( level)?$|^look (in|into|inside|down) (radiator|filler|neck)|^check radiator( water| level)$|^(look|check|watch|see|is|are|any)\b.*\bbubbl/, (_, { trying }) => trying.water()),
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
  rule('what are the parts called', /^((what|which) (are |do )?(parts?|things?|all this)\b.*|name (the )?parts|(what|how) (is|are) .*\bcalled|list( (the |all )?parts)?|parts|names?( of parts)?)$/, (line, { bench, trying }) => {
    const spot = spotIn(line);
    return trying.names(spot === null || (spot === 'front' && !line.text.includes('front')) ? bench.book.spot : spot);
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
      if (line.has(IT) && near.length > 0 && !line.has(/\b(front|left|right|back|rear|under|inside|engine|car)\b/)) return trying.lookAll(near);
      const spot = spotIn(line);
      while (line.take(/\b(side|car|engine|bay|round|around|here|at|bonnet|hood|motor|about|everything|parts?|it)\b/) !== null);
      clear(line);
      const engine = /\b(engine|motor)\b/.test(line.text) && !['front', 'left', 'right'].includes(bench.book.spot);
      return trying.side(spot === null || (spot === 'front' && !engine && !/front|bonnet|hood|nose|engine (bay|compartment)/.test(line.text)) ? bench.book.spot : spot);
    }
    if (/^ ?(is|are|does)$/.test(verb)) line.take(/\b(worn|cracked|dirty|ok|okay|broken|damaged|clean|shiny|loose|torn|split|burnt|sooty|rusty|good|bad|fine|still|look|there|missing)\b/);
    line.take(/\bfrom (below|pit|under(neath)?( car)?|above|front|left|right|back|side|close|near|here)\b/);
    line.take(/\b(lamplight|condition|state|surface|edge|edges|closely|crack|of)\b/);
    return trying.lookAll(parts(line, shop));
  }),
];

const look = (slots: readonly SlotId[], trying: Shopful['trying']): string | null => (slots.length === 0 ? null : trying.lookAll([...slots]));

/** The part that was said to have such a mark, just now, or else the one it was all about. */
function marked(line: Line, bench: Shopful['bench']): readonly SlotId[] {
  const word = line.text.split(' ').at(-1)!.replace(/(?<=\w{4})s$/, '');
  const told = bench.book.lines.slice(-4).toReversed().flatMap(([, came]) => came.split(/[;.\n]/)).find((one) => one.includes(word));
  if (told === undefined) return [];
  const said = told.match(/\bon (the [a-z 0-9]+|plug lead \d|spark plug \d),/)?.[1];
  const slots = said === undefined ? [] : bench.names.all(new Line(plain(said)));
  return slots.length === 1 ? slots : bench.book.it.slice(0, 3);
}

/** What holds water or oil, and shows it when it doesn't. */
const SEEPS = ['radiator', 'rad_cap', 'hose_top', 'hose_bottom', 'hose_heater', 'thermostat_housing', 'water_pump', 'rocker_cover', 'oil_filter', 'sump', 'fuel_pump', 'fuel_hose'];

/** One hand is in theirs, and whoever turns to the car now has let go. */
const twoHands = (one: Rule): Rule => ({
  ...one,
  do: (line, shop) => (haggling(shop) ? shop.visits.held() : one.do(line, shop)),
});

export const RULES: readonly Rule[] = [...WEEK, ...ANY, ...FOUND, ...ASIDE, ...PEOPLE, ...STUFFING.map(twoHands), ...SUNDRY, ...CHECK.map(twoHands), ...BODY.map(twoHands), ...CLOSER.map(twoHands), ...TESTS.map(twoHands), ...WORK.map(twoHands), ...LOOK.map(twoHands)];
