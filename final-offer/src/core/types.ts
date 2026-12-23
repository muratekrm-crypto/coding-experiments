/** The state of a run and what can be done to it. Everything here is plain JSON. */

export type TrickType = 'PRICE' | 'CHARM' | 'SCHEME'
export type Rarity = 'C' | 'U' | 'R' | 'S'
/** The five streams of chance (rules.md 10). */
export type Stream = 'street' | 'goods' | 'offers' | 'table' | 'night'

/**
 * Who does something: `trick:silly`, `cust:looker`, `soft:looker`, `goods:lamp`, `keeper:rifat`, `gift:phone`,
 * `season:wax`, `ribbon:red`. Rules are looked up by this name.
 */
export type By = string
/** Memory of a rule. Plain JSON, copied with the state. */
export type Mem = Record<string, any>

/** A trick in the deck of the run. Never changed in place, only replaced: copies of a run share it. */
export interface DeckCard {
  uid: number
  id: string
  ribbon?: string
  /** One more type it counts as (the Mirror Maker). */
  also?: TrickType
}

/** A trick on the table. Its `uid` is its place in `haggle.cards`. */
export interface Card {
  uid: number
  id: string
  ribbon: string
  also: TrickType | ''
  /** Its uid in the deck, or -1 for copies and junk that came with this customer. */
  deck: number
  copy: boolean
  /** How often it has grown since it was last played. */
  grown: number
}

/** Somebody who bends rules at this table, in the order of rules.md 9. */
export interface Actor {
  by: By
  /** Memory for this customer. */
  mem: Mem
  /** Lasting tricks: how long they stay. Everybody else stays for the haggle. */
  until: 'haggle' | 'string'
}

/** A place on the runner. `x` is its number, 0 if there never was one. */
export interface Tile {
  x: number
  /** Still there to be brought home. */
  here: boolean
  /** Passed since they were last at the counter. */
  passed: boolean
}

/** A trick that was played, as the history remembers it. Never changed afterwards. */
export interface Played {
  uid: number
  id: string
  types: readonly TrickType[]
  pick: readonly number[]
  string: number
}

/** A trick that was held back and will happen later. */
export interface Held {
  uid: number
  pick: readonly number[]
  times: number
  /** What it had grown to when it was played. */
  grown: number
}

/** What waits for the next thing that fits. */
export interface Marks {
  /** The next move is skipped. */
  skip: boolean
  /** They cannot leave on this string. */
  stay: boolean
  /** So many of the next tricks are Quick. */
  quick: number
  /** The next trick (of this type) happens this many more times. */
  more: { type: TrickType | ''; n: number }[]
  /** The next homecoming counts this many tiles farther. */
  farther: number
  /** The next homecoming multiplies this many times more. */
  twice: number
}

export interface Tally {
  beads: number
  played: number
  swallowed: number
  /** Silent beads. */
  silent: number
  homes: number
  falls: number
  copies: number
}

/** The hands have met: the price they met on, and what happened since. */
export interface Shook {
  price: number
  coins: number
  mult: number
  shakes: number
  risky: number
  /** This shake pays so many times as much. */
  times: number
  /** Added to the pay of every shake from the next one on (0.1 is 10% more), and what will be added after this one. */
  more: number
  later: number
  /** For the receipt book: how likely each shake was to break the grip. Replaced, never changed. */
  risks: readonly number[]
}

/** The customer is walking away. */
export interface LastCall {
  way: 'door' | 'grip'
  /** The price before anybody shouts. */
  price: number
  /** What half and full pay, as a share of that price. */
  half: number
  full: number
  flips: number
}

export type HagglePhase =
  /** Your turn: tricks, swallowing, their hand. */
  | 'talk'
  /** You look at some tricks and take one. */
  | 'look'
  /** Hands have met and the next shake can break the grip. */
  | 'shake'
  | 'last'
  | 'done'

export interface Haggle {
  cust: string
  goods: string
  phase: HagglePhase
  /** What the goods are worth today, and the rent for this customer. */
  worth: number
  rent: number
  /** price = max(1, round(coins × mult)) */
  coins: number
  mult: number
  /** The price cannot pass this; `EVERYTHING` if nobody says so. */
  cap: number

  runner: Tile[]
  /** From this tile on nobody waits: the last tile, unless a rule says more. */
  sill: number
  /** The good carpet was rolled out so often. */
  carpets: number
  tile: number
  /** Second place of customers made of two: where the one stands who is not being moved. */
  other: number
  /** Who is being moved: 0 or 1. */
  who: 0 | 1
  /** The tile whose number they carry, the one they would bring home now; 0 if there is none. */
  carried: number
  reach: number

