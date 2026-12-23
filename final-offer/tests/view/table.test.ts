import { describe, expect, it } from 'vitest'
import { layBeads, type Haggle } from '../../src/view/haggle/beads.ts'
import { rungOf } from '../../src/view/haggle/ladder.ts'
import { blow } from '../../src/view/haggle/kit.ts'
import { shorten } from '../../src/view/haggle/receipt.ts'

describe('the ladder', () => {
  it('counts one bead for the rent and one more for every full doubling', () => {
    expect([0, 899, 900, 1799, 1800, 3600, 900 * 1024].map((price) => rungOf(price, 900).favours)).toEqual([0, 0, 1, 1, 2, 3, 11])
  })

  it('costs a whole biscuit, half of one from half the rent on, then none', () => {
    expect([0, 449, 450, 899, 900, 5000].map((price) => rungOf(price, 900).biscuits)).toEqual([1, 1, 0.5, 0.5, 0, 0])
  })

  it('always has a next hook, and says how far it is', () => {
    expect(rungOf(450, 900)).toEqual({ favours: 0, next: 900, climb: 0.5, biscuits: 0.5 })
    expect(rungOf(1350, 900)).toEqual({ favours: 1, next: 1800, climb: 0.5, biscuits: 0 })
    for (let price = 1; price < 1e30; price *= 3.1) {
      const { next, climb } = rungOf(price, 900)
      expect(next).toBeGreaterThan(price)
      expect(climb).toBeGreaterThanOrEqual(0)
      expect(climb).toBeLessThan(1)
    }
  })
})

describe('a jump of the price', () => {
  it('hits as hard at 90 as at 90 million', () => {
    expect(blow(90, 120)).toBeCloseTo(blow(90e6, 120e6))
    expect(blow(100, 100)).toBe(0)
    expect(blow(100, 105)).toBeLessThan(0.25)
    expect(blow(100, 4000)).toBe(1)
  })
})

describe('the line of beads', () => {
  const line = (count: number, beads: number, current: number): Haggle => ({
    current, strings: Array.from({ length: count }, (_, i) => ({ beads, fallen: i < current ? beads : i === current ? 1 : 0, moves: [{ sign: '[back] 1' }] })),
  })
  const lay = (haggle: Haggle, room = 820) => layBeads(haggle, haggle.strings.map(() => 60), 46, room)

  it.each([[2, 2], [4, 3], [6, 5], [8, 5], [5, 8]])('%i strings of %i lie side by side, in order, inside the room', (count, beads) => {
    for (let current = 0; current < count; current++) {
      const { beads: rows, tassels, hands, width } = lay(line(count, beads, current))
      const pieces = [...rows.flatMap((row, i) => [...row.map(({ x, size }) => [x, 10 * size]), [tassels[i]!.x, 30 * tassels[i]!.size]]), [hands.x, 23 * hands.size]] as [number, number][]
      pieces.slice(1).forEach(([x, half], i) => expect(x - half).toBeGreaterThanOrEqual(pieces[i]![0] + pieces[i]![1]))
      expect(width).toBeLessThanOrEqual(820.01)
      expect(pieces[0]![0]).toBeGreaterThan(-width / 2)
      expect(hands.x + 23 * hands.size).toBeLessThanOrEqual(width / 2 + 0.01)
    }
  })

  it('gives the string that is being played the most room', () => {
    const { beads } = lay(line(8, 5, 3))
    expect(beads[3]![0]!.size).toBe(1)
    expect(beads[4]![0]!.size).toBeLessThan(1)
    expect(beads[2]![0]!.size).toBeLessThan(beads[4]![0]!.size)
  })

  it('leaves free cord between the beads that have fallen and those that wait', () => {
    const [first, second, third] = lay(line(4, 3, 0)).beads[0]!
    expect(second!.x - first!.x).toBeGreaterThan(third!.x - second!.x)
  })
})

describe('a long receipt on the wall', () => {
  const lines = Array.from({ length: 24 }, (_, i) => i)

  it('is left alone while it fits', () => {
    expect(shorten(lines.slice(0, 9), 9)).toEqual({ head: lines.slice(0, 9), left: 0, tail: [] })
  })

  it('keeps how it began and how it ended, and counts the rest', () => {
    const { head, left, tail } = shorten(lines, 9)
    expect(head.length + 1 + tail.length).toBe(9)
    expect(head.length + left + tail.length).toBe(24)
    expect(head[0]).toBe(0)
    expect(tail.at(-1)).toBe(23)
  })
})
