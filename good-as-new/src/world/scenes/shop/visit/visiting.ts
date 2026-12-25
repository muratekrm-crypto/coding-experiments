/**
 * A visit, with your own hands: you go up to people, point at things, slap the roof, and what can be said lies
 * before you on paper. Here is what a click means, and which paper it lays. What is said is in `talk.ts`, what
 * stands on the paper in `papers.ts`, and what a finger is on in `pointing.ts`.
 *
 * Whoever builds the real thing takes the place of `shakes`, `brings` or `heard`, and nothing else changes.
 */
import { SHAKE, SHOW } from '../../../../content/words/you.ts';
import { fairPrice } from '../../../../sim/index.ts';
import type { Action, GameEvent, Grade, SlotId, Visit } from '../../../../sim/index.ts';
import type { Ask } from '../../../../sim/people/types.ts';
import type { Heard } from '../../../../ui/papers/nod.ts';
import type { Shop } from '../../shop.ts';
import type { Part } from '../parts.ts';
import { Boxes } from './boxes.ts';
import type { Boxed } from './boxes.ts';
import { Evening } from './evening.ts';
import type { KeptEvening } from './evening.ts';
import { Giving } from './giving.ts';
import type { KeptGiving, Round } from './giving.ts';
import { Glance } from './glance.ts';
import { Hours } from './hours.ts';
import { Nail } from './nail.ts';
import { Key } from './key.ts';
import { BELT, Other, TURNS } from './other.ts';
import { actionsFor, headOf, linesOf, nameOf, priceOf, questionsFor } from './papers.ts';
import type { Papers } from './papers.ts';
import { Pointing } from './pointing.ts';
import { Seldom } from './seldom.ts';
import { Table } from './table.ts';
import type { Kept } from './table.ts';
import { Talk } from './talk.ts';

interface KeptVisit extends KeptGiving {
  readonly lies: Kept | null;
  readonly boxes: readonly Boxed[];
  readonly evening: KeptEvening;
}

/** What somebody holds out to you, for how long, how long they didn't get round to it, and how long they have been there without turning to you: null until they are. */
interface Held {
  readonly what: string;
  for: number;
  talks: number;
  turns: number | null;
  /** You have put it away. */
  away: boolean;
}

/** Seconds before what somebody holds out to you is before your eyes, and more for somebody who has come from the other end of the shop. */
const [HOLDS_OUT, WALKS] = [1.3, 4] as const;
/** And at most so much silence until somebody gets round to it whom an engine drowns out. */
const TALKS = 12;
/** Metres. One speaks to somebody across a car, and to nobody who has gone away. */
const GONE = 5.2;
/** Seconds between two looks at what a finger is on: a whole car is a lot of metal to ask in every frame. */
const ASKS = 0.1;

export class Visiting implements Part {
  readonly talk: Talk;
  readonly pointing: Pointing;
  readonly evening: Evening;
  readonly #shop: Shop;
  readonly #papers: Papers;
  readonly #table: Table;
  readonly #other: Other;
  readonly #giving: Giving;
  readonly #seldom: Seldom;
  readonly #key: Key;
  readonly #boxes: Boxes;
  readonly #hours: Hours;
  readonly #nail: Nail;
  /** What lay there when it was saved. */
  #again: Kept | null = null;
  #held: Held = { what: '', for: 0, talks: 0, turns: null, away: false };
  /** What the finger is on, and seconds until that is asked again. */
  #finger: { readonly on: SlotId | null; asks: number } = { on: null, asks: 0 };

