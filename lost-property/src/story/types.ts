/**
 * What a case, a day and a save look like. Pure data and small conditions; no pictures, no sound.
 * First version by the lead. Task 0.2 owns it from here: extend it, keep the meaning.
 */

export type PersonId = string; // 'sidney'
export type ThingId = string; //  'c01.teeth'
export type CaseId = string; //   'c01'
export type DayId = string; //    'd01'
/** A string key. Lines are found by convention: c01.sidney.ask.article → "…" or ["…", "…"] in strings/en/c01.json. */
export type Key = string;

/**
 * An address: one spot that can be pointed at and noted.
 *   c01.teeth#gold                 region of a thing, paper, tag or find
 *   sidney#mouth                   region of a person
 *   slip:c01.sidney#marks          a field on a claim slip
 *   line:c01.sidney.ask.article.0  something that was said
 *   room#clock                     something in the room
 *   try:c05.hat@rook               a thing on a person; '+paper' at the end if the thing has that flag
 */
export type Src = string;

/** A fact is what a spot shows. Several spots can show the same fact. Facts are global: later cases may use them. */
export type FactId = string;
export type FactSrc = Src | {
  src: Src;
  /** Only counts if it was noted under a low lamp. */
  low?: true;
  /** For lines: worthless if the speaker had been shown (or had overheard) any of these facts before saying it. */
  spoiledBy?: FactId[];
};

export type Verdict = 'released' | 'refused';
/** Either side may be one fact or any of several. Order does not matter. */
export type Pair = [FactId | FactId[], FactId | FactId[]];

export interface Trap { who?: PersonId; verdict?: Verdict; pair?: Pair; fact?: FactId | FactId[]; say: Key }

/** Conditions are small functions over a read-only view of the save. */
export type Cond = (q: Query) => boolean;
export interface Query {
  day: number;
  flag(id: string): boolean | number | string | undefined;
  asked(who: PersonId, heading: Heading): number;
  shown(who: PersonId, fact: FactId): boolean;
  verdict(c: CaseId, who?: PersonId): Verdict | undefined;
  /** 'good' = filed with grounds, 'weak' = stands on the clerk's authority, right person · 'wrong' = stands, wrong person · 'mended' = was wrong, put right later. */
  outcome(c: CaseId): 'open' | 'good' | 'weak' | 'wrong' | 'mended';
  has(thing: ThingId): boolean;
  thing(thing: ThingId, flag: string): boolean;
  given(thing: ThingId): PersonId | undefined;
  noted(fact: FactId): boolean;
  here(who: PersonId): 'hatch' | 'bench' | 'door' | 'away';
}

export type Heading = 'name' | 'article' | 'where' | 'when' | 'marks';
export type Mood = string; // each person's plate file lists its own: 'calm', 'proud', 'caught', …

/** One step of a scene. Lines wait for the player's click; nothing is ever skipped on its own. */
export type Beat =
  | { say: Key; who?: PersonId; mood?: Mood }
  | { mood: Mood; who?: PersonId }
  | { arrive: PersonId; at?: 'hatch' | 'bench' }
  | { leave: PersonId; how?: string }
  | { call: PersonId } //                       from the bench to the hatch
  | { slip: PersonId } //                       they fill in a claim slip
  | { put: ThingId; from?: PersonId | 'tilda' | 'post' | 'tube' }
  | { take: ThingId; by?: PersonId }
  | { set: string; to?: boolean | number | string } // a flag of the save
  | { mark: ThingId; flag: string; off?: true } //  a flag of a thing: 'paper', 'broken'
  | { fact: FactId } //                         the bench or a person learns something
  | { clock: string } //                        '16:00'
  | { act: string; who?: PersonId } //          a gesture or effect the desk knows by name
  | { sound: string }
  | { pause: number } //                        ms
  | { if: Cond; then: Beat[]; else?: Beat[] };

/**
 * When something happens. Triggers:
 *   start · ask:sidney.marks · show:sidney:FACT · show:sidney:* · try:rook:c05.hat · open:c05.hat:band · note:FACT
 *   call:silas · overhear:FACT · filed:sidney.refused · stands:sidney.released · handover:silas · give:c02.greycoat:tom · close
 */
