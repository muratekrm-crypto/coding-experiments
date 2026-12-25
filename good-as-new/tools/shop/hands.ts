/**
 * Hands on the car, told as they feel it. Everything goes through the commands of the game; when one
 * of them says that something is in the way, it is put the way a hand would find out.
 */
import type { Act, BoltId, Fluid, GameEvent, Grade, MaterialId, PlaceKind, SlotId } from '../../src/sim/index.ts';
import { Bench } from './bench.ts';
import { grade } from './ears.ts';
import { PLACES, Senses } from './senses.ts';
import { cap, count, list, many, together } from './vary.ts';

type Blocked = Extract<GameEvent, { type: 'act.blocked' }>;

/** Below this a bolt can be spun out by hand. */
const LOOSE = 0.15;
/** So far a part that swings has to be loose, and so far it is loosened when somebody only wants to move it. */
const SLACK = 0.4;

const FLUIDS: Record<Fluid, string> = { coolant: 'water', oil: 'oil', fuel: 'petrol', brake: 'brake fluid' };

/** How tight, as the spanner feels it. */
const tightness = (turn: number): string => grade(turn, 'very tight, tighter than it likes', [0.02, 'all the way out'], [0.2, 'finger-loose'], [0.5, 'slack'], [0.8, 'half tight, it gives when you lean on it'], [1.12, 'tight']);

export class Hands {
  private readonly bench: Bench;
  readonly senses: Senses;
  /** What the last bolt said to the hand that turned it. */
  private feels: 'creaks' | 'gives' | undefined;

  constructor(bench: Bench, senses: Senses) {
    this.bench = bench;
    this.senses = senses;
  }

  private say(key: string, ...shapes: readonly string[]): string { return this.bench.say(key, ...shapes); }

  /** Tries something. What is in the way, or null once it is done. */
  private attempt(act: Act): Blocked | null {
    const news = this.bench.act(act);
    this.feels = Bench.of(news, 'bolt.turned', 'bolt.cracked')[0]?.feels;
    return Bench.of(news, 'act.blocked')[0] ?? null;
  }

  /** Why it can't be done. */
  blocked({ on, why, stops }: Blocked): string {
    const { bench } = this;
    const slots = bench.spec.slots[on] !== undefined;
    // It may as well be a tool or a tape: neither has a place on the car.
    if (why === 'none') return slots ? this.say('gone', `${cap(bench.the(on))} isn't here any more.`, `You look for ${bench.the(on)}. It isn't here.`) : `There is no ${on} left.`;
    // Whatever hides one nut hides its neighbours.
    const what = slots ? bench.the(on) : why === 'covered' ? list(bench.boltList(bench.bolts(bench.spec.bolts[on]!.slot))) : bench.bolt(on);
    const them = list(stops.map((one) => (bench.spec.slots[one] === undefined ? bench.bolt(one) : bench.the(one))));
    const are = stops.length === 1 && !/(points|pads|shoes)/.test(stops[0]!) ? 'is' : 'are';
    // Whoever is stopped by something doesn't go on as if nothing had been there.
    if (['covered', 'behind', 'bolted', 'turning'].includes(why)) {
      bench.stuck = true;
      if (slots) bench.book.wanted = on;
    }
    switch (why) {
      case 'covered': return this.say('covered', `You can't get at ${what}. ${cap(them)} ${are} in the way.`, `Your fingers only get as far as ${them}. ${cap(what)} ${!slots && bench.bolts(bench.spec.bolts[on]!.slot).length > 1 ? 'are' : 'is'} behind that.`, `${cap(them)} ${are} in the way.`);
      case 'behind': return this.say('behind', `${cap(them)} ${are} in the way.`, `It won't come past ${them}.`, `You get a finger behind ${what} and no further: ${them} ${are} in the way.`);
      case 'bolted': {
        const held = list(bench.boltList(stops));
        return this.say('bolted', `${cap(what)} doesn't budge. ${cap(held)} ${stops.length === 1 ? 'holds' : 'hold'} it.`, `You pull, and nothing moves. There ${stops.length === 1 ? 'is' : 'are'} still ${held}.`, `Not like this: ${held} ${stops.length === 1 ? 'is' : 'are'} done up.`);
      }
      case 'turning': return this.say('turning', `${cap(what)} is spinning. You like your fingers as they are.`, `Not while the engine turns it.`, `${cap(what)} goes round too fast to touch. The engine has to stop first.`);
      case 'off': return slots
        ? bench.on(on) ? `There is nothing on ${what} that you could take off.` : this.say('is off', `${cap(what)} is off already. It lies on the cloth.`, `It isn't on the car. ${cap(what)} lies on the cloth.`)
        : this.say('no bolt', `There is nothing to turn: ${what} is missing. Only the bare thread is there.`, `Your spanner finds a bare stud. ${cap(what)} is gone.`);
      case 'on': return stops.length > 0 ? `${cap(them)} ${are} still on the car.` : this.say('is on', `${cap(what)} is still on.`, `First ${what} has to come off.`);
      case 'never': return this.say('never', `That can't be done to ${what}.`, `${cap(what)} doesn't lend itself to that.`);
    }
  }

