import type { Hand } from './hand.ts'
import type { WeekRule } from './weekdefs.ts'
import type { By, Card, Rarity, Result, RunState, SaleWay, TrickType } from './types.ts'

/**
 * A number on a trick. Plain, or counted: `base + each × per(t)`, `each ^ per(t)` with `pow`.
 * `grow` is added for every time the trick has grown.
 */
export type Num = number | {
  each?: number
  per?: (t: Hand) => number
  base?: number
  grow?: number
  /** Multiply once for every `per` instead of adding. */
  pow?: boolean
  /** "+40. On tile 4 or 5: +120 instead": as long as `when` is true, the number is `then`. */
  when?: (t: Hand) => boolean
  then?: number
  /** What is counted, as a cut sign: `tile`, `glass`, `home` … Where there is no table to count on, the card says `+20 × [tile]`. */
  sign?: string
}

export interface Choice {
  /** Two or more options, picked by number … */
  of?: number
  /** … or up to so many other tricks of your hand, picked by uid. */
  hand?: number
  /** At least so many; as many as there are if there are fewer. */
  min?: number
  /** The option taken when the trick is flipped in a handshake. */
  flipped?: number
}

export interface TrickDef {
  id: string
  name: string
  set: string
  type: TrickType
  rarity: Rarity
  /** Every number the trick has, by name: `t.add('add')`. */
  n?: Record<string, Num>
  /**
   * What stands on the card: numbers and cut signs, one row, two if it must: `+{add}  [back] {back}`.
   * `+{add}` is coins, `×{mul}` a factor (below one it reads −20%), `{back}` steps or anything counted.
   */
  line: string
  /** The same as complete, literally true sentences for whoever looks closer: `+{add}. {back} back.` Parts of a counted number: `+{add.each}`. */
  text: string
  quick?: boolean
  /** Gone after one use, until the next customer. */
  once?: boolean
  /** Gone after one use, for good. */
  junk?: boolean
  /** Beads it takes (1), or all that are left on the string. */
  beads?: number | 'string'
  /** Its beads pass in silence. */
  silent?: boolean
  /** It repeats other tricks, so it is never "your last trick" itself. */
  repeats?: boolean
  choose?: Choice
  play(t: Hand): void
  /** What happens instead when it is flipped in a handshake. Without this, only its steps happen. */
  flip?(t: Hand): void
  /** A rule the trick puts on the table with `t.stays()`. */
  rule?: Rule
}

export interface Move {
  say?: string
  /** What the bubble shows: back, closer, home, tile, sleep, flip … */
  sign: string
  /** The number beside the sign, right now. */
  n?: number | ((h: Hand) => number)
  /** Chance decides between several outcomes; the bubble shows the odds. */
  odds?: { sign: string; n?: number; p: number }[] | ((h: Hand) => { sign: string; n?: number; p: number }[])
  do(h: Hand): void
}

/** A trick about to be played; a rule may change this. */
export interface Playing {
  readonly card: Card
  readonly types: readonly TrickType[]
  /** Flipped in a handshake, not played. */
  readonly flipped: boolean
  /** Happens so often. */
  times: number
  /** It does nothing, though it counts and takes its bead. */
  struck: By | ''
  /** It happens later, when somebody releases it. */
  held: By | ''
}

export interface CoinBend {
  /** The number on the trick, in Monday's coins. */
  readonly n: number
  readonly types: readonly TrickType[]
  readonly card: Card | null
  /** Shares are added together: +50% is `share += 0.5`. */
  share: number
  /** Then this is applied: half is `times *= 0.5`. */
  times: number
  /** Then this is added, in Monday's coins. */
  flat: number
}

export interface StepBend {
  /** Steps in direction `dir`: 1 is back, −1 is closer. */
  n: number
  dir: 1 | -1
  readonly why: 'trick' | 'rule' | 'move' | 'pull'
  readonly types: readonly TrickType[]
}

/** "They go to tile 3", "Home", "They go out the door". */
export interface GoBend {
  /** One past the last tile is out of the door. Set it to `h.tile` and they stay where they are. */
  to: number
  readonly why: 'trick' | 'rule' | 'move'
  readonly types: readonly TrickType[]
}

