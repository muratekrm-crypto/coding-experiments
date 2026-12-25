/**
 * The car as a thing with doors, lids and corners: what opens, what lies about in it, and what it does
 * when one leans on it or takes it out on the road.
 */
import type { PlaceId, RegionId, SlotId, ThingId } from '../../src/sim/index.ts';
import type { Bench } from './bench.ts';
import type { Line } from './line.ts';
import { clear, copy, each, parts, rule } from './reading.ts';
import type { Rule, Shopful } from './reading.ts';
import { cap, together } from './vary.ts';

// -- What opens -----------------------------------------------------------------------------------

type Lid = 'bonnet' | 'boot' | 'glovebox' | 'flap' | 'door' | 'window';
const LIDS: readonly (readonly [RegExp, Lid])[] = [
  [/\b(bonnet|hood|engine cover)\b/, 'bonnet'], [/\b(boot( lid)?|trunk|tailgate|luggage( space| compartment)?)\b/, 'boot'], [/\b(glove ?(box|compartment))\b/, 'glovebox'],
  [/\b((petrol|fuel|tank|filler|gas) (flap|lid|door)|flap)\b/, 'flap'], [/\b((front |rear |back |left |right |drivers |passenger |car )*doors?)\b/, 'door'], [/\bwindows?\b/, 'window'],
];

/** What people keep there. It has never mended a car. */
const KEPT = ['Papers, a comb, a map of somewhere else.', 'Two pencils, a lighter, a parking ticket from another town.', 'Papers, and half a packet of sesame biscuits.', 'A torch without a battery, and a photograph of a goat.'];

function lid(line: Line, shop: Shopful, open: boolean): string | null {
  const { bench, trying } = shop;
  const found = LIDS.find(([words]) => line.has(words))?.[1];
  if (found === undefined) return null;
  const key = `${bench.carId} ${found}`;
  const isOpen = found === 'bonnet' ? !bench.book.open.includes(key) : bench.book.open.includes(key);
  const flip = (): void => {
    if (bench.book.open.includes(key)) bench.book.open.splice(bench.book.open.indexOf(key), 1);
    else bench.book.open.push(key);
  };
  if (open === isOpen) {
    if (found === 'boot' && open) return trying.look('spare');
    return open ? `It is open.` : `It is shut.`;
  }
  flip();
  if (found === 'bonnet') return open ? 'You lift the bonnet and prop it up.' : 'You let the bonnet down, and it clicks. (For anything on the engine you lift it again.)';
  if (!open) return bench.say('shut', 'It falls shut.', 'Shut, at the second try.', 'It closes with a clack.');
  const way = bench.go([found === 'boot' || found === 'flap' ? 'rear' : 'cabin']);
  switch (found) {
    case 'boot': return together(way, shop.hands.senses.tell(bench.test<'boot'>({ kind: 'boot' })), rememberThings(bench, 'boot'));
    case 'glovebox': return together(way, `You press the button, and it drops onto your knees. ${KEPT[Math.floor(bench.chance(`glovebox ${bench.carId}`) * KEPT.length)]}`);
    case 'flap': return together(way, 'Under the flap is the cap of the tank. It smells of petrol, as it should.');
    case 'door': return together(way, bench.say('door', 'The door opens with a groan.', 'The door comes open, and the lamp inside goes on.'));
    case 'window': return together(way, 'You wind it down. It takes eleven turns.');
  }
}

// -- What lies about ------------------------------------------------------------------------------

const THINGS: readonly (readonly [RegExp, ThingId])[] = [
  [/\b(glass bottle|bottle)\b/, 'bottle'], [/\b(melon|watermelon)\b/, 'melon'], [/\b((glass )?marble)\b/, 'marble'], [/\b(tins|cans|tin cans|strings?)\b/, 'tins'], [/\b(tin of paint|paint tin|paint|tin can|tin|can)\b/, 'tin_can'],
  [/\b(spanner|wrench)\b/, 'spanner'], [/\b(screwdriver)\b/, 'screwdriver'], [/\b(loose bolt|bolt)\b/, 'bolt'], [/\b(rag|cloth)\b/, 'rag'],
];
/** Whichever is named first. */
const thingIn = (line: Line): ThingId | null => THINGS.filter(([words]) => line.has(words)).sort(([a], [b]) => line.at(a) - line.at(b))[0]?.[1] ?? null;

