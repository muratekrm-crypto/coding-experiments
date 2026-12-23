/** Merges lists into one table by id. */
export function byId<T extends { id: string }>(area: string, ...lists: T[][]): Record<string, T> {
  const table: Record<string, T> = {}
  for (const def of lists.flat()) {
    if (Object.hasOwn(table, def.id)) throw new Error(`${area}: duplicate id "${def.id}"`)
    table[def.id] = def
  }
  return table
}
