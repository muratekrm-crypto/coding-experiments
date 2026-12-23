/**
 * What a case, a day and a save look like. Pure data and small conditions; no pictures, no sound.
 * How to write them, with an example: docs/engine/story.md.
 */
import type { Strings } from '../core/strings.ts';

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
 *   line:c01.sidney.ask.article.0  something that was said, or written in a letter or the paper
 *   room#clock                     something in the room
 *   try:c05.hat@rook               a thing on a person; '+paper' at the end if the thing has that flag
 */
export type Src = string;
/** Something to put in a frame or to show: a note by its number, or a line by its address ('line:…'). */
export type Ref = number | Src;

/** A fact is what a spot shows. Several spots can show the same fact. Facts are global: later cases may use them. */
export type FactId = string;
/**
 * In a fact, 'line:KEY' without a number means every line of that key, 'thing#body' also covers 'thing#body.2',
 * and 'thing#*' any spot of the thing (for handwriting). A 'try:' address must match exactly, flags included.
 */
export type FactSrc = Src | {
  src: Src;
  /** Only counts if it was noted under a low lamp. */
  low?: true;
  /**
   * For lines: spoiled if the speaker had been shown (or had seen shown to others) any of these facts before saying it.
   * A spoiled line does not count for its speaker (RELEASED to them, REFUSED to a rival); against them it still does.
   */
  spoiledBy?: FactId[];
};
export type Facts = Record<FactId, FactSrc | FactSrc[]>;

export type Verdict = 'released' | 'refused';
/** Either side may be one fact or any of several. Order does not matter. */
export type Pair = [FactId | FactId[], FactId | FactId[]];
/** `as` names the grounds, when it matters later which true reason was given: q.grounds('c11', 'norman') === 'aloud'. */
export type Grounds = Pair | { pair: Pair; as: string };

/**
 * The Registry's own answer to a tempting mistake. It comes only from the second query on; the first is always flat,
 * unless the trap says `first`. `who` is a claimant's id; `value` is for the register of finds.
 */
export interface Trap { who?: string; verdict?: Verdict; value?: string; pair?: Pair; fact?: FactId | FactId[]; first?: true; say: Key }

export type Heading = 'name' | 'article' | 'where' | 'when' | 'marks';
export type Mood = string; // each person's plate file lists its own: 'calm', 'proud', 'caught', …
export type Flag = boolean | number | string;
export type Place = 'hatch' | 'bench' | 'door' | 'window' | 'away';
/** 'good' = filed with grounds · 'weak' = right, on the clerk's authority · 'wrong' · 'mended' = was wrong, put right later. */
export type Outcome = 'open' | 'good' | 'weak' | 'wrong' | 'mended';

/** Conditions are small functions over a read-only view of the save. `who` is a claimant's id or a person. */
export type Cond = (q: Query) => boolean;
export interface Query {
  day: number;
  flag(id: string): Flag | undefined;
  asked(who: PersonId, heading: Heading): number;
  /** This key (or this one line of it) has been said. */
  said(key: Key): boolean;
  /** The person has seen or overheard the fact. */
  shown(who: PersonId, fact: FactId): boolean;
  noted(fact: FactId): boolean;
  verdict(c: CaseId, who?: string): Verdict | undefined;
  outcome(c: CaseId, who?: string): Outcome;
  /** The name of the grounds a slip was filed with. Without `who`: the slip that was released, otherwise the last one stamped. */
  grounds(c: CaseId, who?: string): string | undefined;
  /** The facts of the pair it was filed with, so that nobody quotes a ground the player did not give. Also for a field: used('find.tram.loston'). */
  used(id: string, who?: string): FactId[];
  /** How often the Registry has sent it back: 'c01.sidney', 'find.tram.loston', 'c16' (things handed over). */
  queries(id: string): number;
  /** The case, scene or news is over: 'c01', 'd01.tilda'. */
  done(id: string): boolean;
  /** It is in the office. */
  has(thing: ThingId): boolean;
  thing(thing: ThingId, flag: string): boolean;
  /** Who has it now, if it has left the office. */
  with(thing: ThingId): PersonId | undefined;
  given(thing: ThingId): PersonId | undefined;
  /** Surrendered on Form 9. */
  signed(thing: ThingId): boolean;
  /** What stands in the register, filed or pending; with 'filed' only what is filed. */
  register(thing: ThingId, field: Field, only?: 'filed'): string | undefined;
  here(who: PersonId): Place;
}