  strings: number[]
  string: number
  /** Beads fallen on this string. */
  bead: number
  /** They stood on the doorstep before this trick and have not moved since. */
  waiting: boolean

  cards: Card[]
  pile: number[]
  hand: number[]
  discard: number[]
  gone: number[]
  /** Taken away for a while (Auntie Pockets). */
  pocket: number[]
  /** The trick that is being played, or -1, and the beads it will take. */
  inPlay: number
  takes: number
  handSize: number
  freeSwallows: number

  glasses: number
  empties: number
  onlookers: number
  extras: number

  actors: Actor[]
  marks: Marks
  held: Held[]
  history: Played[]
  /** Everything since they came in, and since the string began. */
  all: Tally
  on: Tally
  soft: { now: number; goal: number }

  /** Tricks to look at once the trick in play is over; the first number is open in phase `look`. */
  looks: number[]
  /** You take their hand as soon as the trick in play is over. */
  grab: boolean
  shook: Shook | null
  last: LastCall | null
  /** The last call pays this many times its price. */
  lastPays: number
  /** Favours spent on this customer: the next one costs 2^spent. */
  spent: number
  /** They are out of the door; the last call follows. */
  out: boolean
  dizzy: boolean
  /** For the receipt book: homecomings by the tile whose number they brought; those without a number are at 0. Replaced, never changed. */
  homesFrom: readonly number[]
  /** Tricks that happened in this action. */
  happened: number
  result: Result | null
}

export type SaleWay = 'hand' | 'dizzy' | 'half' | 'full'

export interface Result {
  /** How it ended. */
  way: SaleWay | 'lost'
  /** What was paid; 0 if they are gone. */
  price: number
  /** Favours for the price, and how much of a biscuit it cost: 0, 0.5 or 1. */
  favours: number
  biscuit: number
  soft: boolean
}

/** What is left of a customer when they are gone. */
export interface Sale extends Result {
  cust: string
  goods: string
  day: number
  slot: number
  worth: number
  rent: number
  played: number
  homes: number
  shakes: number
  risky: number
  /** How often each trick was played, by id. */
  tricks: Readonly<Record<string, number>>
  /** Homecomings by the tile whose number they brought; those without a number are at 0. */
  homesFrom: readonly number[]
  /** How likely each shake was to break the grip: 0 for those nobody can lose. */
  risks: readonly number[]
  /** How they walked away before the end, and the price at that moment; empty and 0 if they never did. */
  left: '' | 'door' | 'grip'
  asked: number
  /** Tricks flipped to call them back. */
  flips: number
  /** They sat down on one of your stools. */
  seated: boolean
}

export type RunPhase =
  /** Somebody stands at the table. */
  | 'haggle'
  /** Somebody wants to stay, and all stools are taken. */
  | 'seat'
  | WeekPhase
  | 'end'

export interface RunState {
  phase: RunPhase
  seed: number
  chance: Record<Stream, number>
  /** 0 is Monday, 4 is Friday. */
  day: number
  /** First, second or third customer of the day. */
  slot: number
  keeper: string
  /** Every season rule that is in force. */
  seasons: string[]
  themes: string[]
  favours: number
  /** Halves count. */
  biscuits: number
  deck: DeckCard[]
  nextUid: number
  /** Customer ids, from left to right. */
  stools: string[]
  stoolRoom: number
  /** Who wants to sit down while all stools are taken. */
  guest: string
  /** All sales of the run. */
  takings: number
  sales: Sale[]
  /** What rules remember for the whole run. */
  mem: Record<By, Mem>
  /** The customers who are still to come, until the week chooses them. */
  queue: Meeting[]
  haggle: Haggle | null
  /** Everything between the haggles; null for a run that is only a list of customers. */
  week: Week | null
  /** Why the run ended. */
  end: '' | 'shop' | 'week'
}

export interface Meeting {
  cust: string
  goods: string
}

export interface RunSetup {
  seed: number
  keeper?: string
  seasons?: string[]
  themes?: string[]
  day?: number
  slot?: number
  /** Trick ids, or tricks with a ribbon. */
  deck: (string | Omit<DeckCard, 'uid'>)[]
  stools?: string[]
  favours?: number
  biscuits?: number
  queue: Meeting[]
}

