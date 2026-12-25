/** What the rules of a job work with, and the few things all of them need. */
import { runOf } from '../car/module.ts';
import type { CarCommand, CarsState } from '../car/module.ts';
import type { CarRun } from '../car/run.ts';
import type { CarContent, CarId, Driver, Grade, KindId, SlotId, Stranger, ThingId } from '../car/types.ts';
import { park } from '../drive/trip.ts';
import type { ClockState } from '../clock.ts';
import type { Inside } from '../game.ts';
import type { Action, Facts, How, LineId, Said, Sentence } from '../people/lines.ts';
import type { Sign } from '../people/notice.ts';
import { characterOf, trust } from '../people/opinion.ts';
import type { Trust } from '../people/opinion.ts';
import type { Ask, Character, PeopleContent, PeopleState, PersonId, Proof } from '../people/types.ts';
import type { Move, Shake } from './shake.ts';
import type { Pieces } from './harm.ts';
import type { Claim, Desk, Due, Felt, Gap, Job, Prices, Via } from './types.ts';

export interface JobState {
  jobs: Job[];
  /** In the tin, in lira. */
  money: number;
  desk: Desk;
}

/** What you can put into the hand of somebody who wants the old part. */
export type Given = 'cloth' | 'box' | 'gone';
export type Amends = 'fix' | 'money' | 'sorry' | 'deny' | 'charge';

export interface Agreed {
  slot: SlotId;
  action: Action;
  grade: Grade;
  price: number;
}

export type JobCommand =
  /**
   * Somebody stands in the door with a car that is already here. `since`: days it has been like this.
   * `how`: how they come, if that isn't what the road says. `agreed`: what it is and what it costs has
   * been settled by others, so nobody shakes hands about it. `signs`: what they have noticed, if they
   * have thought it over already.
   */
  | { type: 'job.open'; car: CarId; who?: PersonId; since?: number; how?: How; agreed?: Agreed; signs?: Sign[] }
  /** Three questions a visit. */
  | { type: 'job.ask'; job: number; ask: Ask }
  /** "Is this yours?" Something that lies in the car or hangs on it, or did when it came. It is none of the three. */
  | { type: 'job.ask'; job: number; ask: 'whose'; thing: ThingId }
  | { type: 'job.tea'; job: number }
  /** Who can see what you do. The owner is here to begin with. */
  | { type: 'job.near'; job: number; who: PersonId; here: boolean }
  /**
   * "It's this, I'll do that, and it's so much." With a price it is also a hand put out. Said again,
   * about another part, it is something else while you're in there: two at most.
   */
  | { type: 'job.claim'; job: number; slot: SlotId | null; action: Action; price: number; grade?: Grade }
  | { type: 'job.show'; job: number; what: Proof }
  | ({ type: 'job.shake'; job: number } & Move)
  /** You start the engine together. `slot` is for "Something else is coming." */
  | { type: 'job.hand'; job: number; say: Sentence; slot?: SlotId }
  /** They take their car, or you ask them to. `towed`: somebody else fetches it, in whatever state it is. */
  | { type: 'job.off'; job: number; towed?: boolean }
  /** They have to be somewhere, with it or without. What is done they pay for on their way out. */
  | { type: 'job.go'; job: number }
  /** You wipe your hands on the rag. */
  | { type: 'job.wipe' }
  /** Whoever had put something in or on a car has asked its owner what has become of it. */
  | { type: 'job.learn'; car: CarId; thing: ThingId }
  /** "That was me." About a part, or about whatever of yours lies where that part sits. */
  | { type: 'job.own'; job: number; slot: SlotId }
  /** "Could you pay for the part first?" There isn't enough in the tin. */
  | { type: 'job.ahead'; job: number }
  /** They have asked for the old one. The real one from the cloth, any one out of the box, or "I've thrown it away". */
  | { type: 'job.old_part'; job: number; give: Given }
  /**
   * What you do about a job that has come back, or one of which only you know that it should. Money
   * about a car that is still here pays for what you've told them you have broken.
   */
  | { type: 'job.amends'; job: number; how: Amends }
  /** Somebody who knows cars opens the bonnet, before these people. */
  | { type: 'job.look'; car: CarId; by: PersonId; via: 'inspector' | 'mechanic'; before?: PersonId[] }
  /** What you left loose comes off before they are out of the street. They turn round. */
  | { type: 'job.rattle'; job: number }
  /** They have had it done elsewhere, and nobody will stand at your door about it. */
  /** `mended`: somebody else has put it right, but it is still theirs, and so is your bill. */
  | { type: 'job.away'; car: CarId; mended?: boolean }
  | { type: 'money.move'; amount: number; what: string };

/** What a view may see of a handshake. */
export type Hands = Omit<Shake, 'hidden'>;

