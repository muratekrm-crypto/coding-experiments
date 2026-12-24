/** What the rules of a job work with, and the few things all of them need. */
import { runOf } from '../car/module.ts';
import type { CarsState } from '../car/module.ts';
import type { CarRun } from '../car/run.ts';
import type { CarContent, CarId, Driver, Grade, KindId, SlotId } from '../car/types.ts';
import type { ClockState } from '../clock.ts';
import type { Inside } from '../game.ts';
import type { Action, Facts, How, LineId, Said, Sentence } from '../people/lines.ts';
import { characterOf, trust } from '../people/opinion.ts';
import type { Trust } from '../people/opinion.ts';
import type { Ask, Character, PeopleContent, PeopleState, PersonId, Proof } from '../people/types.ts';
import type { Move, Shake } from './shake.ts';
import type { Desk, Due, Gap, Job, Prices, Via } from './types.ts';

export interface JobState {
  jobs: Job[];
  /** In the tin, in lira. */
  money: number;
  desk: Desk;
}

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
   * been settled by others, so nobody shakes hands about it.
   */
  | { type: 'job.open'; car: CarId; who?: PersonId; since?: number; how?: How; agreed?: Agreed }
  /** Three questions a visit. */
  | { type: 'job.ask'; job: number; ask: Ask }
  | { type: 'job.tea'; job: number }
  /** Who can see what you do. The owner is here to begin with. */
  | { type: 'job.near'; job: number; who: PersonId; here: boolean }
  /** "It's this, I'll do that, and it's so much." With a price it is also a hand put out. */
  | { type: 'job.claim'; job: number; slot: SlotId | null; action: Action; price: number; grade?: Grade }
  | { type: 'job.show'; job: number; what: Proof }
  | ({ type: 'job.shake'; job: number } & Move)
  /** You start the engine together. `slot` is for "Something else is coming." */
  | { type: 'job.hand'; job: number; say: Sentence; slot?: SlotId }
  /** They take their car, or you ask them to. */
  | { type: 'job.off'; job: number }
  /** What you do about a job that has come back, or one of which only you know that it should. */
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
  | { type: 'job.tea'; job: number; who: PersonId; minutes: number }
  | { type: 'job.claimed'; job: number; who: PersonId; part: KindId | null; action: Action; price: number }
  | { type: 'job.insulted'; job: number; who: PersonId; price: number }
  | { type: 'job.shaken'; job: number; who: PersonId; hands: Hands }
  | { type: 'job.agreed'; job: number; who: PersonId; price: number }
  | { type: 'job.left'; job: number; who: PersonId }
  /** They have heard that it is still there, and won't take it. */
  | { type: 'job.refused'; job: number; who: PersonId }
  | { type: 'job.handed'; job: number; who: PersonId; say: Sentence; paid: number; told: boolean; minutes: number }
  | { type: 'job.sensed'; job: number; who: PersonId }
  | { type: 'job.held'; job: number; who: PersonId }
  | { type: 'job.failed'; job: number; who: PersonId; how: 'died' | 'failed' | 'still' }
  /** Somebody knows now. `owner` is the one it was done to. */
  | { type: 'truth.out'; job: number; who: PersonId; owner: PersonId; what: Gap[]; via: Via; before: PersonId[] }
  | ({ type: 'comeback.due' } & Due)
  | { type: 'job.settled'; job: number; who: PersonId; how: 'fix' | 'money' | 'sorry'; matched: boolean; lied: boolean }
  /** You are sorry, and it isn't enough. */
  | { type: 'job.sorry'; job: number; who: PersonId }
  | { type: 'job.denied'; job: number; who: PersonId; how: 'deny' | 'charge' }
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

export const kindOf = ({ spec }: CarRun, slot: SlotId | null): KindId | null => (slot === null ? null : spec.slots[slot]?.kind ?? null);

export function said<L extends LineId>(game: Here, id: PersonId, line: L, facts: Facts[L], job: number | null = null): void {
  game.emit({ type: 'line.said', who: id, line, facts, job } as unknown as Said);
}

export function pay(game: Here, amount: number, what: string): void {
  if (amount === 0) return;
  game.state.money += amount;
  game.emit({ type: 'money.moved', amount, what, left: game.state.money });
}
