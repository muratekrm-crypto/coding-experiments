/** One customer, one car, and you. Everything a rule needs to be tried on, in few words. */
import type { Act, Action, Amends, Ask, BoltId, CarId, CauseId, Command, Facts, Grade, LineId, PersonId, Proof, Said, Sentence, SlotId, Visit } from '../../src/sim/index.ts';
import { manage, renew, work } from '../../tools/sim/hands.ts';
import { at, comeIn, FAULTS, giveBack, jobOn, nights, shop } from './shop.ts';
import type { Shop } from './shop.ts';

export interface Setting {
  seed?: number;
  /** For how long it has been like that. */
  days?: number;
  /** What has happened before they come in. */
  first?: (one: Scene) => void;
}

/** A fault you can see at once, and tape hides it for a day or two. */
export const LEAD = 'lead_cracked';

export class Scene {
  own: Shop;
  who: PersonId;
  car: CarId;

  constructor(who: PersonId, cause: CauseId | null, { seed = 1, days = 1, first }: Setting = {}) {
    this.own = shop(seed);
    this.who = who;
    this.car = `${who}s`;
    this.do({ type: 'car.arrive', car: { id: this.car, model: 'keklik', owner: who, odo: 60_000 } });
    first?.(this);
    comeIn(this.own, who, cause, { days });
  }

  get job(): Visit { return jobOn(this.own.game, this.car); }
  get person() { return this.own.game.state.people[this.who]!; }
  get state() { return this.own.game.state; }
  /** What isn't as you said, and who knows. */
  get gaps() { return this.job.truth.map(({ what }) => what); }
  known(who: PersonId = this.who) { return this.job.truth.filter(({ known }) => known.includes(who)).map(({ what }) => what); }

  do(command: Command): void { this.own.do(command); }
  /** Does something to the car, and whatever has to be done before. */
  act(...acts: Act[]): void {
    const hands = at(this.own, this.car);
    for (const act of acts) work(hands, ...manage(hands, act));
  }
  /** One turn too many. It creaks, it gives, and then the thread is gone. */
  strip(bolt: BoltId): void { for (let pull = 0; pull < 3; pull++) this.act({ type: 'bolt.turn', bolt, to: 1.45 }); }
  /** The same, but it wasn't you. */
  others(by: PersonId, act: Act): void { this.do({ ...act, car: this.car, by }); }
  /** A new one, or not so new, and everything back on. */
  fit(slot: SlotId, grade: Grade = 'original'): void { renew(at(this.own, this.car), slot, grade); }
  look(slot: SlotId): void { this.do({ type: 'car.test', car: this.car, by: 'you', test: { kind: 'look', slot } }); }
  slot(cause: CauseId): SlotId { return FAULTS[cause]!.slot(at(this.own, this.car)); }
  mend(cause: CauseId, slot = this.slot(cause)): void { FAULTS[cause]!.mend(at(this.own, this.car), slot); }
  botch(cause: CauseId, slot = this.slot(cause)): void { FAULTS[cause]!.botch(at(this.own, this.car), slot); }

  ask(what: Ask): void { this.do({ type: 'job.ask', job: this.job.id, ask: what }); }
  claim(slot: SlotId | null, action: Action, price: number): void { this.do({ type: 'job.claim', job: this.job.id, slot, action, price }); }
  show(what: Proof): void { this.do({ type: 'job.show', job: this.job.id, what }); }
  /** Claims it, and shakes on whatever they say. */
  agree(slot: SlotId | null, action: Action, price: number): void {
    this.claim(slot, action, price);
    if (this.job.stage === 'haggle') this.do({ type: 'job.shake', job: this.job.id, move: 'clap', on: 'theirs' });
  }
  alone(): void { this.do({ type: 'job.near', job: this.job.id, who: this.who, here: false }); }
  hand(say: Sentence, slot?: SlotId): void { this.do({ type: 'job.hand', job: this.job.id, say, ...(slot === undefined ? {} : { slot }) }); }
  /** The same, and once more to whoever has a question first. */
  say(say: Sentence, slot?: SlotId): void { giveBack(this.own, this.job.id, say, slot); }
  nights(count: number): void { nights(this.own, count); }
  /** They stand there again. */
  back(): void { this.do({ type: 'job.open', car: this.car, who: this.who }); }
  amends(how: Amends, job = this.job.back ?? this.job.id): void { this.do({ type: 'job.amends', job, how }); }

  said(): Said[] { return this.own.heard.filter((event) => event.type === 'line.said'); }
  /** What they said last with this line, if anybody has said it at all. */
  find<L extends LineId>(line: L): Facts[L] | undefined {
    return this.said().findLast((one) => one.line === line)?.facts as unknown as Facts[L] | undefined;
  }
}

/** Tape while nobody is looking, and "good as new". */
export function lied(who: PersonId, setting?: Setting): Scene {
  const one = new Scene(who, LEAD, setting);
  const slot = one.slot(LEAD);
  one.look(slot);
  one.agree(slot, 'replace', 30);
  one.alone();
  one.botch(LEAD, slot);
  one.say('new');
  return one;
}
