// How tunes are written down.
//
// A tune is a row of tokens, one for each step, bars divided by "|" or a new line:
//   D4  a note        -  hold on        .  silence        D4+A4  together        [D4 Eb4]  two in one step
// Signs in front of a note:  * a flick from the note above   _ from the note below   / slide from the last note
//                            ~ trill                          % tremolo
// Signs behind it:  ! loud   ? soft
//
// A rhythm is a row of letters, two (or any other even split) for each step; "." is silence. Each drum has its own letters
// (players.ts). Spaces and "|" are only there for the eye.
import type { PieceDef } from './types.ts'

export type Ornament = 'above' | 'below' | 'slide' | 'trill' | 'tremolo'

export interface Note {
  /** Steps from the start of the section, and how many it lasts. */
  at: number
  length: number
  /** MIDI number with cents behind the point. Several for a chord, none for a drum. */
  pitch: number[]
  stroke?: string
  /** 0 to 1. */
  hard: number
  ornament?: Ornament
  /** Neighbours in the scale, for ornaments. */
  above?: number
  below?: number
  /** Begins together with a counted group: a new bow, a new breath. */
  fresh: boolean
}

const semitones: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
const signs: Record<string, Ornament> = { '*': 'above', _: 'below', '/': 'slide', '~': 'trill', '%': 'tremolo' }

/** "Eb4" in the tuning of a piece, as a MIDI number with cents behind the point. */
export function pitchOf(name: string, tuning: Record<string, number> = {}): number {
  const match = /^([A-G])([b#]?)(\d)$/.exec(name)
  if (!match) throw new Error(`"${name}" is not a note`)
  const [, letter, accidental, octave] = match as unknown as [string, string, string, string]
  const natural = semitones[letter]! + 12 * (Number(octave) + 1)
  return natural + (accidental === '#' ? 1 : accidental === 'b' ? -1 : 0) + (tuning[letter + accidental] ?? 0) / 100
}

/** All notes of the scale in tune, over the whole range, low to high. */
export const ladder = (piece: Pick<PieceDef, 'scale' | 'tuning'>): number[] =>
  [1, 2, 3, 4, 5, 6, 7].flatMap((octave) => piece.scale.split(' ').map((name) => pitchOf(name + octave, piece.tuning))).sort((a, b) => a - b)

export const barsOf = (line: string): string[] => line.split(/[|\n]/).map((bar) => bar.trim()).filter(Boolean)

export const steps = (metre: number[]): number => metre.reduce((sum, group) => sum + group, 0)

export function readTune(line: string, piece: PieceDef): Note[] {
  const perBar = steps(piece.metre)
  const starts = new Set(piece.metre.map((_, i) => steps(piece.metre.slice(0, i))))
  const rungs = ladder(piece)
  const notes: Note[] = []
  let held: Note | undefined
  barsOf(line).forEach((bar, b) => {
    const tokens = bar.match(/\[[^\]]*\]|\S+/g) ?? []
    if (tokens.length !== perBar) throw new Error(`${piece.id}: "${bar}" has ${tokens.length} steps instead of ${perBar}`)
    tokens.forEach((token, s) => {
      const inside = token.startsWith('[') ? token.slice(1, -1).trim().split(/\s+/) : [token]
      inside.forEach((word, i) => {
        const at = b * perBar + s + swung(i / inside.length, piece.swing)
        const length = b * perBar + s + swung((i + 1) / inside.length, piece.swing) - at
        if (word === '-') {
          if (held) held.length += length
          return
        }
        held = word === '.' ? undefined : note(word, at, length, piece, rungs, i === 0 && starts.has(s))
        if (held) notes.push(held)
      })
    })
  })
  return notes
}

function note(word: string, at: number, length: number, piece: PieceDef, rungs: number[], fresh: boolean): Note {
  const [, sign, names, force] = /^([*_/~%]?)([^!?]+)([!?]?)$/.exec(word) as unknown as [string, string, string, string]
  const pitch = names.split('+').map((name) => pitchOf(name, piece.tuning))
  const top = Math.max(...pitch)
  const above = rungs.find((rung) => rung > top + 0.05)
  const below = rungs.findLast((rung) => rung < top - 0.05)
  return {
    at, length, pitch, hard: force === '!' ? 0.95 : force === '?' ? 0.35 : fresh ? 0.68 : 0.56, fresh,
    ...(sign && { ornament: signs[sign]! }), ...(above !== undefined && { above }), ...(below !== undefined && { below }),
  }
}

export function readRhythm(line: string, piece: PieceDef): Note[] {
  const perBar = steps(piece.metre)
  return barsOf(line).flatMap((bar, b) => {
    const letters = bar.replaceAll(' ', '')
    const split = letters.length / perBar
    if (!Number.isInteger(split)) throw new Error(`${piece.id}: "${bar}" does not divide into ${perBar} steps`)
    return [...letters].flatMap((stroke, i) => {
      const step = Math.floor(i / split)
      const at = b * perBar + step + swung((i % split) / split, piece.swing)
      return stroke === '.' ? [] : [{ at, length: 1 / split, pitch: [], stroke, hard: 1, fresh: i % split === 0 }]
    })
  })
}

/** Moves everything between two steps a little back, the middle by the full swing. */
const swung = (x: number, swing: number): number => (x < 0.5 ? x * 2 * swing : swing + (x - 0.5) * 2 * (1 - swing))
