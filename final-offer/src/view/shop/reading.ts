// What the run says, in the words of the things on the table. Only reading: no pictures, nothing that changes.
import { wordsIn } from '../../content/glossary.ts'
import {
  customerDef, describe, describeTrick, describeWords, doorstep, favourCost, goodsDef, homePrice, keeperDef, legal, moveInfo, movesOf, priceOf, ribbonDef, trickDef,
  type By, type Described, type GameEvent, type Haggle, type MoveInfo, type RunState, type TrickType,
} from '../../core/index.ts'
import type { CardFace } from '../card.ts'
import type { Told } from '../game.ts'
import type { Haggle as BeadLine, MoveSign } from '../haggle/beads.ts'
import type { NextMove } from '../haggle/bubble.ts'
import type { SoftSpot, Who } from '../haggle/plate.ts'
import type { ReceiptLine } from '../haggle/receipt.ts'
import type { ShelfState } from '../haggle/shelf.ts'
import { money, moneyChange, times } from '../money.ts'
import type { TileValues } from '../theatre/index.ts'

// ---- cards

function face(uid: number, id: string, ribbon: string, { line, text, badges, types }: Described): CardFace {
  const { name, type, rarity, junk = false } = trickDef(id)
  const tied = ribbon ? ribbonDef(ribbon) : undefined
  return {
    uid, id, name, type, types, rarity, junk, line, sentence: text,
    words: [...(tied ? [{ sign: 'ribbon', title: tied.name, text: tied.text }] : []), ...wordsIn(`${line} ${text}`)],
    ...(ribbon && { ribbon }), ...(badges[0] && { badge: badges[0] }),
  }
}

/** A trick at this table, with the numbers of this moment. */
export function faceOf(run: RunState, uid: number): CardFace {
  const { id, ribbon } = run.haggle!.cards[uid]!
  return face(uid, id, ribbon, describe(run, uid, money))
}

/** A trick where nobody haggles: in an offer, at the market, in the deck. */
export const plainFace = (id: string, day: number, uid = 0, ribbon = ''): CardFace => face(uid, id, ribbon, describeTrick(id, { ribbon, day }, money))

/** The tricks in the hand from left to right, without the gap of one that is being played. */
export const handOf = (s: Haggle): number[] => s.hand.filter((uid) => uid >= 0)

// ---- the runner and the price

export const tilesOf = (s: Haggle): TileValues => s.runner.map(({ here, x }, i) => (i && here ? x : null))

/** What the price would be if they came home now; nothing while they are at the counter. */
export const homeOf = (run: RunState): number | null => (run.haggle!.tile ? homePrice(run) : null)

export const tagOf = (s: Haggle): { price: number; worth: number; rent: number } => ({ price: priceOf(s), worth: s.worth, rent: s.rent })

// ---- what they will do

/** `1 in 2`, `2 in 3`: chance in words that fit on a tassel. */
export function oddsWords(p: number): string {
  for (let of = 2; of <= 12; of++) {
    const hits = Math.round(p * of)
    if (hits > 0 && hits < of && Math.abs(hits / of - p) < 0.004) return `${hits} in ${of}`
  }
  return `${Math.round(p * 100)}%`
}

const signOf = ({ sign, n }: { sign: string; n?: number }): string => `[${sign}]${n ? ` ${n}` : ''}`
const signsOf = (info: MoveInfo): MoveSign[] =>
  info.odds.length ? info.odds.map((one) => ({ sign: signOf(one), odds: oddsWords(one.p) })) : [{ sign: signOf(info) }]

export function beadsOf(run: RunState): BeadLine {
  const s = run.haggle!
  const all = movesOf(run)
  return {
    current: s.string,
    strings: s.strings.map((beads, i) => ({
      beads, fallen: i < s.string ? beads : i === s.string ? s.bead : 0,
      moves: all[i]!.flatMap(signsOf), skipped: i === s.string && all[i]!.some((info) => info.skipped !== ''),
    })),
  }
}

