/**
 * What you can say to whoever has brought a car, in the order in which it has to be said. It knows the rules
 * and nothing of paper, mice or places, so whoever wants to live a visit without a picture talks through this.
 *
 *     const talk = new Talk(() => game);
 *     const visit = talk.with('hayri');               // whoever stands there about a car
 *     talk.wants(visit);                              // what they wait for: a word, a hand, an old part, their car
 *     talk.ask(visit, 'since'); talk.claim(visit, { slot: 'belt', action: 'adjust', price: 50 });
 *     talk.shake(visit, { move: 'hold' }); talk.say(visit, 'new');
 */
import type { Action, Amends, CarId, Command, Game, Grade, Move, PersonId, Sentence, SlotId, Visit } from '../../../../sim/index.ts';
import type { Given } from '../../../../sim/job/inside.ts';
import type { Ask, Proof } from '../../../../sim/people/types.ts';

export interface Word {
  /** Null for "nothing wrong with it" and "I don't know yet". */
  readonly slot: SlotId | null;
  readonly action: Action;
  readonly price: number;
  readonly grade?: Grade;
}

/** `amends`: they have come back about something. `word`: what it is, and what it costs. */
export type Wish = 'hand' | 'old' | 'amends' | 'word' | 'car';

/** Questions a visit, and lines on a job card. */
const [QUESTIONS, LINES] = [3, 3];

export class Talk {
  readonly #game: () => Game;

  constructor(game: () => Game) {
    this.#game = game;
  }

  get #state() {
    return this.#game().state;
  }

  #do(command: Command): void {
    this.#game().dispatch(command);
  }

  // ---- Who is here, and what for

  /** What a car stands here for. */
  about(car: CarId | null): Visit | null {
    return this.#state.jobs.findLast((one) => one.car === car && one.stage !== 'done') ?? null;
  }

  visit(id: number): Visit | null {
    return this.#state.jobs.find((one) => one.id === id && one.stage !== 'done') ?? null;
  }

  /** What somebody stands here for, if they do. */
  with(who: PersonId): Visit | null {
    return this.#state.jobs.findLast((one) => one.who === who && one.stage !== 'done' && one.near.includes(who)) ?? null;
  }

  /** What they wait for just now. */
  wants(visit: Visit): Wish {
    const { stage, old, back, claim, owed } = visit;
    if (stage === 'haggle') return 'hand';
    if (stage === 'work') return old?.how === 'waits' ? 'old' : 'car';
    const settled = back === null || this.#state.jobs.find(({ id }) => id === back)?.outcome === 'settled';
    return settled || claim !== null || owed ? 'word' : 'amends';
  }

  /** Somebody who has just thanked you, and waits a moment for what you make of it. */
  get thanks(): PersonId | null {
    return this.#state.echo.here?.who ?? null;
  }

  // ---- Asking

  /** Whether they answer that. What the car does they tell you as often as you like. */
  mayAsk({ asked }: Visit, what: Ask): boolean {
    return what === 'what' || (!asked.includes(what) && asked.filter((one) => one !== 'what').length < QUESTIONS);
  }

  ask({ id }: Visit, what: Ask): void {
    this.#do({ type: 'job.ask', job: id, ask: what });
  }

  // ---- What it is, and what it costs

  /** Whether there is still something to be said about what it is: until the hands have gone up and down once, and after that as long as there is room on the card. */
  mayClaim({ stage, going, owed, shake, extra, shown, claim, also = [] }: Visit): boolean {
    if (stage === 'done' || going !== undefined || owed) return false;
    if (stage === 'talk') return true;
    if (stage === 'haggle') return shake?.count === 1 && !extra && shown.length === 0;
    return claim?.slot != null && 1 + also.length < LINES;
  }

  claim({ id }: Visit, { slot, action, price, grade }: Word): void {
    this.#do({ type: 'job.claim', job: id, slot, action, price: Math.round(price), ...(action === 'replace' && grade !== undefined && { grade }) });
  }

  /** Whether there is something of the kind in your hands, and they haven't seen it. */
  mayShow({ claim, shake, shown, removed }: Visit, what: Proof): boolean {
    const slot = claim?.slot ?? null;
    return shake !== null && shake.middle === null && slot !== null && removed[slot] !== undefined && !shown.some((one) => one.what === what);
  }

  show({ id }: Visit, what: Proof): void {
    this.#do({ type: 'job.show', job: id, what });
  }

  shake({ id }: Visit, move: Move): void {
    this.#do({ type: 'job.shake', job: id, ...move });
  }

  // ---- Giving it back

  /** Whoever is out for a walk hears that you are done. Whoever has left you the key for the night has slept elsewhere. */
  fetch({ id, who, near }: Visit): void {
    const stays = this.#state.days.callers.some(({ job, stays: left }) => job === id && left === true);
    if (!stays && !near.includes(who)) this.#do({ type: 'job.near', job: id, who, here: true });
  }

  /** What you can say when you give it back. As long as nobody has shaken hands on anything there is only one thing. */
  maySay({ stage }: Visit): readonly Sentence[] {
    return stage === 'work' ? ['new', 'holds', 'more', 'free'] : ['free'];
  }

  /** They take it, or they say why not. */
  say({ id, stage, going }: Visit, say: Sentence, slot: SlotId | null = null): void {
    if (stage === 'talk' && going !== undefined) this.#do({ type: 'job.off', job: id });
    else this.#do({ type: 'job.hand', job: id, say, ...(slot !== null && { slot }) });
  }

  /** "Leave it with me." */
  later({ id }: Visit): void {
    this.#do({ type: 'job.claim', job: id, slot: null, action: 'later', price: 0 });
  }

  /** "It stays here tonight." Whoever has walked home, or has already said yes or no, hears that it takes a while. */
  tomorrow(visit: Visit): void {
    const caller = this.#state.days.callers.find(({ job, stage, stays }) => job === visit.id && stage === 'in' && stays === undefined);
    if (caller === undefined) this.later(visit);
    else this.#do({ type: 'day.overnight', visit: caller.id });
  }

  old({ id }: Visit, give: Given): void {
    this.#do({ type: 'job.old_part', job: id, give });
  }

  // ---- What was

  /** "That was me." To whoever thanks you for it, or else to whoever has brought the car. */
  own(visit: Visit | null, slot: SlotId | null): void {
    const { here } = this.#state.echo;
    if (here !== null && (visit === null || visit.who === here.who)) this.#do({ type: 'echo.answer', how: 'own', ...(slot !== null && { slot }) });
    else this.#do({ type: 'job.own', job: visit!.id, slot: slot! });
  }

  nod(): void {
    this.#do({ type: 'echo.answer', how: 'nod' });
  }

  /** They have come back about something, and this is what you do about it. */
  amends({ back }: Visit, how: Amends): void {
    this.#do({ type: 'job.amends', job: back!, how });
  }
}
