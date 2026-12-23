import { piece as monday } from './pieces/monday.ts'
import { piece as tuesday } from './pieces/tuesday.ts'
import { piece as wednesday } from './pieces/wednesday.ts'
import { piece as thursday } from './pieces/thursday.ts'
import { piece as night } from './pieces/night.ts'
import { piece as bigname } from './pieces/bigname.ts'
import { piece as buyer } from './pieces/buyer.ts'
import { piece as evening } from './pieces/evening.ts'
import type { PieceDef } from './types.ts'

export const pieces: Record<string, PieceDef> = {}
for (const piece of [monday, tuesday, wednesday, thursday, night, bigname, buyer, evening]) {
  if (!piece) continue
  if (Object.hasOwn(pieces, piece.id)) throw new Error(`pieces: duplicate id "${piece.id}"`)
  pieces[piece.id] = piece
}
