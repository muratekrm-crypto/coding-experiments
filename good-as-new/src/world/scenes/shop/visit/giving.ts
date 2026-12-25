/**
 * You give a car back. The engine is started, both of you listen, and then you say one sentence. It can be that they
 * want to see something first; then what you have said still stands.
 */
import type { GameEvent, Sentence, SlotId, Visit } from '../../../../sim/index.ts';
import type { Shop } from '../../shop.ts';
import { TURNS } from './other.ts';
import type { Other } from './other.ts';
import { goodbyesFor, nameOf } from './papers.ts';
import type { Papers } from './papers.ts';
import { pointed } from './table.ts';
import type { Kept, Table } from './table.ts';
import type { Talk } from './talk.ts';

/** The engine has to run, and both of you listen for a while. */
interface Listening {
  readonly job: number;
  for: number;
  heard: number;
  /** They have been asked to come over, or there was no need to. */
  called?: true;
  /** Seconds since they have been there, and are to turn to you. Left out: they aren't there yet. */
  turns?: number;
}

/** What you have said and they haven't answered yet, because they want to see the old part first. */
interface Said {
  readonly job: number;
  readonly say: Sentence;
  readonly slot: SlotId | null;
  /** Seconds until you say it once more, as soon as they have the part. */
  left: number | null;
}

export interface KeptGiving {
  readonly giving: Listening | null;
  readonly said: Said | null;
  /** The engine was started for that, and is to be stopped if nothing comes of it. */
  readonly started: boolean;
}

/** What it is done with. */
export interface Round {
  readonly shop: Shop;
  readonly papers: Papers;
  readonly talk: Talk;
  readonly table: Table;
  readonly other: Other;
}

/** Revolutions a minute of an engine that runs, and seconds one listens to it, or waits for it to start. */
const [RUNS, LISTENS, STARTS] = [300, 2.4, 5] as const;
/** And seconds more, for somebody who has come from the other end of the shop. */
const WALKS = 4;
/** And at most so many until somebody who was out for a walk has come in at the gate. */
const FETCHED = 15;
/** Seconds they look at the old part before you say it again. */
const LOOKS = 1.3;

export class Giving {
  readonly #round: Round;
  #listening: Listening | null = null;
  #said: Said | null = null;
  #started = false;
  /** Seconds until an engine that they won't have like that is switched off. */
  #stops = 0;

  constructor(round: Round) {
    this.#round = round;
  }

  get on(): boolean {
    return this.#listening !== null;
  }

  /** Both of you listen first. */
  begins(visit: Visit): void {
    const { table, talk } = this.#round;
    if (this.#listening?.job === visit.id || table.lying?.kept.is === 'says') return;
    table.away();
    this.#stops = 0;
    this.#listening = { job: visit.id, for: 0, heard: 0 };
    talk.fetch(visit);
  }

  get #runs(): boolean {
    return (this.#round.shop.cars.bay?.signals.rpm ?? 0) > RUNS;
  }

  #key(car: string, wish: 'start' | 'stop'): void {
    const { shop, other } = this.#round;
    if (other.cast?.asks(car, wish) !== true) shop.game.dispatch({ type: 'car.wish', car, by: 'owner', wish });
  }

  #listens(dt: number, listening: Listening): void {
    const { shop, talk, other } = this.#round;
    const visit = talk.visit(listening.job);
    if (visit === null || shop.cars.bay?.id !== visit.car) {
      this.#listening = null;
      return;
    }
    if (listening.for === 0 && !this.#runs) {
      this.#started = true;
      this.#key(visit.car, 'start');
    }
    // He can come over while both listen, and one sees him come. Whoever is out for a walk is called as soon as he can be seen.
    if (listening.called === undefined && other.isHere(visit.who)) {
      listening.called = true;
      if (other.calls(visit.who)) other.glance.at(other.face(visit.who));
    }
    listening.for += dt;
    if (this.#runs) listening.heard += dt;
    // One that won't start has said what there is to say about it.
    if (listening.heard < LISTENS && (listening.heard > 0 || listening.for < STARTS)) return;
    // Nobody says it to an empty shop.
    if (visit.near.includes(visit.who) && !other.isHere(visit.who) && listening.for < FETCHED) return;
    // Whoever is still on his way to the wing has no side yet that a paper could keep clear of.
    if (listening.turns === undefined) {
      if ((!other.glance.stands && listening.for < STARTS + WALKS) || !other.meets(dt, visit.who)) return;
      listening.turns = 0;
      other.cast?.does({ type: 'you.tells', who: visit.who, across: false });
    }
    if ((listening.turns += dt) < TURNS && !other.isTurned(visit.who)) return;
    this.#listening = null;
    other.glance.beside(other.face(visit.who));
    this.says(visit);
  }

  says(visit: Visit, slot: SlotId | null = null): void {
    const { shop: { game }, papers, talk, table, other } = this.#round;
    const board = papers.say({ sentences: goodbyesFor(talk, game, visit), back: true, side: other.side(visit.who) });
    const kept: Kept = { is: 'says', job: visit.id, slot };
    table.lay({ kept, close: board.close, ...pointed(board, (part) => nameOf(game, visit, part)) }, board.said, (what) => {
      switch (what) {
        case null: return this.#quiet();
        case 'own':
          talk.own(visit, kept.slot!);
          return this.begins(visit);
        case 'tomorrow':
          this.#quiet();
          return talk.tomorrow(visit);
        default:
          this.#said = { job: visit.id, say: what, slot: what === 'more' ? kept.slot! : null, left: null };
          talk.say(visit, what, this.#said.slot);
      }
    });
    if (slot !== null) board.part(nameOf(game, visit, slot));
  }

  /** They have what they wanted to see. */
  saysAgain(): void {
    if (this.#said !== null) this.#said.left = LOOKS;
  }

  /** Nobody works on an engine that turns, and nobody pays for the petrol. */
  #quiet(): void {
    const { bay } = this.#round.shop.cars;
    if (this.#started && bay !== null) this.#key(bay.id, 'stop');
    this.#started = false;
  }

  hear(event: GameEvent): void {
    const { talk, other } = this.#round;
    // Whoever has said it looks at whoever answers.
    if (this.#said !== null && (event.type === 'job.refused' || event.type === 'job.handed') && event.job === this.#said.job) other.glance.answers(other.face(event.who));
    switch (event.type) {
      // They say why, and then there is work to do again.
      case 'job.refused':
        if (talk.wants(talk.visit(event.job)!) === 'old') return;
        this.#said = null;
        this.#stops = LISTENS;
        return;
      case 'job.handed': case 'job.left':
        [this.#listening, this.#said, this.#started] = [null, null, false];
    }
  }

  step(dt: number): void {
    if (this.#listening !== null) this.#listens(dt, this.#listening);
    const said = this.#said;
    if (said !== null && said.left !== null && (said.left -= dt) <= 0) {
      this.#said = null;
      const visit = this.#round.talk.visit(said.job);
      if (visit !== null) this.#round.talk.say(visit, said.say, said.slot);
    }
    if (this.#stops > 0 && (this.#stops -= dt) <= 0) this.#quiet();
  }

  keep(): KeptGiving {
    return { giving: this.#listening, said: this.#said, started: this.#started };
  }

  stand({ giving = null, said = null, started = false }: Partial<KeptGiving>): void {
    [this.#listening, this.#said, this.#started, this.#stops] = [giving, said, started, 0];
  }
}
