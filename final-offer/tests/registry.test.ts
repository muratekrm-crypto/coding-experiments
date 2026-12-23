import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import * as art from '../src/art/index.ts'
import { byId as artById } from '../src/art/registry.ts'
import { pieces } from '../src/audio/index.ts'
import * as content from '../src/content/index.ts'
import { byId, mergeLines } from '../src/content/registry.ts'

const { themes, sets, lines, ...contentTables } = content

describe('registries', () => {
  it.each(Object.entries({ ...contentTables, ...prefixed('art', art), pieces }))('%s files every entry under its id', (_, table) => {
    for (const [id, def] of Object.entries(table)) expect((def as { id: string }).id).toBe(id)
  })

  it('knows ten themes and their sets', () => {
    expect(new Set(themes).size).toBe(10)
    expect(new Set(sets).size).toBe(13)
  })

  it('keeps spoken lines as lists', () => {
    for (const occasions of Object.values(lines)) for (const list of Object.values(occasions)) expect(list.length).toBeGreaterThan(0)
  })

  it.each([byId, artById])('throws on a duplicate id', (merge) => {
    expect(Object.keys(merge('x', [{ id: 'a' }], [{ id: 'b' }]))).toEqual(['a', 'b'])
    expect(() => merge('x', [{ id: 'a' }], [{ id: 'a' }])).toThrow('duplicate id "a"')
  })

  it('merges occasions of one speaker and throws on duplicates', () => {
    const a = { 'cust:x': { hello: ['Hi.'] } }
    expect(mergeLines(a, { 'cust:x': { bye: ['Bye.'] } })).toEqual({ 'cust:x': { hello: ['Hi.'], bye: ['Bye.'] } })
    expect(() => mergeLines(a, a)).toThrow('duplicate')
  })
})

it('core and content run in plain node, without a build', () => {
  const out = execFileSync(process.execPath, [resolve(import.meta.dirname, 'fixtures/plain-node.ts')], { encoding: 'utf8' })
  expect(out.trim()).toBe('13 sets')
})

function prefixed(name: string, tables: object): Record<string, object> {
  return Object.fromEntries(Object.entries(tables).map(([key, table]) => [`${name}.${key}`, table as object]))
}
