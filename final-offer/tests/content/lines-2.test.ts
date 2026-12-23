import { describe, expect, it } from 'vitest'
import { lines as earlierPeople } from '../../src/content/lines/mon.ts'
import { lines as earlierTricks } from '../../src/content/lines/tricks1.ts'
import { lines as tricks } from '../../src/content/lines/tricks2.ts'
import { lines as tuesday } from '../../src/content/lines/tue.ts'
import { checkCustomers, checkTricks, checkWording } from './lines.ts'

const customers = {
  poet: { extra: { 'habit.rhyme': 3, 'habit.back': 3 } },
  parrot: { extra: { habit: 3 } },
  // He does not let go, so there are more shakes to talk through.
  strong: { extra: { shake: 5 } },
  gloves: {},
  seer: { extra: { habit: 3, 'habit.true': 3, 'habit.false': 3 } },
  tax: { extra: { 'habit.back': 3 } },
  guide: { extra: { habit: 3, 'habit.there': 3 } },
  judge: { extra: { habit: 5 } },
  hiccup: { extra: { habit: 5 } },
  hurry: {},
}

const played = {
  second: 3, never: 3, sugar: 3, apple: 3, bill: 3, hot: 3, tray: 3, refill: 3, samovar: 3,
  sultan: 3, paper: 3, lie: 3, other: 3, bird: 3, mother: 3, two: 3, museum: 3, truth: 3,
}

describe('Tuesday’s customers', () => {
  checkCustomers(tuesday, customers)
  it('are all of them', () => expect(speakers(tuesday)).toEqual(ids('cust', customers)))
})

describe('Tea House and Tall Tales', () => {
  checkTricks(tricks, played)
  it('are all of them', () => expect(speakers(tricks)).toEqual(ids('trick', played)))
})

describe('wording', () => checkWording({ ...tuesday, ...tricks }))

it('says nothing that Monday has said already', () => {
  const earlier = new Set(texts({ ...earlierPeople, ...earlierTricks }))
  expect(texts({ ...tuesday, ...tricks }).filter((line) => earlier.has(line))).toEqual([])
})

function texts(lines: Record<string, Record<string, string[]>>): string[] {
  return Object.values(lines).flatMap((occasions) => Object.values(occasions).flat())
}

function speakers(lines: object): string[] {
  return Object.keys(lines).sort()
}

function ids(kind: string, table: object): string[] {
  return Object.keys(table).map((id) => `${kind}:${id}`).sort()
}
