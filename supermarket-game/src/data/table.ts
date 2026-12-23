/** Rows with an id, looked up by it. */
export interface Table<T extends { id: string }> {
  /** In the order they were written down. */
  readonly all: readonly T[];
  has(id: string): boolean;
  /** Throws if there is no such row: a wrong id is a mistake to find, not something to live with. */
  get(id: T['id']): T;
}

/** `what` is one row in words, for the message: "product". */
export function createTable<T extends { id: string }>(what: string, rows: readonly T[]): Table<T> {
  const byId = new Map<string, T>();
  for (const row of rows) {
    if (byId.has(row.id)) throw new Error(`Two entries for ${what} "${row.id}"`);
    byId.set(row.id, row);
  }
  return {
    all: rows,
    has: (id) => byId.has(id),
    get(id) {
      const row = byId.get(id);
      if (!row) throw new Error(`There is no ${what} "${id}"`);
      return row;
    },
  };
}
