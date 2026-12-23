import { describe, expect, it } from 'vitest'
import { money, moneyChange, moneyWords, times } from '../../src/view/money.ts'

describe('money', () => {
  it('writes coins with commas and larger amounts with four figures and a unit', () => {
    expect([0, 7, 1376, 999_999].map(money)).toEqual(['0', '7', '1,376', '999,999'])
    expect([1e6, 1_253_000, 12_530_000, 125_300_000].map(money)).toEqual(['1 [sack]', '1.253 [sack]', '12.53 [sack]', '125.3 [sack]'])
    expect([4.35e6, 3e9, 1.5e12, 2e15, 7e18, 2.5e21].map(money)).toEqual(['4.35 [sack]', '3 [camel]', '1.5 [ship]', '2 [palace]', '7 [bazaar]', '2.5 [moon]'])
  })

  it('goes on in moons until there is nothing left to buy', () => {
    expect(money(4.5e25)).toBe('45,000 [moon]')
    expect([1e27, 1e300, Infinity].map(money)).toEqual(['everything', 'everything', 'everything'])
  })

  it('never says more than there is', () => {
    expect(money(1_249_999)).toBe('1.249 [sack]')
    expect(money(999_999_999)).toBe('999.9 [sack]')
    expect(money(999_999.4)).toBe('999,999')
  })

  it('never needs more than seven characters beside its sign', () => {
    for (let value = 1; value < 1e27; value *= 1.37) {
      const text = money(value)
      expect(text.replace(/ ?\[\w+\]/, '').length, text).toBeLessThanOrEqual(7)
    }
  })

  it('has words for sentences', () => {
    expect([1376, 1e6, 1.25e6, 2e9, 1e40].map(moneyWords)).toEqual(['1,376', 'one sack', '1.25 sacks', '2 camels', 'everything'])
    expect([moneyChange(60), moneyChange(-1376), moneyChange(0)]).toEqual(['+60', '−1,376', '+0'])
  })

  it('counts how many times its worth', () => {
    expect([1, 1.38, 9.99, 12.7, 3400, 4e6].map(times)).toEqual(['1', '1.3', '9.9', '12', '3,400', '4 sacks'])
  })
})
