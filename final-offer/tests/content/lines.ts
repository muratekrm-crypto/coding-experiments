import { describe, expect, it } from 'vitest'
import type { Lines } from '../../src/content/types.ts'

type Counts = Record<string, number>

/** Fewest lines a customer has for each occasion; the table of `docs/writing.md`. */
const customerCounts: Counts = {
  enter: 2, 'again.dear': 1, 'again.cheap': 1, 'again.left': 1, 'again.family': 1,
  back: 4, home: 3, low: 2, high: 3, absurd: 3,
  door: 2, shake: 2, gone: 2, sold: 3, soft: 1, stool: 3,
}

/** A customer whose occasions differ from the table: more of them, or some that can never happen. */
export interface Exception { extra?: Counts; never?: string[] }

/** Checks that each customer has every occasion often enough, and no occasion nobody asks for. */
export function checkCustomers(lines: Lines, customers: Record<string, Exception>): void {
  describe.each(Object.entries(customers))('%s', (id, { extra = {}, never = [] }) => {
    const wanted = Object.fromEntries(Object.entries({ ...customerCounts, ...extra }).filter(([occasion]) => !never.includes(occasion)))
    checkSpeaker(lines, `cust:${id}`, wanted)
  })
}

/** Checks that each trick has its lines: the number wanted for `play`, and one for `flip` if it is in `flips`. */
export function checkTricks(lines: Lines, tricks: Counts, flips: string[] = []): void {
  describe.each(Object.entries(tricks))('%s', (id, play) => {
    checkSpeaker(lines, `trick:${id}`, flips.includes(id) ? { play, flip: 1 } : { play })
  })
}

/** Checks length, quotes and spelling marks of every line, and that none is used twice. */
export function checkWording(lines: Lines): void {
  const all = entries(lines)

  it('has no line twice', () => {
    const texts = all.map(({ line }) => line)
    expect(texts.filter((line, i) => texts.indexOf(line) !== i)).toEqual([])
  })

  it.each(all)('$speaker $occasion: $line', ({ speaker, line }) => {
    expect(countWords(line)).toBeLessThanOrEqual(longest(speaker, line))
    expect(line).toMatch(/^[A-Z“].*[.!?…”)]$/u)
    expect(line).not.toMatch(/["'`]|\.\.\.|\s\s|\p{Extended_Pictographic}/u)
    expect(line.replace(/[^“”]/gu, '')).toMatch(/^(“”)*$/u)
  })
}

export function countWords(line: string): number {
  return line.split(/\s+/u).filter((word) => /[\p{L}\p{N}]/u.test(word)).length
}

/** A trick may be longer when something is done and something is said. */
function longest(speaker: string, line: string): number {
  if (!speaker.startsWith('trick:')) return speaker === 'hikmet' ? 16 : 14
  const spoken = line.includes('“')
  const done = /\p{L}/u.test(line.replace(/“[^”]*”/gu, ''))
  return spoken && done ? 16 : 12
}

/** Checks that a speaker has exactly these occasions, each with enough lines. */
export function checkSpeaker(lines: Lines, speaker: string, wanted: Counts): void {
  const occasions = lines[speaker] ?? {}
  it('has the occasions it needs and no others', () => {
    expect(Object.keys(occasions).sort()).toEqual(Object.keys(wanted).sort())
  })
  it.each(Object.entries(wanted))('%s has at least %i', (occasion, count) => {
    expect(occasions[occasion]?.length ?? 0).toBeGreaterThanOrEqual(count)
  })
}

function entries(lines: Lines): { speaker: string; occasion: string; line: string }[] {
  return Object.entries(lines).flatMap(([speaker, occasions]) =>
    Object.entries(occasions).flatMap(([occasion, list]) => list.map((line) => ({ speaker, occasion, line }))))
}
