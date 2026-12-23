import { sound } from './engine.ts'
import { piece as handshake } from './pieces/handshake.ts'
import { piece as monday } from './pieces/monday.ts'
import { piece as tuesday } from './pieces/tuesday.ts'
import { piece as wednesday } from './pieces/wednesday.ts'
import { piece as thursday } from './pieces/thursday.ts'
import { piece as night } from './pieces/night.ts'
import { piece as bigname } from './pieces/bigname.ts'
import { piece as buyer } from './pieces/buyer.ts'
import { piece as evening } from './pieces/evening.ts'
import { piece as shop } from './pieces/shop.ts'
import { piece as title } from './pieces/title.ts'
import type { PieceDef } from './types.ts'

export const pieces: Record<string, PieceDef> = {}
for (const piece of [monday, tuesday, wednesday, thursday, night, bigname, buyer, evening, shop, title, handshake]) {
  if (!piece) continue
  if (Object.hasOwn(pieces, piece.id)) throw new Error(`pieces: duplicate id "${piece.id}"`)
  pieces[piece.id] = piece
}

export const audio = sound(pieces)

export { shouting, syllables } from './voices.ts'
export type { CueName, CueParams } from './cues.ts'
export type { Mood, Mumble, Shout } from './voices.ts'
export type { Player } from './types.ts'