  constructor(shop: Shop, papers: Papers) {
    [this.#shop, this.#papers] = [shop, papers];
    this.talk = new Talk(() => shop.game);
    this.pointing = new Pointing(shop, () => this.card());
    this.#table = new Table(() => shop.done());
    this.#other = new Other(shop, new Glance(shop.player, shop.stage.camera), this.pointing);
    const round: Round = { shop, papers, talk: this.talk, table: this.#table, other: this.#other };
    this.#giving = new Giving(round);
    this.#key = new Key(shop, this.#other);
    this.#seldom = new Seldom(round, () => this.#here, (heard) => this.heard(heard));
    this.#boxes = new Boxes(shop, this.talk, (slot, grade) => this.brings(slot, grade));
    this.evening = new Evening(shop, papers, (is, { answer, close }, then = () => {}) => this.#table.lay({ kept: { is, job: null }, close }, answer, then));
    this.#hours = new Hours(() => shop.game);
    this.#nail = new Nail(papers.hints, () => shop.player.input.bindings.keys('card'));
    this.pointing.meant = (slot) => this.#means(slot);
    shop.meant = (name, ray) => {
      const { lying } = this.#table;
      const slot = lying?.points?.() === true ? this.pointing.under(ray) : null;
      // Pointed at twice, a door is a door again.
      if (slot !== null && slot !== lying!.kept.slot) {
        this.#means(slot);
        return true;
      }
      return name !== null && this.meets(name);
    };
    shop.slaps = () => this.slaps();
  }

  /** What the car in the bay stands there for. */
  get #here(): Visit | null {
    return this.talk.about(this.#shop.cars.bay?.id ?? null);
  }

  /** Which paper lies there, for scripts. */
  get told(): object {
    return { lies: this.#table.lying?.kept ?? null, giving: this.#giving.on, boxes: this.#boxes.all.map(({ slot }) => slot), over: this.evening.over };
  }

  // ---- What a click means

  /** You go up to somebody. False if that is nobody who has come about a car. */
  meets(name: string): boolean {
    const visit = this.talk.with(name);
    if (visit === null) return false;
    // Whoever is spoken to turns round.
    this.#other.cast?.does({ type: 'you.asks', who: name });
    switch (this.talk.wants(visit)) {
      case 'hand': this.shakes(visit); break;
      case 'old': this.#old(visit); break;
      case 'amends': this.#seldom.amends(visit); break;
      case 'word': this.#asks(visit); break;
      case 'car': this.#giving.begins(visit); break;
    }
    return true;
  }

  /** Two slaps on the roof. */
  slaps(): void {
    const visit = this.#here;
    if (visit === null) this.#shop.day.give(this.#shop.cars.bay!.id);
    else if (visit.stage === 'haggle') this.shakes(visit);
    else if (this.talk.wants(visit) === 'old') this.#old(visit);
    else this.#giving.begins(visit);
  }

  /** The pad: off its nail, back to it, or once more over the car. */
  card(): void {
    const { lying } = this.#table;
    if (lying?.kept.is === 'card' || lying?.kept.is === 'bill') {
      const { pointer } = this.#shop.player;
      // The mouse is on the paper. Back it goes to the car.
      if (lying.points?.() === false && pointer.locked && pointer.mode === 'look') lying.hold!(false);
      else this.#table.away();
      return;
    }
    const visit = this.#here;
    if (visit === null || lying !== null) return;
    if (this.talk.mayClaim(visit)) this.#claims(visit);
    else if (visit.price !== null) this.#bill(visit);
  }

  #means(slot: SlotId): void {
    const { lying } = this.#table;
    if (lying?.part === undefined) return;
    lying.kept.slot = slot;
    lying.part(slot);
    const { pointer } = this.#shop.player;
    if (pointer.locked && pointer.mode === 'look') lying.hold?.(true);
  }

  // ---- What it lays there

  #asks(visit: Visit): void {
    const card = this.#papers.ask<Ask>({ questions: questionsFor(this.talk, visit), side: this.#other.side(visit.who) });
    this.#table.lay<Ask>({ kept: { is: 'asks', job: visit.id }, close: card.close }, card.answer, (what) => {
      if (what !== null) this.talk.ask(visit, what);
    });
  }

