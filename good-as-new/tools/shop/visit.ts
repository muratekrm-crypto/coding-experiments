/**
 * The people: they come in, answer, take your hand, pay, and come back. What they say is the game's;
 * what you say as well. Here is only the order in which it happens, and why something can't be said now.
 */
import { you } from '../../src/content/words/index.ts';
import { MOST } from '../../src/sim/job/bill.ts';
import type { Action, Amends, CauseId, Due, Grade, PersonId, Sentence, SlotId, ThingId, Visit } from '../../src/sim/index.ts';
import type { Given } from '../../src/sim/job/inside.ts';
import type { Ask, Proof } from '../../src/sim/people/types.ts';
import type { Bench } from './bench.ts';
import { SKIES } from './bench.ts';
import { CAUSES, DRIVERS, driverOf } from './deal.ts';
import type { Hands } from './hands.ts';
import type { News } from './news.ts';
import type { Senses } from './senses.ts';
import { cap, many, together } from './vary.ts';

/** What isn't new is called what it is. */
const SAYS_GRADE: Partial<Record<Grade, string>> = { used: 'It needs another one. Used, but good.', copy: 'It needs a new one. A copy, not from the factory.' };
const TOO_LITTLE = (price: number, cost: number): string => `For ${price}? The part alone costs you ${cost}. (Say it again if you mean it.)`;

const OPENS = 8 * 60;
const CLOSES = 18 * 60;

const COMES: Record<Due['how'], readonly string[]> = {
  wheels: ['The car rolls in by itself.', 'It comes in on its own wheels.'],
  pushed: ['The car is pushed in, by two men and a boy.', 'It is pushed through the gate.'],
  towed: ['The car hangs on the tow truck.', 'It comes in on the hook, nose up.'],
};

export class Visits {
  private readonly bench: Bench;
  private readonly hands: Hands;
  private readonly senses: Senses;
  private readonly news: News;

  constructor(bench: Bench, hands: Hands, senses: Senses, news: News) {
    this.bench = bench;
    this.hands = hands;
    this.senses = senses;
    this.news = news;
  }

  private say(key: string, ...shapes: readonly string[]): string { return this.bench.say(key, ...shapes); }
  private get name(): string { return this.bench.person(this.bench.visit!.who); }
  /** Whether they stand beside you. */
  get here(): boolean { return this.bench.job?.near.includes(this.bench.job.who) ?? false; }
  private get at(): string { return SPOKEN[this.bench.job!.stage]; }

  // -- Coming in -------------------------------------------------------------------------------

  /** A car nobody has seen, with something the matter, and whoever drives it. */
  arrive(who: PersonId, cause: CauseId | null, car = `${who}s`): string {
    const { bench } = this;
    const { state } = bench.game;
    bench.book.came.push({ car, who, cause, day: state.clock.day });
    bench.send({ type: 'car.arrive', car: { id: car, model: bench.book.deal.car, owner: who, odo: 60_000 } });
    if (cause !== null) bench.send({ type: 'car.break', car, cause });
    bench.send({ type: 'car.age', car, days: 1, driver: driverOf(who), weather: [bench.sky(state.clock.day)] });
    return this.open(car, who, `${this.sky()} A cream-coloured Keklik rolls in and stops over the pit. You lift the bonnet and prop it up.`);
  }

  private open(car: string, who: PersonId, scene: string): string {
    const { bench } = this;
    const { state } = bench.game;
    bench.heard.splice(0);
    bench.send({ type: 'job.open', car, who });
    this.take(state.jobs.at(-1)!.id);
    // "Fikret, the taxi driver, gets out."
    const whom = this.news.called(who).replace(/^(.*,.*)$/, '$1,');
    return together(scene, this.here ? this.say('gets out', `${cap(whom)} gets out.`, `Out gets ${whom.replace(/,$/, '')}.`) : `${cap(whom)} holds out the key.`);
  }

