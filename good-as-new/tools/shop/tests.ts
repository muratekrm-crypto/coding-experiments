/**
 * Ways of testing, as hands do them: where one stands for it, what has to run or stand still, what
 * is in the way. The car then says what it says (`senses.ts`).
 */
import type { NodeId, PlaceId, SlotId, Spot, Test } from '../../src/sim/index.ts';
import type { Bench } from './bench.ts';
import type { Hands } from './hands.ts';
import type { Senses } from './senses.ts';
import { cap, list, lower, many, together } from './vary.ts';

/** What a part feels like to a hand that is after something, or to one that just rests there. */
export type Touch = 'heat' | 'buzz' | 'wet' | 'play' | 'all';

const AT: Partial<Record<Spot, string>> = { front: 'in front', right: 'on the right', rear: 'at the back', left: 'on the left' };

export class Trying {
  private readonly bench: Bench;
  private readonly hands: Hands;
  private readonly senses: Senses;

  constructor(bench: Bench, hands: Hands, senses: Senses) {
    this.bench = bench;
    this.hands = hands;
    this.senses = senses;
  }

  private say(key: string, ...shapes: readonly string[]): string { return this.bench.say(key, ...shapes); }

  /** For everything that needs the engine running. */
  private running(then: () => string): string {
    const started = this.hands.start();
    if (!this.bench.running) return together(started, this.say('no engine', 'Without the engine running this shows nothing.', 'And without the engine there is nothing to try.'));
    this.bench.live(0.6);
    return together(started, then());
  }

  /** Leaves it running until it is done, or until nobody would go on. Then the hand is at the key, and stays away from it the next time if you say so. */
  private alone(test: Extract<Test, { on?: boolean }>): string {
    const { bench } = this;
    bench.book.halted = null;
    const seen = bench.test(test);
    const told = this.senses.tell(seen);
    if ('stopped' in seen && seen.stopped !== null) {
      bench.book.halted = { ...test, on: true };
      this.hands.stop();
    }
    return told;
  }

  /** "I don't care, let it run." Null: nothing was broken off. */
  goOn(): string | null {
    const { halted } = this.bench.book;
    if (halted === null || !this.bench.hasCar) return null;
    return this.running(() => this.alone(halted as Extract<Test, { on?: boolean }>));
  }

  /** Ten minutes beside it. `on`: whatever happens. */
  leave(on: boolean): string { return this.running(() => this.wait(10, on)); }

  wait(minutes: number, on = false): string {
    const { bench } = this;
    if (bench.running) return this.alone({ kind: 'wait', minutes: Math.min(240, minutes), on });
    bench.send({ type: 'clock.wait', minutes });
    const [hours, rest] = [Math.floor(minutes / 60), Math.round(minutes % 60)];
    const long = minutes < 60 ? null : hours === 1 && rest === 0 ? 'An hour goes by.' : `${cap(list([many(hours, 'hour'), ...(rest === 0 ? [] : [`${rest} minutes`])]))} go by.`;
    return long ?? this.say('waited', `You wait. ${Math.round(minutes)} minutes go by.`, `${Math.round(minutes)} minutes, and half a glass of tea.`, `You sit on the tyre stack for ${Math.round(minutes)} minutes.`);
  }

  private still(then: () => string): string {
    const stopped = this.hands.stop();
    return together(stopped, then());
  }

  /** What is in the way of a hand, or empty. */
  private covered(slot: SlotId): string {
    const covers = this.bench.covers(slot);
    return covers.length === 0 ? '' : this.hands.blocked({ type: 'act.blocked', on: slot, why: 'covered', stops: covers, car: this.bench.carId });
  }

  private off(slot: SlotId): string { return this.bench.on(slot) ? '' : `${cap(this.bench.the(slot))} is lying on the cloth. There is nothing to be felt about it there.`; }

  // -- Ears ------------------------------------------------------------------------------------

  listen(from: Spot): string {
    const way = this.bench.go([from]);
    this.bench.live(0.6);
    return together(way, this.senses.tell(this.bench.test<'listen'>({ kind: 'listen', from })));
  }