  // -- Bolts -----------------------------------------------------------------------------------

  private turnOf(id: BoltId): number { return this.bench.car.bolts[id]!.turn; }
  private gone(id: BoltId): boolean { return this.bench.car.bolts[id]!.missing; }

  /** Which of several, for a hand that goes along them. */
  private which(ids: readonly BoltId[], id: BoltId): string {
    const head = this.bench.head(id);
    if (ids.length === 1) return `the ${head}`;
    const { slot } = this.bench.spec.bolts[id]!;
    const row = this.bench.bolts(slot).filter((one) => this.bench.head(one) === head);
    // Along the engine everything is counted from the belt end.
    if (/manifold/.test(slot)) return id === row[0] ? `the ${head} at the front end` : id === row.at(-1) ? `the ${head} at the rear end` : `${head} ${row.indexOf(id) + 1} from the front`;
    return new Set(ids.map((one) => this.bench.spec.bolts[one]!.slot)).size > 1 || row.length === 1 ? this.bench.bolt(id) : `${head} ${row.indexOf(id) + 1}`;
  }

  /** Behind a lead that is only pushed on: off with it, do it, and on again. */
  private pastLead(slot: SlotId, act: Act): Blocked | null {
    const stops = this.attempt(act);
    const [lead] = stops?.stops ?? [];
    if (stops === null || lead === undefined || !/^plug_\d$/.test(slot) || !/^lead_/.test(lead) || !['covered', 'behind'].includes(stops.why)) return stops;
    this.attempt({ type: 'part.off', slot: lead });
    const again = this.attempt(act);
    this.attempt({ type: 'part.on', slot: lead });
    return again;
  }

  /** Turns each of them so far, and says how it feels. */
  turn(ids: readonly BoltId[], to: number | ((from: number) => number)): string {
    const { bench } = this;
    const [soft, cracked, bare, stripped]: [BoltId[], BoltId[], BoltId[], BoltId[]] = [[], [], [], []];
    const done: BoltId[] = [];
    const said: [BoltId, 'creaks' | 'gives'][] = [];
    let aim = 1;
    for (const id of ids) {
      const from = this.turnOf(id);
      aim = typeof to === 'number' ? to : to(from);
      const stops = this.pastLead(bench.spec.bolts[id]!.slot, { type: 'bolt.turn', bolt: id, to: aim });
      if (stops?.why === 'off') { bare.push(id); continue; }
      if (stops !== null) return this.blocked(stops);
      if (this.feels !== undefined) said.push([id, this.feels]);
      if (bench.car.bolts[id]!.stripped) stripped.push(id);
      done.push(id);
      if (from < 0.6 && from > 0.02 && aim < from) soft.push(id);
      if (from >= 0.6 && aim < from) cracked.push(id);
    }
    const own = ids.every((id) => bench.isOwn(id));
    const they = (what: readonly BoltId[]) => (own ? list([...new Set(what.map((id) => bench.bolt(id)))]) : list(bench.boltList(what)));
    const one = done.length === 1;
    const feel = tightness(aim);
    const out = done.length === 0 ? ''
      : stripped.length > 0 ? `It turns, it turns easier, and then it turns for nothing. The thread of ${they(stripped)} has gone.`
        : aim < LOOSE ? this.say('undone', `${cap(they(done))} ${one ? 'comes' : 'come'} undone.`, `You undo ${they(done)}.`)
          : aim < 0.8 && cracked.length + soft.length > 0 ? this.say('slackened', `${cap(they(done))}: ${feel} now.`, `You slacken ${they(done)}.`)
            : this.say('tightened', `${cap(they(done))}: ${feel}.`, `You do up ${they(done)}. ${cap(feel)}.`, `${cap(they(done))}, one pull of the spanner${one ? '' : ' each'}: ${feel}.`);
    const odd = own && ids.length > 1 ? [] : soft;
    const loose = odd.length === 0 || (cracked.length === 0 && odd.length > 1 && aim >= LOOSE) ? ''
      : cracked.length === 0 && ids.length > 1 ? 'None of them was tight.'
        : this.say('was loose', `${cap(list(odd.map((id) => this.which(ids, id))))} ${odd.length === 1 ? 'was' : 'were'} hardly holding.`, `${cap(list(odd.map((id) => this.which(ids, id))))} needed no spanner.`);
    return together(out, cracked.length > 0 && aim < LOOSE ? this.say('crack', `${cracked.length === 1 ? 'It gives' : 'They give'} with a crack.`, '', '') : '', loose, this.bareness(ids, bare),
      said.length === 0 ? '' : said.some(([, how]) => how === 'gives') ? `${cap(they(said.map(([id]) => id)))} ${said.length === 1 ? 'begins' : 'begin'} to turn easier, which nuts don't do. You stop.` : `${cap(they(said.map(([id]) => id)))} ${said.length === 1 ? 'creaks' : 'creak'}. You stop. (again, if you want it tighter still)`);
  }

