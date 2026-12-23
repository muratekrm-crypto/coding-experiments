// What every cue is made with: hits, tones of the carpet, places on the stage.
import type { Desk, How, Voice } from './desk.ts'
import type { Music } from './music.ts'

export interface Kit { desk: Desk; music: Music }

/** Plays a take `after` seconds from now. */
export const hit = ({ desk }: Kit, name: string, level: number, after = 0, how: How = {}): Voice | undefined =>
  desk.play(name, { spread: 0.6, ...how, level, at: desk.ctx.currentTime + after })

/** A tone of the carpet on an instrument, so that it is always in the key of the music. */
export const tone = (kit: Kit, instrument: string, tile: number, level: number, after = 0, how: How = {}): Voice | undefined =>
  hit(kit, instrument, level, after, { spread: 0.03, room: 0.3, ...how, note: kit.music.tile(tile) + (how.shift ?? 0), shift: 0 })

/** From the counter on the left to the door on the right. */
export const place = (tile: number): number => -0.5 + 0.22 * Math.min(5, tile)
/** The stools of the regulars, from the left. */
export const stoolAt = (seat: number): number => -0.45 + 0.24 * Math.min(4, seat)

export const doublings = (x: number): number => Math.log2(Math.max(1, x))