  /** Once round the car. What is the same everywhere is said once, and where it is loudest. */
  around(): string {
    const { bench } = this;
    const spots = ['front', 'right', 'rear', 'left'] as const;
    const all = spots.map((from) => {
      const way = bench.go([from]);
      bench.live(0.6);
      const { mood, heard } = bench.test<'listen'>({ kind: 'listen', from });
      return { from, way, mood, heard };
    });
    const [first, ...others] = all as [typeof all[number], ...typeof all];
    const known = new Set(first.heard.map(({ kind, from }) => `${kind} ${from}`));
    const told = [first.way, this.senses.ears.listen(first.mood, first.heard)];
    const same: Spot[] = [];
    for (const { from, way, heard } of others) {
      const fresh = heard.filter((one) => !known.has(`${one.kind} ${one.from}`));
      for (const one of fresh) known.add(`${one.kind} ${one.from}`);
      if (fresh.length === 0) same.push(from);
      else told.push(way, this.senses.ears.noises(fresh, 2));
    }
    if (same.length > 0) told.push(`${cap(list(same.map((one) => AT[one]!)))} ${known.size === 0 ? 'nothing either' : 'nothing else'}.`);
    const main = first.heard[0]?.kind;
    const loud = all.map(({ from, heard }) => ({ from, loud: heard.find(({ kind }) => kind === main)?.loud ?? 0 })).sort((a, b) => b.loud - a.loud);
    const clear = main !== undefined && loud[0]!.loud > loud[1]!.loud * 1.1;
    // Whoever has gone all the way round ends up where there is something to look for, or where they began.
    bench.go([clear ? loud[0]!.from : 'front']);
    if (clear) told.push(bench.say('loudest', `It is loudest ${AT[loud[0]!.from]}.`, `Loudest ${AT[loud[0]!.from]}. You go back there.`));
    return together(...told);
  }

  stand(from: Spot): string {
    const way = this.bench.go([from]);
    this.bench.live(0.6);
    return together(way, this.senses.tell(this.bench.test<'stand'>({ kind: 'stand', from })));
  }

  private reach(at: NodeId): string {
    const slot = Object.keys(this.bench.spec.slots).find((one) => this.bench.slot(one).node === at);
    return slot === undefined ? '' : this.bench.go(this.bench.spots(slot));
  }

  rod(at: NodeId): string {
    const way = this.reach(at);
    this.bench.live(0.6);
    return together(way, this.senses.tell(this.bench.test<'rod'>({ kind: 'rod', at })));
  }

  strip(at: NodeId): string {
    const way = this.reach(at);
    return together(way, this.running(() => this.senses.tell(this.bench.test<'strip'>({ kind: 'strip', at }))));
  }

  // -- Eyes and nose ---------------------------------------------------------------------------

  /** What catches the eye on one side. */
  side(from: Spot): string {
    const way = this.bench.go([from]);
    this.bench.act({ type: 'car.test', test: { kind: 'stand', from } });
    return together(way, this.senses.lamp.side(from));
  }

  /** Down on the heels, and a look under it. */
  squat(): string { return this.bench.go(['under']); }

  /** What everything is called here, for whoever asks for that. */
  names(from: Spot): string {
    const { bench } = this;
    const way = bench.go([from]);
    const zones = new Map<string, string[]>();
    for (const [slot, { node, region }] of Object.entries(bench.spec.slots)) {
      if (!bench.spots(slot).includes(from) || (region === 'cabin') !== (from === 'cabin') || bench.covers(slot).length > 0 || !bench.on(slot)) continue;
      const { zone } = bench.spec.nodes[node]!;
      if (from === 'front' && node.startsWith('hub')) continue;
      const row = bench.names.name(slot).match(/^(.*) \d$/);
      const name = row === null ? bench.the(slot) : `the ${lower(row[1]!)}s`;
      const there = zones.get(zone) ?? [];
      if (!there.includes(name)) zones.set(zone, [...there, name]);
    }
    return together(way, ...[...zones].map(([zone, names]) => `${cap(zone.replace(/^the /, ''))}: ${list(names)}.`));
  }

  /** `closer`: 1 with the nose on it, 2 with rag and fingers. */
  look(slot: SlotId, closer = 0): string {
    const way = this.bench.go(this.bench.spots(slot));
    this.bench.live(0.1);
    return together(way, this.senses.lamp.look(this.bench.test<'look'>({ kind: 'look', slot }), closer));
  }

  /** One after the other, or all of them at a glance if they are many. */
  lookAll(slots: readonly SlotId[], closer = 0): string {
    const { bench } = this;
    if (slots.length < 3 || (closer > 0 && slots.length < 5)) return together(...slots.map((slot) => {
      const told = this.look(slot, closer);
      // Of several, each is called by its name, even one that you have had under the lamp before.
      return slots.length < 2 || told.toLowerCase().includes(bench.the(slot).toLowerCase()) ? told : `${cap(bench.the(slot))}. ${told}`;
    }));
    return together(bench.go(bench.spots(slots[0]!)), this.senses.lamp.row(slots.map((slot) => bench.test<'look'>({ kind: 'look', slot }))));
  }