  private bareness(ids: readonly BoltId[], bare: readonly BoltId[]): string {
    if (bare.length === 0) return '';
    this.bench.book.bare = [...bare];
    const what = list(bare.map((id) => this.which(ids, id)));
    return this.say('bare', `Where ${what} should be there is only a bare stud.`, `${cap(what)} ${bare.length === 1 ? 'is' : 'are'} missing. You feel the bare thread.`);
  }

  /** With the spanner on each, without turning it any further. */
  try(ids: readonly BoltId[]): string {
    const { bench } = this;
    const felt = new Map<string, BoltId[]>();
    const bare: BoltId[] = [];
    for (const id of ids) {
      const stops = this.attempt({ type: 'bolt.turn', bolt: id, to: Math.min(1.39, this.turnOf(id)) });
      if (stops?.why === 'off') { bare.push(id); continue; }
      if (stops !== null) return this.blocked(stops);
      const feel = bench.car.bolts[id]!.stripped ? 'turning for nothing, the thread has gone' : tightness(this.turnOf(id));
      felt.set(feel, [...(felt.get(feel) ?? []), id]);
    }
    const groups = [...felt].sort((a, b) => b[1].length - a[1].length);
    const parts = groups.map(([feel, those], i) => (i === 0 ? `${cap(list(bench.boltList(those)))}: ${feel}.` : `${cap(list(those.map((id) => this.which(ids, id))))}: ${feel}.`));
    return together(this.say('try', 'You put the spanner on.', 'Spanner on, a short pull each.', 'You go over them with the spanner.'), ...parts, this.bareness(ids, bare));
  }

  /** Only with the lamp: what is there, and what stands out. How tight they are nobody sees. */
  eye(ids: readonly BoltId[]): string {
    const { bench } = this;
    const [first] = ids;
    const way = bench.go(bench.spots(bench.spec.bolts[first!]!.slot));
    const covers = bench.covers(bench.spec.bolts[first!]!.slot);
    if (covers.length > 0) return together(way, this.blocked({ type: 'act.blocked', on: bench.spec.bolts[first!]!.slot, why: 'covered', stops: covers, car: bench.carId }));
    const bare = ids.filter((id) => this.gone(id));
    const out = ids.filter((id) => !this.gone(id) && this.turnOf(id) < 0.15);
    const rest = ids.length - bare.length - out.length;
    return together(
      way, rest === 0 ? '' : this.say('eye', `${cap(list(bench.boltList(ids.filter((id) => !bare.includes(id) && !out.includes(id)))))}: there, and down on ${rest === 1 ? 'its' : 'their'} seat. How tight, only a spanner says.`, `The lamp goes over ${list(bench.boltList(ids.filter((id) => !bare.includes(id) && !out.includes(id))))}. Nothing stands out. (put the spanner on them)`),
      out.length === 0 ? '' : `${cap(list(bench.boltList(out)))} ${out.length === 1 ? 'stands' : 'stand'} at the end of the thread.`, this.bareness(ids, bare),
    );
  }

  /** New ones where they are missing or worn, finger-tight. */
  fitBolts(ids: readonly BoltId[]): string {
    const wants = ids.filter((id) => this.gone(id) || this.bench.car.bolts[id]!.stripped);
    if (wants.length === 0) return this.say('no bolt missing', 'There is none missing here.', 'Every one of them is where it should be.');
    for (const id of wants) {
      const stops = this.attempt({ type: 'bolt.fit', bolt: id });
      if (stops !== null) return this.blocked(stops);
    }
    // "Tighten it" is said of these next.
    const slots = [...new Set(wants.map((id) => this.bench.spec.bolts[id]!.slot))];
    this.bench.book.it = slots;
    const [first] = wants as [BoltId];
    if (wants.length === 1) return `A new ${this.bench.head(first)} from the tin, for ${ids.length === 1 ? this.bench.the(slots[0]!) : this.which(ids, first)}. Finger-tight so far.`;
    return `${cap(count(wants.length))} new ones from the tin: ${list(wants.map((id) => this.which(ids, id)))}. Finger-tight so far.`;
  }