/** Where a line comes from, if nobody in the room says it. */
export type By = 'letter' | 'paper' | 'phone' | 'tube';

/** One step of a scene. Lines wait for the player's click; nothing is ever skipped on its own. */
export type Beat =
  | { say: Key; who?: PersonId; mood?: Mood; by?: By; /** one line each time it comes, in turn */ round?: true } // otherwise all lines of the key; the speaker is found in the key
  | { mood: Mood; who?: PersonId }
  | { arrive: PersonId; at?: Exclude<Place, 'away'> } // default: the hatch; whoever stands there sits down
  | { leave: PersonId; how?: string }
  | { call: PersonId } //                       from the bench to the hatch
  | { slip: string } //                         a slip of the running case is handed in now, or an old one comes out of the drawer (claimant's id)
  | { put: ThingId; from?: PersonId | 'post' | 'tube' }
  | { take: ThingId; by?: PersonId } //         it leaves the office
  | { set: string; to?: Flag } //               a flag of the save; without `to`: true
  | { mark: ThingId; flag: string; off?: true } //  a flag of a thing: 'broken'
  | { fact: FactId; who?: PersonId } //         a person, or everybody here, learns something
  | { clock: string } //                        '16:00'
  | { act: string; who?: PersonId } //          a gesture or effect the desk knows by name
  | { sound: string }
  | { pause: number } //                        ms
  | { if: Cond; then: Beat[]; else?: Beat[] };

/**
 * When something happens. '*' stands for anything.
 *   start · settled · close                    the case (or day) begins · its last slip is dealt with · lamp off on its day
 *   ask:sidney.marks · said:KEY · call:silas
 *   show:sidney:FACT · show:sidney:ADDRESS · show:sidney:THING · overhear:FACT · overhear:rook:FACT
 *   try:rook:c05.hat · try:rook:c05.hat+paper · open:c05.hat:band · shut:c05.hat:band · note:FACT · note:ADDRESS
 *   filed:sidney.refused · stands:sidney.released · refiled:sidney.refused · query:sidney    (own case; others: filed:c01.sidney.refused)
 *   handover:silas · handover:silas:THING · drawer:rook · filed:hand · stands:hand           the last two: things handed over without a slip
 *   give:THING:tom · offer:THING:tom · form9:nora:THING · keep:nora:THING · ring:214
 *   register:find.tram.loston:11-05 · pending:find.tram.loston:11-05 · query:find.tram.loston
 */
export interface Rule {
  on: string | string[];
  if?: Cond;
  once?: boolean;
  /** Its beats replace the usual answer (the reaction, the shrug, the scene). */
  instead?: boolean;
  do: Beat[];
}

/** Strings: people.ID.name, .shrug (three), .own (shown their own words), .said (shown somebody else’s), .idle (the bell rings while they wait), .no (to a gift), .keep (to Form 9). `mood`: the usual one. */
export interface Person { id: PersonId; mood?: Mood }

export interface Thing {
  id: ThingId;
  /** What opens. */
  parts?: Record<string, {
    /** Spots that can only be pointed at while it is open. */
    shows?: string[];
    /** Things that lie in it. They come on the desk when it is opened for the first time. */
    holds?: ThingId[];
    /** A flag the thing has while this part is open; '!paper': while it is shut. */
    flag?: string;
  }>;
  /** Not there from the start: a beat puts it on the desk. (Things that a part holds need no mark.) */
  later?: true;
}

export interface Hint { id: string; when?: Cond } // strings: c01.topic.ID (what it is about) and c01.hint.ID (three steps)
export interface Gift { thing: ThingId; to: PersonId; when?: Cond; /** Default: the lines PERSON.give.THING */ do?: Beat[] }
/** Somebody can be asked to surrender a thing. `because`: facts that persuade; null: no reason is needed. Default lines: PERSON.form9.THING */
export interface Form9 { who: PersonId; thing: ThingId; because: FactId[] | null; when?: Cond; do?: Beat[] }
/** `hints`: this is the number that gives hints. The first entry whose condition holds is the one that answers. */
export interface Phone { number: string; who: PersonId; hints?: true; when?: Cond; do?: Beat[] }