export interface BeadBend {
  readonly card: Card
  readonly types: readonly TrickType[]
  /** Beads it takes; 0 is Quick. */
  n: number
}

/** The number they are about to bring home. */
export interface BringBend {
  /** The tile of the number, 0 if there is none. */
  readonly tile: number
  /** So many tiles farther. */
  farther: number
  /** Multiplies so often. */
  twice: number
  /** Added to the number. */
  plus: number
  /** The homecoming pays this many times as much. */
  times: number
  /** The homecoming pays nothing; the number stays where it is. */
  nothing: boolean
}

export interface PayBend {
  /** Share of the price that a hold pays. */
  r: number
  readonly risky: boolean
  /** Which shake of this handshake, from 1. */
  readonly n: number
  /** Shares are added together: 15% more is `more += 0.15`. */
  more: number
  /** Then it pays so many times as much. */
  times: number
  /** Of the whole price instead of the price you shook on. */
  whole: boolean
}

/**
 * Everything that bends the rules: habits, goods, gifts, shopkeepers, seasons, ribbons and lasting tricks.
 * `h` speaks for the owner of the rule and has its memory: `h.mem` for this customer, `h.keep` for the run.
 * Every hook may do anything `h` offers. Questions about the future are answered on a copy, so no hook has to be free of effects.
 */
export interface Rule extends WeekRule {
  /** Before the hand is dealt: worth, runner, first tile, beads, reach, size of the hand. */
  setup?(h: Hand): void
  /** Everybody is in their place. */
  start?(h: Hand): void
  stringStart?(h: Hand): void
  /** A trick is played. It may be struck down or held back. */
  beforeTrick?(h: Hand, p: Playing): void
  /** How often a trick happens, played or flipped. */
  times?(h: Hand, p: Playing): void
  coin?(h: Hand, c: CoinBend): void
  steps?(h: Hand, s: StepBend): void
  /** They are sent to a tile, home, or out of the door. */
  goes?(h: Hand, g: GoBend): void
  beads?(h: Hand, b: BeadBend): void
  afterTrick?(h: Hand, p: Playing): void
  /** A trick was swallowed. */
  swallow?(h: Hand, card: Card, free: boolean): void
  /** Full glasses are about to hold a step: `true` and they stay full. */
  glassStays?(h: Hand): boolean
  /** A glass was emptied. */
  glass?(h: Hand): void
  /** They walk over a tile, or stop on it. */
  pass?(h: Hand, tile: number): void
  /** A walk that began on `from` ends on a tile. */
  tile?(h: Hand, tile: number, from: number): void
  /** They would walk out: `true` keeps them on the doorstep, a number puts them on that tile, `false` lets them go. */
  leave?(h: Hand): boolean | number
  bring?(h: Hand, b: BringBend): void
  /** They are home. `tile` is where the number came from, 0 if there was none; `types` are those of the trick that did it. */
  home?(h: Hand, tile: number, types: readonly TrickType[]): void
  /** The price has changed. */
  price?(h: Hand, from: number, to: number): void
  /** An effect of `by` has lowered the price. */
  fell?(h: Hand, from: number, to: number, by: By): void
  /** A bead has fallen: the `n`th of this customer, from 1. */
  bead?(h: Hand, n: number): void
  /** The bead passes in silence; `bead` follows. */
  silent?(h: Hand): void
  /** They are about to move: `true` strikes the move down. */
  move?(h: Hand): boolean
  /** They have moved, or not. */
  moved?(h: Hand, did: boolean): void
  /** The string is over. A rule may still add another one. */
  stringEnd?(h: Hand): void
  /** A trick was drawn. */
  drawn?(h: Hand, card: Card): void
  /** A trick or a piece of junk is gone until the next customer. */
  gone?(h: Hand, card: Card): void
  /** The hands are about to meet. */
  hands?(h: Hand): void
  /** What the next shake pays, known before the decision. */
  pay?(h: Hand, p: PayBend): void
  /** A shake holds. Dice are rolled here. */
  hold?(h: Hand, p: PayBend): void
  /** The grip breaks: `true` holds on. */
  broke?(h: Hand): boolean
  /** So many of the next tricks of the pile lie open before you. */
  sees?(h: Hand): number
  /** `false`: you may not say "sold" yet. */
  maySell?(h: Hand): boolean
  /** The last call begins. */
  lastCall?(h: Hand, way: 'door' | 'grip'): void
  /** A shout brought them back through the door: `true` and the haggle goes on. */
  back?(h: Hand): boolean
  /** The price is about to be paid. */
  sold?(h: Hand, way: SaleWay): void
  /** The haggle is over; the receipt is written. */
  over?(h: Hand, result: Result): void
  /** A gift with a button: may it be pressed now, and what it does. */
  usable?(h: Hand): boolean
  use?(h: Hand): void
  /** What the landlord wants. Asked before they come in, so there is no table yet. */
  rent?(rent: number, run: RunState): number
}