  // -- Parts -----------------------------------------------------------------------------------

  /** Whether a part's bolts are only thread and fingers, so that nobody would speak of them. */
  private bySelf(slot: SlotId): boolean {
    return this.bench.bolts(slot).every((id) => ['hand', 'self'].includes(this.bench.spec.bolts[id]!.head) || (this.bench.spec.bolts[id]!.head === 'clip' && this.bench.spec.bolts[id]!.size === 0));
  }

  takeOff(slot: SlotId): string {
    const { bench } = this;
    // Nobody unscrews a plug from an engine that runs.
    const tell: string[] = [/^plug_/.test(slot) ? this.stop() : ''];
    let stops = this.attempt({ type: 'part.off', slot });
    // A lead that is only pushed on is nothing to speak of. It comes off with the plug.
    if (stops?.why === 'behind' && /^plug_\d$/.test(slot) && stops.stops.length === 1 && this.attempt({ type: 'part.off', slot: stops.stops[0]! }) === null) {
      tell.push(this.say('lead first', `You pull ${bench.the(stops.stops[0]!)} off first.`, `${cap(bench.the(stops.stops[0]!))} has to come off for that.`, 'The lead first.'));
      stops = this.attempt({ type: 'part.off', slot });
    }
    if (stops?.why === 'bolted') {
      // Its own bolts belong to taking it off. Whatever else is in the way is another matter.
      const said = this.turn(bench.bolts(slot), 0);
      const quiet = this.bySelf(slot) && !/loose|holding|missing|bare/.test(said);
      tell.push(quiet ? '' : said);
      stops = this.attempt({ type: 'part.off', slot });
    }
    if (stops !== null) return together(...tell, this.blocked(stops));
    const spilled = Bench.of(bench.heard, 'fluid.spilled').at(-1);
    bench.book.it = [slot];
    const what = cap(bench.the(slot));
    const off = spilled !== undefined && spilled.hot > 70 && spilled.litres > 0.3
      ? this.say('off hot', `${what} comes off, and hot ${FLUIDS[spilled.fluid]} shoots out after it. You jump back.`, `The moment ${bench.the(slot)} lets go it hisses, and hot ${FLUIDS[spilled.fluid]} comes at you.`)
      : this.say('off', `${what} is off, and lies on the cloth.`, `${what} comes away. You lay it on the cloth.`, `You take ${bench.the(slot)} off.`, `${what} comes off into your hand.`);
    return together(...tell, off, spilled === undefined ? '' : this.spill(spilled.fluid, spilled.litres));
  }

  private spill(fluid: Fluid, litres: number): string {
    this.drop('fluid.spilled');
    if (litres < 0.1) return '';
    const much = litres < 0.5 ? 'A splash' : litres < 1.4 ? 'About a litre' : `${cap(count(litres))} litres`;
    return this.say('spill', `${much} of ${FLUIDS[fluid]} ${litres < 1.4 ? 'runs' : 'run'} into the tray.`, `${much} of ${FLUIDS[fluid]} ${litres < 1.4 ? 'goes' : 'go'} over the floor.`);
  }

  /** These have been told. */
  private drop(type: GameEvent['type']): void {
    const { heard } = this.bench;
    for (let i = heard.length - 1; i >= 0; i--) if (heard[i]!.type === type) heard.splice(i, 1);
  }

  putOn(slot: SlotId, tight = false): string {
    const { bench } = this;
    const stops = this.attempt({ type: 'part.on', slot });
    if (stops !== null) return stops.why === 'on' ? this.say('on already', `${cap(bench.the(slot))} is on already.`, `It is where it belongs.`) : this.blocked(stops);
    bench.book.it = [slot];
    const back = this.say('on', `${cap(bench.the(slot))} is back in its place.`, `You put ${bench.the(slot)} back.`, `${cap(bench.the(slot))} goes back on.`);
    return together(back, this.seat(slot), this.fasten(slot, tight), this.lead(slot));
  }

  /** What came off with a plug goes back on with it. */
  private lead(slot: SlotId): string {
    const lead = slot.replace('plug_', 'lead_');
    return lead === slot || this.bench.on(lead) || this.attempt({ type: 'part.on', slot: lead }) !== null ? '' : this.say('lead on', `${cap(this.bench.the(lead))} back on top.`, 'The lead on top.');
  }

