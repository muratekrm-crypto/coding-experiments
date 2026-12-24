/** Everything one does with a spanner, a rag, a roll of tape or a can of water. */
import type { MaterialId, SlotId } from '../../src/sim/index.ts';
import type { Bench } from './bench.ts';
import type { Line } from './line.ts';
import { BOLT, bolts, care, clear, copy, copyOf, each, fluidIn, grade, howFar, nobolts, parts, PLACES, rule, Strange, Unclear, what } from './reading.ts';
import type { Rule, Shopful } from './reading.ts';
import { list, together, count } from './vary.ts';

/** "The inner tube in the joint of the cap": something from the shelf, and the place it goes to. Nothing else it could mean. */
export const STUFFING: readonly Rule[] = [
  rule('stuff cardboard in the gap of the horn', /^(put|stuff|smear|rub|stick|push|press|wedge|squeeze|jam|shove|spread|slip|fold|lay|apply|use)\b.*\b(gaps?|joints?|holes?|slots?|seams?|cracks?)\b/, (line, shop) => {
    const probe = copy(line);
    return shop.bench.names.material(probe) === null || shop.bench.names.all(probe).length === 0 ? null : patch(line, shop);
  }),
];

export const WORK: readonly Rule[] = [
  rule('stir an egg into the water', /^(stir|crack|drop|mix|tip|beat)\b|\b(in|into) (radiator|water|oil|engine|sump|coolant|tank|rocker cover)\b/, (line, shop) => {
    const material = shop.bench.names.material(copy(line));
    return material === null ? null : stir(line, shop, material);
  }),
  rule('put a new nut on the exhaust manifold', /^(fit|put|get|find|replace|add|screw|use|install|renew)\b.*\b(new|missing|fresh|another|replacement)\b.*\b(nuts?|bolts?|studs?|screws?)\b|^(fit|put|get|add|screw|use|find|take) (nut|bolt|screw) (on|onto|in|from|out of)\b/, (line, shop) => {
    line.take(/^ ?(fit|put|get|find|replace|add|screw|use|install|renew|take)( on| in| back)?\b/);
    line.take(/\b(from|out of) (tin|shelf|box|jar)\b/);
    line.take(/\band (put|screw|fit) it (on|in|back|there)?\b/);
    line.take(/\b(on|onto|to) (bare |empty )?(stud|thread|it|there)\b/);
    line.take(/\b(new|missing|fresh|another|replacement)\b/);
    const known = (shop.bench.book.bare ?? []).filter((id) => shop.bench.car.bolts[id]!.missing);
    // Nobody has to say twice where one was missing.
    const all = copy(line);
    while (all.take(/\b(nuts?|bolts?|studs?|screws?)\b/) !== null);
    const found = known.length > 0 && all.strange().length === 0 ? known : bolts(line, shop);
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
  rule('tighten the alternator', /^((quarter|half|1\/4|1\/2)( of)? turn|(finger|hand) ?-?tighten|tighten|do (it|them)? ?up|do up|nip up|screw (down|up|tight|in)|bolt (up|down|on)|(bolt|screw|clamp|do) (?!off|out|loose)[a-z ]*(down|tight|up)|bolt (it|them)|fasten|retighten|torque|secure|lock|cinch|clamp down|tension|retension|stretch|re ?tension)\b/, (line, shop) => {
    const { bench, hands } = shop;
    // "Bolt it down" and "bolt the shield down" are both ways round.
    if (line.take(/^ ?(bolt|screw|clamp|do)\b(?= [a-z ]*(down|tight|up)\b)/) !== null) line.take(/ (down|tight|up)\b/);
    const verb = line.take(/^ ?((finger|hand) ?-?tighten|(?=quarter|half|1\/)|tighten|do (it|them)? ?up|nip up|screw (down|up|tight|in)|bolt (up|down|on)|fasten|retighten|torque|secure|lock|cinch|clamp down|tension|retension|stretch|re ?tension|bolt)( up| down| again)*\b/)?.[0] ?? '';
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
    return each(shop, slots, (slot) => shop.hands.fit(slot, which), (told) => `${slots[0]!.startsWith('lead') ? 'Old one off, new one on' : 'Lead off, plug out, new one in, lead on'}, ${count(slots.length)} times: ${[...told.matchAll(/(\d+) lira/g)].reduce((all, [, n]) => all + Number(n), 0)} lira.`);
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
    return each(shop, slots, (slot) => hands.putOn(slot, tight), () => (slots[0]!.startsWith('lead') ? 'On they go, one after the other, each on its own.' : 'In they go, one after the other, done up, and the leads on top.'));
  }),
  rule('take the radiator cap off', /^(take|remove|pull|open|lift|unplug|disconnect|detach|unclip|slip|get|unmount|dismantle|strip|pop|unhook|dismount|walk|extract|screw (out|off))\b/, (line, shop) => {
    const verb = line.take(/^ ?(take|remove|pull|open|lift|unplug|disconnect|detach|unclip|slip|get|unmount|dismantle|strip|pop|unhook|dismount|walk|extract|screw)\b/)![0].trim();
    line.take(/\b(off|out|away|apart|up|of|from (car|engine|it|pulleys?))\b/);
    if (/^(get|walk|strip)$/.test(verb) && !/\b(off|out)\b/.test(line.text)) return null;
    if (/^open$/.test(verb) && line.has(/\b(bonnet|hood)\b/)) return 'It is open. That was the first thing you did.';
    const slots = parts(line, shop);
    if (slots.length === 0) return what(verb.split(' ')[0]!);
    return each(shop, slots, (slot) => shop.hands.takeOff(slot), () => (slots[0]!.startsWith('lead') ? 'Off they come, and lie side by side on the cloth.' : 'Leads off, plugs out, side by side on the cloth, in their order.'));
  }),
  rule('clean the plug', /^(clean|brush|scrape|sand|file|polish|scrub|decoke|wire ?brush|rub|burn|degrease)\b/, (line, shop) => {
    // "Rub soap on the belt" puts something there.
    if (line.has(/^ ?rub .*\b(on|onto|into|in|over|round|around)\b/) && shop.bench.names.material(copy(line)) !== null) return null;
    line.take(/^ ?(clean|brush|scrape|sand|file|polish|scrub|decoke|wire ?brush|rub|burn|degrease)( up| off| down| out)?\b/);
    const how = care(line);
    line.take(/\bwith .*$/);
    line.take(/\band (oil|grease|lubricate|dry)( it| them)?\b.*$/);
    line.take(/\b(clean|shiny|bright|bare)\b/);
    line.take(/\b(fur|soot|crust|rust|(some )?(black )?(dirt|dust)|grease|corrosion|off|away|contacts?)\b(?= )/);
    const slots = parts(line, shop);
    if (slots.length === 0) return what('clean');
    return each(shop, slots, (slot) => shop.hands.clean(slot, how < 0.5 ? 0.5 : 1), () => (shop.bench.on(slots[0]!) ? 'One after the other: lead off, plug out, brush, and back again.' : 'One after the other, with the wire brush, until nothing more comes off.'));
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
    const fluid = fluidIn(line) ?? (line.has(/\b(radiator|hose|cooling|filler)\b/) || /^(fill|top) (it |her |car )?up( again| to brim)?$/.test(line.text) ? 'coolant' : line.has(/\b(tank)\b/) ? 'fuel' : line.has(/\b(engine|sump|rocker)\b/) ? 'oil' : null);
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
  if (goal !== null || /^(tighten|tension|retension|stretch|re ?tension|adjust|set)\b/.test(line.text) && !line.has(/\b(bit|little|slightly|touch|more|further|tighter|again|hair)\b/)) return together(go, still, hands.tension(arm, Math.min(40, Math.max(3, goal ?? 11))));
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

/** How many things sit in front of it. */
function depth(bench: Bench, slot: SlotId, among: readonly SlotId[]): number {
  return bench.slot(slot).behind.filter((one) => among.includes(one)).reduce((most, one) => Math.max(most, 1 + depth(bench, one, among)), 0);
}
