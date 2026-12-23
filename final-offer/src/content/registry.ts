import type { Lines } from './types.ts'

/** Merges lists into one table by id. */
export function byId<T extends { id: string }>(area: string, ...lists: T[][]): Record<string, T> {
  const table: Record<string, T> = {}
  for (const def of lists.flat()) {
    if (Object.hasOwn(table, def.id)) throw new Error(`${area}: duplicate id "${def.id}"`)
    table[def.id] = def
  }
  return table
}

/** Merges tables of spoken lines. A speaker may appear in several files, each occasion in only one. */
export function mergeLines(...tables: Lines[]): Lines {
  const all: Lines = {}
  for (const [speaker, occasions] of tables.flatMap((table) => Object.entries(table))) {
    const merged = (all[speaker] ??= {})
    for (const [occasion, lines] of Object.entries(occasions)) {
      if (Object.hasOwn(merged, occasion)) throw new Error(`lines: duplicate "${speaker}" / "${occasion}"`)
      merged[occasion] = lines
    }
  }
  return all
}