  /** What is only turned by hand is done up with it. The rest waits for the spanner. */
  private fasten(slot: SlotId, tight: boolean): string {
    const { bench } = this;
    const bolts = bench.bolts(slot).filter((id) => this.turnOf(id) < 0.8 || this.gone(id));
    if (bolts.length === 0) return '';
    if (this.bySelf(slot)) {
      for (const id of bolts) if (!this.gone(id)) this.attempt({ type: 'bolt.turn', bolt: id, to: 1 });
      return bench.spec.bolts[bolts[0]!]!.head === 'clip' ? 'The clips snap shut.' : this.say('screwed', 'You turn it tight.', 'Screwed home.');
    }
    if (tight) return this.turn(bolts, 1);
    const there = bolts.filter((id) => !this.gone(id));
    return together(
      there.length === 0 ? '' : this.say('not done up', `${cap(list(bench.boltList(there)))} ${there.length === 1 ? "isn't" : "aren't"} done up yet.`, `Nothing holds it yet: ${list(bench.boltList(there))} ${there.length === 1 ? 'waits' : 'wait'} for the spanner.`),
      this.bareness(bolts, bolts.filter((id) => this.gone(id))),
    );
  }

  /** A clamp is pushed down on its post until it sits. */
  private seat(slot: SlotId): string {
    if (this.bench.slot(slot).kind !== 'clamp') return '';
    return this.attempt({ type: 'part.adjust', slot, to: 1 }) === null ? this.say('seat', 'You push it down on its post until it sits.', 'It goes down over its post with a twist.') : '';
  }

  /** Down on its post, once it is loose. */
  push(slot: SlotId): string {
    const stops = this.attempt({ type: 'part.adjust', slot, to: 1 });
    return stops === null ? this.say('pushed', `You work ${this.bench.the(slot)} down on its post until it sits.`, `${cap(this.bench.the(slot))} goes down another hair's breadth. Now it sits.`) : this.blocked(stops);
  }

  fit(slot: SlotId, what: Grade): string {
    const { bench } = this;
    const tell: string[] = [];
    if (bench.on(slot)) {
      tell.push(this.takeOff(slot));
      if (bench.on(slot)) return tell[0]!;
    }
    const stops = this.attempt({ type: 'part.fit', slot, grade: what });
    if (stops !== null) return together(...tell, this.blocked(stops));
    bench.book.it = [slot];
    const price = bench.game.content.prices?.kinds[bench.slot(slot).kind]?.part[what] ?? 0;
    if (price > 0) bench.send({ type: 'money.move', amount: -price, what: 'part' });
    const from = { original: 'A new one, original, out of its paper', copy: 'A new one, not original, out of a thin box', used: 'A used one from the shelf' }[what];
    return together(...tell, `${from}${price > 0 ? `: ${price} lira` : ''}.`, this.say('fitted', `It goes in where the old one was.`, `${cap(bench.the(slot))} is on.`, `You fit it.`), this.seat(slot), this.fasten(slot, false), this.lead(slot));
  }

  /** Two of a kind change places, with everything that has to come off for it. */
  swap(a: SlotId, b: SlotId): string {
    const { bench } = this;
    if (a === b || bench.slot(a).kind !== bench.slot(b).kind) return "Those two don't fit into each other's place.";
    const wasOff = [a, b].filter((slot) => !bench.on(slot));
    const covers = [...new Set([a, b].flatMap((slot) => bench.slot(slot).behind))].filter((slot) => bench.on(slot));
    if (covers.some((slot) => bench.slot(slot).kind !== 'lead')) return this.blocked({ type: 'act.blocked', on: a, why: 'behind', stops: covers, car: bench.carId });
    const off = (slot: SlotId): Blocked | null => {
      for (const id of bench.bolts(slot)) this.attempt({ type: 'bolt.turn', bolt: id, to: 0 });
      return bench.on(slot) ? this.attempt({ type: 'part.off', slot }) : null;
    };
    for (const slot of [...covers, a, b]) {
      const stops = off(slot);
      if (stops !== null) return this.blocked(stops);
    }
    const stops = this.attempt({ type: 'part.swap', slot: a, with: b });
    if (stops !== null) return this.blocked(stops);
    for (const slot of [a, b, ...covers]) {
      if (wasOff.includes(slot)) continue;
      this.attempt({ type: 'part.on', slot });
      for (const id of bench.bolts(slot)) this.attempt({ type: 'bolt.turn', bolt: id, to: 1 });
    }
    bench.book.it = [a, b];
    return together(covers.length === 0 ? '' : `${cap(list(covers.map((slot) => bench.the(slot))))} off,`, this.say('swapped', `${bench.the(a)} and ${bench.the(b)} change places, and everything is back on.`, `${bench.the(a)} goes where ${bench.the(b)} was, and the other way round.`)).replace(/^./, (first) => first.toUpperCase());
  }

