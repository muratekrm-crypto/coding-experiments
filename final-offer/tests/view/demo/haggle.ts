// A haggle for the demo page: twenty prices, from +12 to ×40, the rent on the way, a customer who buys and one who does not.
import type { Motions } from '../../../src/view/engine/index.ts'
import type { Beads, Haggle } from '../../../src/view/haggle/beads.ts'
import type { Bubble, NextMove } from '../../../src/view/haggle/bubble.ts'
import type { HomeLabel } from '../../../src/view/haggle/home.ts'
import type { NamePlate, Who } from '../../../src/view/haggle/plate.ts'
import type { Receipt, ReceiptLine } from '../../../src/view/haggle/receipt.ts'
import type { Shelf, ShelfState } from '../../../src/view/haggle/shelf.ts'
import type { Speech } from '../../../src/view/haggle/speech.ts'
import type { PriceTag } from '../../../src/view/haggle/tag.ts'
import type { Still } from './still.ts'

export interface Parts { tag: PriceTag; beads: Beads; plate: NamePlate; bubble: Bubble; speech: Speech; receipt: Receipt; shelf: Shelf; home: HomeLabel }

export const guests: Record<string, Who> = {
  looker: {
    name: 'Miss Just-Looking', habit: 'Every move: [back] 1', habitNote: 'After every string she goes 1 back.',
    soft: 'Bring her home', softNote: 'Bring her home 2 times.',
  },
  phone: {
    name: 'The Man on the Phone', habit: 'His wife decides:\n[back] 3, then [closer] 2', habitNote: 'His wife’s orders take turns. “Come home!”: 3 back. “Fine, buy it!”: 2 closer.',
    soft: 'To the doorstep', softNote: 'Get him to the doorstep once.',
  },
  critic: {
    name: 'The Critic', habit: 'Same type twice: [back] 2\nIf not: [closer] 1', habitNote: 'If your last two tricks were the same type, he goes 2 back. If not, 1 closer.',
    soft: 'Three types, one string', softNote: 'Play PRICE, CHARM and SCHEME on one string.',
  },
}

/** Four strings of three, as usual. */
export const usual = (fallen: number, extra: Partial<Haggle['strings'][number]>[] = []): Haggle => {
  const moves = [[{ sign: '[back] 1' }], [{ sign: '[back] 2', odds: '1 in 2' }, { sign: '[closer] 2', odds: '1 in 2' }], [{ sign: '[back] 1' }], [{ sign: '[home]' }]]
  const strings = moves.map((move, i) => ({ beads: 3, fallen: Math.max(0, Math.min(3, fallen - i * 3)), moves: move, ...extra[i] }))
  return { strings, current: Math.floor(fallen / 3) }
}
/** How a price grows, line by line. */
export const sale: ReceiptLine[] = [
  { sign: '[price]', what: 'Silly Price', change: '+60', sum: 150 },
  { sign: '[price]', what: 'Special Price', change: '+60', sum: 210 },
  { sign: '[home]', what: 'Home', change: '×1.7', sum: 357 },
  { sign: '[charm]', what: 'My Cousin Has One', change: '−30', falls: true, sum: 327 },
  { sign: '[stool]', what: 'The Man on the Phone', change: '×1.5', sum: 490 },
  { sign: '[scheme]', what: 'Last One, My Friend', change: '+120', sum: 610 },
  { sign: '[home]', what: 'Home', change: '×2.5', sum: 1525 },
  { sign: '[shake]', what: 'Handshake', change: '×2', sum: 3050 },
]

const back = (steps: number, beads: number): NextMove => ({ thoughts: [{ sign: `[back] ${steps}` }], beads })

