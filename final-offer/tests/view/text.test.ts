import { describe, expect, it } from 'vitest'
import { layout, tokenize } from '../../src/view/engine/layout.ts'
import { between, coins } from '../../src/view/engine/numbers.ts'

/** Every character is ten wide, every sign twelve. */
const lines = (text: string, limit?: number) => layout(tokenize(text), (words) => words.length * 10, () => 12, limit)

describe('lines of words and signs', () => {
  it('puts signs between words and keeps the spaces', () => {
    expect(lines('+60  [back] 2')).toEqual([{
      width: 82,
      pieces: [{ kind: 'words', text: '+60', x: 0 }, { kind: 'sign', id: 'back', x: 50 }, { kind: 'words', text: '2', x: 72 }],
    }])
  })

  it('breaks between words, never between a sign and what touches it', () => {
    expect(lines('one two [bead]3 four', 80).map((line) => line.pieces.map((piece) => (piece.kind === 'words' ? piece.text : `<${piece.id}>`)))).toEqual([
      ['one two'], ['<bead>', '3 four'],
    ])
    expect(lines('verylongword a', 50)).toHaveLength(2)
  })

  it('obeys line breaks and leaves other brackets alone', () => {
    expect(lines('a\n\nb')).toHaveLength(3)
    expect(lines('[He leaves.] [1]')[0]?.pieces).toEqual([{ kind: 'words', text: '[He leaves.] [1]', x: 0 }])
    expect(lines('')).toEqual([{ pieces: [], width: 0 }])
  })
})

describe('numbers', () => {
  it('are written with commas', () => {
    expect([0, 999, 1376, 999999].map(coins)).toEqual(['0', '999', '1,376', '999,999'])
  })

  it('roll from one value exactly to the next, in whole steps, never back', () => {
    for (const [from, to] of [[40, 1376], [1376, 40], [0, 7], [5, 2e9], [3, 1e300]] as const) {
      const way = Array.from({ length: 21 }, (_, i) => between(from, to, i / 20))
      expect([way[0], way[20]]).toEqual([from, to])
      expect(way.every(Number.isInteger)).toBe(true)
      expect(way).toEqual([...way].sort((a, b) => (to > from ? a - b : b - a)))
    }
  })

  it('grow by factors when the jump is huge', () => {
    expect(between(1, 1e6, 0.5)).toBe(1000)
    expect(between(100, 200, 0.5)).toBe(150)
  })
})
