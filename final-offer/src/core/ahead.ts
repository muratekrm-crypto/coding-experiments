import { act } from './act.ts'
import { moveOf, movers, whoSkips } from './beads.ts'
import { clone } from './clone.ts'
import type { Emit, GameEvent } from './events.ts'
import { owners, plainHand } from './hooks.ts'
import { priceOf } from './price.ts'
import { customerDef } from './registry.ts'
import type { Action, By, RunState } from './types.ts'
import { stepOut, walkTo } from './walk.ts'

/** Where they stand and what the price is. */
export interface Spot {
  tile: number
  /** The second place of customers made of two. */
  other: number
  price: number
  /** The price if they came home from here. */
  home: number
}

export interface Preview {
  /** When the trick is over, before its beads fall. */
  now: Spot
  /** After the beads, and the move if the string is over. */
  then: Spot
  /** They come home on the way, for ×n in all; 0 if they do not. */
  homes: number
  /** They walk out. */
  leaves: boolean
  /** Who keeps them from walking out: a glass, a regular … */
  stops: By[]
  /** The customer moves. */
  moves: boolean
  /** The hands meet at the end. */
  hands: boolean
  /** The wind will take a trick. Nobody knows which. */
  draught: boolean
  /** From some point on chance or a hidden trick decides; `then` is the last that is certain. */
  unsure: boolean
}

/** What nobody can know before it happens. */
const hidden = new Set<GameEvent['e']>(['dice', 'flip', 'look'])
const enough = Symbol('enough')

/** What an action will do, without doing it and without telling anything the player cannot know. */
export function preview(run: RunState, action: Action): Preview {
  const copy = clone(run)
  const result: Preview = {
    now: spot(copy), then: spot(copy), homes: 0, leaves: false, stops: [], moves: false, hands: false, draught: false, unsure: false,
  }
  let beads = false
  const drawn = new Set<number>()
  listen((event, stop) => {
    if (event.e === 'draw') drawn.add(event.uid)
    // Whoever pockets a trick that has only just been drawn shows what it was.
    if (hidden.has(event.e) || (event.e === 'card' && event.to === 'pocket' && drawn.has(event.uid))) {
      result.unsure = true
      stop()
    }
    // Events tell what has just happened, so the copy is exactly as far as the event.
    if (event.e === 'bead' && !beads) {
      beads = true
      result.now = spot(copy)
    }
    if (event.e === 'home') result.homes = (result.homes || 1) * event.x
    else if (event.e === 'blocked') result.stops.push(event.by)
    else if (event.e === 'move') result.moves = true
    else if (event.e === 'draught') result.draught = true
    else if (event.e === 'leave') result.leaves = true
    else if (event.e === 'reach') result.hands = true
    if (event.e === 'leave' || event.e === 'reach') stop()
  }, (emit) => act(copy, action, emit))
  result.then = spot(copy)
  if (!beads) result.now = result.then
  return result
}

/** Runs something on a copy until the listener has heard enough. */
function listen(hear: (event: GameEvent, stop: () => never) => void, what: (emit: Emit) => void): void {
  const stop = (): never => { throw enough }
  try {
    what((event) => hear(event, stop))
  } catch (e) {
    if (e !== enough) throw e
  }
}

function spot(run: RunState): Spot {
  const s = run.haggle!
  return { tile: s.tile, other: s.other, price: priceOf(s), home: homePrice(run) }
}

/** The price if they came home right now, with the number they carry. */
export function homePrice(run: RunState): number {
  const copy = clone(run)
  const s = copy.haggle!
  const h = plainHand(copy, undefined)
  s.out = false
  if (customerDef(s.cust).two?.home === 'both') s.other = 0
  if (s.tile) walkTo(h, 0, 'rule')
  return priceOf(s)
}

export interface MoveInfo {
  string: number
  /** Whose habit it is: `cust:looker`, or somebody else's if they have more than their own. */
  by: By
  sign: string
  n: number
  say: string
  /** Chance decides between these. */
  odds: { sign: string; n?: number; p: number }[]
  /** Who strikes it down, if somebody does. */
  skipped: By
  /** Where it would take them from where they stand now; −1 if chance decides. */
  to: number
  leaves: boolean
}

/** The announced move of this string and, for customers who show more, the next ones. */
export function moveInfo(run: RunState): MoveInfo[] {
  const s = run.haggle!
  const shows = Math.min(customerDef(s.cust).shows ?? 1, s.strings.length - s.string)
  const own = Array.from({ length: shows }, (_, i) => oneMove(run, s.string + i, 0))
  const [first, ...later] = own
  const borrowed = movers(plainHand(run, undefined)).slice(1).map((_, i) => oneMove(run, s.string, i + 1))
  return [first!, ...borrowed, ...later]
}

/**
 * For the tassels between the beads: what happens at the end of every string, also of those that are over, as far as the
 * habit tells everybody. Nothing where the customer decides at the table; the announced move is always there.
 */
export function movesOf(run: RunState): MoveInfo[][] {
  const s = run.haggle!
  const habits = movers(plainHand(run, undefined)).map((owner) => customerDef(owner.by.slice(5)))
  return s.strings.map((_, string) => habits.flatMap((def, who) => {
    const known = typeof def.moves !== 'function' || (string >= s.string && string < s.string + (who ? 1 : def.shows ?? 1))
    return known ? [oneMove(run, string, who)] : []
  }))
}

/** The move of the `who`th habit at the end of a string. The habits before it have moved then. */
function oneMove(run: RunState, string: number, who: number): MoveInfo {
  const copy = clone(run)
  const s = copy.haggle!
  const here = s.string === string
  s.string = string
  let to = s.tile
  let leaves = false
  let sure = true
  let info: Omit<MoveInfo, 'to' | 'leaves' | 'skipped'> | undefined
  const skipped = here ? whoSkips(plainHand(clone(run), undefined)) : ''
  listen((event, stop) => {
    if (hidden.has(event.e)) {
      sure = false
      if (info) stop()
    }
    if (event.e === 'walk' && event.who === s.who) to = event.to
    if (event.e === 'leave') leaves = true
  }, (emit) => {
    const all = movers(plainHand(copy, emit))
    if (!skipped) for (const before of all.slice(0, who)) moveOf(before, string).do(before)
    const owner = all[who]!
    const move = moveOf(owner, string)
    const { sign, say = '', n = 0, odds = [] } = move
    info = { string, by: owner.by, sign, say, n: typeof n === 'function' ? n(owner) : n, odds: typeof odds === 'function' ? odds(owner) : odds }
    if (!skipped) move.do(owner)
  })
  if (!info) throw new Error('a move may not depend on chance before it is made')
  return { ...info, skipped, to: sure && !info.odds.length ? to : -1, leaves: sure && leaves }
}

/** They stand where nobody waits: will the next bead send them off, or who stops them? Null anywhere else. */
export function doorstep(run: RunState): { leaves: boolean; stops: By } | null {
  const copy = clone(run)
  const { haggle: s } = copy
  if (!s || s.phase !== 'talk' || s.tile < s.sill) return null
  let stops = ''
  stepOut(plainHand(copy, (event) => { if (event.e === 'blocked') stops = event.by }))
  return { leaves: s.out, stops }
}

/** The next tricks of the pile that lie open before you, the next one first (the Fortune Teller's gift). */
export function openPile(run: RunState): number[] {
  const s = run.haggle
  if (!s || s.phase === 'done') return []
  const open = Math.max(0, ...owners(plainHand(run, undefined), 'sees').map((owner) => owner.rule.sees!(owner)))
  return open ? s.pile.slice(-open).reverse() : []
}
