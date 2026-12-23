/**
 * One job, from the moment somebody comes in to the day everybody knows how it really was. All of it
 * is saved, so a visit remembers what you claimed, what it cost, what you said, what was true and
 * how it ended. Money is in lira.
 */
import type { Trouble } from '../car/age.ts';
import type { BoltId, CarId, Grade, KindId, MaterialId, SlotId } from '../car/types.ts';
import type { Action, How, Sentence } from '../people/lines.ts';
import type { Sign, SignKind } from '../people/notice.ts';
import type { Ask, PersonId, Proof, Want } from '../people/types.ts';
import type { Shake } from './shake.ts';
import type { Today } from './worth.ts';

export type Size = 'small' | 'medium' | 'large';

export interface PartPrice {
  part: Record<Grade, number>;
  /** Changing it. */
  fit: Size;
  /** Cleaning it or setting it right. */
  set: Size;
  /** If it gives up, somebody can get hurt. Whoever has seen that and says nothing has a lot to answer for. */
  danger?: boolean;
}

export interface Prices {
  labour: Record<Size, number>;
  mend: number;
  look: number;
  kinds: Record<KindId, PartPrice>;
}

/** What you say is wrong and what you will do about it. */
export interface Claim {
  /** Null for `nothing` and `later`. */
  slot: SlotId | null;
  part: KindId | null;
  action: Action;
  /** What you say you'll put in. */
  grade: Grade;
  price: number;
  /** What the street would call right for it. */
  fair: number;
}

/** Where what you said and what you did part company. */
export type Gap =
  /** Something is tied, taped or stuffed where a repair was promised. */
  | 'patch'
  /** You said it was done, and it wasn't. */
  | 'unchanged'
  /** There was nothing wrong with it. */
  | 'needless'
  /** Not what you said it was. */
  | 'used'
  /** Somebody can get hurt, and you have seen it. */
  | 'danger'
  | 'dear'
  /** Not a lie. You forgot. */
  | 'loose'
  /** "Something else is coming." Nothing was. */
  | 'invented';

export interface Finding {
  what: Gap;
  slot: SlotId | null;
  material?: MaterialId;
  grade?: Grade;
  bolt?: BoltId;
  /** Who knows. */
  known: PersonId[];
}

/** How somebody came to know. */
export type Via = 'road' | 'look' | 'seen' | 'own hand' | 'price' | 'inspector' | 'mechanic' | 'told';

export type Outcome =
  /** Out there, and nothing has happened yet. */
  | 'running'
  | 'held'
  /** Honest work, or an honest patch, that gave up too early. */
  | 'failed'
  | 'found out'
  /** Made good, one way or another. */
  | 'settled'
  /** They took the car and went. */
  | 'left';

export interface Moment {
  day: number;
  minute: number;
}

/** A part as it was when you took it off, or as it stood when the car came in. */
export interface Old {
  kind: KindId;
  bad: number;
}

export interface Job {
  id: number;
  car: CarId;
  who: PersonId;
  opened: Moment;
  stage: 'talk' | 'haggle' | 'work' | 'done';
  /** The job they have come back about. */
  back: number | null;
  /** You are doing this one for nothing, to make good. */
  owed: boolean;

  /** What they have noticed, the clearest first, and for how many days. Views get it through what is said. */
  signs: Sign[];
  since: number;
  today: Today;
  asked: Ask[];

  /** Who is here and can see what you do, and what they have seen. */
  near: PersonId[];
  watched: { who: PersonId; slot: SlotId }[];
  /** The owner has been here ever since the hand was shaken. */
  stayed: boolean;
  tea: boolean;

  /** What the car was like when it came. */
  before: { bad: Record<SlotId, Old>; loose: BoltId[] };
  /** How often you have tested anything, and what you have looked at: true if it had something to show you. */
  tests: number;
  looked: Record<SlotId, boolean>;
  /** What came off it. */
  removed: Record<SlotId, Old>;
  /** What sits in it now that wasn't made for cars. */
  patched: Record<SlotId, MaterialId>;

  claim: Claim | null;
  /** How far they don't believe it, 0 to 1, and what you have shown them. */
  doubt: number;
  shown: { what: Proof; strength: number }[];
  shake: Shake | null;
  /** What was agreed. */
  price: number | null;

  said: ({ say: Sentence; slot: SlotId | null } & Moment) | null;
  paid: number;
  /** What was true. */
  truth: Finding[];
  /** What they will still notice on the way home. */
  rest: SignKind | null;
  outcome: Outcome;
  /** You have told them that you are sorry. */
  sorry: boolean;
  /** Days somebody may expect of it. */
  promised: number;
}

/** Somebody will be at your door. */
export interface Due {
  job: number;
  car: CarId;
  who: PersonId;
  day: number;
  how: How;
  /** -1 to 1. */
  mood: number;
  /** What they have in their hand. */
  holds: { what: 'patch' | 'part' | 'bolt'; id: MaterialId | KindId | BoltId } | null;
  wants: Want;
  /** What it is about: a gap that has come out, or something that gave up. */
  about: Gap | 'died' | 'failed' | 'still';
  slot: SlotId | null;
  /** You have asked them to come, so nothing needs to be settled first. */
  asked: boolean;
}

/** What only matters until tomorrow, or until the next visit. */
export interface Desk {
  due: Due[];
  /** What the road has said about each car since it was last here. */
  roads: Record<CarId, Trouble[]>;
  /** The first deal of the day, and whether it was a kind one. */
  siftah: { day: number; kind: boolean } | null;
}