export type Action =
  /** On to the next customer. */
  | { a: 'go' }
  /** `pick`: the choice a trick asks for (an option, or tricks of your hand). */
  | { a: 'play'; uid: number; pick?: readonly number[] }
  | { a: 'swallow'; uid: number }
  /** With no trick left in the hand: a bead passes in silence. */
  | { a: 'wait' }
  /** Take one of the tricks you are looking at. */
  | { a: 'take'; uid: number }
  /** A gift with a button: which stool. */
  | { a: 'use'; i: number }
  | { a: 'hand' }
  | { a: 'shake' }
  | { a: 'sold' }
  | { a: 'call'; for: 'half' | 'full' }
  | { a: 'letgo' }
  /** The regular on this stool goes, the guest sits down. */
  | { a: 'seat'; i: number }
  /** The guest is thanked and goes. */
  | { a: 'thank' }
  /** A favour deals it again: a new hand, or another flip. */
  | { a: 'again' }
  // The week between the haggles. `go` opens the shop, closes the evening, and leaves the market.
  /** Call in who stands there. */
  | { a: 'door'; i: number }
  /** Take one of the tricks that stand there. */
  | { a: 'learn'; i: number }
  /** Tie one of the ribbons to a trick of the deck. */
  | { a: 'tie'; i: number; uid: number }
  /** None of these, but a favour. */
  | { a: 'skip' }
  | { a: 'buy'; what: 'trick'; i: number }
  | { a: 'buy'; what: 'ribbon'; i: number; uid: number }
  | { a: 'buy'; what: 'biscuit' }
  | { a: 'buy'; what: 'stool' }
  /** The man at the market takes a trick out of your deck. */
  | { a: 'forget'; uid: number }
  /** One of the two things to do in the alley; `pick` are the tricks of the deck it asks for. */
  | { a: 'alley'; i: number; pick?: readonly number[] }

export type WeekPhase =
  /** The shop opens: today's three rents, who the Big Name is. */
  | 'morning'
  /** People at the door, one of them comes in. */
  | 'door'
  /** One of some tricks, or a favour. */
  | 'offer'
  /** One of some ribbons and the trick it is tied to, or a favour. */
  | 'ribbon'
  /** The shutters come down: a letter, a neighbour who leaves. */
  | 'evening'
  | 'market'
  | 'alley'

/** How somebody remembers the last time you met, in any run (content.md 2.4). */
export type Memory = 'dear' | 'cheap' | 'left' | 'family'

/** Somebody at the door. */
export interface Visitor extends Meeting {
  /** They came because their gift goes with a regular (`cust:looker`) or with one of the signs over the street (`theme:teahouse`). */
  friend: By | ''
  memory: Memory | ''
}

/**
 * What happens between the haggles. Lists in here are never changed in place, only replaced: copies of a run share them.
 */
export interface Week {
  /** Known since before the run: who remembers what, and the ribbons that can turn up. */
  readonly memory: Readonly<Record<string, Memory>>
  readonly known: readonly string[]
  /** The week is won after the night of this day; 0 is Monday. */
  readonly lastDay: number
  /** Who comes first of all; null once they are in, or if nobody was asked to. */
  first: FirstMeeting | null
  /** Everybody who has stood at your door. */
  seen: readonly string[]
  /** Today's Big Name; empty if there is none. */
  big: string
  /** Who stands at the door. The one who was called in is in `haggle`. */
  door: readonly Visitor[]
  /** Tricks to choose from, in phase `offer`. */
  tricks: readonly string[]
  /** Ribbons to choose from, in phase `ribbon`. */
  ribbons: readonly string[]
  stand: Stand | null
  /** Tonight's letter and encounter; empty if there is none. */
  letter: string
  alley: string
  /** Favours spent on what is on the table now: the next one costs 2^spent. */
  spent: number
  /** From the evening until the next morning. */
  night: boolean
  /** Encounters that change today, and those that will change tomorrow: `alley:pigeon:0`. */
  today: readonly By[]
  tomorrow: readonly By[]
  /** Everything that has happened in the alley, and every letter. */
  nights: readonly string[]
  letters: readonly string[]
  /** Tricks by id, in order. */
  learned: readonly string[]
  forgotten: readonly string[]
  /** Biscuits bought in this run, and whether the stool was. */
  biscuits: number
  stool: boolean
}

/** The night market. A place where something was sold is empty. */
export interface Stand {
  readonly tricks: readonly string[]
  readonly ribbons: readonly string[]
  /** Tricks forgotten tonight. */
  readonly forgot: number
}

/** Somebody who comes first of all, and alone. `pile` are the first tricks you draw, in this order; the rest is shuffled. */
export interface FirstMeeting extends Meeting {
  pile?: readonly string[]
}

/** What a run begins with. Together with the list of actions it is the whole run. */
export interface WeekSetup {
  seed: number
  keeper: string
  /** The four signs over the street. */
  themes: string[]
  /** Every season rule that is in force. */
  seasons?: string[]
  /** Instead of the shopkeeper's own deck. */
  deck?: RunSetup['deck']
  memory?: Record<string, Memory>
  /** Ribbons that can turn up; all of them if nothing is said. */
  ribbons?: string[]
  first?: FirstMeeting
  /** A shorter week: 1 is only Monday. */
  days?: number
}