export interface Rule { on: string | string[]; if?: Cond; once?: boolean; do: Beat[] }

export interface Claimant {
  who: PersonId;
  /** Comes in when… Left out: at the start, in the order of the list; the first goes to the hatch, the others to the bench. */
  when?: Cond;
  /** Can be stamped at all. False for companions on the bench. */
  claims?: boolean;
  /** Accepted grounds. */
  released?: Pair[];
  refused?: Pair[];
  /** Both verdicts can be right, or neither is wrong. */
  open?: boolean;
  /** Mood per heading or line, if it is not the person's usual one. */
  moods?: Record<string, Mood>;
}

export interface Case {
  id: CaseId;
  day: number;
  /** The thing that is claimed. */
  article: ThingId;
  /** Everything that lies on the desk for it, and what can come out of it. */
  things: ThingId[];
  claimants: Claimant[];
  facts: Record<FactId, FactSrc[]>;
  traps?: Trap[];
  rules?: Rule[];
  /** Who should have it. Null: the question is another one. */
  owner: PersonId | null;
  /** Three steps of help per question, asked in this order, each while its condition holds. */
  hints: { id: string; when?: Cond; steps: [Key, Key, Key] }[];
}

/** A line in the register of finds. Each field is argued with two facts, like a verdict. */
export type Field = 'owner' | 'lostby' | 'loston' | 'lostat';
export interface FindLine {
  thing: ThingId;
  day: number;
  fields: Partial<Record<Field, {
    /** Values the player can write there, by key, with what proves them. `pending`: accepted, but only filed when the condition comes true. */
    values: { value: string; pairs: Pair[]; pending?: Cond; say?: Key }[];
    traps?: Trap[];
    /** Must be filed before the day can end. */
    must?: boolean;
  }>>;
}

export interface Day {
  id: DayId; n: number;
  /** ISO date without a year on screen. */
  date: string;
  weather: string;
  open: Beat[];
  /** Cases and scenes in order. A scene can wait for a condition. */
  run: ({ case: CaseId } | { scene: string; when?: Cond; do: Beat[] })[];
  close: Beat[];
}

// ───────────────────────────────────────────────────────────── what the player does, what comes back

export type Action =
  | { do: 'ask'; who: PersonId; heading: Heading }
  | { do: 'show'; who: PersonId; note: number }
  | { do: 'try'; who: PersonId; thing: ThingId }
  | { do: 'give'; who: PersonId; thing: ThingId }
  | { do: 'open'; thing: ThingId; part: string; to: boolean }
  | { do: 'note'; src: Src; low: boolean; view: unknown }
  | { do: 'word'; note: number; text: string } //           the player's own word under a note
  | { do: 'call'; who: PersonId }
  | { do: 'frame'; slip: string; slot: 0 | 1; note: number | null }
  | { do: 'stamp'; slip: string; verdict: Verdict }
  | { do: 'handover'; thing: ThingId; who: PersonId }
  | { do: 'register'; thing: ThingId; field: Field; value: string; pair: [number, number] | null }
  | { do: 'form9'; who: PersonId; thing: ThingId; because: number | null }
  | { do: 'ring'; number: string; topic?: string }
  | { do: 'next' } //                                       go on after a line
  | { do: 'lampoff' };

export type Event =
  | { ev: 'line'; who: PersonId; key: Key; id: number; spoiled: boolean; mood?: Mood }
  | { ev: 'beat'; beat: Beat }
  | { ev: 'slip'; slip: string }
  | { ev: 'answer'; slip: string; kind: 'filed' | 'query' | 'stands' | 'pending'; say: Key }
  | { ev: 'noted'; note: number }
  | { ev: 'day'; day: DayId }
  | { ev: 'nothing'; why: string }; //                       for the tests: the action changed nothing

export interface Note { id: number; src: Src; low: boolean; day: number; spoiled: boolean; shown: PersonId[]; word?: string; view: unknown }
export interface Said { id: number; key: Key; who: PersonId; day: number; case?: CaseId; spoiled: boolean }