/** `line` is for looking at: a few words, numbers and cut signs. `text` is for reading: complete, literally true sentences. */
export interface Words { line: string; text: string }

export interface CustomerDef {
  id: string
  name: string
  day: number
  big?: boolean
  strings?: readonly number[]
  /** First tile. */
  at?: number
  /** Second place, for customers made of two: what brings them home, and whose hand you shake. */
  two?: { at: number; home: 'both' | 'first'; hand: 'both' | 'second' }
  /** Tiles from which you can take their hand, if not `REACH`. */
  reach?: number
  hand?: number
  /** They pay no rent and bring none. */
  noRent?: boolean
  /** How often they come to the door, compared with everybody else (1). */
  often?: number
  /** Regulars and themes that their gift goes well with: `['looker', 'teahouse']`. They come as a friend of one of these. */
  goesWith?: readonly string[]
  /** On the name plate, at most eight words: `Every move: [back] 1`. */
  habit: Words
  /** One per string, over and over; or whatever the table says at the start of a string. */
  moves: readonly Move[] | ((h: Hand) => Move)
  /** The bubble shows this many moves ahead (1). */
  shows?: number
  rule?: Rule
  /** At most four words: `Bring her home`. The plate adds how often it has been done. */
  soft: Words & { goal: number; rule?: Rule }
  /** What they do from the stool, at most six words: `At the doorstep: ×1.2`. */
  gift: Words & { rule: Rule }
}

export interface GoodsDef {
  id: string
  name: string
  day: number
  worth: number
  /** At most six words: `[bead] 6 and 12: ×1.2`. */
  twist: Words
  /** There are more of them: sold ones may be asked for again. */
  many?: boolean
  rule?: Rule
}

export interface RibbonDef {
  id: string
  name: string
  /** Stands after the text of its trick. Its own numbers have names, too: `+{add} as well.` */
  text: string
  n?: Record<string, Num>
  quick?: boolean
  once?: boolean
  /** Always in the first hand. */
  first?: boolean
  /** Counts as every type. */
  all?: boolean
  /** Every number on the trick is this many times as strong. */
  strength?: number
  /** Happens after the trick, every time. */
  play?(t: Hand): void
  /** Bends rules for its own trick, after everybody else. */
  rule?: Rule
}

export interface KeeperDef {
  id: string
  name: string
  shop: string
  /** The trick only this shopkeeper has. */
  signature: string
  text: string
  tiles?: readonly number[]
  reach?: number
  hand?: number
  stools?: number
  /** The tricks they begin with, signature included, and whether one of each of the week's themes joins them, any one. */
  deck?: readonly string[]
  themed?: boolean
  rule?: Rule
}

export interface SeasonDef {
  id: string
  name: string
  text: string
  rule?: Rule
}

export type { AlleyChoice, AlleyDef, LetterDef, WeekRule } from './weekdefs.ts'

// Later tasks fill these in.
export interface UnlockDef { id: string }
export interface FeatDef { id: string }
export interface FeudDef { id: string }