  /** Along all of these with the lamp, for whatever has run out. Only what has gets a word. */
  search(slots: readonly SlotId[]): string {
    const { bench } = this;
    const all = slots.filter((slot) => bench.on(slot) && bench.covers(slot).length === 0).flatMap((slot) => bench.test<'look'>({ kind: 'look', slot }).stains).filter(({ of }) => of !== 'dust' && of !== 'soot')
      .filter((one, i, them) => them.findIndex(({ region, of }) => region === one.region && of === one.of) === i).sort((a, b) => b.much - a.much);
    return together(this.say('search', 'You go along everything that holds water or oil, with the lamp close.', 'Lamp along the hoses, the pump, the radiator, the seams.'),
      all.length === 0 ? this.say('found nothing', 'All of it is dry.', 'Not a drop to be seen.') : `${cap(this.senses.lamp.stains(all, 4))}.`);
  }

  smell(): string {
    this.bench.live(0.3);
    return this.senses.tell(this.bench.test<'smell'>({ kind: 'smell' }));
  }

  dash(): string {
    const way = this.bench.go(['cabin']);
    this.bench.live(0.3);
    return together(way, this.senses.tell(this.bench.test<'dash'>({ kind: 'dash' })));
  }

  // -- Hands -----------------------------------------------------------------------------------

  feel(slot: SlotId, what: Touch): string {
    const { bench, senses } = this;
    const way = bench.go(bench.spots(slot));
    const hidden = this.bench.covers(slot).length > 0;
    const no = this.off(slot) || (hidden && what === 'wet' ? this.covered(slot) : '');
    if (no !== '') return together(way, no);
    const { spins } = bench.slot(slot);
    if (what === 'play') return together(way, spins === true || slot === 'fan' ? this.still(() => senses.tell(bench.test<'play'>({ kind: 'play', slot }))) : senses.tell(bench.test<'play'>({ kind: 'play', slot })));
    if (bench.turning && (slot === 'belt' || slot === 'fan')) return together(way, `${cap(bench.the(slot))} is running. You like your fingers as they are.`);
    bench.live(0.3);
    const wants = what === 'all' && hidden ? ['heat'] : what === 'all' ? ['heat', ...(bench.running ? ['buzz'] : []), 'wet'] : [what];
    return together(way, ...wants.map((kind) => senses.tell(bench.test({ kind: kind as 'heat', slot }))));
  }

  press(): string {
    const { bench } = this;
    const belt = bench.spec.belt.slot;
    return together(bench.go(['front', 'left']), bench.on(belt) ? this.still(() => this.senses.tell(bench.test<'press'>({ kind: 'press' }))) : 'There is no belt on it. It lies on the cloth.');
  }

  /** Turned by hand, which only says something with the belt off. */
  spin(slot: SlotId): string {
    const { bench } = this;
    if (!bench.spec.belt.drives.some((one) => one.slot === slot) || !bench.on(slot)) return this.off(slot) || `You turn ${bench.the(slot)} by hand. It goes round, and there is nothing in it to learn.`;
    const belt = bench.on(bench.spec.belt.slot);
    return together(bench.go(['front']), this.still(() => together(belt ? this.say('slip belt', 'You slip the belt off for it, and put it back afterwards.', 'Belt off first, and on again after.') : '', this.senses.tell(bench.test<'spin'>({ kind: 'spin', slot })))));
  }

  squeeze(slot: SlotId): string {
    const { bench } = this;
    const no = this.covered(slot) || this.off(slot);
    if (no !== '') return no;
    if (bench.slot(slot).kind !== 'hose') return this.feel(slot, 'all');
    bench.live(0.3);
    return together(bench.go(bench.spots(slot)), this.senses.tell(bench.test<'squeeze'>({ kind: 'squeeze', slot })));
  }

  twist(slot: SlotId): string {
    const no = this.off(slot);
    if (no !== '') return no;
    return together(this.bench.go(this.bench.spots(slot)), this.still(() => this.senses.tell(this.bench.test<'twist'>({ kind: 'twist', slot }))));
  }

  jump(over: 'clamps' | 'strap' | 'battery'): string {
    return together(this.bench.go(['front', 'right']), this.still(() => this.senses.tell(this.bench.test<'jump'>({ kind: 'jump', over }))));
  }

  feeler(): string {
    const { bench } = this;
    const { cover } = bench.spec.engine;
    const on = bench.on(cover);
    return together(bench.go(['front', 'left', 'right']), on ? this.say('cover for feeler', 'You take the rocker cover off for it, and put it back afterwards.', 'Rocker cover off, blades out, and on again after.') : '', this.senses.tell(bench.test<'feeler'>({ kind: 'feeler' })));
  }