/** So that "take it out" is about what one has just seen. */
function rememberThings(bench: Bench, where: RegionId): '' {
  if (bench.car.strangers.some((one) => one.where === where)) bench.book.it = [];
  return '';
}

const PUT: readonly (readonly [RegExp, RegionId])[] = [
  [/\b(boot|trunk|spare wheel)\b/, 'boot'], [/\b(seats?|bench|glove ?box|cabin|inside|mats?|car)\b/, 'cabin'], [/\b(bulkhead|firewall)\b/, 'bulkhead'], [/\b(battery)\b/, 'battery'], [/\b(engine|block)\b/, 'left'],
];

const unseen = (line: Line, what: ThingId, bench: Bench): string | null => (what === 'rag' || !line.has(/\b(out|from)\b/) || line.has(/\b(nut|bolt|screw|washer)s?\b/) ? null
  : `You haven't seen ${bench.game.content.things[what]!.name} lying anywhere in here. (look in the boot, look under the seats, look round the engine)`);

function take(line: Line, { bench, visits }: Shopful): string | null {
  const { strangers } = bench.car;
  const what = thingIn(line);
  const it = line.has(/\b(it|thing|that|one)\b|^ ?(take|get|pull|fish|bring|pick|remove) (it )?(out|up|away|off)$/) && bench.book.it.length === 0;
  if (what === null && !it) return null;
  const known = bench.book.seen ?? null;
  const one = what === null ? strangers.find((there) => there.what === known) : strangers.find((there) => there.what === what);
  if (one === undefined) return what === null ? null : unseen(line, what, bench);
  // Nobody takes out what they haven't found.
  if (what !== null && known !== what) return unseen(line, what, bench);
  const way = bench.go([one.where === 'cabin' ? 'cabin' : one.where === 'boot' || one.where === 'tail' ? 'rear' : 'front']);
  bench.act({ type: 'tool.take', what: one.what, where: one.where });
  bench.book.hand.push({ what: one.what, whose: one.whose, car: bench.carId });
  const name = bench.game.content.things[one.what]!.name.replace(/^an? /, 'the ');
  if (one.where === 'tail') return together(way, 'Somebody has made good knots. You cut the strings, one after the other, and have your hands full.', visits.here ? '(ask whose they are, or give them back)' : '');
  return together(way, bench.say('taken out', `You take ${name} out.`, `You reach in, and there is ${name} in your hand.`), visits.here ? `(ask whose it is, or give it back)` : '');
}

function lay(line: Line, { bench }: Shopful): string | null {
  const what = thingIn(line);
  if (what === null || (what === 'rag' && !line.has(/\b(under|round|boot|seat|between|on)\b/))) return null;
  const held = bench.book.hand.findIndex((one) => one.what === what);
  if (held < 0 && !['rag', 'spanner', 'screwdriver', 'bolt'].includes(what)) return null;
  // "Under the melon" is where the melon is.
  const under = bench.car.strangers.find((one) => one.what !== what && THINGS.some(([words, id]) => id === one.what && line.has(words)));
  const where = under?.where ?? PUT.find(([words]) => line.has(words))?.[1];
  if (where === undefined) return line.has(/\b(under|on|at|round)\b/) && THINGS.some(([words, id]) => id !== what && line.has(words)) ? 'You haven\'t seen such a thing lying anywhere in here. (look in the boot, look under the seats, look round the engine)' : null;
  if (held >= 0) bench.book.hand.splice(held, 1);
  bench.act({ type: 'tool.lay', what, where });
  const name = bench.game.content.things[what]!.name;
  return under !== undefined ? `${cap(name)} goes under it. Now it lies as if on a pillow.` : `You put ${name.replace(/^an? /, held >= 0 ? 'the ' : 'a ')} ${bench.spec.regions[where]!.where.replace(/^down /, '')}.`;
}

