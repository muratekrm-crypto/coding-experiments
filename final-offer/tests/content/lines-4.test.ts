import { describe, expect, it } from 'vitest'
import { lines as big } from '../../src/content/lines/big.ts'
import { lines as friday } from '../../src/content/lines/buyer.ts'
import { lines as monday } from '../../src/content/lines/mon.ts'
import { lines as thursday } from '../../src/content/lines/thu.ts'
import { lines as tuesday } from '../../src/content/lines/tue.ts'
import { lines as wednesday } from '../../src/content/lines/wed.ts'
import type { Lines } from '../../src/content/types.ts'
import { checkCustomers, checkWording, countWords, type Exception } from './lines.ts'

/** A Big Name stays on the stage for longer than other customers. */
const longer = { back: 6, home: 5, high: 5, absurd: 5, shake: 3 }

const bigNames: Record<string, Exception> = {
  envoy: { extra: { ...longer, habit: 6 } },
  matriarch: { extra: { ...longer, habit: 4, 'habit.back': 3, 'habit.eat': 3 } },
  round: { extra: { ...longer, 'habit.up': 3, 'habit.down': 3, 'habit.same': 3 } },
  duchess: { extra: { ...longer, 'habit.back': 3, 'habit.closer': 3, 'habit.leash': 3 } },
  admiral: { extra: { ...longer, 'habit.back': 3, 'habit.closer': 3 } },
  philosopher: { extra: { ...longer, habit: 4 } },
  landlord: { extra: { ...longer, habit: 3, 'habit.paid': 3 } },
  // It brings no rent, so no price is ever below it.
  cat: { extra: { ...longer, habit: 3, 'habit.closer': 3 }, never: ['low', 'again.cheap'] },
}

/** Friday tells one story once, so it has exactly these lines. */
const fridays = {
  'cust:buyer': {
    enter: 3, 'act.1': 2, 'act.2': 2, 'act.3': 2, buys: 6, chair: 4, stays: 3, final: 6,
    back: 5, home: 5, door: 3, shake: 4, high: 3, absurd: 3, purse: 3, walk: 4, called: 3, stay: 3,
  },
  landlord: { biscuit: 6, 'biscuit.half': 2 },
  street: { empty: 5, quiet: 4, sold: 5, open: 6 },
}

describe('the Big Names and the Cat', () => {
  checkCustomers(big, bigNames)
  it('are all of them', () => {
    expect(Object.keys(big).sort()).toEqual(Object.keys(bigNames).map((id) => `cust:${id}`).sort())
  })
  it('have a landlord who says nothing but “mm”', () => {
    const spoken = texts({ landlord: big['cust:landlord'] ?? {} }).flatMap((line) => line.match(/“[^”]*”/gu) ?? [])
    expect(spoken.filter((words) => !/^“Mm+[.,!?]”$/u.test(words))).toEqual([])
  })
})

describe('Friday', () => {
  it('has the lines it needs and no others', () => {
    const counts = Object.fromEntries(Object.entries(friday).map(([speaker, occasions]) =>
      [speaker, Object.fromEntries(Object.entries(occasions).map(([occasion, list]) => [occasion, list.length]))]))
    expect(counts).toEqual(fridays)
  })

  const buyer = friday['cust:buyer'] ?? {}
  it.each(texts({ buyer }))('is quiet: %s', (line) => {
    expect(countWords(line)).toBeLessThanOrEqual(8)
    expect(line).not.toMatch(/!|\p{Lu}{2}|\p{L}’\p{L}/u)
  })
  it('asks its three questions', () => {
    expect(buyer['act.1']).toContain('“How much for everything on the shelves?”')
    expect(buyer['act.2']).toContain('“And for them?”')
    expect(buyer['act.3']).toContain('“And the shop?”')
  })
  it('ends every offer of the third act the same way', () => {
    expect(buyer['final']?.filter((line) => !line.includes('Final offer.'))).toEqual([])
  })
  it('makes the landlord speak at last', () => {
    expect(friday['landlord']?.['biscuit']?.[0]).toBe('“Sit. Have a biscuit.”')
  })
})

describe('wording', () => checkWording({ ...big, ...friday }))

it('says nothing that the week has said already', () => {
  const earlier = new Set([monday, tuesday, wednesday, thursday].flatMap(texts))
  expect(texts({ ...big, ...friday }).filter((line) => earlier.has(line))).toEqual([])
})

function texts(lines: Lines): string[] {
  return Object.values(lines).flatMap((occasions) => Object.values(occasions).flat())
}