  // -- With the engine running -----------------------------------------------------------------

  tea(): string { return this.running(() => this.senses.tell(this.bench.test<'tea'>({ kind: 'tea' }))); }
  splash(): string { return this.belt() ?? this.running(() => this.senses.tell(this.bench.test<'splash'>({ kind: 'splash' }))); }
  mist(): string { return this.running(() => this.senses.tell(this.bench.test<'mist'>({ kind: 'mist' }))); }
  clutch(): string { return together(this.bench.go(['cabin']), this.running(() => this.senses.tell(this.bench.test<'clutch'>({ kind: 'clutch' })))); }
  rev(): string { return this.running(() => this.senses.tell(this.bench.test<'rev'>({ kind: 'rev' }))); }
  lights(): string { return this.running(() => this.senses.tell(this.bench.test<'lights'>({ kind: 'lights' }))); }
  warm(): string { return this.running(() => together(this.say('warming', 'You let it run and wait.', 'You sit down beside it and let it get warm.', 'It runs, and you drink a tea.'), this.alone({ kind: 'warm' }))); }
  wipeAndRun(): string { return this.running(() => this.alone({ kind: 'wipe' })); }

  /** Up on the jack, round once, and rocked at the top and the bottom. */
  wheel(slot: SlotId): string {
    const { bench } = this;
    const no = this.off(slot);
    if (no !== '') return no;
    const bearing = Object.keys(bench.spec.slots).find((one) => bench.slot(one).kind === 'bearing' && one.endsWith(slot.slice(-3)));
    const mm = bench.test<'play'>({ kind: 'play', slot }).mm + (bearing === undefined ? 0 : 6 * bench.car.parts[bearing]!.damage);
    return together(bench.go(bench.spots(slot)), this.say('spin wheel', `You jack up that corner and spin ${bench.the(slot)}.`, `Jack under it, ${bench.the(slot)} in the air, and round.`),
      bearing !== undefined && bench.car.parts[bearing]!.damage > 0.35 ? 'It growls as it runs out.' : this.say('wheel runs', 'It runs round quietly, and takes its time to stop.', 'A soft rubbing, the same all the way round.'),
      mm > 1.5 ? 'Top and bottom, both hands: it rocks.' : 'Top and bottom, both hands: it sits.');
  }

  /** What the blades say about it. */
  gap(slot: SlotId): string {
    const { bench } = this;
    const { adjust } = bench.game.content.kinds[bench.slot(slot).kind]!;
    if (adjust?.unit !== 'mm') return `${cap(bench.the(slot))} has no gap that one measures.`;
    const covers = bench.covers(slot);
    if (covers.length > 0) return this.covered(slot);
    if (bench.slot(slot).kind === 'plug' && bench.on(slot)) return `For that ${bench.the(slot)} has to be in your hand. (take it out)`;
    return this.say('blades', `You try the blades. The one of ${bench.car.parts[slot]!.adjust.toFixed(1)} goes through with a drag.`, `Between the blades of the gauge, ${bench.car.parts[slot]!.adjust.toFixed(1)} is the one that fits.`);
  }

  // -- With a finger, with soap, and on the road ------------------------------------------------

  shake(slot: SlotId): string { return this.off(slot) || together(this.bench.go(this.bench.spots(slot)), this.senses.tell(this.bench.test<'shake'>({ kind: 'shake', slot }))); }
  finger(slot: SlotId): string { return this.off(slot) || together(this.bench.go(this.bench.spots(slot)), this.running(() => this.senses.tell(this.bench.test<'finger'>({ kind: 'finger', slot })))); }
  soap(slot: SlotId): string { return this.off(slot) || together(this.bench.go(this.bench.spots(slot)), this.running(() => this.senses.tell(this.bench.test<'soap'>({ kind: 'soap', slot })))); }
  pinch(slot: SlotId): string { return this.off(slot) || together(this.bench.go(this.bench.spots(slot)), this.running(() => this.senses.tell(this.bench.test<'pinch'>({ kind: 'pinch', slot })))); }
  dist(): string { return together(this.bench.go(this.bench.spots('dist_body')), this.running(() => this.senses.tell(this.bench.test<'dist'>({ kind: 'dist' })))); }