function giveBack({ bench, visits }: Shopful, asking: boolean): string | null {
  const held = bench.book.hand.at(-1);
  if (held === undefined) return null;
  const name = bench.game.content.things[held.what]!.name.replace(/^an? /, 'the ');
  if (!visits.here) return `You turn ${name} over in your hand. There is nobody here to ask.`;
  if (asking) return `You hold up ${name}.\n${visits.whose(held.what)}`;
  const who = bench.job!.who;
  // Theirs, or from somebody of theirs whom nobody in this street has heard of.
  const theirs = held.whose === who || (held.whose !== null && held.whose !== 'you' && bench.game.state.people[held.whose] === undefined);
  const it = bench.game.content.things[held.what]!.trails === undefined ? 'it' : 'them';
  bench.book.hand.pop();
  return theirs ? `You put ${name} into their hands. ${bench.say('given back', `${bench.person(who)} holds ${it} like a lost child.`, `${bench.person(who)} looks at ${it} for a while, and puts ${it} on the front seat.`)}` : `${bench.person(who)} doesn't want ${name}, and lays ${it} on your bench.`;
}

const NO_TINS = 'Nothing on a string hangs on anything here. (walk round the car, if there is one)';

/** What still hangs on the car can be pointed at. */
function pointAt(line: Line, { bench, visits }: Shopful): string | null {
  const what = thingIn(line) ?? bench.book.seen ?? null;
  if (what === null || bench.book.seen !== what || !bench.car.strangers.some((one) => one.what === what)) return null;
  return visits.here ? `You point at ${bench.game.content.things[what]!.name}.\n${visits.whose(what)}` : 'There is nobody here to ask.';
}

// -- Leaning on it --------------------------------------------------------------------------------

/** What answers when the whole car is made to nod. */
function rock({ bench }: Shopful): string {
  const told: string[] = [];
  const { gives, knocks } = bench.test<'shake'>({ kind: 'shake', slot: bench.spec.exhaust.hangers[0]!.slot });
  if (gives > 15) told.push(`Underneath, something long swings after it${knocks > 0.3 ? ', and knocks against the floor' : ''}.`);
  const rolls = bench.car.strangers.filter(({ what }) => ['bottle', 'melon', 'marble', 'tin_can'].includes(what));
  if (rolls.length > 0) told.push(`${rolls[0]!.where === 'boot' ? 'At the back' : 'Inside'}, something rolls to one side, and back again.`);
  if (bench.car.strangers.some(({ what }) => ['spanner', 'screwdriver', 'bolt'].includes(what))) told.push('Somewhere iron slides over tin.');
  const tins = bench.spec.tins.filter(({ slot }) => bench.on(slot) && bench.test<'shake'>({ kind: 'shake', slot }).gives > 1.5);
  if (tins.length > 0) told.push(`Something thin rattles ${/rear|_r[lr]$/.test(tins[0]!.slot) ? 'at the back' : 'at the front'}.`);
  const soft = Object.keys(bench.spec.slots).some((slot) => bench.slot(slot).kind === 'damper' && bench.car.parts[slot]!.damage > 0.5);
  return together(
    bench.say('rock', 'You lean on a corner with all your weight, and let go.', 'Both hands on the wing, down, and let go. Then the next corner.'),
    soft ? 'It nods, and nods again, and once more.' : bench.say('settles', 'It comes up, and stays there.', 'Down, up, and still.'), ...told,
  );
}

// -- The road -------------------------------------------------------------------------------------

const PLACES: readonly (readonly [RegExp, PlaceId])[] = [
  [/\b(rail(way|s|road)?|level crossing|tracks|grating|grate|kerb|speed bump|bumps?|bridge|manhole|drain)\b/, 'grating'], [/\b(cobbles?(tones?)?|bad road|rough road)\b/, 'cobbles'],
  [/\b(down ?hill|down hill|descent|downwards)\b/, 'hill_down'], [/\b(up ?hill|hill|slope|upwards|castle)\b/, 'hill_up'],
  [/\b(quince|round ?about|tree|bends?|corners?|curves?|round bend)\b/, 'quince'], [/\b(straight|fast|motorway|main road|full (speed|throttle)|top speed|flat out)\b/, 'straight'],
  [/\b(lights?|brak(e|es|ing)|stop hard|emergency stop)\b/, 'light'], [/\b(street|gate)\b/, 'home'],
];

