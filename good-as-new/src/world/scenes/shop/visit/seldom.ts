/** What doesn't happen every day: somebody wants the old part, has come back about something, thanks you, or has written it all down. */
import { NOD } from '../../../../content/ui.ts';
import { OWN } from '../../../../content/words/you.ts';
import type { PersonId, Visit } from '../../../../sim/index.ts';
import type { Given } from '../../../../sim/job/inside.ts';
import { amends } from '../../../../ui/papers/door.ts';
import type { Heard } from '../../../../ui/papers/nod.ts';
import { Book } from './book.ts';
import type { Round } from './giving.ts';
import { nameOf } from './papers.ts';
import { pointed } from './table.ts';
import type { Kept } from './table.ts';

/** Seconds before one notices that somebody who has thanked you is still standing there. */
const THANKS = 1.2;

type Hears = <Id extends string>(heard: Heard<Id>) => Promise<Id | null>;

export class Seldom {
  readonly #round: Round;
  readonly #book: Book;
  readonly #heard: Hears;
  /** Who stands there after a thank-you, and for how long already. */
  #thanks: { readonly who: PersonId | null; for: number } = { who: null, for: 0 };

  /** `here`: what the car in the bay stands there for. `heard`: somebody has said something, and waits for a nod. */
  constructor(round: Round, here: () => Visit | null, heard: Hears) {
    [this.#round, this.#heard] = [round, heard];
    this.#book = new Book(round.shop, round.papers, () => {
      round.other.cast!.does({ type: 'you.takes', what: 'notebook' });
      this.notes(here()!);
    });
  }

  /** `given`: what they have now, or null if you have put it off. */
  old(visit: Visit, given: (what: Given | null) => void): void {
    const { shop: { game }, papers, table } = this.#round;
    const { slot } = visit.old!;
    const box = papers.old({ part: nameOf(game, visit, slot), cloth: visit.removed[slot] !== undefined });
    table.lay<Given>({ kept: { is: 'old', job: visit.id }, close: box.close }, box.given, given);
  }

  notes(visit: Visit): void {
    const book = this.#book.open(visit);
    if (book !== null) this.#round.table.lay({ kept: { is: 'notes', job: visit.id }, close: book.close }, book.back.then(() => null), () => {});
  }

  amends(visit: Visit): void {
    const { shop: { game }, papers, talk, table, other } = this.#round;
    const board = papers.say({ sentences: amends(), back: true, side: other.side(visit.who) });
    const kept: Kept = { is: 'amends', job: visit.id };
    table.lay({ kept, close: board.close, ...pointed(board, (slot) => nameOf(game, visit, slot)) }, board.said, (what) => {
      if (what === 'own') talk.own(visit, kept.slot!);
      else if (what === 'tomorrow') talk.tomorrow(visit);
      else if (what !== null) talk.amends(visit, what);
    });
  }

  /** Somebody has thanked you for something, stands there, and says nothing for a moment. Neither do you have to. */
  #thanked(dt: number): void {
    const { shop, talk, other } = this.#round;
    const who = talk.thanks;
    if (who !== this.#thanks.who) this.#thanks = { who, for: 0 };
    if (who === null || other.speaks) return;
    const before = this.#thanks.for;
    this.#thanks.for += dt;
    if (before > THANKS || this.#thanks.for <= THANKS) return;
    const name = shop.game.content.people?.[who]?.name ?? who;
    void this.#heard({ spoken: { who, name, text: '…' }, answers: [{ id: 'nod', text: NOD }, { id: 'own', text: OWN }] }).then((what) => {
      if (what === null || talk.thanks !== who) return;
      if (what === 'own') talk.own(talk.with(who), null);
      else talk.nod();
    });
  }

  step(dt: number, here: Visit | null): void {
    this.#book.step(here);
    this.#thanked(dt);
  }

  stop(): void {
    this.#book.stop();
  }
}
