import { describe, expect, it } from 'vitest'
import { lines } from '../../src/content/lines/shout.ts'
import { checkSpeaker, checkWording, countWords } from './lines.ts'

describe('the last call', () => {
  checkSpeaker(lines, 'shout', { half: 10, full: 12, again: 8, price: 8, scheme: 8, charm: 8 })

  // It hangs in the dark for less than a second.
  it.each(lines.shout!.full!)('is short, and shouted: %s', (line) => {
    expect(countWords(line)).toBeLessThanOrEqual(9)
    expect(line).toMatch(/^“(MY FRIEND|COME BACK)!/u)
  })

  it.each([...lines.shout!.price!, ...lines.shout!.scheme!].filter((line) => line.startsWith('“')))('goes on from the shout: %s', (line) => {
    expect(line).toMatch(/^“…/u)
  })
})

describe('wording', () => checkWording(lines))