export type JobEvent =
  | Said
  | { type: 'job.opened'; job: number; car: CarId; who: PersonId; back: number | null; minutes: number }
  | { type: 'job.asked'; job: number; ask: Ask; minutes: number }
  | { type: 'job.asked'; job: number; ask: 'whose'; thing: ThingId; minutes: number }
  /** Your hand has been in a white glove. `black`: it can be seen from now on. `wiped`: you had thought of it. */
  | { type: 'job.glove'; job: number; who: PersonId; black: boolean; wiped: boolean }
  | { type: 'job.tea'; job: number; who: PersonId; minutes: number }
  | { type: 'job.claimed'; job: number; who: PersonId; part: KindId | null; action: Action; price: number; cost: NonNullable<Claim['cost']> | null; also: boolean }
  | { type: 'job.insulted'; job: number; who: PersonId; price: number }
  | { type: 'job.shaken'; job: number; who: PersonId; hands: Hands }
  | { type: 'job.agreed'; job: number; who: PersonId; price: number }
  | { type: 'job.left'; job: number; who: PersonId; how: How }
  /** It stands there in pieces, and they with it. */
  | ({ type: 'job.whole'; job: number; who: PersonId } & Pieces)
  /**
   * What the owner hears of the difference, every time a car leaves. Nobody shows this to the player:
   * they get it as thanks, or they get it at the door.
   */
  | ({ type: 'job.felt'; job: number; who: PersonId } & Felt)
  /** You have told them, and there was something to tell. `job` is the one it was done in. */
  | { type: 'job.owned'; job: number; who: PersonId; slot: SlotId; what: Gap[]; mended: boolean }
  /** "Another one?" They have paid you `paid` for the last one, so many days ago, and this is how many new ones that makes. `asks`: and they want to see the old one. */
  | { type: 'job.again'; job: number; who: PersonId; part: KindId; days: number; paid: number; times: number; asks: boolean }
  /** `trusts`: whether they give it to you as one gives money to somebody one trusts. */
  | { type: 'job.ahead'; job: number; who: PersonId; amount: number; trusts: boolean }
  /** `plain`: anybody can see on it what was wrong with it. */
  | { type: 'job.old_part'; job: number; who: PersonId; part: KindId; give: Given; plain: boolean }
  /** They don't take it: it is still there, or something is that wasn't, or something is owed. */
  | { type: 'job.refused'; job: number; who: PersonId }
  /** `alone`: there was nothing wrong with it, and they went before you had said anything else. `say` is only what it comes to. */
  | { type: 'job.handed'; job: number; who: PersonId; say: Sentence; paid: number; told: boolean; how: How; minutes: number; alone?: true }
  | { type: 'job.sensed'; job: number; who: PersonId }
  | { type: 'job.held'; job: number; who: PersonId }
  | { type: 'job.failed'; job: number; who: PersonId; how: 'died' | 'failed' | 'still' | 'worse' }
  /** Somebody knows now. `owner` is the one it was done to. `quiet`: you had made something else good, and said nothing about this. */
  | { type: 'truth.out'; job: number; who: PersonId; owner: PersonId; what: Gap[]; via: Via; before: PersonId[]; quiet?: boolean }
  | ({ type: 'comeback.due' } & Due)
  | { type: 'job.settled'; job: number; who: PersonId; how: 'fix' | 'money' | 'sorry'; matched: boolean; lied: boolean }
  /** You are sorry, and it isn't enough. */
  | { type: 'job.sorry'; job: number; who: PersonId }
  /** You are sorry, and they will never ask for the rest. It isn't settled. */
  | { type: 'job.kept'; job: number; who: PersonId; price: number }
  /** `what` they had come about, and on which part. */
  | { type: 'job.denied'; job: number; who: PersonId; how: 'deny' | 'charge'; what: Due['about']; slot: SlotId | null }
  | { type: 'money.moved'; amount: number; what: string; left: number };

export interface JobShape {
  state: JobState & CarsState & ClockState & PeopleState;
  command: JobCommand;
  event: JobEvent;
  content: CarContent & PeopleContent & { prices: Prices };
}

export type Here = Inside<JobShape>;

export function jobOf({ state }: Here, id: number): Job {
  const job = state.jobs.find((one) => one.id === id);
  if (job === undefined) throw new Error(`There is no job ${id}`);
  return job;
}

export const who = ({ state, content }: Here, id: PersonId): Character => characterOf(state, content, id);
export const trustOf = ({ state, content }: Here, id: PersonId): Trust => trust(state, content, id);

/** How they drive. Those who don't are taken for somebody who goes to the bakery. */
export function driverOf({ content: { drivers } }: Here, { driver }: Character): Driver {
  return drivers[driver ?? ''] ?? Object.values(drivers)[0]!;
}

/** Whether a line in the log is the owner's own doing. */
export const isOwner = (game: Here, job: Pick<Job, 'who'>) => (by: string): boolean => by === job.who || by === who(game, job.who).driver;
export const isShop = (game: Here, job: Pick<Job, 'who'>) => (by: string): boolean => by !== 'car' && !isOwner(game, job)(by);

/** The machine of a car that is still about. */
export function carOf(game: Here, { car }: Pick<Job, 'car'>): CarRun | null {
  return game.state.cars[car] === undefined ? null : runOf(game as unknown as Parameters<typeof runOf>[0], car);
}

/** Out of the door and home. What they do there with the key nobody in here sees, and everybody knows. */
export function drivesOff(game: Here, job: Pick<Job, 'car'>): void {
  const run = carOf(game, job);
  if (run !== null) park(run);
}

/** Whoever finds something that isn't theirs in their car takes it out. */
export function takeOut(game: Here, { car, who: by }: Pick<Job, 'car' | 'who'>, { what, where }: Stranger): void {
  (game as unknown as { send(command: CarCommand): void }).send({ type: 'tool.take', car, by, what, where });
}

export const kindOf = ({ spec }: CarRun, slot: SlotId | null): KindId | null => (slot === null ? null : spec.slots[slot]?.kind ?? null);

export function said<L extends LineId>(game: Here, id: PersonId, line: L, facts: Facts[L], job: number | null = null): void {
  game.emit({ type: 'line.said', who: id, line, facts, job } as unknown as Said);
}

export function pay(game: Here, amount: number, what: string): void {
  if (amount === 0) return;
  game.state.money += amount;
  game.emit({ type: 'money.moved', amount, what, left: game.state.money });
}