  clean(slot: SlotId, care: number): string {
    const { bench } = this;
    const stops = this.attempt({ type: 'part.clean', slot, care });
    // Whoever cleans a plug that is in takes it out for that, and puts it back.
    if (stops !== null && /^plug_\d$/.test(slot) && bench.on(slot)) {
      const out = this.takeOff(slot);
      return bench.on(slot) ? out : together(out, this.clean(slot, care), this.putOn(slot));
    }
    if (stops !== null) return stops.why === 'on' ? together(this.blocked(stops), "You can't clean it properly while it is in there.") : this.blocked(stops);
    bench.book.it = [slot];
    const how = care > 0.85 ? this.say('clean well', 'down to bright metal', 'until nothing more comes off') : care > 0.5 ? 'and most of it comes off' : 'and the worst of it comes off';
    return this.say('cleaned', `You clean ${bench.the(slot)}, ${how}.`, `Brush and rag on ${bench.the(slot)}, ${how}.`, `You go at ${bench.the(slot)} with the wire brush, ${how}.`);
  }

  wipe(slots: readonly SlotId[], care = 0.9): string {
    const { bench } = this;
    const regions = [...new Set(slots.map((slot) => bench.slot(slot).region))];
    for (const region of regions) this.bench.act({ type: 'car.wipe', region, care });
    this.drop('region.wiped');
    const where = list(regions.slice(0, 3).map((region) => bench.spec.regions[region]!.where));
    return regions.length > 3 ? this.say('wiped all', 'You wipe it all down with the rag, from front to back.', 'A rag over everything, until it is dry and shows its colour again.')
      : this.say('wiped', `You wipe it dry ${where}.`, `The rag goes ${where}. Dry and clean.`, `A few strokes with the rag ${where}, and it is dry.`);
  }

  // -- Setting things --------------------------------------------------------------------------

  /** Levers the alternator out or lets it back, and feels the belt. */
  lever(slot: SlotId, by: number): string {
    const { bench } = this;
    const from = bench.car.parts[slot]!.adjust;
    const stops = this.attempt({ type: 'part.adjust', slot, to: from + by });
    if (stops !== null) return this.blocked(stops);
    const to = bench.car.parts[slot]!.adjust;
    const moved = Math.abs(to - from) < 0.01 ? (by > 0 ? "It won't go any further out." : "It won't go any further back.")
      : by > 0 ? this.say('lever out', 'You lever the alternator out along its slot.', 'With the bar behind it, the alternator moves outwards.', 'You lean on the bar. The alternator comes out a little.')
        : this.say('lever back', 'You let the alternator back a little.', 'The alternator slides back along its slot.');
    return together(moved, bench.on('belt') ? this.senses.tell(bench.test<'press'>({ kind: 'press' })) : 'There is no belt on it to feel.');
  }

  /**
   * Levers and feels, levers and feels, until the belt gives by so much. Whoever does this every day slackens
   * the bolts for it, keeps the bar behind the alternator, and does them up before it can swing back.
   */
  tension(slot: SlotId, mm: number): string {
    const { bench } = this;
    if (!bench.on(bench.spec.belt.slot)) return 'There is no belt on to be tightened.';
    const bolts = bench.slot(slot).frees ?? [];
    const held = bolts.filter((id) => this.turnOf(id) > SLACK);
    for (const id of held) {
      const stops = this.attempt({ type: 'bolt.turn', bolt: id, to: SLACK });
      if (stops !== null) return this.blocked(stops);
    }
    let [slack, tight] = [0, 2.6];
    const hold = (to: number, on: boolean): void => { bench.send({ type: 'car.lean', car: bench.carId, slot, to, held: on }); };
    for (let tries = 0; tries < 7; tries++) {
      const to = (slack + tight) / 2;
      hold(to, true);
      if (bench.test<'press'>({ kind: 'press' }).mm > mm) slack = to; else tight = to;
    }
    const stops = this.attempt({ type: 'part.adjust', slot, to: tight });
    if (stops !== null) return this.blocked(stops);
    hold(tight, true);
    for (const id of bolts) if (!this.gone(id)) this.attempt({ type: 'bolt.turn', bolt: id, to: 1 });
    bench.act({ type: 'part.adjust', slot, to: tight });
    hold(tight, false);
    const bare = bolts.filter((id) => this.gone(id));
    return together(
      held.length === 0 ? '' : `You slacken ${list(bench.boltList(held))}.`,
      this.say('tensioned', 'The bar behind the alternator, you lever, press, lever again, press again, and hold it there while the other hand does up the nut.', 'Bar, thumb, bar, thumb, and then the spanner, before it can swing back.'),
      this.senses.tell(bench.test<'press'>({ kind: 'press' })), this.bareness(bolts, bare),
    );
  }