  /** This is the car you stand in front of now. Says so if somebody has only left the key. */
  take(job: number, fresh = false): string {
    const { bench } = this;
    const { state } = bench.game;
    bench.book.job = job;
    const { car } = bench.visit!;
    for (const id of Object.keys(state.cars)) if (state.cars[id]!.live.awake !== (id === car)) bench.send({ type: 'car.wake', car: id, awake: id === car });
    bench.send({ type: 'car.world', car, ambient: bench.sky(state.clock.day).day, rain: 0 });
    bench.book.spot = 'front';
    bench.book.it = [];
    return this.here ? '' : `${this.name} ${fresh ? 'holds out' : 'has left you'} the key.`;
  }

  /** What somebody who has come back holds in their hand. */
  thing(holds: Due['holds']): string {
    if (holds === null) return '';
    const what = holds.what === 'patch' ? `, and in one hand, ${this.bench.game.content.materials[holds.id]!.name}` : holds.what === 'part' ? ', and something wrapped in newspaper' : ', and a nut between two fingers';
    return `There is a look${what}.`;
  }

  private sky(): string {
    return { sun: 'Sun on the street.', grey: 'A grey morning.', rain: 'Rain on the tin roof.', snow: 'Snow in the street.' }[this.bench.weatherOn(this.bench.game.state.clock.day)];
  }

  /** Somebody new, once the last one has gone. */
  next(): string {
    const { bench } = this;
    if (bench.job !== null) return `One after the other. ${this.name}'s car still stands over the pit.`;
    const { state } = bench.game;
    const n = state.jobs.length;
    const free = DRIVERS.filter((who) => state.cars[`${who}s`] === undefined);
    if (free.length === 0) return 'Everybody in town who has a car has been here.';
    if (state.clock.minute > 16 * 60) return 'It is too late in the day to begin with another one. (Try: days 1)';
    return this.arrive(free[Math.floor(bench.chance(`next who ${n}`) * free.length)]!, CAUSES[Math.floor(bench.chance(`next what ${n}`) * CAUSES.length)]!);
  }

  // -- Talking ---------------------------------------------------------------------------------

  /** Nobody comes back from there because you wave. */
  private married(): string | null {
    const { job, game: { state: { people, clock, days } } } = this.bench;
    if (job === null || people[job.who]?.feast !== clock.day || days.callers.find((one) => one.job === job.id)?.stays !== true) return null;
    return this.say('town hall', `${this.name} is at the town hall by now, on foot.`, 'You wave across the street. Nobody there is getting married.');
  }

  private absent(): string | null {
    if (this.bench.job === null) return this.say('nobody', 'There is nobody here to talk to.', 'You say it to an empty street.', 'Nobody answers. Nobody is here.');
    return this.here ? null : this.say('not here', `${this.name} isn't here. You have the key, that is all.`, `${this.name} has gone out.`);
  }

  ask(what: Ask): string {
    const { bench } = this;
    // Who has left the key said all of it before going.
    if (bench.job === null) return this.absent()!;
    if (bench.job.asked.length >= 3) return this.say('asked enough', `${this.name} has answered three questions, and looks at the clock.`, `Three questions are enough for ${this.name}. The rest you'll have to ask the car.`);
    const asked = bench.job.asked.includes(what);
    bench.send({ type: 'job.ask', job: bench.job.id, ask: what });
    return `${asked ? 'You have asked that before.\n' : ''}${this.news.me(you.ASK[what])}`;
  }

  /** "Is this yours?" It is no question about the car, so nobody counts it. */
  whose(thing: ThingId): string {
    this.bench.send({ type: 'job.ask', job: this.bench.job!.id, ask: 'whose', thing });
    return this.news.me(this.bench.game.content.things[thing]!.trails === undefined ? you.WHOSE.one : you.WHOSE.many);
  }

  /** A rag, before somebody holds out a hand. */
  wipe(): string {
    this.bench.send({ type: 'job.wipe' });
    return this.say('wipe hands', 'You wipe your hands on the rag, finger by finger.', 'The rag, and then the other side of the rag.');
  }

