/**
 * Ways of testing, as hands do them: where one stands for it, what has to run or stand still, what
 * is in the way. The car then says what it says (`senses.ts`).
 */
import type { NodeId, SlotId, Spot } from '../../src/sim/index.ts';
import type { Bench } from './bench.ts';
import type { Hands } from './hands.ts';
import type { Senses } from './senses.ts';
import { cap, list, lower, together } from './vary.ts';

/** What a part feels like to a hand that is after something, or to one that just rests there. */
export type Touch = 'heat' | 'buzz' | 'wet' | 'play' | 'all';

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

  /** The names of what can be seen from here, and nothing about it. */
  side(from: Spot): string {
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
    if (from === 'cabin') {
      return together(way, `You see the dials and the lamps, the wheel, the key, ${list([...zones.values()].flat())}.`);
    }
    const all = [...zones].map(([zone, names]) => `${cap(zone.replace(/^the /, ''))}: ${list(names)}.`);
    return together(way, this.say('side', 'From here you see all this.', 'You let the lamp wander.', 'This is what there is on this side.'), ...all);
  }

  look(slot: SlotId): string {
    const way = this.bench.go(this.bench.spots(slot));
    return together(way, this.senses.tell(this.bench.test<'look'>({ kind: 'look', slot })));
  }

  /** Along all of these with the lamp, for whatever has run out. Only what has gets a word. */
  search(slots: readonly SlotId[]): string {
    const { bench } = this;
    const told = slots.filter((slot) => bench.on(slot) && bench.covers(slot).length === 0)
      .map((slot) => this.senses.wet(bench.test<'look'>({ kind: 'look', slot }))).filter((one, i, all) => one !== '' && all.indexOf(one) === i);
    return together(this.say('search', 'You go along everything that holds water or oil, with the lamp close.', 'Lamp along the hoses, the pump, the radiator, the seams.'), ...told,
      told.length === 0 ? this.say('found nothing', 'All of it is dry.', 'Not a drop to be seen.') : '');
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
    const no = this.covered(slot) || this.off(slot);
    if (no !== '') return together(way, no);
    const { spins } = bench.slot(slot);
    if (what === 'play') return together(way, spins === true || slot === 'fan' ? this.still(() => senses.tell(bench.test<'play'>({ kind: 'play', slot }))) : senses.tell(bench.test<'play'>({ kind: 'play', slot })));
    if (bench.turning && (slot === 'belt' || slot === 'fan')) return together(way, `${cap(bench.the(slot))} is running. You like your fingers as they are.`);
    bench.live(0.3);
    const wants = what === 'all' ? ['heat', ...(bench.running ? ['buzz'] : []), 'wet'] : [what];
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
  warm(): string { return this.running(() => together(this.say('warming', 'You let it run and wait.', 'You sit down beside it and let it get warm.', 'It runs, and you drink a tea.'), this.senses.tell(this.bench.test<'warm'>({ kind: 'warm' })))); }
  wipeAndRun(): string { return this.running(() => this.senses.tell(this.bench.test<'wipe'>({ kind: 'wipe' }))); }

  private belt(): string | null { return this.bench.on(this.bench.spec.belt.slot) ? null : 'There is no belt on it. It lies on the cloth.'; }

  beltOff(): string {
    return this.belt() ?? this.running(() => together(this.say('belt off run', 'You slip the belt off, run it for half a minute, and put it back.', 'Belt off, engine on, half a minute, and everything back.'), this.senses.tell(this.bench.test<'beltoff'>({ kind: 'beltoff' }))));
  }

  /** Leads off a running engine, one after the other. Only of those that were pulled is anything said. */
  pull(cylinders: readonly number[]): string {
    return this.running(() => {
      const { mood, drops } = this.bench.test<'pull'>({ kind: 'pull' });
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
