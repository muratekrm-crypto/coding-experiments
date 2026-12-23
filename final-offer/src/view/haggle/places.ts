import { cardHeight, cardWidth } from '../card.ts'

/** Where cards lie in the hand and which one is meant by a finger. Only numbers, no pictures. */
export interface Spot { x: number; y: number; rotation: number }

/** The room of the hand on the stage: the landlord sits on its left, the pile stands on its right. */
export const handRoom = { left: 236, right: 1010, top: 500, bottom: 690 }
/** A raised card is a quarter larger and ends below the beads on the edge of the stage. */
export const raisedSize = 1.25
const raisedY = 480 + (cardHeight * raisedSize) / 2
/** The area for the finger: up to the upper edge of a raised card, down to the edge of the stage. */
const touch = { top: 482, bottom: 718 }

const widestStep = cardWidth + 16
const middle = (handRoom.left + handRoom.right) / 2

function stepOf(count: number): number {
  const room = handRoom.right - handRoom.left - cardWidth - 16
  return count < 2 ? widestStep : Math.min(widestStep, room / (count - 1))
}

/** A slight fan: the outer cards lean outwards and lie a little lower. */
export function spotAt(place: number, count: number): Spot {
  const off = place - (count - 1) / 2
  const lean = off * stepOf(count)
  return { x: middle + lean, y: 591 + (lean / 300) ** 2 * 7, rotation: lean * 0.00016 }
}

/** Upright, large, above its place, inside the room even at the ends. */
export function raisedAt(place: number, count: number): Spot {
  const half = (cardWidth * raisedSize) / 2
  const { x } = spotAt(place, count)
  return { x: Math.min(handRoom.right - half + 8, Math.max(handRoom.left + half - 8, x)), y: raisedY, rotation: 0 }
}

/** So much of every card on the right of a raised one can still be seen, though each lies under the next. */
const sliver = 28

/** Neighbours of a raised card make a little room if they lie on one another; everything else stays. */
export function nudge(place: number, raised: number | undefined, count: number): number {
  const overlap = cardWidth - stepOf(count)
  if (raised === undefined || overlap <= 0 || place === raised) return 0
  const way = place - raised
  const aside = (Math.sign(way) * Math.min(20, overlap * 0.42)) / Math.abs(way) ** 1.3
  if (way < 2) return aside
  const covered = raisedAt(raised, count).x + (cardWidth * raisedSize) / 2
  const { x } = spotAt(place, count)
  return Math.min(34, Math.max(aside, covered + sliver * (way - 1) + cardWidth / 2 - x))
}

/** The strip in which a place is meant: what can be seen of the card, and half of the gap to its neighbour. */
export function stripOf(place: number, count: number, raised?: number): { left: number; right: number } {
  const step = stepOf(count)
  const reach = Math.max(cardWidth, step) / 2
  // A raised card holds on to the finger a little, so that nothing flickers at the borders.
  const hold = step < cardWidth ? Math.min(26, step * 0.36) : 6
  const edge = (index: number): number => {
    const x = spotAt(index, count).x - reach
    if (index > 0 && index === raised) return x - hold / 2
    return raised !== undefined && index === raised + 1 ? x + hold : x
  }
  return { left: edge(place), right: place === count - 1 ? spotAt(place, count).x + reach : edge(place + 1) }
}

export function meant(place: number, count: number, raised: number | undefined, x: number, y: number): boolean {
  const { left, right } = stripOf(place, count, raised)
  return y >= touch.top && y <= touch.bottom && x >= left && x < right
}

export function touchBox(place: number, count: number, raised?: number): { x: number; y: number; width: number; height: number } {
  const { left, right } = stripOf(place, count, raised)
  return { x: left, y: touch.top, width: right - left, height: touch.bottom - touch.top }
}