  tea(): string {
    const none = this.absent();
    if (none !== null) return `${none} You drink the tea yourself.`;
    if (this.bench.job!.tea) return this.say('tea again', `${this.name} still has some.`, 'The glass is half full.');
    this.bench.send({ type: 'job.tea', job: this.bench.job!.id });
    return this.news.me(you.TEA);
  }

  away(): string {
    const none = this.absent();
    if (none !== null) return none;
    const job = this.bench.job!;
    if (job.stage === 'haggle') return "You have each other by the hand. That isn't the moment.";
    this.bench.send({ type: 'job.near', job: job.id, who: job.who, here: false });
    return together(this.news.me(you.AWAY), this.here ? '' : `\n${this.say('goes for a walk', `${this.name} looks at the car, and goes.`, `${this.name} goes off towards the tea house.`)}`).replace(' \n', '\n');
  }

  back(): string {
    const { job } = this.bench;
    if (job === null) return this.absent()!;
    if (this.here) return `${this.name} is right here.`;
    const married = this.married();
    if (married !== null) return married;
    this.bench.send({ type: 'job.near', job: job.id, who: job.who, here: true });
    return this.say('comes back', `You wave across the street. ${this.name} comes.`, `${this.name} comes back, and looks into the engine.`);
  }

  // -- What it is, and what it costs -----------------------------------------------------------

  /** `price` null: they look at you and wait for it. */
  claim(slot: SlotId | null, action: Action, price: number | null, grade: Grade = 'original'): string {
    const { bench } = this;
    const { job } = bench;
    if (job === null) return this.absent()!;
    if (job.stage === 'haggle' && !this.early) return `You have said a price, and ${this.name} still holds your hand. (hold, give, show something, clap, let go)`;
    if (job.owed) return 'This one is on you. You said you would put it right, and there is nothing to bargain about.';
    if (action === 'later') return this.later();
    if (slot === null && job.stage === 'work') return `You have shaken on ${job.price}, and something was wrong with it then.`;
    const lines = [job.claim, ...(job.also ?? [])].filter((one) => one !== null);
    if (job.stage !== 'talk' && lines.length > MOST && !lines.some((one) => one.slot === slot)) return `That would be the fourth thing. ${this.name} has heard enough for one day.`;
    const part = slot === null ? null : bench.the(slot);
    if (price === null) {
      return `${together(part === null ? '' : `You point at ${part}.`, this.news.me(SAYS_GRADE[grade] !== undefined && action === 'replace' ? SAYS_GRADE[grade]! : you.CLAIM[action]))}\n${this.say('how much', `${this.name} waits for a number.`, `"And how much," say the eyebrows of ${this.name}.`)} (Say it again with a price. ${this.usual(slot, action, grade)})`;
    }
    // Nobody works for less than the part has cost them without having been told so once.
    const cost = slot === null || action !== 'replace' ? 0 : this.cost(slot, grade);
    if (price > 0 && price < cost && bench.book.last !== TOO_LITTLE(price, cost)) return TOO_LITTLE(price, cost);
    return this.price(slot, action, price, grade);
  }

  /** Until the hands have gone up and down for the first time, all of it can still be said differently. */
  private get early(): boolean {
    const { job } = this.bench;
    return job?.shake?.count === 1 && job.extra == null && job.shown.length === 0;
  }