function drive(line: Line, shop: Shopful): string | null {
  const { bench, trying } = shop;
  if (line.has(/\b(pit|belt|oil|screwdriver|nail)\b/)) return null;
  const on = line.take(/\b(dont stop|whatever happens|no matter what|to end|all same|anyway)\b/) !== null;
  const place = PLACES.find(([words]) => line.has(words))?.[1] ?? null;
  const rails = line.has(/\brail|tracks|crossing\b/);
  const hand = line.take(/\b(with|and|while)\b.*\b(hand|finger|holding|hold)\b(.*)$/);
  let on_: SlotId | undefined;
  if (hand !== null) {
    [on_] = bench.names.all(copyWith(line, hand[3]!));
    if (on_ !== undefined && bench.slot(on_).region !== 'cabin') return `Nobody keeps a hand on ${bench.the(on_)} at forty. But here you can shake it, or press a finger on it while the engine runs.`;
  }
  const car = bench.carId;
  if (on_ !== undefined) bench.send({ type: 'car.finger', car, on: on_ });
  const told = trying.drive(place, on);
  if (on_ !== undefined) bench.send({ type: 'car.finger', car, on: null });
  return together(rails ? 'There are no rails in Demirkuyu. The grating in front of Nurten\'s does the same.' : '', told);
}

const copyWith = (line: Line, text: string): Line => new (line.constructor as new (text: string) => Line)(text);

const TINS = ['shield', 'plate', 'trim', 'panel', 'air_box', 'cover', 'door', 'seat', 'mat', 'bracket'];
const PIPES = ['pipe', 'silencer', 'hanger'];

/** What you have in your hand and isn't a part. Before everything else, because "give it back" is also what one says about the car. */
export const FOUND: readonly Rule[] = [
  rule('wipe my hands', /^(wipe|clean|wash|dry)( off)? (my |your |both |the )*hands?\b/, (_, { visits }) => visits.wipe()),
  rule('untie the tins', /^(untie|cut|unhook|undo)\b.*\b(tins|cans|strings?)\b/, (line, shop) => take(line, shop)
    ?? (shop.bench.car.strangers.some(({ what }) => what === 'tins') ? 'You haven\'t been round to the back yet. (look at the tins)' : NO_TINS)),
  rule('show them the tins', /^(ask|tell|show|point|whose|who|why|what|are|is|do|does|did|have)\b.*\b(tins|cans|strings?)\b/, (line, shop) => giveBack(shop, true) ?? pointAt(line, shop) ?? NO_TINS),
  rule('ask whose it is', /^(ask|whose|is (it|this|that)|does)\b.*\b(whose|yours|his|hers|theirs|belongs?)\b|^whose\b(?! car)|^(show|hold up) (him |her |them )?(it|them|bottle|melon|marble|tin|spanner|screwdriver)\b/, (line, shop) => (line.has(/\bcar\b/) ? null
    : giveBack(shop, true) ?? pointAt(line, shop) ?? (line.has(/\bwhose\b/) ? 'You have nothing in your hand that could be anybody\'s. (take out what lies there first)' : null))),
  rule('give it back', /^(give|hand|return)\b.*\b(it|them|back|over|bottle|melon|marble|tin|paint|spanner|screwdriver)\b/, (line, shop) => (line.has(/\b(money|half|some|\d+|key|car|old|part|together)\b/) ? null : giveBack(shop, false))),
];