  private reminder(slot: SlotId): string {
    const loose = (this.bench.slot(slot).frees ?? []).filter((id) => this.turnOf(id) < 0.8);
    return loose.length === 0 ? '' : `${cap(list(this.bench.boltList(loose)))} ${loose.length === 1 ? 'is' : 'are'} still slack.`;
  }

  /** A gap set with the blades, an idle screw, a tyre. */
  adjust(slot: SlotId, to: number, how: string): string {
    const { bench } = this;
    const stops = this.attempt({ type: 'part.adjust', slot, to });
    if (stops !== null) return this.blocked(stops);
    bench.book.it = [slot];
    return together(how, this.reminder(slot));
  }

  /** Loosens what has to be loose for it, sets it, and does it up again: one move, for whoever does it every day. */
  setGap(slot: SlotId, mm: number): string {
    const { bench } = this;
    const covers = bench.covers(slot);
    if (covers.length > 0) return this.blocked({ type: 'act.blocked', on: slot, why: 'covered', stops: covers, car: bench.carId });
    const nuts = (bench.slot(slot).frees ?? []).filter((id) => this.turnOf(id) > SLACK);
    for (const id of nuts) this.attempt({ type: 'bolt.turn', bolt: id, to: SLACK });
    const was = bench.car.parts[slot]!.adjust;
    const what = this.adjust(slot, mm, '');
    if (Math.abs(bench.car.parts[slot]!.adjust - mm) > 0.02) return what;
    const all = bench.slot(slot).frees ?? [];
    for (const id of all) this.attempt({ type: 'bolt.turn', bolt: id, to: 1 });
    const before = grade(was - mm, 'far too wide', [-0.08, 'too tight'], [0.08, 'right already'], [0.2, 'a little wide']);
    return together(
      this.say('gap', `The blade tells you the gap at ${bench.the(slot)} was ${before}.`, `Blade in at ${bench.the(slot)}: ${before}.`),
      Math.abs(was - mm) < 0.02 ? 'You leave it as it is.' : `You set it to ${mm}, until the blade drags.`, all.length === 0 ? '' : this.say('locked', 'Then you lock the nut.', 'You hold the screw and do up the lock nut.'),
    );
  }

  // -- Patches and fluids ----------------------------------------------------------------------

  patch(slot: SlotId, material: MaterialId, { place, tie, care }: { place?: PlaceKind; tie?: MaterialId; care: number }): string {
    const { bench } = this;
    const { places } = bench.slot(slot);
    if (places.length === 0) return `You turn it this way and that. There is no way to put anything on ${bench.the(slot)}.`;
    const at = place !== undefined && places.includes(place) ? place : LIKES[material]?.find((one) => places.includes(one)) ?? places[0]!;
    const stops = this.attempt({ type: 'patch.put', slot, material, place: at, ...(tie === undefined ? {} : { tie }), care });
    if (stops !== null) return this.blocked(stops);
    bench.book.it = [slot];
    const { materials } = bench.game.content;
    const how = care > 0.85 ? this.say('patched well', 'You take your time over it.', 'It is neat work, for what it is.') : care < 0.5 ? 'It is quick work, and looks it.' : this.say('patched', 'It sits.', 'It holds when you pull at it.', 'You press it home.');
    const where = `${bench.the(slot)}: ${materials[material]!.name} ${PLACES[at]}${tie === undefined ? '' : `, held down with ${materials[tie]!.name}`}.`;
    return together(cap(where), how);
  }

  peel(slot: SlotId): string {
    const { bench } = this;
    const { patch } = bench.car.parts[slot]!;
    const stops = this.attempt({ type: 'patch.off', slot });
    if (stops !== null) return this.say('nothing on it', `There is nothing on ${bench.the(slot)} that wasn't made for it.`, `Nothing to peel off ${bench.the(slot)}.`, `${cap(bench.the(slot))}: only what belongs there.`);
    return `You take the ${bench.game.content.materials[patch!.material]!.name.replace(/^an? /, '')} off ${bench.the(slot)}.`;
  }