  /** The words, the number, and the hand put out with it. */
  price(slot: SlotId | null, action: Action, price: number, grade: Grade): string {
    const { bench } = this;
    const { id, claim } = bench.job!;
    const married = this.married();
    if (married !== null) return married;
    const again = claim !== null && claim.slot === slot && claim.action === action && bench.job!.stage === 'haggle';
    const back = this.here ? '' : `${this.back()}\n`;
    bench.send({ type: 'job.claim', job: id, slot, action, price: Math.round(price), ...(action === 'replace' ? { grade } : {}) });
    if (again) return this.news.me(`${Math.round(price)}, then.`);
    const words = action === 'replace' ? SAYS_GRADE[grade] ?? you.CLAIM.replace : you.CLAIM[action];
    return `${back}${slot === null ? '' : `${this.say('point', `You point at ${bench.the(slot)}.`, `You lay a finger on ${bench.the(slot)}.`)}\n`}${this.news.me(price > 0 ? `${words} ${Math.round(price)}.` : slot === null ? words : `${words} ${you.SAY.free}`)}`;
  }

  /** What the street would call right. Everybody in it knows these numbers, so you do too, and what the part costs you. */
  usual(slot: SlotId | null, action: Action, grade?: Grade): string {
    const fair = `In this street one takes about ${this.bench.fair(slot, action, grade)} for that.`;
    if (slot === null || action !== 'replace') return fair;
    return `${fair} The part costs you ${this.cost(slot, 'original')} new, ${this.cost(slot, 'copy')} as a copy, ${this.cost(slot, 'used')} used.`;
  }

  private cost(slot: SlotId, grade: Grade): number {
    const { bench } = this;
    return bench.game.content.prices!.kinds[bench.slot(slot).kind]!.part[grade];
  }

  /** "And the old one?" */
  old(give: Given): string {
    const { bench } = this;
    const job = bench.job!;
    const slot = job.old!.slot;
    if (give === 'cloth' && job.removed[slot] === undefined) return `${cap(bench.the(slot))} has never been off. There is nothing on the cloth that you could give away as the old one. (any one from the box, or: I threw it away)`;
    bench.send({ type: 'job.old_part', job: job.id, give });
    if (give === 'gone') return this.news.me('I threw it away.');
    return give === 'cloth' ? `You take the old one from the cloth and put it into the open hand.` : 'You put your hand into the box of old parts, and give away the first that looks about right.';
  }

  /** "I don't know yet. Leave it with me." */
  private later(): string {
    const { bench } = this;
    if (!this.here) return `${this.name} has left it with you anyway.`;
    bench.send({ type: 'job.claim', job: bench.job!.id, slot: null, action: 'later', price: 0 });
    return this.news.me(you.CLAIM.later);
  }

  show(what: Proof): string {
    const { job } = this.bench;
    if (job === null) return this.absent()!;
    if (job.stage !== 'haggle' || job.shake === null) return job.stage === 'talk' ? `Say first what it is and what it costs. Then ${this.name} will want to see something.` : 'That is settled. Nobody needs to see anything any more.';
    if (job.shake.middle !== null) return 'Too late to show anything. There are three hands on top of each other now.';
    if (job.shown.some((one) => one.what === what)) return `${this.name} has seen that.`;
    const { slot } = job.claim!;
    if (what === 'part' && slot !== null && this.bench.on(slot) && job.removed[slot] === undefined) return `${cap(this.bench.the(slot))} is still in the car. To show it you'd have to have it in your hand. (Take it off before you name the price.)`;
    this.bench.send({ type: 'job.show', job: job.id, what });
    return this.news.me(you.SHOW[what]);
  }

  shake(move: { move: 'hold' } | { move: 'give' } | { move: 'let go' } | { move: 'clap'; on: 'yours' | 'theirs' }): string {
    const { job } = this.bench;
    if (job === null) return this.absent()!;
    if (job.stage !== 'haggle' || job.shake === null) return job.stage === 'talk' ? 'Nobody is holding your hand yet. Say what it is, and what it costs.' : `That is behind you. You have shaken on ${job.price}.`;
    const { yours, theirs, middle } = job.shake;
    this.bench.send({ type: 'job.shake', job: job.id, ...move });
    if (move.move === 'clap') return this.say('clap', `Your other hand comes down on top: ${move.on === 'theirs' ? theirs : middle ?? yours}.`, `You clap on ${move.on === 'theirs' ? theirs : middle ?? yours}.`);
    if (move.move === 'let go') return 'You let go of the hand.';
    if (middle !== null) return move.move === 'give' ? 'You let yours sink, with the other two on top of it.' : 'You pull your hand out from under the other two.';
    return this.news.me(move.move === 'hold' ? `${yours}.` : `${job.shake.yours}, then.`);
  }

