import { describe, expect, it, vi } from 'vitest'
import { bent, flat, showsBack } from '../../src/view/cards/leather.ts'
import { fitWords, rollOf, setRolling } from '../../src/view/cards/words.ts'

vi.mock('../../src/view/cards/paint.ts', () => import('./hand-paint.ts'))

describe('numbers that roll', () => {
  it('goes from one line to the other and touches nothing but the numbers', () => {
    const roll = rollOf('+25  [back] 1', '+425  [back] 1')
    expect(roll?.grows).toBe(true)
    expect(roll?.at(0)).toBe('+25  [back] 1')
    expect(roll?.at(0.5)).toBe('+225  [back] 1')
    expect(roll?.at(1)).toBe('+425  [back] 1')
  })

  it('knows commas, factors and what shrinks', () => {
    expect(rollOf('+980', '+1,020')?.at(0.5)).toBe('+1,000')
    expect(rollOf('×1.4  [back] 2', '×1.8  [back] 2')?.at(0.5)).toBe('×1.6  [back] 2')
    expect(rollOf('+400', '+25')?.grows).toBe(false)
  })

  it('does not roll into another sentence', () => {
    expect(rollOf('+25  [back] 1', '+25  [closer] 1')).toBeUndefined()
  })
})

describe('words on a card', () => {
  const room = { w: 180, h: 70 }
  const sizes = { most: 47, oneRow: 38, least: 20 }

  it('takes a second row only when one would be too small', () => {
    expect(fitWords('+60  [back] 2', room, sizes).rows).toHaveLength(1)
    expect(fitWords('[quick]  [closer] 3  −10%', room, sizes).rows).toEqual(['[quick]  [closer] 3', '−10%'])
  })

  it('keeps its rows and the size of its letters while numbers roll', () => {
    const still = fitWords('+90  [back] 1  [bead] 2', room, sizes)
    const rolling = setRolling('+1,234  [back] 1  [bead] 2', still)
    expect(still.rows.length).toBe(2)
    expect(rolling.rows).toEqual(still.rows.map((row) => row.replace('+90', '+1,234')))
    expect(rolling.size).toBe(still.size)
  })
})

describe('leather', () => {
  it('lies flat until something moves it', () => {
    expect(bent(flat(), 40, -70)).toEqual([40, -70])
  })

  it('lags at the corners, not where a finger holds it', () => {
    const held = { ...flat(), lagX: 10, holdX: 1, holdY: 1 }
    expect(bent(held, 66, 92.4)[0]).toBeCloseTo(66)
    expect(bent(held, -66, -92.4)[0]).toBeGreaterThan(-60)
  })

  it('shows its back after half a turn, about either axis', () => {
    expect(showsBack({ ...flat(), spin: Math.PI })).toBe(true)
    expect(showsBack({ ...flat(), tip: Math.PI })).toBe(true)
    expect(showsBack({ ...flat(), spin: Math.PI, tip: Math.PI })).toBe(false)
  })
})
