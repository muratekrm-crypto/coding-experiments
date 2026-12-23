import { describe, expect, it } from 'vitest'
import { pitchOf, readRhythm, readTune, steps } from '../../src/audio/notation.ts'
import type { PieceDef } from '../../src/audio/types.ts'

const piece: PieceDef = {
  id: 'test', metre: [2, 2, 3], tempo: 210, swing: 0.6, lean: [], scale: 'D Eb F# G A Bb C', tuning: { Eb: 13, 'F#': -15 },
  carpet: 'D5 Eb5 F#5', bars: 1, form: 'A', parts: {},
}

describe('notes', () => {
  it('knows names, octaves and the cents of the tuning', () => {
    expect(pitchOf('A4')).toBe(69)
    expect(pitchOf('C4')).toBe(60)
    expect(pitchOf('Bb3')).toBe(58)
    expect(pitchOf('F#4', piece.tuning)).toBeCloseTo(65.85)
    expect(() => pitchOf('H4')).toThrow('not a note')
  })

  it('reads tokens, holds, rests and half steps', () => {
    const notes = readTune('D4 - G4! . [A4 G4] A4? -', piece)
    expect(notes.map((n) => [n.at, n.length, n.pitch[0], n.hard])).toEqual([[0, 2, 62, 0.68], [2, 1, 67, 0.95], [4, expect.closeTo(0.6), 69, 0.68], [4.6, expect.closeTo(0.4), 67, 0.56], [5, 2, 69, 0.35]])
  })

  it('finds the neighbours of an ornament in the scale, not on the piano', () => {
    const [flick] = readTune('*Eb4 - - - - - -', piece)
    expect(flick).toMatchObject({ ornament: 'above', above: pitchOf('F#4', piece.tuning), below: 62 })
  })

  it('reads chords', () => expect(readTune('A4+D5 . . . . . .', piece)[0]?.pitch).toEqual([69, 74]))

  it('swings the second half of a step', () => {
    const strokes = readRhythm('D.tk...... ....', piece)
    expect(strokes.map((n) => [n.stroke, n.at])).toEqual([['D', 0], ['t', 1], ['k', 1.6]])
  })

  it('refuses bars of the wrong length', () => {
    expect(() => readTune('D4 D4', piece)).toThrow('2 steps instead of 7')
    expect(() => readRhythm('D.t', piece)).toThrow('does not divide')
    expect(steps([2, 2, 2, 3])).toBe(9)
  })
})