  /** What you can't do while they have your hand. */
  held(): string {
    this.bench.lacks++;
    this.bench.stuck = true;
    return this.say('held', `${this.name} has your right hand. First that. (hold, give, show something, clap, let go)`, `For that you'd need the hand that ${this.name} is holding.`);
  }

  // -- Giving it back --------------------------------------------------------------------------

  hand(said: Sentence, slot: SlotId | null): string {
    const { bench } = this;
    const { job } = bench;
    if (job === null) return this.absent()!;
    const married = this.married();
    if (married !== null) return married;
    const sentence = this.even ? 'free' : said;
    if (job.stage === 'haggle') return 'You still have each other by the hand.';
    if (job.stage === 'talk' && sentence !== 'free') return `You haven't said yet what it is and what it costs. ${this.name} would like to know that first. (For nothing you can give it back at any time.)`;
    if (sentence === 'more' && slot === null) return 'Something else is coming. What? Point at a part.';
    if (sentence === 'more' && job.claim === null) return 'First say what this one costs.';
    // They want nothing from you any more but the key.
    if (job.going !== undefined && job.stage === 'talk') return `${this.news.me(you.SAY.free)}\n${this.off()}`;
    const back = this.here ? '' : `${this.back()}\n`;
    // A price was named, and nothing came of it. Now there is none.
    if (job.stage === 'talk' && job.claim !== null) bench.send({ type: 'job.claim', job: job.id, ...(job.claim.action === 'later' ? { slot: null, action: 'nothing' } : { slot: job.claim.slot, action: job.claim.action }), price: 0 });
    // Somebody who has heard that nothing is wrong with it is on their way home already, and gone before an engine has started.
    const goes = job.homeIn !== undefined;
    const started = goes || bench.running ? '' : this.hands.start();
    const heard = goes ? '' : this.senses.tell(bench.test<'listen'>({ kind: 'listen', from: 'front' }));
    bench.book.spot = 'front';
    bench.send({ type: 'job.hand', job: job.id, say: sentence, ...(slot === null ? {} : { slot }) });
    const both = goes ? '' : `${together(this.say('together', 'You start it together.', 'The two of you stand at the open bonnet.', `${this.name} bends over the engine beside you.`), started, heard)}\n`;
    return `${back}${both}${slot === null ? '' : `You point at ${bench.the(slot)}.\n`}${this.news.me(job.unfound === true ? you.UNFOUND : you.SAY[sentence])}`;
  }

  /** You have looked, you don't know, and you say so. */
  unfound(): string {
    const { bench } = this;
    const job = bench.job!;
    if (job.later !== true) bench.send({ type: 'job.claim', job: job.id, slot: null, action: 'later', price: 0 });
    return this.hand('free', null);
  }

  off(): string {
    const { job } = this.bench;
    if (job === null) return this.absent()!;
    this.bench.send({ type: 'job.off', job: job.id });
    return 'You close the bonnet and hold out the key.';
  }

  /** Last time has been made good with money, and there is nothing left to talk about but the key. */
  get even(): boolean {
    const { job, game } = this.bench;
    return job?.stage === 'talk' && job.back !== null && job.claim === null && game.state.jobs.find(({ id }) => id === job.back)?.outcome === 'settled';
  }

  /** Whether they stand there about the last time, and it could still be put right. */
  get owing(): boolean {
    const { job, game } = this.bench;
    return job?.stage === 'talk' && job.back !== null && job.claim === null && !job.owed && this.here && game.state.jobs.find(({ id }) => id === job.back)?.outcome !== 'settled';
  }

