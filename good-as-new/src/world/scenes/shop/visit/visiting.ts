/**
 * A visit, with your own hands: you go up to people, point at things, slap the roof, and what can be said lies
 * before you on paper. Here is what a click means, which one paper lies there, and what comes after it. What is
 * said is in `talk.ts`, what stands on the paper in `papers.ts`, and what a finger is on in `pointing.ts`.
 *
 * Whoever builds the real thing takes the place of `shakes`, `brings` or `heard`, and nothing else changes.
 */
import type { Vector3 } from 'three';
import { NOD } from '../../../../content/ui.ts';
import { OWN, SHAKE, SHOW } from '../../../../content/words/you.ts';
import { fairPrice } from '../../../../sim/index.ts';
import type { Action, GameEvent, Grade, PersonId, Sentence, SlotId, Visit } from '../../../../sim/index.ts';
import type { Given } from '../../../../sim/job/inside.ts';
import type { Ask } from '../../../../sim/people/types.ts';
import { amends } from '../../../../ui/papers/door.ts';
import type { Heard } from '../../../../ui/papers/nod.ts';
import type { Claimed } from '../../../../ui/papers/verdict.ts';
import type { Cast } from '../../cast.ts';
import type { Shop } from '../../shop.ts';
import type { Part } from '../parts.ts';
import { Book } from './book.ts';
import { Evening } from './evening.ts';
import type { KeptEvening } from './evening.ts';
import { actionsFor, costOf, goodbyesFor, headOf, linesOf, nameOf, priceOf, questionsFor } from './papers.ts';
import type { Papers } from './papers.ts';
import { Glance } from './glance.ts';
import { Hours } from './hours.ts';
import { Pointing } from './pointing.ts';
import { Talk } from './talk.ts';

/** What lies there, as a save knows it. */
interface Kept {
  readonly is: 'asks' | 'card' | 'bill' | 'says' | 'amends' | 'hand' | 'old' | 'notes' | 'tin' | 'leaves';
  /** Whose visit it is about. Nobody's: the tin, the calendar. */
  readonly job: number | null;
  /** What you had pointed at. */
  slot?: SlotId | null;
  /** What was ticked on the card, and the price beside it. */
  filled?: Claimed<Action> | null;
}

interface Lying {
  readonly kept: Kept;
  close(): void;
  /** It wants to know what you point at. */
  readonly points?: () => boolean;
  part?(slot: SlotId): void;
  /** Whether a caught mouse is on the paper, or turns the head. */
  hold?(on: boolean): void;
  filled?(): Claimed<Action> | null;
}

/** You give a car back: the engine has to run, and both of you listen for a while. */
interface Giving {
  readonly job: number;
  for: number;
  heard: number;
}

/** What you have said and they haven't answered yet, because they want to see the old part first. */
interface Said {
  readonly job: number;
  readonly say: Sentence;
  readonly slot: SlotId | null;
  /** Seconds until you say it once more, as soon as they have the part. */
  left: number | null;
}

interface KeptVisit {
  readonly lies: Kept | null;
  readonly giving: Giving | null;
  readonly said: Said | null;
  /** The engine was started for that, and is to be stopped if nothing comes of it. */
  readonly started: boolean;
  /** New parts in their boxes, that have been brought and are in no car yet. */
  readonly boxes: readonly { readonly job: number; readonly slot: SlotId; readonly grade: Grade }[];
  readonly evening: KeptEvening;
}

/** Revolutions a minute of an engine that runs, and seconds one listens to it, or waits for it to start. */
const [RUNS, LISTENS, STARTS] = [300, 2.4, 5] as const;
/** And seconds more, for somebody who has come from the other end of the shop. */
const WALKS = 4;
/** Metres from the chin to the belt. Whoever has a number in the air is looked at with everything he has: face, hand and all. */
const BELT = 0.5;
/** Seconds between two looks whether somebody who is asked to come over can be seen now, and at most until they are there. */
const [LOOKS, COMES] = [0.5, 12] as const;
/** Seconds before what somebody holds out to you is before your eyes: they are still talking. */
const HOLDS_OUT = 1.3;
/** And at most so much silence until somebody gets round to it whom an engine drowns out. */
const TALKS = 12;
/** And before one notices that somebody who has thanked you is still standing there. */
const THANKS = 1.2;
/** Metres. One speaks to somebody across a car, and to nobody who has gone away. */
const GONE = 5.2;