/** What the book, a day, a case and a find can all bring along. It counts from the day or case on; that of a day only on that day. */
export interface Extras {
  facts?: Facts;
  rules?: Rule[];
  hints?: Hint[];
  gifts?: Gift[];
  form9?: Form9[];
  phones?: Phone[];
}

export interface Claimant {
  /** Name of the slip: 'c12.halloway'. Default: the person. Needed when one person hands in two. */
  id?: string;
  who: PersonId;
  /** Comes in when… Left out: at the start, in the order of the list; the first goes to the hatch, the others to the bench. */
  when?: Cond;
  /** False for companions: they sit on the bench, have no slip, and can be shown things. */
  claims?: boolean;
  /** If it is not the article of the case. Releasing an article settles all other slips for the same one. */
  article?: ThingId;
  /** The slip asks for something that cannot be handed over. RELEASED grants it. */
  request?: boolean;
  /**
   * Accepted grounds. A verdict that has any is a right one.
   * What is accepted for releasing the article to its owner is accepted for refusing every rival, too; no need to repeat it.
   */
  released?: Grounds[];
  refused?: Grounds[];
  /** Neither verdict is wrong, even if only one has grounds. */
  open?: boolean;
  /** False: no third stamp on the clerk's authority. The slip comes back until the grounds are good. */
  stands?: false;
  /** Somebody else's grounds are in the frames already. */
  frames?: [FactSrc, FactSrc];
  /** Exceptions: this key instead of c01.sidney.ask.HEADING while the condition holds. */
  asks?: Partial<Record<Heading, { if: Cond; say: Key }[]>>;
  /** Mood or gesture that goes with a line, by the end of its key: 'ask.marks', 'ask.marks.1', 'show.gold', 'good'. */
  moods?: Record<string, Mood>;
  acts?: Record<string, string>;
  /** An old slip in the drawer: nobody comes in with it; the beat { slip: ID } opens it. The person need not be here to be stamped. */
  old?: true;
  /** When it is refused, the slip has to be put into the drawer by hand under this letter; the case waits for it. */
  letter?: string;
  /** The person does not take the article while this holds (somebody must not see it). They say c01.sidney.waits and wait. */
  waits?: Cond;
  /** With a weak release the person leaves the article here instead of taking it. */
  declines?: boolean;
  /** Good grounds that come late are answered by… Default: a letter. */
  late?: 'visit' | 'letter';
  /**
   * Scenes, if the lines alone are not enough. Default: the lines c01.sidney.good (.weak, .wrong, .after, .late) are said, then the person leaves.
   * With beats of your own, the person stays until a beat or the end of the case sends them away.
   * The lines may depend on the grounds: .good.NAME for named grounds, .good.FACT for a fact of the pair that was used.
   *   good: filed · after: the article has been handed over · weak, wrong: it stands without grounds · late: refiled with good grounds
   */
  scenes?: Partial<Record<'good' | 'weak' | 'wrong' | 'after' | 'late', Beat[]>>;
}

/** A scene of its own. It goes on until everybody who came for it has left, or the player goes on. */
export interface Scene {
  scene: string;
  when?: Cond;
  do: Beat[];
  /** The player cannot go on before this holds. */
  until?: Cond;
  /** Played when the player goes on. Whoever is still here leaves afterwards. */
  end?: Beat[];
  /** What the tidy player does in it. */
  tidy?: Action[];
}
/** What the city says about a case on a later day. Default beats: the lines c01.news.ID, spoken, or read in a letter or the paper. */
export interface News { id: string; when: Cond; /** days after the case; default 1 */ after?: number; by: 'visit' | 'letter' | 'paper'; who?: PersonId; do?: Beat[]; end?: Beat[] }

