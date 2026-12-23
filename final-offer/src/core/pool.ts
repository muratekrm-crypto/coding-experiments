import { roll, shuffle } from './chance.ts'
import type { CustomerDef, GoodsDef, TrickDef } from './defs.ts'
import { every, trickDef } from './registry.ts'
import { NEWS, RARITY, SIGNED } from './tune.ts'
import type { RunState, Stream } from './types.ts'

/** Who and what can turn up in a run, and how it is drawn. */

type Rarity = 'C' | 'U' | 'R'
const rarities: readonly Rarity[] = ['C', 'U', 'R']

/** Those that fit, or everybody if nobody does. */
export function prefer<T>(list: readonly T[], fits: (x: T) => boolean): readonly T[] {
  const best = list.filter(fits)
  return best.length ? best : list
}

/** One of a list, some more likely than others. Always one step of the stream, so that nothing else depends on the outcome. */
export function draw<T>(run: RunState, stream: Stream, list: readonly T[], weight: (x: T) => number = () => 1): T | undefined {
  let at = roll(run, stream) * list.reduce((sum, x) => sum + weight(x), 0)
  return list.find((x) => (at -= weight(x)) < 0) ?? list.at(-1)
}

const isNews = (run: RunState, def: CustomerDef | GoodsDef): number => (def.day === run.day ? NEWS : 1)
export const custWeight = (run: RunState) => (def: CustomerDef): number => isNews(run, def) * (def.often ?? 1)
export const goodsWeight = (run: RunState) => (def: GoodsDef): number => isNews(run, def)

/** Tricks that can be learned in this run: the base set and the four signs over the street. */
export function trickPool(run: RunState): TrickDef[] {
  return every.tricks().filter((def) => def.rarity !== 'S' && (def.set === 'base' || run.themes.includes(def.set)))
}

/** Different tricks, one for each entry of `least`: at least that rare. None of `not`, unless nothing else is left. */
export function drawTricks(run: RunState, stream: Stream, least: readonly Rarity[], not: readonly string[] = []): string[] {
  const pool = trickPool(run)
  const found: string[] = []
  for (const rarity of least) {
    const left = prefer(pool.filter((def) => !found.includes(def.id)), (def) => !not.includes(def.id))
    const rare = drawRarity(run, stream, rarity)
    const trick = draw(run, stream, prefer(left, (def) => def.rarity === rare), (def) => (def.set === 'base' ? 1 : SIGNED))
    if (trick) found.push(trick.id)
  }
  return found
}

function drawRarity(run: RunState, stream: Stream, least: Rarity): Rarity {
  const odds = RARITY[Math.min(run.day, RARITY.length - 1)]!
  const allowed = rarities.slice(rarities.indexOf(least))
  return draw(run, stream, allowed, (rarity) => odds[rarity])!
}

/** Different ribbons of those that can turn up in this run. */
export function drawRibbons(run: RunState, stream: Stream, n: number, not: readonly string[] = []): string[] {
  const ribbons = shuffle(run, stream, [...run.week!.known])
  return [...ribbons.filter((id) => !not.includes(id)), ...ribbons.filter((id) => not.includes(id))].slice(0, n)
}

export const rarityOf = (id: string): Rarity => trickDef(id).rarity as Rarity