  /** `amount`: a share of what fits in, or up to the mark. */
  pour(fluid: Fluid, amount: number | 'full'): string {
    const { bench } = this;
    const { filler } = bench.spec.fluids[fluid];
    // Whoever fills something up opens it first and shuts it afterwards. Not the one that would scald them.
    if (bench.on(filler)) {
      if (fluid === 'coolant' && Math.max(bench.car.heat.engine, bench.car.heat.rad) > 60) return this.say('scalding', `You put a rag on ${bench.the(filler)} and feel it push back. Not while it's this hot. (wait until it has cooled down)`, `${cap(bench.the(filler))} hisses at the first eighth of a turn. You leave it. (wait until it has cooled down)`);
      const open = this.takeOff(filler);
      return bench.on(filler) ? open : together(open, this.pour(fluid, amount), this.putOn(filler, true));
    }
    const level = bench.car.fluids[fluid].level;
    const share = amount === 'full' ? Math.max(fluid === 'oil' ? 0 : 0.01, 1 - level) : amount;
    if (amount === 'full' && share <= 0.01) return `It is full. Not another drop of ${FLUIDS[fluid]} goes in.`;
    const news = bench.act({ type: 'fluid.pour', fluid, amount: share });
    const [stops] = Bench.of(news, 'act.blocked');
    if (stops !== undefined) return this.blocked(stops);
    const { litres, over } = Bench.of(news, 'fluid.poured')[0]!;
    const much = litres < 0.1 ? 'Hardly a drop' : litres < 0.5 ? 'Less than half a litre' : litres < 1.4 ? 'About a litre' : `${cap(count(litres))} litres`;
    return `${much} of ${FLUIDS[fluid]} ${litres < 1.4 ? 'goes' : 'go'} in${bench.car.fluids[fluid].level >= 0.99 ? this.say('poured', `, and it stands up to the ${fluid === 'oil' ? 'mark' : 'neck'}`, `, then it is full`) : ''}.${over > 0.3 ? ' What doesn\'t go in goes over the wing and onto the floor.' : ''}`;
  }

  drain(fluid: Fluid): string {
    const [out] = Bench.of(this.bench.act({ type: 'fluid.drain', fluid }), 'fluid.drained');
    return out === undefined || out.litres < 0.1 ? `Nothing comes out. There was no ${FLUIDS[fluid]} left.` : `${cap(many(out.litres, 'litre'))} of ${FLUIDS[fluid]} ${Math.round(out.litres) === 1 ? 'runs' : 'run'} into the tray.`;
  }

  stir(fluid: Fluid, material: MaterialId): string {
    const stops = this.attempt({ type: 'fluid.stir', fluid, material });
    if (stops !== null) return this.blocked(stops);
    return `${cap(this.bench.game.content.materials[material]!.name)} goes into the ${FLUIDS[fluid]}. It is gone in a moment.`;
  }

  // -- The key ---------------------------------------------------------------------------------

  /** Turns the key. Empty if it was running already. */
  start(): string {
    const { bench } = this;
    if (bench.running) return '';
    const { key } = bench.test<'key'>({ kind: 'key' });
    bench.act({ type: 'car.wish', wish: 'start' });
    bench.live(30, () => bench.car.live.wheel.wish !== 'start');
    bench.live(bench.running ? 3 : 0.5);
    bench.act({ type: 'car.wish', wish: bench.running ? 'idle' : 'nothing' });
    this.drop('engine.started');
    const died = bench.heard.some(({ type }) => type === 'engine.died');
    this.drop('engine.died');
    // It may only click at first, and catch when you try again.
    const turns = !bench.running && died ? this.senses.key(key, false, true) : bench.running && (!key.starts || died) ? `${this.senses.key(key, false, died)}. You try again, and this time the engine catches` : this.senses.key(key, bench.running);
    return this.say('start', `You turn the key: ${turns}.`, `Key: ${turns}.`, `You reach for the key. ${cap(turns)}.`);
  }

  stop(): string {
    const { bench } = this;
    if (!bench.turning) return '';
    bench.act({ type: 'car.controls', set: { key: 'off', throttle: 0 } });
    bench.live(6, () => bench.car.live.rpm === 0);
    this.drop('engine.died');
    return this.say('stop', 'You turn the engine off.', 'Key back. It shakes once and stands still.', 'Engine off.');
  }
}

/** Where each of them goes if nobody says where. */
const LIKES: Record<MaterialId, readonly PlaceKind[]> = {
  tape: ['tube', 'link', 'joint'], tube: ['tube', 'joint', 'hole', 'link'], wire: ['link', 'tube'], tie: ['link', 'tube'], tights: ['link', 'tube'], rope: ['link', 'tube'],
  soap: ['gap', 'joint', 'hole'], gum: ['hole', 'joint', 'gap'], tin: ['joint', 'tube', 'hole'], card: ['gap', 'joint'], foil: ['contact', 'joint'],
  egg: ['joint'], putty: ['hole', 'joint', 'tube'], honey: ['gap', 'joint'],
};
