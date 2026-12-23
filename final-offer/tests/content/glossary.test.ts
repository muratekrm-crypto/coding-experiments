import { describe, expect, it } from 'vitest'
import { signs } from '../../src/art/index.ts'
import { glossary, wordsIn } from '../../src/content/glossary.ts'

const ids = (text: string): string[] => wordsIn(text).map(({ id }) => id)

describe('the glossary', () => {
  it('has every word once', () => {
    expect(new Set(glossary.map(({ id }) => id)).size).toBe(glossary.length)
    expect(new Set(glossary.map(({ title }) => title)).size).toBe(glossary.length)
  })

  it.each(glossary.map((word) => [word.id, word] as const))('%s: a cut sign, at most 18 words, whole sentences', (_, { sign, text }) => {
    expect(Object.keys(signs)).toContain(sign)
    expect(text.split(/\s+/).length).toBeLessThanOrEqual(18)
    expect(text).toMatch(/^[A-Z].*\.$/)
  })

  it.each(glossary.map((word) => [word.id, word] as const))('%s does not send you back to itself', (id, { text }) => {
    expect(ids(text)).not.toContain(id)
  })
})

describe('the words in a text', () => {
  it.each<[string, string[]]>([
    ['+60. 2 back.', ['back']],
    ['Quick. 3 closer. −10%.', ['quick', 'closer']],
    ['2 closer. If they are already at the counter: +15 instead.', ['closer', 'counter']],
    ['1 closer. They skip their next move.', ['closer', 'skip', 'move']],
    ['−20%. 1 closer. Your next PRICE trick happens 1 more time.', ['closer', 'price', 'again']],
    ['+30. They cannot leave on this string, not even from the doorstep.', ['stay', 'string', 'doorstep']],
    ['Home. Takes every bead left on this string.', ['home', 'bead', 'string']],
    ['The next homecoming brings the number 1 tile farther than the one they carry.', ['home', 'number', 'farther', 'carries']],
    ['You can reach one tile farther with this customer.', ['reach', 'tile']],
    ['Once. ×2. 3 Doubts go into your pile.', ['once', 'doubt', 'pile']],
    ['+30 for each silent bead with this customer. 1 back.', ['silent-bead', 'back']],
    ['Every bead left on this string passes in silence; +35 for each.', ['bead', 'string', 'silent-bead']],
    ['Risky shakes pay 15% more.', ['risky']],
    ['1 closer. With this customer, the first break holds.', ['closer', 'grip']],
    ['Flipped in a handshake, it can never break the grip.', ['flipped', 'shake', 'grip']],
    ['If the price is below what the goods are worth: ×4.', ['worth']],
    ['While the rent is not paid: +100 instead.', ['rent']],
    ['+40 for each time the price has fallen with this customer.', ['falls']],
    ['The good carpet is rolled out.', ['good-carpet']],
    ['+20. Grows by 30.', ['grows']],
    ['A copy of it goes into your pile.', ['copy', 'pile']],
    ['They come to tile 2, and you take their hand.', ['tile', 'take-hand']],
    ['They skip two moves and take a biscuit; every sale brings 1 favour.', ['skip', 'move', 'biscuit', 'favour']],
  ])('%s', (text, words) => expect(ids(text)).toEqual(words))

  it('reads signs as well, each as the first thing it means', () => {
    expect(ids('[closer] 1  [skip]')).toEqual(['closer', 'skip'])
    expect(ids('[door]: ×1.6')).toEqual(['doorstep'])
  })

  it('names each once, however often it is said', () => expect(ids('1 back, 2 back, 3 back')).toEqual(['back']))

  it('leaves out what the text explains', () => {
    expect(ids('Your next trick takes no bead: it is Quick.')).toEqual(['bead'])
    expect(ids('Copies last until the customer is gone. A copy goes into your hand.')).toEqual([])
  })

  it('does not mistake everyday words for rules', () => {
    expect(ids('The dog brings it back. Everybody nods once more, moves on and leaves.')).toEqual([])
    expect(ids('')).toEqual([])
  })
})
