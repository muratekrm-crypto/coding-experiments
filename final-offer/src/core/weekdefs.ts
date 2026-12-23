import type { Rule } from './defs.ts'
import type { Shop } from './shop.ts'
import type { DeckCard, RunState } from './types.ts'

/** What rules can bend between the haggles. Part of `Rule`, so a gift, a shopkeeper or a season says all it has to say in one place. */
export interface WeekRule {
  /** The week begins. */
  begin?(w: Shop): void
  /** The shop opens, before anybody is at the door. */
  morning?(w: Shop): void
  /** The shutters come down. */
  evening?(w: Shop): void
  /** So many people at a door (2). The Big Name always comes alone. */
  door?(n: number, run: RunState): number
  /** So many tricks to choose from after a sale (3). */
  offer?(n: number, run: RunState): number
}

/** Somebody or something in the alley behind the market, with two things to do. */
export interface AlleyDef {
  id: string
  name: string
  /** What you see, in one or two sentences. */
  text: string
  /** The last evening on which it can happen (3): what promises something for tomorrow is no use on Thursday. */
  until?: number
  choices: readonly [AlleyChoice, AlleyChoice]
}

export interface AlleyChoice {
  /** The button, a few words: `Read it`. */
  line: string
  /** What it does, literally true: `Tomorrow you choose from three people at the door.` */
  text: string
  /** Favours it costs. */
  cost?: number
  /** Whether it can be done at all. */
  may?(run: RunState): boolean
  /** So many tricks of your deck are chosen for it. */
  pick?: number
  /** Whether a trick can be chosen as the `nth` one, from 0. Any trick if nothing is said. */
  fits?(card: DeckCard, nth: number): boolean
  do?(w: Shop, picked: readonly DeckCard[]): void
  /** In force all of tomorrow, at the table and between the haggles. */
  rule?: Rule
}

/** What is pushed under the door in the evening, and which neighbour closes for good. */
export interface LetterDef {
  id: string
  /** The evening on which it comes: 0 is Monday. */
  day: number
  text: string
  /** The neighbour who leaves, and their shop. */
  neighbour: string
  shop: string
}
