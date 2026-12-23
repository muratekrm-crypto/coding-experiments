// The band: which piece is on, and how it follows the haggle.
import type { Desk, Strip } from './desk.ts'
import { pitchOf, type Note } from './notation.ts'
import { hand, type Hand } from './players.ts'
import { sequencer, type Sequencer, type Wish } from './sequencer.ts'
import type { PieceDef } from './types.ts'

export interface MusicWish extends Partial<Wish> {
  /** Do not wait for the next bar. */
  now?: boolean
  /** Begin in this bar of the piece. */
  bar?: number
}

export interface Music {
  /** Starts a piece, or tells the one that is playing what is wanted now. */
  set(piece: string, wish?: MusicWish): void
  /** `bar`: to the end of the bar. `fade`: gently, at once. `dead`: as if somebody had slammed a door. */
  stop(how?: 'bar' | 'fade' | 'dead'): void
  /** The customer lands on the counter in so many seconds: there the tension is gone and a new section begins. */
  land(after: number): void
  /** The note of a tile in the key of the piece, as a MIDI number with cents. */
  tile(tile: number): number
  /** Seconds of one step at the present tempo, so that a stinger can stay on the beat. */
  step(): number
  playing(): string | undefined
  /** Prepares everything that sounds before `until`. The engine calls this many times a second. */
  run(until: number): void
}

interface Set { piece: PieceDef; clock: Sequencer; strips: Record<string, Strip>; ends: number }
type Key = Pick<PieceDef, 'carpet' | 'tuning'>

/** Notes of the carpet when no piece is playing: the hicaz scale on D. */
const home: Key = { carpet: 'D5 Eb5 F#5 G5 A5 Bb5 C6 D6 Eb6', tuning: { Eb: 13, 'F#': -15, G: -2, A: 2, Bb: -8, C: -4 } }

function tileOf({ carpet, tuning }: Key, tile: number): number {
  const notes = carpet.split(' ')
  const n = Math.max(0, Math.round(tile))
  // Past the last written note the row begins again an octave higher.
  return pitchOf(notes[n % notes.length]!, tuning) + 12 * Math.floor(n / notes.length)
}

const transpose = (note: Note, by: number): Note => ({
  ...note, pitch: note.pitch.map((pitch) => pitch + by), ...(note.above !== undefined && { above: note.above + by }), ...(note.below !== undefined && { below: note.below + by }),
})

export function music(desk: Desk, pieces: Record<string, PieceDef>): Music {
  let sets: Set[] = []
  let key = home

  const current = (): Set | undefined => sets.find((set) => set.ends === Infinity)

  function begin(piece: PieceDef, at: number, wish: MusicWish, shift: number): Set {
    const hands: Record<string, Hand> = {}
    const strips: Record<string, Strip> = {}
    for (const [id, part] of Object.entries(piece.parts)) {
      strips[id] = desk.strip('music', part)
      hands[id] = hand(desk, strips[id])
    }
    const { bar = 0, now: _, ...first } = wish
    const clock = sequencer(piece, {
      note(id, instrument, note, time, seconds) {
        if (time < set.ends) hands[id]!.play(instrument, shift ? transpose(note, shift) : note, time, seconds)
      },
      weight(id, gain, time) {
        const silent = strips[id]!.weight.at(time) === 0
        strips[id]!.weight.to(gain, silent ? time - 0.08 : time, silent ? 0.02 : 0.4)
        if (gain === 0) hands[id]!.hush(time + 0.35)
      },
    }, at, first, bar)
    const set: Set = { piece, clock, strips, ends: Infinity }
    return set
  }

  function end(set: Set, at: number, fade: number): void {
    set.ends = at
    for (const strip of Object.values(set.strips)) strip.weight.to(0, at, fade)
  }

  return {
    set(id, wish = {}) {
      const piece = pieces[id]
      if (!piece) return
      const old = current()
      if (old?.piece === piece) return old.clock.wish(wish, wish.now)
      // The nearest way from the guest's own key to the one it is a guest in.
      const shift = piece.guest ? ((tileOf(key, 0) - tileOf(piece, 0) + 126) % 12) - 6 : 0
      if (!piece.guest) key = piece
      const soon = desk.ctx.currentTime + 0.1
      let at = soon
      if (old && !wish.now) at = Math.max(soon, old.clock.place().nextBar)
      if (old) end(old, at, wish.now ? 0.12 : 0.3)
      sets.push(begin(piece, at, wish, shift))
    },
    stop(how = 'bar') {
      const old = current()
      if (!old) return
      const now = desk.ctx.currentTime
      if (how === 'bar') end(old, Math.max(now, old.clock.place().nextBar), 0.35)
      else end(old, now, how === 'dead' ? 0.015 : 1.2)
    },
    land(after) {
      const set = current()
      set?.clock.wish({ tension: 0 })
      set?.clock.leap(desk.ctx.currentTime + after)
    },
    tile: (tile) => tileOf(key, tile),
    step: () => current()?.clock.step() ?? 60 / 236,
    playing: () => current()?.piece.id,
    run(until) {
      const now = desk.ctx.currentTime
      for (const set of sets) set.clock.run(Math.min(until, set.ends), now)
      const over = sets.filter((set) => set.ends < now - 3)
      for (const set of over) for (const strip of Object.values(set.strips)) strip.weight.node.disconnect()
      if (over.length) sets = sets.filter((set) => !over.includes(set))
    },
  }
}