export async function playHaggle(m: Motions, parts: Parts, still: Still): Promise<void> {
  const { tag, beads, plate, bubble, speech, receipt, shelf, home } = parts
  let price = 90, fallen = 0, carried = 1.7
  let next: NextMove = back(1, 3)
  let table: ShelfState = { pile: { price: 8, charm: 5, scheme: 4 }, free: true, favours: 2, newHand: 1, hands: false }
  const strings: Partial<Haggle['strings'][number]>[] = [{}, {}, {}, {}]
  const line = (): Haggle => {
    const { strings: all } = usual(0, strings)
    let left = fallen
    for (const string of all) left -= string.fallen = Math.min(left, string.beads)
    return { strings: all, current: Math.min(3, all.findIndex((string) => string.fallen < string.beads)) }
  }
  const stand = (guest: string, tile: number, number: number): void => {
    still.stand(guest, tile)
    still.carry(number || null)
    carried = number
  }
  const lay = (guest: string): void => {
    fallen = 0
    price = 90
    tag.set({ price, worth: 90, rent: 900 })
    beads.set(line())
    plate.set(guests[guest]!, { have: 0, need: 2 })
    bubble.doorstep(false)
    next = back(1, 3)
    bubble.set(next)
    receipt.set([])
    shelf.set(table)
    home.set(price * carried)
  }
  /** A trick, as one sees it: what it would do, what it does, the bead that it takes. */
  const trick = async (sign: string, what: string, change: string, sum: number, takes = 1): Promise<void> => {
    tag.forecast({ price: sum, home: sign === '[home]' })
    beads.forecast(takes)
    await m.wait(420)
    const falls = sum < price
    price = sum
    fallen += takes
    table = { ...table, pile: { ...table.pile, price: Math.max(0, table.pile.price - (sum % 2)) }, hands: true }
    await m.parallel(tag.to(sum), receipt.print({ sign, what, change, sum, falls }), beads.to(line()), home.to(carried ? sum * carried : null), shelf.to(table))
    next = { ...next, beads: next.beads - takes }
    if (next.beads > 0) await m.parallel(bubble.think(next))
    await m.wait(260)
  }
  const announce = async (move: NextMove): Promise<void> => {
    next = move
    await m.parallel(bubble.think(move))
  }
  const moves = async (tile: number, after: NextMove): Promise<void> => {
    await m.parallel(bubble.pop(), plate.strike())
    still.stand('looker', tile)
    await m.wait(180)
    await announce(after)
  }

  stand('looker', 2, 1.4)
  lay('looker')
  speech.say('guest', '“I’m just looking at the number. It’s a lot of number.”', still.guest)
  await m.wait(900)
  await trick('[price]', 'Silly Price', '+12', 102)
  await trick('[price]', 'Special Price', '+60', 162)
  speech.say('keeper', '“Tea. No, no, you already said yes.”', still.keeper)
  await trick('[charm]', 'Tea', '×1.5', 243)
  await moves(3, back(2, 3))
  stand('looker', 3, 1.7)
  await m.parallel(home.to(price * carried))
  await trick('[price]', 'Silly Price', '+60', 303)
  await trick('[charm]', 'My Cousin Has One', '−30', 273)
  await trick('[stool]', 'The Man on the Phone', '×1.2', 328)
  await moves(5, { thoughts: [{ sign: '[back] 1' }], beads: 9 })
  stand('looker', 5, 2.5)
  bubble.doorstep(true)
  strings[2] = { beads: 9 }
  await m.parallel(beads.to(line()), home.to(price * carried))
  await trick('[price]', 'Silly Price', '+60', 388)
  stand('looker', 0, 0)
  bubble.doorstep(false)
  await m.parallel(home.to(null))
  await trick('[home]', 'Home', '×2.5', 970)
  await m.parallel(plate.soft({ have: 1, need: 2 }))
  await trick('[price]', 'Special Price', '+60', 1030)
  await trick('[price]', 'Silly Price', '+90', 1120, 2)
  await trick('[scheme]', 'Last One, My Friend', '×8', 8960)
  await trick('[doubt]', 'Doubt', '−25%', 6720)
  strings[2] = { beads: 9, skipped: true }
  await m.parallel(beads.to(line()), bubble.crumple())
  await m.wait(300)
  await announce({ thoughts: [{ sign: '[home]' }], beads: 3 })
  await trick('[stool]', 'Auntie with the Bag', '+300', 7020)
  await trick('[price]', 'Special Price', '+60', 7080)
  await trick('[charm]', 'Tea', '×1.5', 10620)
  await announce({ thoughts: [], beads: 4 })
  await trick('[scheme]', 'The Other Customer', '×1.1', 11682)
  await trick('[price]', 'Silly Price', '+120', 11802)
  await trick('[scheme]', 'Going Once', '×40', 472080)
  speech.say('guest', '“She says get it, but look sad.”', still.guest)
  await m.wait(600)
  await m.parallel(bubble.pop(), receipt.stamp({ word: 'SOLD' }))
  await m.wait(300)
  await m.parallel(tag.pay(shelf.spots.favours, () => void shelf.earn()), receipt.tear({ x: 900, y: 190 }))
  await m.wait(1200)

  stand('phone', 4, 2)
  table = { ...table, favours: 12, hands: false }
  lay('phone')
  speech.say('guest', '“Half.”', still.guest)
  await trick('[price]', 'Silly Price', '+60', 150)
  await trick('[price]', 'Special Price', '+90', 240)
  bubble.doorstep(true)
  stand('phone', 5, 2.5)
  await m.parallel(home.to(price * carried))
  await m.wait(900)
  bubble.doorstep(false)
  await m.parallel(bubble.pop(), home.to(null), receipt.stamp({ word: 'GONE', lost: true }))
  stand('phone', 6, 0)
}
