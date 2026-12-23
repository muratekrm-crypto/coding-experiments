import type { By, SaleWay, TrickType } from './types.ts'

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
  | { e: 'shuffle'; n: number }
  | { e: 'play'; uid: number; id: string; types: readonly TrickType[]; pick: readonly number[]; times: number }
  | { e: 'struck'; uid: number; id: string; by: By }
  | { e: 'held'; uid: number; id: string; by: By }
  /** A trick happens: the `n`th time of `of`. `by` if somebody else makes it happen. */
  | { e: 'happen'; uid: number; id: string; n: number; of: number; by?: By }
  | { e: 'swallow'; uid: number; id: string; free: boolean }
  /** A trick went somewhere outside of drawing and playing: thrown, pocketed, copied, brought back, gone. `from` is empty for new ones. */
  | { e: 'card'; uid: number; id: string; from: Place | ''; to: Place; by: By }
  | { e: 'grow'; uid: number; id: string; n: number; by?: By }
  | { e: 'look'; cards: { uid: number; id: string }[]; by: By }
  | { e: 'take'; uid: number; id: string }
  /** The wind blows a trick out of the hand and out of the door. */
  | { e: 'draught'; uid: number; id: string; by: By }
  // price and feet
  | { e: 'price'; from: number; to: number; kind: 'add' | 'mul' | 'set'; x: number; by?: By }
  | { e: 'walk'; from: number; to: number; who: 0 | 1; why: WalkWhy; by?: By }
  /** Somebody or something stops them from leaving. */
  | { e: 'blocked'; tile: number; by: By }
  | { e: 'carried'; from: number; to: number; x: number }
  /** They are home with the number of `tile`; `x` is what it multiplies by, 1 if there was none left. */
  | { e: 'home'; tile: number; x: number; from: number; to: number; n: number; by?: By }
  /** The good carpet, for the `n`th time. */
  | { e: 'carpet'; n: number; numbers: number[] }
  | { e: 'pile'; what: Pile; from: number; to: number; by?: By }
  | { e: 'mark'; what: string; n: number; by?: By }
  // time
  | { e: 'bead'; string: number; bead: number; of: number; silent: boolean }
  | { e: 'beads'; string: number; from: number; to: number; by?: By }
  | { e: 'move'; string: number; sign: string; n: number }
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
  | { e: 'saved'; tile: number; by: By }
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

export type Emit = (event: GameEvent) => void
