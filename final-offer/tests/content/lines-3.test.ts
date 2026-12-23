import { describe, expect, it } from 'vitest'
import { lines as monday } from '../../src/content/lines/mon.ts'
import { lines as thursday } from '../../src/content/lines/thu.ts'
import { lines as mondaysTricks } from '../../src/content/lines/tricks1.ts'
import { lines as tricks } from '../../src/content/lines/tricks3.ts'
import { lines as wednesday } from '../../src/content/lines/wed.ts'
import { checkCustomers, checkTricks, checkWording } from './lines.ts'

const wednesdays = {
  painter: { extra: { habit: 3 } },
  general: { extra: { 'habit.back': 3, 'habit.closer': 3 } },
  couple: { extra: { 'habit.her': 3, 'habit.him': 3 } },
  parents: { extra: { habit: 3, 'habit.sleep': 3 } },
  story: { extra: { habit: 3 } },
  waiting: { extra: { habit: 3, 'habit.comes': 3 } },
}

const thursdays = {
  twins: { extra: { habit: 3 } },
  magician: { extra: { 'habit.up': 3, 'habit.down': 3, 'habit.same': 3 } },
  ghost: { extra: { habit: 3, 'habit.wall': 3 } },
  rival: { extra: { habit: 3, 'habit.nothing': 3 } },
}

const crowd = { gather: 3, speak: 3, offer: 3, push: 3, sample: 3, ooh: 3, argue: 3, faint: 3, auction: 3 }

describe('Wednesday’s customers', () => {
  checkCustomers(wednesday, wednesdays)
  it('are all of them', () => expect(speakers(wednesday)).toEqual(ids('cust', wednesdays)))
})

describe('Thursday’s customers', () => {
  checkCustomers(thursday, thursdays)
  it('are all of them', () => expect(speakers(thursday)).toEqual(ids('cust', thursdays)))
})

describe('The Crowd', () => {
  checkTricks(tricks, crowd)
  it('is all of it', () => expect(speakers(tricks)).toEqual(ids('trick', crowd)))
})

describe('wording', () => checkWording({ ...wednesday, ...thursday, ...tricks }))

it('repeats no line of Monday', () => {
  const told = new Set(texts({ ...monday, ...mondaysTricks }))
  expect(texts({ ...wednesday, ...thursday, ...tricks }).filter((line) => told.has(line))).toEqual([])
})

function texts(lines: typeof monday): string[] {
  return Object.values(lines).flatMap((occasions) => Object.values(occasions).flat())
}

function speakers(lines: object): string[] {
  return Object.keys(lines).sort()
}

function ids(kind: string, table: object): string[] {
  return Object.keys(table).map((id) => `${kind}:${id}`).sort()
}