  /** Once round, or only over one place. `held`: something that somebody keeps a hand on. */
  drive(place: PlaceId | null, on = false): string {
    const { bench } = this;
    const wheels = Object.keys(bench.spec.slots).filter((slot) => /^wheel_/.test(slot) && !bench.on(slot));
    if (wheels.length > 0) return `Not without ${bench.the(wheels[0]!)}.`;
    const loose = bench.onCloth;
    const told = this.running(() => this.alone({ kind: 'drive', ...(place === null ? {} : { place }), on }));
    bench.book.spot = 'cabin';
    return together(loose.length === 0 ? '' : `You leave ${list(loose.slice(0, 3).map((slot) => bench.the(slot)))} on the cloth.`, told);
  }

  private belt(): string | null { return this.bench.on(this.bench.spec.belt.slot) ? null : 'There is no belt on it. It lies on the cloth.'; }

  beltOff(): string {
    return this.belt() ?? this.running(() => together(this.say('belt off run', 'You slip the belt off, run it for half a minute, and put it back.', 'Belt off, engine on, half a minute, and everything back.'), this.senses.tell(this.bench.test<'beltoff'>({ kind: 'beltoff' }))));
  }

  /** Leads off a running engine, one after the other. Only of those that were pulled is anything said. */
  pull(cylinders: readonly number[]): string {
    return this.running(() => {
      const { mood, drops } = this.bench.test<'pull'>({ kind: 'pull' });
      // A beat that is missing because a lead is in your hand is no news.
      const { heard } = this.bench;
      heard.splice(0, Infinity, ...heard.filter(({ type }) => type !== 'cylinder.dead' && type !== 'cylinder.back'));
      if (!mood.runs) return "The engine doesn't run on long enough for that.";
      const sinks = (n: number) => drops[n - 1]! > 40;
      const [yes, no] = [cylinders.filter(sinks), cylinders.filter((n) => !sinks(n))];
      const leads = (which: readonly number[]) => `lead${which.length === 1 ? '' : 's'} ${list(which.map(String))}`;
      if (cylinders.length === 1) {
        const n = cylinders[0]!;
        return sinks(n) ? this.say('pull one', `You pull lead ${n} off the running engine, with a jump of the spark. It sinks at once and shakes. You put it back.`, `Lead ${n} off: the engine stumbles and drops. Lead ${n} on: it picks up again.`)
          : this.say('pull one dead', `You pull lead ${n} off the running engine. It makes no difference at all. You put it back.`, `Lead ${n} off, lead ${n} on. The engine doesn't notice.`);
      }
      const start = this.say('pull', 'You pull the leads off the running engine, one at a time, and put each one back.', 'One lead off, listen, on again, and the next.');
      return together(start, no.length === 0 ? this.say('pull alike', 'Whichever comes off, the engine sinks by about as much.', 'Every time it sinks, and every time by the same.')
        : yes.length === 0 ? 'None of them makes any difference.' : this.say('pull odd', `With ${leads(yes)} off it sinks. Pulling ${leads(no)} makes no difference.`, `It sinks each time, except with ${leads(no)}: there it makes no difference.`));
    });
  }

  oil(): string {
    const way = this.bench.go(this.bench.spots('dipstick'));
    const { oil, petrol } = this.bench.test<'dip'>({ kind: 'dip' });
    const level = oil < 0.05 ? 'nowhere on the dipstick' : oil < 0.45 ? 'below the lower mark' : oil < 1.08 ? 'between the marks' : 'above the upper mark';
    return together(way, this.hands.stop(), this.say('dip', `You wipe the dipstick, dip it, and hold it to the light. The oil stands ${level}.`, `Dipstick out, wiped, in, out: the oil stands ${level}.`), petrol > 0.03 ? 'It smells of petrol.' : '');
  }

  water(): string {
    const { bench } = this;
    const cap_ = bench.spec.cooling.cap;
    if (bench.on(cap_) && bench.test<'heat'>({ kind: 'heat', slot: cap_ }).degrees > 60) {
      return this.say('too hot', 'The radiator is too hot to open. Let it stand for a while, or take the cap off anyway and keep your face away.', 'You lay a hand on the cap and take it away again. Nobody opens that while it is hot. (Taking it off all the same is up to you.)');
    }
    const { water, ring } = bench.test<'dip'>({ kind: 'dip' });
    const level = water < 0.5 ? 'too low to be seen' : water < 0.9 ? 'low' : 'up to the neck';
    const rubber = ring < 0.3 ? 'gone' : ring < 0.75 ? 'hard and chipped' : 'sound';
    return together(bench.go(['front']), this.say('water', `You look down the neck of the radiator. The water is ${level}.`, `Cap off, lamp in: the water stands ${level}.`), `The rubber ring in the cap is ${rubber}.`);
  }
}