/** Seconds between two looks at what a finger is on: a whole car is a lot of metal to ask in every frame. */
const ASKS = 0.1;

export class Visiting implements Part {
  readonly talk: Talk;
  readonly pointing: Pointing;
  readonly evening: Evening;
  readonly #book: Book;
  readonly #glance: Glance;
  readonly #hours: Hours;
  readonly #shop: Shop;
  readonly #papers: Papers;
  #lying: Lying | null = null;
  #giving: Giving | null = null;
  #said: Said | null = null;
  #started = false;
  #boxes: KeptVisit['boxes'] = [];
  /** What lay there when it was saved. */
  #again: Kept | null = null;
  /** What somebody holds out to you, for how long, how long they didn't get round to it, and whether you have put it away. */
  #held = { what: '', for: 0, talks: 0, away: false };
  /** Who stands there after a thank-you, and for how long already. */
  #thanks: { readonly who: PersonId | null; for: number } = { who: null, for: 0 };
  /** What the finger is on, and seconds until that is asked again. */
  #finger: { readonly on: SlotId | null; asks: number } = { on: null, asks: 0 };
  /** Seconds since somebody was asked to come over, because there is a car between you. 0: nobody was. */
  #comes = 0;
  /** Seconds until an engine that they won't have like that is switched off. */
  #stops = 0;

  constructor(shop: Shop, papers: Papers) {
    [this.#shop, this.#papers] = [shop, papers];
    this.talk = new Talk(() => shop.game);
    this.pointing = new Pointing(shop, () => this.card());
    this.evening = new Evening(shop, papers, (is, { answer, close }, then = () => {}) => this.#lays({ kept: { is, job: null }, close }, answer, then));
    this.#book = new Book(shop, papers, () => {
      this.#cast!.does({ type: 'you.takes', what: 'notebook' });
      this.#notes(this.#here!);
    });
    this.#glance = new Glance(shop.player, shop.stage.camera);
    this.#hours = new Hours(() => shop.game);
    this.pointing.meant = (slot) => this.#means(slot);
    shop.meant = (name, ray) => {
      const lying = this.#lying;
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

  get #cast(): Cast | undefined {
    return this.#shop.part('cast') as Cast | undefined;
  }

  /** What the car in the bay stands there for. */
  get #here(): Visit | null {
    return this.talk.about(this.#shop.cars.bay?.id ?? null);
  }

  /** Which paper lies there, for scripts. */
  get told(): object {
    return { lies: this.#lying?.kept ?? null, giving: this.#giving !== null, boxes: this.#boxes.map(({ slot }) => slot), over: this.evening.over };
  }

  // ---- What a click means

  /** You go up to somebody. False if that is nobody who has come about a car. */
  meets(name: string): boolean {
    const visit = this.talk.with(name);
    if (visit === null) return false;
    // Whoever is spoken to turns round.
    this.#cast?.does({ type: 'you.asks', who: name });
    switch (this.talk.wants(visit)) {
      case 'hand': this.shakes(visit); break;
      case 'old': this.#old(visit); break;
      case 'amends': this.#amends(visit); break;
      case 'word': this.#asks(visit); break;
      case 'car': this.gives(visit); break;
    }
    return true;
  }

  /** Two slaps on the roof. */
  slaps(): void {
    const visit = this.#here;
    if (visit === null) this.#shop.day.give(this.#shop.cars.bay!.id);
    else if (visit.stage === 'haggle') this.shakes(visit);
    else if (this.talk.wants(visit) === 'old') this.#old(visit);
    else this.gives(visit);
  }

  /** The pad: off its nail, back to it, or once more over the car. */
  card(): void {
    const lying = this.#lying;
    if (lying?.kept.is === 'card' || lying?.kept.is === 'bill') {
      const { pointer } = this.#shop.player;
      // The mouse is on the paper. Back it goes to the car.
      if (lying.points?.() === false && pointer.locked && pointer.mode === 'look') lying.hold!(false);
      else this.#away();
      return;
    }
    const visit = this.#here;
    if (visit === null || lying !== null) return;
    if (this.talk.mayClaim(visit)) this.#claims(visit);
    else if (visit.price !== null) this.#bill(visit);
  }

  #means(slot: SlotId): void {
    const lying = this.#lying;
    if (lying?.part === undefined) return;
    lying.kept.slot = slot;
    lying.part(slot);
    const { pointer } = this.#shop.player;
    if (pointer.locked && pointer.mode === 'look') lying.hold?.(true);
  }

  // ---- The one paper that lies there

  /** `then`: what comes after it, or null if you have put it away. */
  #lays<T>(lying: Lying, answer: Promise<T | null>, then: (what: T | null) => void): void {
    this.#away();
    this.#lying = lying;
    void answer.then((what) => {
      // The game has taken it away, and nobody has said anything.
      if (this.#lying !== lying) return;
      this.#lying = null;
      then(what);
      this.#shop.done();
    });
  }

  #away(): void {
    const lying = this.#lying;
    this.#lying = null;
    lying?.close();
  }

