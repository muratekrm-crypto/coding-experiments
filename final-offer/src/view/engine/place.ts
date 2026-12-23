import type { Box } from './hit.ts'

export interface Placed {
  /** Left upper corner of the note. */
  x: number
  y: number
  /** Where its thread is tied to the thing. */
  tie: { x: number; y: number }
}

const gap = 26
const margin = 10

/** Above the thing if there is room, else below, right, left; whatever happens, all of the note is inside `space`. */
export function placeNote(thing: Box, note: { width: number; height: number }, space: Box): Placed {
  const middle = { x: thing.x + thing.width / 2, y: thing.y + thing.height / 2 }
  const centred = { x: middle.x - note.width / 2, y: middle.y - note.height / 2 }
  const places: Placed[] = [
    { x: centred.x, y: thing.y - gap - note.height, tie: { x: middle.x, y: thing.y } },
    { x: centred.x, y: thing.y + thing.height + gap, tie: { x: middle.x, y: thing.y + thing.height } },
    { x: thing.x + thing.width + gap, y: centred.y, tie: { x: thing.x + thing.width, y: middle.y } },
    { x: thing.x - gap - note.width, y: centred.y, tie: { x: thing.x, y: middle.y } },
  ]
  const right = space.x + space.width - margin - note.width
  const bottom = space.y + space.height - margin - note.height
  const fits = ({ x, y }: Placed, i: number): boolean => (i < 2 ? y >= space.y + margin && y <= bottom : x >= space.x + margin && x <= right)
  const best = places.find(fits) ?? (places[0] as Placed)
  return {
    x: Math.max(space.x + margin, Math.min(right, best.x)),
    y: Math.max(space.y + margin, Math.min(bottom, best.y)),
    tie: best.tie,
  }
}
