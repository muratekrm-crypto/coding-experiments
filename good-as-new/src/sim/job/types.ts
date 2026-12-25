/**
 * One job, from the moment somebody comes in to the day everybody knows how it really was. All of it
 * is saved, so a visit remembers what you claimed, what it cost, what you said, what was true and
 * how it ended. Money is in lira.
 */
import type { Trouble } from '../car/age.ts';
import type { BoltId, CarId, Grade, KindId, MaterialId, RegionId, SlotId, ThingId } from '../car/types.ts';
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
  /** What the part costs you, by how new it is. Null where nothing has to be bought. */
  cost?: Record<Grade, number> | null;
  /** What they'll pay for this line, once hands have been shaken on it. */
  agreed?: number;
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
  | 'invented'
  /** It was whole when it came. Not a lie as long as you say so. */
  | 'broken'
  /** Not a lie either. A spanner of yours is still in there. */
  | 'tool'
  /** "And that?" "That's nothing." It was something. */
  | 'waved off';

/** By the ears of whoever drives it: what is gone or clearly weaker since it came, and what is new or clearly stronger. */
export interface Felt {
  better: Sign[];
  worse: Sign[];
}

export interface Finding {
  what: Gap;
  slot: SlotId | null;
  material?: MaterialId;
  grade?: Grade;
  bolt?: BoltId;
  thing?: ThingId;
  /** For what was waved off: what they had heard. */
  sign?: SignKind;
  /** Who knows. */
  known: PersonId[];
  /** You have made this good. */
  settled?: boolean;
  /** You made something else good, and kept quiet about this. */
  quiet?: boolean;
}

/** The old part, for whoever has asked for it: what they have been given, or told. */
export interface OldPart {
  slot: SlotId;
  /** `asked`: they'll want it. `waits`: they stand there with an open hand. */
  how: 'asked' | 'waits' | 'cloth' | 'box' | 'gone';
  /** "Another one?" The job on which they have paid for the last. */
  again?: number;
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
  /** They have left it with you, and you know it. */
  | 'let go'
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
  /** Anybody could see on it what was wrong. */
  plain?: true;
}

export interface Job {
  id: number;
  car: CarId;
  who: PersonId;
  opened: Moment;
  stage: 'talk' | 'haggle' | 'work' | 'done';
  /** The job they have come back about, and what about it. */
  back: number | null;
  came?: Pick<Due, 'about' | 'slot'>;
  /** You are doing this one for nothing, to make good. */
  owed: boolean;

  /** What they have noticed, the clearest first, and for how many days. Views get it through what is said. */
  signs: Sign[];
  since: number;
  /** It couldn't come here by itself. */
  how?: Exclude<How, 'wheels'>;
  today: Today;
  asked: Ask[];
  /** What you have found in it, or on it, that wasn't part of it, and have taken away. */
  things?: { what: ThingId; where: RegionId; whose: PersonId | null }[];
  /** They have been shown what it was. It was theirs, and it was nothing else. */
  explained?: true;

  /** Who is here and can see what you do, and what they have seen. */
  near: PersonId[];
  watched: { who: PersonId; slot: SlotId }[];
  /** The owner has been here ever since the hand was shaken. */
  stayed: boolean;
  tea: boolean;

  /** What the car was like when it came. */
  before: {
    bad: Record<SlotId, Old>; loose: BoltId[]; missing?: SlotId[];
    /** How everything stood that wasn't quite as it should, wrong or not. */
    set?: Record<SlotId, number>;
  };
  /** How often you have tested anything, and what you have looked at: true if it had something to show you. */
  tests: number;
  looked: Record<SlotId, boolean>;
  /** What came off it. */
  removed: Record<SlotId, Old>;
  /** What sits in it now that wasn't made for cars. */
  patched: Record<SlotId, MaterialId>;

  /** The first thing on the bill. */
  claim: Claim | null;
  /** What came on top of it, two at most, and what you have just put out your hand for a second time. */
  also?: Claim[];
  extra?: Claim | null;
  /** How far they don't believe it, 0 to 1, and what you have shown them. */
  doubt: number;
  shown: { what: Proof; strength: number; slot?: SlotId | null }[];
  shake: Shake | null;
  /** What was agreed. */
  price: number | null;
  /** What of it they have paid first, because there was nothing in the tin to buy the part with. */
  ahead?: number;
  /** It was done before you named a price, and they could hear that. */
  already?: true;

  /** Your hand has been in their glove, and that was on it. */
  glove?: 'clean' | 'black' | 'wiped';

  /** "I don't know yet." And, whether you have said that or not, you have given it back like that: it is what it was, nothing was on the bill, and they know both. */
  later?: true;
  unfound?: true;

  said: ({ say: Sentence; slot: SlotId | null } & Moment) | null;
  /** "Good as new", over this. You knew better, and so did whoever sat there all day. */
  lied?: Gap[];
  /** When they took it without a deal. */
  gone?: Moment;
  /** They want to go and can't yet: it lies in pieces, or they have just asked you something. What was agreed stays agreed. */
  going?: 'apart' | 'asks';
  /** They have heard that nothing is wrong, and believe it: so many seconds until they are off home, if you say nothing more. */
  homeIn?: number;
  /** What they have asked you about while you both stood there. */
  wondered?: Sign[];
  /** What you have owned up to before they drove off, and what of it you still have to put right. */
  told?: { slot: SlotId | null; what: Gap }[];
  owes?: SlotId[];
  old?: OldPart;
  paid: number;
  /** What was true. */
  truth: Finding[];
  /** What they will still notice on the way home, and what they will notice for the first time. */
  rest: SignKind | null;
  fresh?: SignKind;
  outcome: Outcome;
  /** You have told them that you are sorry. */
  sorry: boolean;
  /** "That wasn't me." */
  denied?: boolean;
  /** The day by which they have been through the whole bill, now that one thing on it has turned out to be a lie. */
  combs?: number;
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
  holds: { what: 'patch' | 'part' | 'bolt' | 'thing'; id: MaterialId | KindId | BoltId | ThingId } | null;
  wants: Want;
  /** What it is about: a gap that has come out, or something that gave up. */
  about: Gap | 'died' | 'failed' | 'still' | 'worse';
  slot: SlotId | null;
  /** You have asked them to come, so nothing needs to be settled first. */
  asked: boolean;
  /** You have told them before that it wasn't you, and this is why they come all the same. */
  denied?: boolean;
}

/** What only matters until tomorrow, or until the next visit. */
export interface Desk {
  /** What your hands look like: what you have worked on is still on them, or you have been at the rag. */
  hands?: 'black' | 'wiped';
  due: Due[];
  /** What the road has said about each car since it was last here. */
  roads: Record<CarId, Trouble[]>;
  /** The first deal of the day, and whether it was a kind one. */
  siftah: { day: number; kind: boolean } | null;
}