  #claims(visit: Visit, { slot: pointed = null, filled = null }: Pick<Kept, 'slot' | 'filled'> = {}): void {
    const { game } = this.#shop;
    const kept: Kept = { is: 'card', job: visit.id, slot: pointed };
    const { prices, cars } = game.content;
    const { slots } = cars[game.state.cars[visit.car]!.model]!;
    const usual = (action: Action, grade: Grade): number => fairPrice(prices!, kept.slot == null ? null : slots[kept.slot]!.kind, action, grade);
    const lines = visit.stage === 'work' ? linesOf(game, visit) : [];
    const card = this.#papers.verdict<Action>({ job: headOf(game, visit), actions: actionsFor(visit), usual, lines, side: this.#other.side(visit.who) });
    const part = (slot: SlotId): void => card.part(nameOf(game, visit, slot), priceOf(game, visit, slot));
    let holds = false;
    const hold = (on: boolean): void => card.hold(holds = on);
    this.#nail.taken();
    this.#table.lay({ kept, close: card.close, points: () => !holds, part, hold, filled: () => card.filled }, card.done, (said) => {
      if (said === null) return;
      const { action, price, grade } = said;
      if (action === 'later') this.talk.later(visit);
      else this.talk.claim(visit, { slot: action === 'nothing' ? null : kept.slot ?? null, action, price: price ?? 0, ...(grade !== undefined && { grade }) });
      const { glance, face } = this.#other;
      if (this.talk.wants(visit) === 'hand') glance.at(face(visit.who));
      // Nobody holds out a hand for that, but they do make a face.
      else glance.answers(face(visit.who));
    });
    if (pointed !== null) part(pointed);
    if (filled !== null) card.fill(filled);
  }

  #bill(visit: Visit): void {
    const { game } = this.#shop;
    const bill = this.#papers.bill({ job: headOf(game, visit), lines: linesOf(game, visit), side: this.#other.side(visit.who), held: true });
    this.#table.lay({ kept: { is: 'bill', job: visit.id }, close: bill.close }, bill.done.then(() => null), () => {});
  }

  #old(visit: Visit): void {
    this.#seldom.old(visit, (what) => {
      if (what === null) this.#held.away = true;
      else {
        this.talk.old(visit, what);
        this.#giving.saysAgain();
      }
    });
  }

  // ---- What others build. Until then it is a slip of paper, or done at once

  /** They have your hand. Ends in `talk.shake`, once or many times, and with a part off the cloth in between if you have one to show. */
  shakes(visit: Visit): void {
    const { yours, theirs } = visit.shake!;
    const slip = this.#papers.ask<'hold' | 'take' | 'off' | 'part'>({
      questions: [
        { id: 'hold', text: SHAKE.hold(yours) }, { id: 'take', text: SHAKE.take(theirs) }, { id: 'off', text: SHAKE.off },
        ...(this.talk.mayShow(visit, 'part') ? [{ id: 'part' as const, text: SHOW.part }] : []),
      ], side: this.#other.side(visit.who),
    });
    this.#table.lay({ kept: { is: 'hand', job: visit.id }, close: slip.close }, slip.answer, (what) => {
      if (what === null) this.#held.away = true;
      else if (what === 'part') this.talk.show(visit, what);
      else this.talk.shake(visit, what === 'hold' ? { move: 'hold' } : what === 'take' ? { move: 'clap', on: 'theirs' } : { move: 'let go' });
    });
  }

  /** Somebody brings a new one in its box. */
  brings(slot: SlotId, grade: Grade): void {
    this.#shop.hands.parts.bring(slot, grade);
  }

  /** Somebody has told you something, and waits for a nod. */
  heard<Id extends string>(heard: Heard<Id>): Promise<Id | null> {
    return this.#papers.hear(heard).answer;
  }

  // ---- What happens meanwhile

  hear(event: GameEvent): void {
    this.evening.hear(event);
    this.#hours.hear(event);
    this.#giving.hear(event);
    switch (event.type) {
      case 'job.agreed': return this.#boxes.agreed(this.talk.visit(event.job)!);
      case 'part.fitted': return this.#boxes.fitted(event.car, event.slot);
      case 'job.handed': case 'job.left':
        this.#boxes.gone(event.job);
        if (this.#table.lying?.kept.job === event.job) this.#table.away();
    }
  }

  step(dt: number): void {
    const visit = this.#here;
    this.#finger.asks -= dt;
    this.#other.glance.step(dt, visit === null ? null : this.#other.face(visit.who)());
    this.#hours.step(dt);
    this.#nail.step(dt, visit?.stage === 'talk' && visit.claim === null && this.#table.lying === null && this.#shop.player.rig.dock !== null);
    if (this.#again !== null) this.#comesBack(this.#again);
    this.#holdsOut(dt, visit);
    this.#seldom.step(dt, visit);
    this.#giving.step(dt);
    const { kept } = this.#table.lying ?? {};
    if (kept != null && kept.job !== null && (this.talk.visit(kept.job) === null || this.#left(kept))) this.#table.away();
    this.evening.step(dt);
    this.#key.step();
    const { lying } = this.#table;
    this.pointing.on = lying?.part !== undefined && (lying.kept.is === 'card' || lying.points!());
  }

  /** You have walked off while they were talking. */
  #left({ is, job }: Kept): boolean {
    if (is !== 'asks') return false;
    const at = this.#other.face(this.talk.visit(job!)!.who)();
    const { eye } = this.#shop.player.rig;
    return at !== null && Math.hypot(at.x - eye.x, at.z - eye.z) > GONE;
  }

  /** A hand that is held out stays there, whether for a price or for an old part. */
  #holdsOut(dt: number, visit: Visit | null): void {
    const wish = visit === null ? null : this.talk.wants(visit);
    const what = wish === 'hand' ? `hand ${visit!.id} ${visit!.shake!.count}` : wish === 'old' ? `old ${visit!.id}` : '';
    if (what !== this.#held.what) this.#held = { what, for: 0, talks: 0, turns: null, away: false };
    if (what === '' || this.#held.away || this.#table.lying !== null) return;
    const { who } = visit!;
    const { glance } = this.#other;
    // Whoever answers a number that hasn't been said yet hears it long after hands have been shaken on another one.
    if (this.#other.hasMore(who) && (this.#other.speaks || (this.#held.talks += dt) < TALKS)) return;
    this.#held.for += dt;
    // They come first, and hold it out then.
    if (this.#held.turns === null) {
      if (this.#held.for < HOLDS_OUT || (!glance.stands && this.#held.for < HOLDS_OUT + WALKS) || !this.#other.meets(dt, who, wish === 'hand' ? BELT : 0)) return;
      this.#held.turns = 0;
    }
    // And with a face, not with an ear.
    if ((this.#held.turns += dt) < TURNS && !this.#other.isTurned(who)) return;
    glance.at(this.#other.face(who));
    if (wish === 'hand') this.shakes(visit!);
    else this.#old(visit!);
  }

  view(): void {
    const { player: { input, pointer, rig }, things } = this.#shop;
    const { lying } = this.#table;
    if (lying?.points?.() !== true) this.#finger = { on: null, asks: 0 };
    else if (this.#finger.asks <= 0) this.#finger = { on: this.pointing.under(pointer.ray()), asks: ASKS };
    const slot = this.#finger.on;
    const visit = slot === null ? null : this.talk.visit(lying!.kept.job!);
    this.#papers.tag.show(visit === null ? null : nameOf(this.#shop.game, visit, slot!), pointer.at.x, pointer.at.y);
    if (this.#papers.covered) return;
    if (input.pressed('card')) this.card();
    if (!input.pressed('lean')) return;
    // Whoever looks at somebody and leans towards them means them, and not the car behind their back.
    const who = things.under(pointer.ray())?.name;
    if (who === undefined || this.talk.with(who) === null || (rig.dock !== null && rig.way === null)) return;
    this.#shop.player.leave();
    this.meets(who);
  }

  // ---- Saves

  keep(): KeptVisit {
    const { lying } = this.#table;
    const lies = lying === null ? this.#again : { ...lying.kept, ...(lying.filled !== undefined && { filled: lying.filled() }) };
    return structuredClone({ lies, ...this.#giving.keep(), boxes: this.#boxes.all, evening: this.evening.keep() });
  }

  stand(all: unknown): void {
    const { lies = null, boxes = [], evening, ...giving } = structuredClone((all ?? {}) as Partial<KeptVisit>);
    this.#table.away();
    this.#again = lies;
    this.#held = { what: '', for: 0, talks: 0, turns: null, away: false };
    this.#giving.stand(giving);
    this.#boxes.stand(boxes);
    this.evening.stand(evening);
  }

  /** What was said is said, and what was only held is held again. */
  #comesBack(kept: Kept): void {
    const { is, job, slot = null } = kept;
    this.#again = null;
    if (is === 'tin') return this.evening.tin();
    // The weeks go on by themselves.
    if (is === 'leaves') return this.#shop.game.state.days.stage === 'gap' ? undefined : this.evening.calendar();
    const visit = this.talk.visit(job!);
    if (visit === null) return;
    switch (is) {
      case 'asks': return this.#asks(visit);
      case 'card': return this.#claims(visit, kept);
      case 'bill': return this.#bill(visit);
      case 'says': return this.#giving.says(visit, slot);
      case 'amends': return this.#seldom.amends(visit);
      case 'hand': return this.shakes(visit);
      case 'old': return this.#old(visit);
      case 'notes': return this.#seldom.notes(visit);
    }
  }

  stop(): void {
    this.#table.away();
    this.evening.stop();
    this.#seldom.stop();
    this.pointing.stop();
  }
}