export interface Case extends Extras {
  id: CaseId;
  day: number;
  /** The thing that is claimed. */
  article?: ThingId;
  /** Everything that lies on the desk for it, and what can come out of it. */
  things: (ThingId | Thing)[];
  claimants: Claimant[];
  /** Settled without a slip: what is handed to whom. null: belongs to nobody here. Lines: c16.oriel.hand.THING, .right, .wrong */
  hand?: Record<ThingId, PersonId | null>;
  /** The case is not over before this holds. Needed if there is neither a slip nor something to hand over. */
  until?: Cond;
  traps?: Trap[];
  /** Who should have it. Null: the question is another one. */
  owner: PersonId | null;
  /** If the owner still has not got it on the morning of this day, it is sent to them. The outcome stays wrong until the slip is filed. Line: c03.sent */
  sent?: number;
  news?: News[];
  /** What the tidy player does first, if it cannot find its way alone. */
  tidy?: Action[];
}

/** A line in the register of finds. Each field is argued with two facts, like a verdict, but nothing in it ever stands on the clerk's authority. */
export type Field = 'owner' | 'lostby' | 'loston' | 'lostat' | 'damagedby';
export interface FindLine extends Extras {
  thing: ThingId | Thing;
  day: number;
  fields: Partial<Record<Field, {
    /** Values the player can write there, by key, with what proves them. `pending`: accepted, but only filed when the condition comes true. */
    values: { value: string; pairs: Grounds[]; pending?: Cond; /** remark when filed */ say?: Key; /** remark while it waits */ wait?: Key }[];
    traps?: Trap[];
    /** Must be filed (or pending) before the day can end. */
    must?: boolean;
  }>>;
}

export interface Day extends Extras {
  id: DayId; n: number;
  /** ISO date without a year on screen. */
  date: string;
  weather: string;
  open: Beat[];
  /** Cases and scenes. Next comes the first one that has not been and whose condition holds; news of earlier cases come before all of them. */
  run: ({ case: CaseId; when?: Cond } | Scene)[];
  close: Beat[];
}

/** The whole game, or a sample of it. */
export interface Book extends Extras {
  id: string;
  /** For checking weekdays. `years`: parts of the strings that speak of another year, by the beginning of the key. */
  year: number;
  years?: Record<Key, number>;
  strings: Strings;
  people: Person[];
  days: Day[];
  cases: Case[];
  finds: FindLine[];
  /** Always there: the drawer, the cupboard, the register itself. */
  room?: (ThingId | Thing)[];
  /** The ninety-day shelf: what can be given away. */
  shelf: (ThingId | Thing)[];
  /** For the lint: words that must not be read before the day on which the flag is set. */
  forbidden?: { word: string; before: string }[];
}

// ───────────────────────────────────────────────────────────── what the player does, what comes back

export type Action =
  | { do: 'ask'; who: PersonId; heading: Heading }
  | { do: 'show'; who: PersonId; note: Ref }
  | { do: 'try'; who: PersonId; thing: ThingId }
  | { do: 'give'; who: PersonId; thing: ThingId }
  | { do: 'open'; thing: ThingId; part: string; to: boolean }
  | { do: 'note'; src: Src; low: boolean; view: unknown }
  | { do: 'word'; note: number; text: string } //           the player's own word under a note
  | { do: 'call'; who: PersonId }
  | { do: 'frame'; slip: string; slot: 0 | 1; note: Ref | null }
  | { do: 'stamp'; slip: string; verdict: Verdict } //      also a slip out of the book, if its verdict was weak or wrong
  | { do: 'drawer'; slip: string; letter: string } //       puts a refused slip into the drawer
  | { do: 'handover'; thing: ThingId; who: PersonId | null } // null: take it back (only where things are handed over without a slip)
  | { do: 'register'; thing: ThingId; field: Field; value: string; pair: [Ref, Ref] | null }
  | { do: 'form9'; who: PersonId; thing: ThingId; because: Ref | null }
  | { do: 'ring'; number: string; topic?: string }
  | { do: 'next'; leave?: true } //                         go on after a line; if none is waiting: the next caller, please. `leave`: even if a slip is still unstamped
  | { do: 'lampoff' };

export type AnswerKind = 'filed' | 'query' | 'stands' | 'pending' | 'noted';
/**
 * Why something came back, in the order in which it is looked for. A trap needs a second query.
 * opposite: right pair, other verdict · apart: both bear on it, but do not meet · ground1, ground2: this one does not bear on it · none: neither does
 */
