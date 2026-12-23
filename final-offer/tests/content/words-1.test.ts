import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { tricks as base } from '../../src/content/tricks/base.ts'
import { tricks as doorstep } from '../../src/content/tricks/doorstep.ts'
import { tricks as junk } from '../../src/content/tricks/junk.ts'
import { tricks as signatures } from '../../src/content/tricks/signatures.ts'
import { describe as words, describeTrick, register } from '../../src/core/index.ts'
import { wordsIn } from '../../src/content/glossary.ts'
import { everyday, list } from '../core/fixtures/everyday.ts'
import { ribbon } from '../core/fixtures/probe.ts'
import { table } from '../kit.ts'
import type { Table } from '../kit.ts'

const tricks = [...base, ...doorstep, ...signatures, ...junk]
const plain = (n: number): string => `${n}`

beforeEach(() => {
  register(everyday)
  register({ tricks: list(tricks) })
  ribbon('faint', { text: '', strength: 0.5 })
  ribbon('loose', { text: 'Every number on it is doubled. Once.', strength: 2 })
})

const tables: Record<string, Table> = {
  'on Monday': {}, 'on Thursday, at ×3': { day: 3, mult: 3 }, 'with Mr. Half-Price': { cust: 'half' }, 'before 4 onlookers': { onlookers: 4 },
  'with the Shy One': { cust: 'shy' }, 'on a good day for Mr. Half-Price': { cust: 'half', stools: ['half'], onlookers: 2, day: 2, mult: 1.7 },
}

/** What a card says about coins, factors and steps, and what then happens, on a bare carpet. */
describe.each(tricks.map(({ id }) => id))('%s does what its card says', (id) => {
  it.each(Object.entries(tables))('%s', (_, setup) => {
    for (const strength of ['', '+faint', '+loose']) for (const tile of [0, 2, 3, 5]) {
      const t = table({ tile, coins: 1000, ...setup, hand: [id + strength], strings: [9, 3, 3, 3] })
      t.s.all.homes = 2
      // A bare carpet: homecomings multiply by nothing, so that only the trick itself changes the price.
      Object.assign(t.s, { runner: t.s.runner.map((there) => ({ ...there, here: false })), carried: 0 })
      const { line } = words(t.run, t.s.hand[0]!, plain)
      const start = t.s.coins * t.s.mult
      t.play(id)
      const told = (kind: string) => (t.all('price') as unknown as { from: number; to: number; kind: string }[]).find((event) => event.kind === kind)
      const added = told('add')
      if (added) expect([...line.matchAll(/\+(\d+)/g)].some(([, n]) => Math.abs(added.to - added.from - Number(n)) <= 1), `${line}: ${added.from} to ${added.to}`).toBe(true)
      const times = told('mul')
      if (times) expect([...line.matchAll(/×([\d.]+)|−([\d.]+)%/g)].some(([, x, less]) => Math.abs(times.to / times.from - (x ? Number(x) : 1 - Number(less) / 100)) < 0.006), `${line}: ${times.from} to ${times.to}`).toBe(true)
      if (!added && !times && t.phase === 'talk') expect(t.price).toBe(Math.round(start))
      const [walk] = t.all('walk') as unknown as { from: number; to: number }[]
      const said = /\[(back|closer)\](?: half way \(now)? (\d+)/.exec(line)
      if (walk && said) expect(walk.to - walk.from).toBe(said[1] === 'back' ? Math.min(5 - tile, Number(said[2])) : -Math.min(tile, Number(said[2])))
    }
  })
})

it('a Loose Thread makes two of everything, in the words as well', () => {
  for (const { id } of tricks) expect(describeTrick(id, { ribbon: 'loose' }, plain).text, id).not.toMatch(/(?<![\d.])([2-9]|\d\d+)( more)? (bead|Doubt|glass|onlooker|string|tile|time|trick)\b/)
})

/** `TEXTS=1 npx vitest run tests/content/words-1` prints every trick as a player reads it. */
afterAll(() => {
  if (!process.env.TEXTS) return
  const coins = (n: number): string => n.toLocaleString('en-GB')
  for (const { id, name } of tricks) {
    const [monday, thursday] = [0, 3].map((day) => describeTrick(id, { day }, coins))
    console.log([`${name}  ${monday!.badges.join(' ')}`, monday!.line, monday!.text, thursday!.line, thursday!.text, wordsIn(monday!.text).map(({ title }) => title).join(', ')].join('\n    '))
  }
})