/** What stands in their bubble; nothing when a move has been struck down, or when the talking is over. */
export function thoughtOf(run: RunState): NextMove | null {
  const s = run.haggle!
  if (s.phase !== 'talk') return null
  const announced = moveInfo(run).filter((info) => info.string === s.string)
  if (announced.some((info) => info.skipped)) return null
  const thoughts = announced.flatMap((info) => signsOf(info).map((sign, i) => ({ ...sign, ...(info.say && !i && { words: `“${info.say}”` }) })))
  return { thoughts, beads: s.strings[s.string]! - s.bead }
}

/** One trick more on this tile, and they are gone. */
export const isLeaving = (run: RunState): boolean => doorstep(run)?.leaves ?? false

// ---- the plate, the shelf

export function whoOf(run: RunState): Who {
  const { name, habit, soft } = customerDef(run.haggle!.cust)
  const does = describeWords(run, habit, money)
  const likes = describeWords(run, soft, money)
  return { name, habit: does.line, habitNote: does.text, ...(likes.line && { soft: likes.line, softNote: likes.text }) }
}
export const softOf = ({ soft }: Haggle): SoftSpot | undefined => (soft.goal ? { have: Math.min(soft.now, soft.goal), need: soft.goal } : undefined)

export function shelfOf(run: RunState): ShelfState {
  const s = run.haggle
  const pile = { price: 0, charm: 0, scheme: 0, junk: 0 }
  for (const uid of s?.pile ?? []) {
    const def = trickDef(s!.cards[uid]!.id)
    pile[def.junk ? 'junk' : (def.type.toLowerCase() as Lowercase<TrickType>)]++
  }
  const can = legal(run)
  return {
    pile, favours: run.favours, free: s ? s.freeSwallows > s.on.swallowed : false,
    newHand: s?.phase === 'talk' && can.some(({ a }) => a === 'again') ? favourCost(s) : null,
    hands: can.some(({ a }) => a === 'hand'),
  }
}

// ---- the receipt

/** Who did it, as a sign and a name. */
export function namesOf(by: By | undefined): { sign: string; what: string } {
  const [kind = '', id = ''] = (by ?? '').split(':')
  switch (kind) {
    case 'trick': return { sign: `[${trickDef(id).type.toLowerCase()}]`, what: trickDef(id).name }
    case 'cust': case 'soft': return { sign: '[heart]', what: customerDef(id).name }
    case 'gift': return { sign: '[stool]', what: customerDef(id).name }
    case 'goods': return { sign: '[coin]', what: goodsDef(id).name }
    case 'keeper': return { sign: '[star]', what: keeperDef(id).name }
    case 'ribbon': return { sign: '[ribbon]', what: ribbonDef(id).name }
    default: return { sign: '[coin]', what: '' }
  }
}

/** The line that an event prints; nothing for one that leaves the price alone. */
export function receiptLine(event: GameEvent): ReceiptLine | undefined {
  if (event.e !== 'price' && event.e !== 'home' && event.e !== 'hold') return undefined
  const { from, to } = event
  if (from === to) return undefined
  const sum = { sum: to, falls: to < from }
  if (event.e === 'home') return { sign: '[home]', what: 'Home', change: `×${times(event.x)}`, ...sum }
  if (event.e === 'hold') return { sign: '[shake]', what: 'Handshake', change: moneyChange(to - from), ...sum }
  return { ...namesOf(event.by), change: event.kind === 'mul' ? `×${times(event.x)}` : moneyChange(to - from), ...sum }
}

/** Everything that has been printed since this customer came in. */
export function receiptOf(told: readonly Told[]): ReceiptLine[] {
  const from = told.findLastIndex(({ events }) => events.some(({ e }) => e === 'enter'))
  return told.slice(Math.max(0, from)).flatMap(({ events }) => events.flatMap((event) => receiptLine(event) ?? []))
}