  /** When they have come back about something. Or before they do. */
  amends(how: Amends): string {
    const { bench } = this;
    const { job } = bench;
    const { jobs } = bench.game.state;
    const old = job === null ? jobs.findLast((one) => one.outcome !== 'settled' && one.outcome !== 'left' && one.said !== null) : jobs.find((one) => one.id === job.back);
    if (old === undefined) return job === null ? 'There is nobody you owe anything.' : `${this.name} hasn't come about anything you did.`;
    if (old.outcome === 'settled') return 'That has been settled.';
    if (job !== null && job.stage !== 'talk') return 'You have settled on that already. Now it wants doing.';
    if ((how === 'deny' || how === 'charge') && (old.outcome === 'running' || old.outcome === 'held')) return 'Nobody has said a word against you.';
    if (how === 'sorry' && old.sorry) return 'You have said that. It takes more now.';
    bench.send({ type: 'job.amends', job: old.id, how });
    const told = this.news.me(you.AMENDS[how]);
    if (job === null) return `You go and find ${this.news.called(old.who)}.\n${told}`;
    // The money is back, or the hand taken: then the car is just a car that needs looking at again.
    return told;
  }

  /** You let whoever is thanking you just now do so. Null: nobody is. */
  nod(): string | null {
    const { bench } = this;
    const { here } = bench.game.state.echo;
    if (here === null) return null;
    bench.send({ type: 'echo.answer', how: 'nod' });
    return this.say('nod', `You nod. ${bench.person(here.who)} nods.`, 'You nod, and go on working.');
  }

  /** To whoever is thanking you, or else to whoever has brought the car. `slot` null: nobody could tell what. */
  own(slot: SlotId | null): string {
    const { bench } = this;
    const { job } = bench;
    const { echo: { here }, jobs } = bench.game.state;
    if (here === null && job === null) {
      const last = bench.visit;
      return last === null ? this.absent()! : `${this.name} isn't here to hear it. You could go over there. (say I'm sorry, or: give the money back)`;
    }
    if (here === null && !this.here) return `${this.absent()!} (call them back)`;
    if (job?.stage === 'haggle' && here === null) return this.held();
    if (slot === null && (here === null || jobs.find(({ id }) => id === here.job)!.claim?.slot == null)) return 'What was? Point at a part. (that was me, the belt)';
    const before = job?.price ?? null;
    bench.send(here === null ? { type: 'job.own', job: job!.id, slot: slot! } : { type: 'echo.answer', how: 'own', ...(slot === null ? {} : { slot }) });
    const after = job?.price ?? null;
    const less = before !== null && after !== null && after < before ? `\nThat takes ${before - after} off the bill. ${after} is left.` : '';
    // What they say to it comes before the sum.
    const heard = less === '' ? '' : `\n${this.news.tell()}`;
    return `${slot === null ? '' : `You point at ${bench.the(slot)}.\n`}${this.news.me(you.OWN)}${heard}${less}`;
  }

  // -- Days ------------------------------------------------------------------------------------

  /** What the street has for you until the evening. */
  private evening(): void {
    const { clock } = this.bench.game.state;
    while (clock.minute < CLOSES) {
      this.bench.street();
      this.bench.send({ type: 'clock.wait', minutes: Math.min(60, CLOSES - clock.minute) });
    }
  }

  /** Whether the car may stay here tonight. */
  private stays(): string | null {
    const { job } = this.bench;
    if (job === null || !this.here) return null;
    return job.stage === 'haggle' ? 'You have each other by the hand.' : `${this.name} is standing there, and would like to go home in that car. (You could say you don't know yet, and ask to keep it.)`;
  }

  /** The car stands in the cold, and you turn the key before anybody has touched it. */
  overnight(): string {
    const { bench } = this;
    const no = this.stays();
    if (no !== null) return no;
    const stopped = this.hands.stop();
    const { clock } = bench.game.state;
    const seen = bench.test<'overnight'>({ kind: 'overnight' });
    if (clock.minute < OPENS) bench.send({ type: 'clock.wait', minutes: OPENS - clock.minute });
    bench.send({ type: 'car.world', car: bench.carId, ambient: bench.sky(clock.day).night });
    return together(stopped, this.say('night', 'You pull down the shutter. In the night it is cold in here.', 'Shutter down, a night, shutter up.'), this.senses.tell(seen));
  }

