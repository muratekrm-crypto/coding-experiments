import { describe, expect, it } from 'vitest'
import { lines as monday } from '../../src/content/lines/mon.ts'
import { lines as tricks } from '../../src/content/lines/tricks1.ts'
import { checkCustomers, checkTricks, checkWording, countWords } from './lines.ts'
import type { Exception } from './lines.ts'

const customers = {
  looker: {},
  phone: { extra: { 'habit.back': 3, 'habit.closer': 3 } },
  half: { extra: { habit: 3 } },
  contra: { extra: { habit: 3 } },
  napper: { extra: { habit: 3, 'habit.sleep': 3 } },
  critic: { extra: { 'habit.back': 3, 'habit.closer': 3 } },
  gambler: { extra: { habit: 3 } },
  auntie: { extra: { habit: 3, 'habit.back': 3, 'habit.closer': 3, empty: 3 } },
  // One coin is always below the rent, and never a fortune.
  kid: { extra: { low: 8 }, never: ['high', 'absurd', 'again.dear'] },
  shy: {},
  carat: { extra: { habit: 3 } },
}

/** They sit on your stools for days, and their gift works several times in every haggle. */
const onStools: Record<string, Exception> = Object.fromEntries(
  Object.entries<Exception>(customers).map(([id, one]) => [id, { ...one, extra: { stool: 6, ...one.extra } }]),
)

const played = {
  special: 24, silly: 14, tea: 20, sit: 12, loss: 12, stitch: 9, whisper: 3, friend: 9, closing: 3,
  cousin: 3, hold: 3, subject: 3, grounds: 3, last: 3, again: 8, walk: 3, thing: 3, count: 3,
  go: 8, holding: 3, halfway: 3, slam: 3, run: 3, goodbye: 3, remember: 3, street: 3, out: 3,
  come: 12, onthehouse: 3, unroll: 3, genuine: 3, intermission: 3,
  doubt: 3, plate: 3, lostreceipt: 3,
}

describe('Monday’s customers', () => {
  checkCustomers(monday, onStools)
  it('are all of them', () => expect(speakers(monday)).toEqual(ids('cust', customers)))
})

describe('base set, Doorstep, signatures and junk', () => {
  checkTricks(tricks, played, ['doubt', 'plate'])
  it('are all of them', () => expect(speakers(tricks)).toEqual(ids('trick', played)))
})

describe('wording', () => checkWording({ ...monday, ...tricks }))

it('counts words, not signs', () => {
  expect(countWords('“I’m just… breathing.” (She is.)')).toBe(5)
})

function speakers(lines: object): string[] {
  return Object.keys(lines).sort()
}

function ids(kind: string, table: object): string[] {
  return Object.keys(table).map((id) => `${kind}:${id}`).sort()
}