export const BODY: readonly Rule[] = [
  rule('go on', /^(go on|keep (it )?(running|going|on)|carry on|let it( run( on)?)?|leave it( running| on)|continue|dont stop|(i )?dont care.*|(let|leave|keep) it (run|on|running) (anyway|all same|longer)|run it anyway|never mind( that| lamp| needle| smoke)?.*|on with it)$/, (line, { bench, trying }) =>
    trying.goOn() ?? (line.has(/\b(run|running|care|mind)\b/) ? trying.leave(line.has(/\b(care|mind|anyway|same)\b/))
      : bench.running ? bench.say('runs on', 'It runs, and nobody stops it.', 'Nobody is holding the key.') : null)),
  rule('open the boot', /^(open|lift|pop|unlock|wind down|raise|pull up)\b/, (line, shop) => lid(line, shop, true)),
  rule('shut the bonnet', /^(shut|close|slam|drop|let down|wind up|lower|put down)\b/, (line, shop) => lid(line, shop, false)),
  rule('look in the boot', /^(look|search|check|see|what|whats|rummage|feel|go through|inspect)\b.*\b(boot|trunk|glove ?(box|compartment)|spare wheel|under (?:\w+ )?(mats?|seats?|bench)|behind (?:\w+ )?(seats?|bench|spare)|between seats)\b/, (line, shop) => {
    const { bench } = shop;
    if (line.has(/\bboot lid\b/)) return null;
    if (line.has(/\b(glove)/)) { bench.book.open = bench.book.open.filter((one) => one !== `${bench.carId} glovebox`); return lid(line, shop, true); }
    if (line.has(/\b(boot|trunk|spare)\b/)) return together(bench.go(['rear']), shop.hands.senses.tell(bench.test<'boot'>({ kind: 'boot' })), rememberThings(bench, 'boot'));
    const slot: SlotId = line.has(/\bmats?\b/) ? 'mat_driver' : line.has(/\b(rear|back|bench)\b/) ? 'seat_rear' : line.has(/\bpassenger/) ? 'seat_passenger' : 'seat_driver';
    const { things } = bench.test<'look'>({ kind: 'look', slot });
    const way = bench.go(['cabin']);
    rememberThings(bench, 'cabin');
    return together(way, bench.say(`under ${slot}`, `You put your head and the lamp under ${bench.the(slot)}.`, `Lamp in one hand, ${bench.the(slot)} in the other.`), things.length > 0 ? things.map((one) => bench.thing(one)).join(' ') : bench.say('under nothing', 'Crumbs, a hairpin, a coin nobody would bend down for.', 'Sand from a beach.', 'Dust, and a button.'));
  }),
  rule('take the bottle out', /^(take|get|pull|fish|bring|pick|remove|grab|lift|throw)\b/, (line, shop) => take(line, shop)),
  rule('put a rag under the bottle', /^(put|lay|push|wedge|leave|drop|hide|throw|place|stuff)\b/, (line, shop) => lay(line, shop)),
  rule('lean on a corner', /^(rock|bounce|lean on|jump on|push down|press down|sit on|shake|push|jump up and down on|nudge)\b.*\b(car|corners?|wings?|bumpers?|body|bodywork|suspension|whole (car|thing)|rear end|front end)\b/, (_, shop) => rock(shop)),
  rule('lie in the pit and look up', /^(lie|get|go|climb|crawl|be|stand|slide)\b.*\b(pit|under(neath)?)\b.*\b(look|see|lamp|light|watch)\b/, (_, { trying }) => trying.side('under')),
  rule('shake the exhaust', /^(shake|rattle|swing|push|pull|tug|wiggle|kick|knock|tap|rock|move)\b/, (line, shop) => {
    if (line.has(/\b(off|out|manifold)\b/)) return null;
    line.take(/^ ?(shake|rattle|swing|push|pull|tug|wiggle|kick|knock|tap|rock|move)( on| at| against)?\b/);
    line.take(/\b(by hand|hard|a bit|back and forth|from side to side|end of)\b/);
    if (line.take(/\bexhaust( pipe)?\b(?! (hanger|mani))/) !== null) { clear(line); shop.bench.book.it = ['silencer']; return shop.trying.shake('silencer'); }
    const slots = shop.bench.names.all(copy(line));
    return slots.length > 0 && slots.every((slot) => [...TINS, ...PIPES].includes(shop.bench.slot(slot).kind)) ? each(shop, parts(line, shop), (slot) => shop.trying.shake(slot)) : null;
  }),
  rule('press a finger on the heat shield while it runs', /^(press|hold|put|lay|push|keep|rest|touch|with|pinch|squeeze)\b.*\b(finger|thumb|hand|palm|while|running)\b|^(hold|press) /, (line, shop) => {
    line.take(/^ ?(press|hold|put|lay|push|keep|rest|touch|with|pinch|squeeze)\b/);
    line.take(/\b(finger|thumb|hand|palm)( (flat|firmly|lightly|down|on|against|to|at|over))*\b/);
    line.take(/\b(while|with|and) .*(runs?|running|rev\w*|listen\w*).*$/);
    const slots = shop.bench.names.all(copy(line));
    if (slots.length === 0 || !slots.every((slot) => TINS.includes(shop.bench.slot(slot).kind))) return null;
    return each(shop, parts(line, shop), (slot) => shop.trying.finger(slot));
  }),
  rule('soapy water on the manifold', /\b(soapy?|water|spray|splash|squirt|mist|bubbles?|brush|sprinkle|drip|pour|wet)\b.*\b(manifold|gasket|intake|inlet|vac\w*|carb\w*|joint|seam|pipe)\b/, (line, shop) => {
    if (!line.has(/^ ?(put|use|spray|splash|squirt|brush|sprinkle|drip|pour|wet|try|soapy?|bubbles?|test|check|mist|water|let|dab|spread|rub|wipe|smear) ?/) || line.has(/\b(belt|feel|look|chewing|into?|fill|pump|hose|dry|clean|stuff|gap)\b/)) return null;
    // Soap by itself is something one leaves there. With water it is a way of looking.
    if (line.has(/\bsoap\b/) && !line.has(/\b(water|soapy|bubbles?|test)\b/)) return null;
    line.take(/^ ?(put|use|spray|splash|squirt|brush|sprinkle|drip|pour|wet|try|test|check|mist|let|dab|spread|rub|wipe|smear)\b/);
    while (line.take(/\b(soapy?|water|bubbles?|bottle|spray|mist|test|some|bit|drops?|run|running|while|runs|with|hot|joints?|seams?)\b/) !== null);
    return each(shop, parts(line, shop), (slot) => shop.trying.soap(slot));
  }),
  rule('pinch the vacuum pipe', /^(pinch|squeeze|nip|clamp|press|kink|bend|close|hold)\b.*\b(vac\w*|pipe|fuel (hose|line)|petrol (hose|pipe|line))\b/, (line, shop) => {
    if (line.has(/\b(exhaust|off)\b/) || line.has(/^ ?bend\b/) && !line.has(/\b(shut|running|runs)\b/)) return null;
    line.take(/^ ?(pinch|squeeze|nip|clamp|press|kink|bend|close|hold)( off)?\b/);
    line.take(/\b(shut|closed|together|flat|with (fingers|pliers)|while .*|and listen.*)\b/);
    return each(shop, parts(line, shop), (slot) => shop.trying.pinch(slot));
  }),
  rule('turn the distributor both ways while it runs', /^(turn|twist|rotate|move|swing|advance|retard|wiggle)\b.*\b(distributor|dizzy|timing|ignition|spark)\b/, (line, { bench, trying }) =>
    (line.has(/\b(cap|off|rotor|key|clamp)\b/) || !(bench.running || line.has(/\b(both|while|runs?|running|listen|see|back and forth|one way)\b/)) || line.has(/\b(leave|set|\d)\b/) ? null : trying.dist())),
  rule('test drive', /\b(test ?drive|(drive|driving|take (it|car)( out)?|go|ride|spin)( (it|car|out|for|a))* (round|around|out|over|up|down|to|on|through|along|as far|for (drive|spin|ride)|block|loop|once)|^drive|^(over|up|down|round|across) (railway|rails|tracks|hill|cobbles|grating|quince|block|bend|straight)|(on|onto|down) (road|street)|round (block|loop)|for (drive|spin))\b/, (line, shop) => {
    if (!line.has(/^ ?(drive|driving|test|take|go|ride|let|once|round|out|on|have|try|brake|down|up|over|across)\b/) || line.has(/^ ?go\b/) && !line.has(/\b(drive|ride|spin|block|loop)\b/)) return null;
    if (line.has(/^ ?take\b/) && !line.has(/\b(it|car|road|block|loop|drive|spin|hill|cobbles|railway|grating|quince)\b/)) return null;
    if (line.has(/^ ?take\b/) && line.has(/\b(off|cloth|boot|apart|bolt|under)\b/)) return null;
    return drive(line, shop);
  }),
  rule('brake hard', /^(brake|(take|swing|throw it|turn)\b.*\b(bends?|corners?|curves?)|corner|accelerate hard|full throttle on straight)\b/, (line, shop) => drive(line, shop)),
];