  /** Everybody goes home and drives, and everybody sleeps. Ends early when somebody stands at the door. */
  days(count: number): string {
    const { bench } = this;
    const { state } = bench.game;
    const no = this.stays();
    if (no !== null) return no;
    if (bench.job !== null) this.hands.stop();
    let slept = 0;
    let due: Due | undefined;
    const told: string[] = [];
    const tell = (): void => {
      const text = this.news.street();
      if (text !== '') told.push(count > 1 ? `Day ${state.clock.day}. ${text}` : text);
    };
    for (; slept < count && due === undefined; slept++) {
      const sky = [SKIES[bench.weatherOn(state.clock.day)]];
      for (const [car, { owner }] of Object.entries(state.cars)) {
        if (state.jobs.some((one) => one.car === car && one.stage !== 'done')) continue;
        bench.send({ type: 'car.age', car, days: 1, driver: driverOf(owner), weather: sky });
      }
      // They have driven all day by now. Whoever has come to grief doesn't hoot.
      this.evening();
      tell();
      bench.send({ type: 'clock.sleep' });
      if (bench.job === null) due = state.desk.due.find(({ day }) => day <= state.clock.day);
    }
    bench.street();
    tell();
    const street = told.map((one) => `\n${one}`).join('');
    const nights = slept === 1 ? this.say('one night', 'You pull down the shutter. A night.', 'Evening, night, morning.') : `${cap(many(slept, 'day'))} go by.`;
    if (due === undefined) {
      const quiet = bench.job !== null ? `${this.name}'s car stands where it stood.` : this.say('nobody came', `Nobody has come back.`, `Of those you know, nobody stands at the door.`);
      return together(nights, this.sky(), quiet, bench.job === null ? '(Type "next" for another customer.)' : '') + street;
    }
    const { car, who, how, holds } = due;
    return `${together(nights, this.sky(), this.say(how, ...COMES[how]))}${street}\n${together(this.open(car, who, ''), this.thing(holds))}`;
  }

  /** "Şeref, from the tea house", as if you had never heard the name. */
  known(who: PersonId): string { return this.news.known(who); }

  /** Who stands beside you, and whose car it is. */
  present(): string {
    if (this.bench.job === null) return 'Nobody. You, and the clock.';
    return this.here ? `${this.name} stands beside the car.` : `${this.name}'s car is here. ${this.name} isn't.`;
  }

  /** What there is to do now with whoever is here. For `help`. */
  hint(): string {
    const { job } = this.bench;
    if (job === null) return 'Nobody is here. You can let days pass (days 3), or call the next one in (next).';
    const about = this.bench.game.state.jobs.find((one) => one.id === job.back);
    if (about?.outcome === 'settled' && job.stage === 'talk') return `That is made good. The car still stands here: say what it needs and what it costs, or let ${this.name} go home (send them home).`;
    if (about !== undefined && job.stage === 'talk') return `${this.name} has come back about something you did. You can put it right (fix it), give the money back, say you are sorry, say it wasn't you, or charge for it again.`;
    return this.at.replaceAll('NAME', this.name);
  }
}

const SPOKEN: Record<Visit['stage'], string> = {
  talk: 'Once you know what it is, point at the part and say what you will do and for how much, for example: tell them the horn needs a new one, 65.',
  haggle: 'NAME has your hand. Every shake you can hold, give a step, show something (part, strip, rag, rod), clap on your number or on theirs, or let go.',
  work: 'You have shaken on it. Do the work, then start it together and say one of four things: good as new, it will hold but not forever, something else is coming (and what), or no charge.',
  done: '',
};
