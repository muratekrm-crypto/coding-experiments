import type { By, Memory, SaleWay, TrickType, Visitor } from './types.ts'

/** Where a trick can lie. */
export type Place = 'hand' | 'pile' | 'discard' | 'gone' | 'pocket'
export type Pile = 'glasses' | 'empties' | 'onlookers' | 'extras'
export type WalkWhy = 'trick' | 'rule' | 'move' | 'pull' | 'leave'

/**
 * What the core tells while it acts: facts in order, with the values before and after.
 * `by` names the cause, if somebody caused it. Tricks are named by `uid` (place in `haggle.cards`) and `id`.
 */
export type GameEvent =
  // the table is set
  | { e: 'enter'; cust: string; goods: string; worth: number; rent: number; price: number; tile: number; other: number; strings: number[]; reach: number }
  | { e: 'runner'; numbers: number[]; by?: By }
  | { e: 'string'; n: number; beads: number; last: boolean }
  // tricks
  | { e: 'draw'; uid: number; id: string; at: number }
  /** The discard becomes the new pile; or everything that is not gone does, before a handshake and a last call. */
  | { e: 'shuffle'; n: number; of: 'discard' | 'everything' }
  | { e: 'play'; uid: number; id: string; types: readonly TrickType[]; pick: readonly number[]; times: number }
  | { e: 'struck'; uid: number; id: string; by: By }
  | { e: 'held'; uid: number; id: string; by: By }
  /** A trick happens: the `n`th time of `of`. `by` if somebody else makes it happen. */
  | { e: 'happen'; uid: number; id: string; n: number; of: number; by?: By }
  | { e: 'swallow'; uid: number; id: string; free: boolean }
  /** A trick goes somewhere: played, thrown, pocketed, copied, brought back, gone. `from` is empty for one that is new. */
  | { e: 'card'; uid: number; id: string; from: Place | 'play' | ''; to: Place; by: By }
  | { e: 'grow'; uid: number; id: string; n: number; by?: By }
  | { e: 'look'; cards: { uid: number; id: string }[]; by: By }
  | { e: 'take'; uid: number; id: string }
  /** The wind blows a trick out of the hand and out of the door. */
  | { e: 'draught'; uid: number; id: string; by: By }
  // price and feet
  | { e: 'price'; from: number; to: number; kind: 'add' | 'mul' | 'set'; x: number; by?: By }
  | { e: 'walk'; from: number; to: number; who: 0 | 1; why: WalkWhy; by?: By }
  /** Customers made of two: from now on this one is moved. */
  | { e: 'who'; who: 0 | 1; by?: By }
  /** Somebody or something stops them from leaving. */
  | { e: 'blocked'; tile: number; by: By }
  | { e: 'carried'; from: number; to: number; x: number }
  /** They are home with the number of `tile`, 0 if there was none left; `x` is what it multiplies by. They carry nothing any more. */
  | { e: 'home'; tile: number; x: number; from: number; to: number; n: number; by?: By }
  /** The good carpet, for the `n`th time. */
  | { e: 'carpet'; n: number; numbers: number[] }
  | { e: 'pile'; what: Pile; from: number; to: number; by?: By }
  | { e: 'mark'; what: string; n: number; by?: By }
  /** Chance decides something for a rule: `got` from 0 up to `n` − 1; with `n` 0, 1 is yes and 0 is no. */
  | { e: 'dice'; n: number; got: number; by: By }
  // time
  | { e: 'bead'; string: number; bead: number; of: number; silent: boolean }
  /** A string gets longer or shorter, is added (`from` 0) or taken away (`to` 0). */
  | { e: 'beads'; string: number; from: number; to: number; by?: By }
  | { e: 'move'; string: number; sign: string; n: number; by: By }
  | { e: 'skipped'; string: number; by: By }
  // people
  | { e: 'rule'; by: By }
  | { e: 'soft'; now: number; goal: number }
  // the end of a haggle
  | { e: 'reach'; price: number; tile: number; pile: number }
  | { e: 'shake'; n: number; r: number; breakers: number; of: number }
  | { e: 'flip'; uid: number; id: string; types: readonly TrickType[]; good?: boolean; by?: By }
  | { e: 'hold'; n: number; r: number; risky: boolean; from: number; to: number }
  | { e: 'break'; from: number; to: number; tile: number }
  /** The grip would have broken, but somebody holds on. */
  | { e: 'saved'; tile: number; other?: number; by: By }
  | { e: 'leave'; from: number; why: 'step' | 'beads' | 'trick' | 'end'; by?: By }
  | { e: 'last'; way: 'door' | 'grip'; price: number; half: number; full: number; of: number; hits: number }
  | { e: 'shout'; for: 'half' | 'full' }
  | { e: 'turn'; price: number }
  | { e: 'lost'; price: number }
  | { e: 'dizzy' }
  | { e: 'sold'; price: number; worth: number; times: number; way: SaleWay }
  // the landlord and the shop
  /** He holds out his hand. `biscuit` is how much he eats: 0, 0.5 or 1. */
  | { e: 'landlord'; rent: number; price: number; favours: number; biscuit: number }
  | { e: 'favours'; from: number; to: number; by?: By }
  | { e: 'biscuits'; from: number; to: number; by?: By }
  | { e: 'seat'; i: number; cust: string }
  | { e: 'stand'; i: number; cust: string }
  | { e: 'end'; why: 'shop' | 'week' }
  | WeekEvent

/** What happens between two haggles. */
export type WeekEvent =
  /** The shop opens. Coin numbers are now `inflation` times those of Monday; the rents of today's customers, and who the Big Name is. */
  | { e: 'morning'; day: number; from: number; inflation: number; rents: number[]; big: string }
  /** People stand at the door. `n` counts how often a favour has brought others. */
  | { e: 'door'; people: readonly Visitor[]; n: number }
  /** One of them is called in, the others shrug and go. */
  | { e: 'called'; i: number; cust: string }
  /** They remember you, and it does something. */
  | { e: 'memory'; cust: string; what: Memory }
  /** Tricks to choose from; ribbons to choose from; the stand is laid out. */
  | { e: 'offer'; tricks: readonly string[]; n: number }
  | { e: 'ribbons'; ribbons: readonly string[]; n: number }
  | { e: 'market'; tricks: readonly string[]; ribbons: readonly string[]; n: number }
  /** Something of the stand is yours, for so many favours. */
  | { e: 'bought'; what: 'trick' | 'ribbon' | 'biscuit' | 'stool' | 'forget'; i: number; cost: number }
  /** The deck changes. `uid` is that of the trick in the deck. */
  | { e: 'learn'; uid: number; id: string; ribbon: string; by: By }
  | { e: 'forget'; uid: number; id: string; by: By }
  | { e: 'tie'; uid: number; id: string; ribbon: string; by: By }
  | { e: 'also'; uid: number; id: string; type: TrickType; by: By }
  /** Room for more stools. */
  | { e: 'room'; from: number; to: number; by: By }
  /** The shutters come down; a letter lies under the door. */
  | { e: 'evening'; day: number; letter: string }
  /** Somebody or something is in the alley; what you did about it. */
  | { e: 'alley'; id: string }
  | { e: 'chosen'; id: string; i: number }

export type Emit = (event: GameEvent) => void