export type Why = 'trap' | 'spoiled' | 'light' | 'opposite' | 'apart' | 'ground1' | 'ground2' | 'none' | 'hand';

export type Event =
  | { ev: 'line'; who: PersonId; key: Key; id: number; spoiled: boolean; again?: true; mood?: Mood; by?: By }
  | { ev: 'beat'; beat: Exclude<Beat, { say: Key } | { if: Cond }> }
  | { ev: 'slip'; slip: string }
  /** `slip` is a slip, a field of the register ('find.tram.owner') or a case (things handed over). */
  | { ev: 'answer'; slip: string; kind: AnswerKind; say: Key; why?: Why; late?: true }
  | { ev: 'noted'; note: number }
  | { ev: 'framed'; slip: string; slot: 0 | 1; note: Ref | null }
  | { ev: 'opened'; thing: ThingId; part: string; to: boolean }
  | { ev: 'handed'; thing: ThingId; who: PersonId; right: boolean } // without a slip
  | { ev: 'drawer'; slip: string; letter: string }
  | { ev: 'tried'; src: Src } //                            the address under which it can be noted
  | { ev: 'signed'; who: PersonId; thing: ThingId }
  | { ev: 'topics'; topics: { id: string; key: Key; steps: number }[] }
  | { ev: 'done'; item: string } //                         a case, scene or piece of news is over: 'case:c01'
  | { ev: 'day'; day: DayId }
  | { ev: 'end' }
  | { ev: 'nothing'; why: string; say?: Key }; //           the action changed nothing

// ───────────────────────────────────────────────────────────── the save: plain data only

export interface Note {
  id: number; src: Src; low: boolean; day: number;
  /** A line that no longer proves anything, because the speaker had been shown it. */
  spoiled: boolean;
  /** Everybody who was here when it was shown. */
  shown: PersonId[];
  word?: string;
  /** Not the player's: somebody brought it in the frames of their slip. */
  by?: PersonId;
  view: unknown;
}
/** `key` ends with the number of the line. `dead`: facts on it that are worthless. */
export interface Said { id: number; key: Key; who: PersonId; day: number; case?: CaseId; spoiled: boolean; dead?: FactId[]; by?: By }
export interface Slip {
  id: string;
  /** closed: another slip has settled it. */
  state: 'open' | 'filed' | 'stands' | 'closed';
  frames: [Ref | null, Ref | null];
  verdict?: Verdict; as?: string;
  /** Facts of the pair it was filed with. */
  used?: FactId[];
  /** Released with good grounds; the article waits to be handed over. */
  due?: true;
  /** What it was before it was filed late. */
  was?: Outcome;
  /** Put away under this letter. */
  drawer?: string;
  /** The Registry's last remark. */
  remark?: Key;
}
export interface Entry { value: string; state: 'noted' | 'pending' | 'filed'; remark: Key; pair: [Ref, Ref] | null; used?: FactId[] }

export interface Save {
  v: number; book: string;
  day: number; clock: string; over: boolean;
  /** What is going on: 'case:c01', 'scene:d01.tilda', 'news:c01.hat', 'late:c01.silas'. */
  now: string | null;
  /** Who came for the scene that is going on. */
  guests: PersonId[];
  done: string[]; due: string[]; begun: CaseId[]; came: string[]; wrongs: string[]; sent: CaseId[];
  flags: Record<string, Flag>;
  people: Record<PersonId, { at: Place; mood: Mood; knows: FactId[] }>;
  things: Record<ThingId, { at: 'desk' | 'shelf' | 'out'; with?: PersonId; open: string[]; seen: string[]; flags: string[] }>;
  slips: Record<string, Slip>;
  hands: Record<CaseId, { at: Record<ThingId, PersonId>; state: 'open' | 'good' | 'wrong' }>;
  said: Said[]; notes: Note[]; tried: Src[];
  asked: Record<string, number>; turns: Record<string, number>; queries: Record<string, number>; hints: Record<string, number>;
  fired: string[];
  register: Record<string, Entry>;
  given: Record<ThingId, PersonId>; signed: Record<ThingId, PersonId>;
  /** Events of the last action that the player has not clicked through yet. */
  unplayed: Event[];
}