  readonly #faceOf = (who: PersonId) => (): Vector3 | null => this.#cast?.troupe.face(who) ?? null;

  /** Whether one would talk to the hat of somebody, or to nothing at all. A head turns just above the chin. `down`: and how far below that one wants to see them. */
  #hidden(who: PersonId, down = 0): boolean {
    const chin = this.#faceOf(who)();
    if (chin === null) return false;
    const { eye } = this.#shop.player.rig;
    return this.pointing.hides(eye, chin) || (down > 0 && this.pointing.hides(eye, chin.setY(chin.y - down)));
  }

  /** Nobody talks across a roof: they come over first. True once they are there, or as good as. */
  #meets(dt: number, who: PersonId, down = 0): boolean {
    if (this.#comes === 0) {
      if (!this.#hidden(who, down)) return true;
      this.#cast!.does({ type: 'you.tells', who, across: true });
    }
    const before = this.#comes;
    this.#comes += dt;
    // They finish their sentence first, and stand there as if they weren't coming.
    const looks = Math.floor(before / LOOKS) < Math.floor(this.#comes / LOOKS);
    if (this.#comes < COMES && (!this.#glance.stands || !looks || this.#hidden(who, down))) return false;
    this.#comes = 0;
    return true;
  }

  /** The side on which nobody's face is. */
  #side(who: PersonId): 'left' | 'right' {
    const face = this.#faceOf(who)();
    return face !== null && this.#glance.side(face) === 'right' ? 'left' : 'right';
  }

  #asks(visit: Visit): void {
    const card = this.#papers.ask<Ask>({ questions: questionsFor(this.talk, visit), side: this.#side(visit.who) });
    this.#lays<Ask>({ kept: { is: 'asks', job: visit.id }, close: card.close }, card.answer, (what) => {
      if (what !== null) this.talk.ask(visit, what);
    });
  }

  #claims(visit: Visit, { slot: pointed = null, filled = null }: Pick<Kept, 'slot' | 'filled'> = {}): void {
    const { game } = this.#shop;
    const kept: Kept = { is: 'card', job: visit.id, slot: pointed };
    const { prices, cars } = game.content;
    const { slots } = cars[game.state.cars[visit.car]!.model]!;
    const usual = (action: Action, grade: Grade): number => fairPrice(prices!, kept.slot == null ? null : slots[kept.slot]!.kind, action, grade);
    const card = this.#papers.verdict<Action>({ job: headOf(game, visit), actions: actionsFor(visit), usual, lines: visit.stage === 'work' ? linesOf(game, visit) : [], side: this.#side(visit.who) });
    const part = (slot: SlotId): void => card.part(nameOf(game, visit, slot), priceOf(game, visit, slot));
    let holds = false;
    const hold = (on: boolean): void => card.hold(holds = on);
    this.#lays({ kept, close: card.close, points: () => !holds, part, hold, filled: () => card.filled }, card.done, (said) => {
      if (said === null) return;
      const { action, price, grade } = said;
      if (action === 'later') return this.talk.later(visit);
      this.talk.claim(visit, { slot: action === 'nothing' ? null : kept.slot ?? null, action, price: price ?? 0, ...(grade !== undefined && { grade }) });
      if (this.talk.wants(visit) === 'hand') this.#glance.at(this.#faceOf(visit.who));
    });
    if (pointed !== null) part(pointed);
    if (filled !== null) card.fill(filled);
  }

  #bill(visit: Visit): void {
    const { game } = this.#shop;
    const bill = this.#papers.bill({ job: headOf(game, visit), lines: linesOf(game, visit), side: this.#side(visit.who), held: true });
    this.#lays({ kept: { is: 'bill', job: visit.id }, close: bill.close }, bill.done.then(() => null), () => {});
  }

  #old(visit: Visit): void {
    const { slot } = visit.old!;
    const box = this.#papers.old({ part: nameOf(this.#shop.game, visit, slot), cloth: visit.removed[slot] !== undefined });
    this.#lays<Given>({ kept: { is: 'old', job: visit.id }, close: box.close }, box.given, (what) => {
      if (what === null) this.#held.away = true;
      else {
        this.talk.old(visit, what);
        if (this.#said !== null) this.#said.left = HOLDS_OUT;
      }
    });
  }

  #notes(visit: Visit): void {
    const book = this.#book.open(visit);
    if (book !== null) this.#lays({ kept: { is: 'notes', job: visit.id }, close: book.close }, book.back.then(() => null), () => {});
  }

  #amends(visit: Visit): void {
    const board = this.#papers.say({ sentences: amends(), back: true, side: this.#side(visit.who) });
    const kept: Kept = { is: 'amends', job: visit.id };
    this.#lays({ kept, close: board.close, ...this.#pointed(board, visit) }, board.said, (what) => {
      if (what === 'own') this.talk.own(visit, kept.slot!);
      else if (what === 'tomorrow') this.talk.tomorrow(visit);
      else if (what !== null) this.talk.amends(visit, what);
    });
  }

  #pointed(board: ReturnType<Papers['say']>, visit: Visit): Pick<Lying, 'points' | 'part' | 'hold'> {
    let holds = false;
    return {
      points: () => board.pointing && !holds,
      part: (slot) => board.part(nameOf(this.#shop.game, visit, slot)),
      hold: (on) => board.hold(holds = on),
    };
  }

  // ---- What others build. Until then it is a slip of paper, or done at once

  /** They have your hand. Ends in `talk.shake`, once or many times, and with a part off the cloth in between if you have one to show. */
  shakes(visit: Visit): void {
    const { yours, theirs } = visit.shake!;
    const slip = this.#papers.ask<'hold' | 'take' | 'off' | 'part'>({
      questions: [
        { id: 'hold', text: SHAKE.hold(yours) }, { id: 'take', text: SHAKE.take(theirs) }, { id: 'off', text: SHAKE.off },
        ...(this.talk.mayShow(visit, 'part') ? [{ id: 'part' as const, text: SHOW.part }] : []),
      ], side: this.#side(visit.who),
    });
    this.#lays({ kept: { is: 'hand', job: visit.id }, close: slip.close }, slip.answer, (what) => {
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

  /** Somebody has thanked you for something, stands there, and says nothing for a moment. Neither do you have to. */
  #thanked(dt: number): void {
    const who = this.talk.thanks;
    if (who !== this.#thanks.who) this.#thanks = { who, for: 0 };
    if (who === null || (this.#cast?.speaker ?? null) !== null) return;
    const before = this.#thanks.for;
    this.#thanks.for += dt;
    if (before > THANKS || this.#thanks.for <= THANKS) return;
    const name = this.#shop.game.content.people?.[who]?.name ?? who;
    void this.heard({ spoken: { who, name, text: '…' }, answers: [{ id: 'nod', text: NOD }, { id: 'own', text: OWN }] }).then((what) => {
      if (what === null || this.talk.thanks !== who) return;
      if (what === 'own') this.talk.own(this.talk.with(who), null);
      else this.talk.nod();
    });
  }

  // ---- Giving it back

  /** Both of you listen first. */
  gives(visit: Visit): void {
    if (this.#giving?.job === visit.id || this.#lying?.kept.is === 'says') return;
    this.#away();
    this.#stops = 0;
    this.#giving = { job: visit.id, for: 0, heard: 0 };
    // He can come over while both listen.
    if (this.#hidden(visit.who)) this.#cast!.does({ type: 'you.tells', who: visit.who, across: true });
  }

  get #runs(): boolean {
    return (this.#shop.cars.bay?.signals.rpm ?? 0) > RUNS;
  }

  #key(car: string, wish: 'start' | 'stop'): void {
    if (this.#cast?.asks(car, wish) !== true) this.#shop.game.dispatch({ type: 'car.wish', car, by: 'owner', wish });
  }

  #listens(dt: number): void {
    const giving = this.#giving!;
    const visit = this.talk.visit(giving.job);
    if (visit === null || this.#shop.cars.bay?.id !== visit.car) {
      this.#giving = null;
      return;
    }
    if (giving.for === 0 && !this.#runs) {
      this.#started = true;
      this.#key(visit.car, 'start');
    }
    giving.for += dt;
    if (this.#runs) giving.heard += dt;
    // One that won't start has said what there is to say about it.
    if (giving.heard < LISTENS && (giving.heard > 0 || giving.for < STARTS)) return;
    // Whoever is still on his way to the wing has no side yet that a paper could keep clear of.
    if ((!this.#glance.stands && giving.for < STARTS + WALKS) || !this.#meets(dt, visit.who)) return;
    this.#giving = null;
    this.#glance.beside(this.#faceOf(visit.who));
    this.#cast?.does({ type: 'you.tells', who: visit.who, across: false });
    this.#says(visit);
  }

  #says(visit: Visit, slot: SlotId | null = null): void {
    const { game } = this.#shop;
    const board = this.#papers.say({ sentences: goodbyesFor(this.talk, game, visit), back: true, side: this.#side(visit.who) });
    const kept: Kept = { is: 'says', job: visit.id, slot };
    this.#lays({ kept, close: board.close, ...this.#pointed(board, visit) }, board.said, (what) => {
      switch (what) {
        case null: return this.#quiet();
        case 'own':
          this.talk.own(visit, kept.slot!);
          return this.gives(visit);
        case 'tomorrow':
          this.#quiet();
          return this.talk.tomorrow(visit);
        default:
          this.#said = { job: visit.id, say: what, slot: what === 'more' ? kept.slot! : null, left: null };
          this.talk.say(visit, what, this.#said.slot);
      }
    });
    if (slot !== null) board.part(nameOf(game, visit, slot));
  }

  /** They have what they wanted to see. What you had said still stands. */
  #saysAgain({ job, say, slot }: Said): void {
    this.#said = null;
    const visit = this.talk.visit(job);
    if (visit !== null) this.talk.say(visit, say, slot);
  }

  /** Nobody works on an engine that turns, and nobody pays for the petrol. */
  #quiet(): void {
    const { bay } = this.#shop.cars;
    if (this.#started && bay !== null) this.#key(bay.id, 'stop');
    this.#started = false;
  }

  // ---- What happens meanwhile

  hear(event: GameEvent): void {
    this.evening.hear(event);
    this.#hours.hear(event);
    switch (event.type) {
      case 'job.agreed': return this.#agreed(this.talk.visit(event.job)!);
      // They say why, and then there is work to do again.
      case 'job.refused':
        if (this.talk.wants(this.talk.visit(event.job)!) === 'old') return;
        this.#said = null;
        this.#stops = LISTENS;
        return;
      case 'job.handed': case 'job.left':
        [this.#giving, this.#said, this.#started] = [null, null, false];
        this.#boxes = this.#boxes.filter(({ job }) => job !== event.job);
        if (this.#lying?.kept.job === event.job) this.#away();
        return;
      case 'part.fitted': return this.#fitted(event.car, event.slot);
    }
  }

  /** What was promised new is brought. If there isn't enough in the tin for it, whoever wants it pays first. */
  #agreed(visit: Visit): void {
    const { game } = this.#shop;
    for (const { action, slot, grade } of [visit.claim!, ...(visit.also ?? [])]) {
      if (action !== 'replace' || slot === null || this.#boxes.some((box) => box.job === visit.id && box.slot === slot)) continue;
      if (game.state.money < costOf(game, visit, slot)[grade] && visit.price! > 0 && visit.ahead === undefined) game.dispatch({ type: 'job.ahead', job: visit.id });
      this.#boxes = [...this.#boxes, { job: visit.id, slot, grade }];
      this.brings(slot, grade);
    }
  }

  /** A box is paid for when it is opened. One that stays shut goes back to the dealer. */
  #fitted(car: string, slot: SlotId): void {
    const box = this.#boxes.find((one) => one.slot === slot && this.talk.visit(one.job)?.car === car);
    if (box === undefined) return;
    const { game } = this.#shop;
    this.#boxes = this.#boxes.filter((one) => one !== box);
    game.dispatch({ type: 'money.move', amount: -costOf(game, this.talk.visit(box.job)!, slot)[box.grade], what: 'part' });
  }

  step(dt: number): void {
    const visit = this.#here;
    this.#finger.asks -= dt;
    this.#glance.step(dt, visit === null ? null : this.#faceOf(visit.who)());
    this.#hours.step(dt);
    this.#book.step(visit);
    if (this.#again !== null) this.#comesBack(this.#again);
    this.#holdsOut(dt);
    this.#thanked(dt);
    if (this.#giving !== null) this.#listens(dt);
    const said = this.#said;
    if (said !== null && said.left !== null && (said.left -= dt) <= 0) this.#saysAgain(said);
    if (this.#stops > 0 && (this.#stops -= dt) <= 0) this.#quiet();
    const { kept } = this.#lying ?? {};
    if (kept != null && kept.job !== null && (this.talk.visit(kept.job) === null || this.#left(kept))) this.#away();
    this.evening.step(dt);
    this.pointing.on = this.#lying?.part !== undefined && (kept!.is === 'card' || this.#lying.points!());
  }

  /** You have walked off while they were talking. */
  #left({ is, job }: Kept): boolean {
    if (is !== 'asks') return false;
    const at = this.#cast?.troupe.face(this.talk.visit(job!)!.who);
    const { eye } = this.#shop.player.rig;
    return at != null && Math.hypot(at.x - eye.x, at.z - eye.z) > GONE;
  }

  /** A hand that is held out stays there, whether for a price or for an old part. */
  #holdsOut(dt: number): void {
    const visit = this.#here;
    const wish = visit === null ? null : this.talk.wants(visit);
    const what = wish === 'hand' ? `hand ${visit!.id} ${visit!.shake!.count}` : wish === 'old' ? `old ${visit!.id}` : '';
    if (what !== this.#held.what) this.#held = { what, for: 0, talks: 0, away: false };
    if (what === '' || this.#held.away || this.#lying !== null) return;
    // Whoever answers a number that hasn't been said yet hears it long after hands have been shaken on another one.
    if (this.#hasMore(visit!.who) && (this.#cast!.speaker !== null || (this.#held.talks += dt) < TALKS)) return;
    this.#held.for += dt;
    // They come first, and hold it out then.
    if (this.#held.for < HOLDS_OUT || (!this.#glance.stands && this.#held.for < HOLDS_OUT + WALKS) || !this.#meets(dt, visit!.who, wish === 'hand' ? BELT : 0)) return;
    this.#glance.at(this.#faceOf(visit!.who));
    if (wish === 'hand') this.shakes(visit!);
    else this.#old(visit!);
  }

  /** They have something to say that they haven't begun with yet. */
  #hasMore(who: PersonId): boolean {
    return this.#cast?.director.story.mouth.turns.some((turn) => turn.who === who) ?? false;
  }

  view(): void {
    const { player: { input, pointer, rig }, things } = this.#shop;
    const points = this.#lying?.points?.() === true;
    if (!points) this.#finger = { on: null, asks: 0 };
    else if (this.#finger.asks <= 0) this.#finger = { on: this.pointing.under(pointer.ray()), asks: ASKS };
    const slot = this.#finger.on;
    const visit = slot === null ? null : this.talk.visit(this.#lying!.kept.job!);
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
    const lying = this.#lying;
    const kept = lying === null ? this.#again : { ...lying.kept, ...(lying.filled !== undefined && { filled: lying.filled() }) };
    return structuredClone({ lies: kept, giving: this.#giving, said: this.#said, started: this.#started, boxes: this.#boxes, evening: this.evening.keep() });
  }

  stand(kept: unknown): void {
    const { lies = null, giving = null, said = null, started = false, boxes = [], evening } = structuredClone((kept ?? {}) as Partial<KeptVisit>);
    this.#away();
    [this.#again, this.#giving, this.#said, this.#started, this.#boxes, this.#stops] = [lies, giving, said, started, boxes, 0];
    this.#held = { what: '', for: 0, talks: 0, away: false };
    this.evening.stand(evening);
    // A save doesn't know what lies in a box, only that somebody has brought one.
    for (const { slot, grade, job } of boxes) if (this.#shop.cars.bay !== null && this.talk.visit(job)?.car === this.#shop.hands.on?.id) this.brings(slot, grade);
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
      case 'says': return this.#says(visit, slot);
      case 'amends': return this.#amends(visit);
      case 'hand': return this.shakes(visit);
      case 'old': return this.#old(visit);
      case 'notes': return this.#notes(visit);
    }
  }

  stop(): void {
    this.#away();
    this.evening.stop();
    this.#book.stop();
    this.pointing.stop();
  }
}
