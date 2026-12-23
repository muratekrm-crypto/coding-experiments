/**
 * Every word the player reads. The files in strings/en hold full keys; objects inside are joined by dots:
 *   { "c01.sidney": { "ask": { "article": ["…", "…"] } } }  →  c01.sidney.ask.article
 * One line of a list is KEY.0, KEY.1, …; for a single string KEY.0 is the string itself.
 */
export type Text = string | string[];
export interface Tree { [key: string]: Text | Tree }

export interface Strings {
  has(key: string): boolean;
  /** The lines of a key. Empty if there is no such key. */
  list(key: string): string[];
  /** One text; lists are joined by line breaks. Undefined if there is no such key. */
  get(key: string): string | undefined;
  keys(): readonly string[];
  /** Keys that were given more than once. */
  readonly twice: readonly string[];
}

export function makeStrings(...files: Tree[]): Strings {
  const all = new Map<string, Text>(), twice: string[] = [];
  const add = (tree: Tree, before: string): void => {
    for (const [k, v] of Object.entries(tree)) {
      const key = before + k;
      if (typeof v !== 'string' && !Array.isArray(v)) { add(v, key + '.'); continue; }
      if (all.has(key)) twice.push(key);
      all.set(key, v);
    }
  };
  for (const f of files) add(f, '');

  const list = (key: string): string[] => {
    const v = all.get(key);
    if (v !== undefined) return typeof v === 'string' ? [v] : v;
    const m = /^(.*)\.(\d+)$/.exec(key), of = m && all.get(m[1]!);
    if (!m || of === undefined || of === null) return [];
    const one = (typeof of === 'string' ? [of] : of)[Number(m[2])];
    return one === undefined ? [] : [one];
  };
  const keys = [...all.keys()];
  return { twice, list, keys: () => keys, has: k => list(k).length > 0, get: k => { const l = list(k); return l.length ? l.join('\n') : undefined; } };
}

let current: Strings = makeStrings();
/** Sets the strings that t() reads. Called once at the start, and again if the language changes. */
export function useStrings(s: Strings): void { current = s; }
/** The text for a key; {name} is replaced from `vars`. A missing text shows its key and never stops the game. */
export function t(key: string, vars?: Record<string, string | number>): string {
  const text = current.get(key) ?? key;
  return vars ? text.replace(/\{(\w+)\}/g, (all, name: string) => String(vars[name] ?? all)) : text;
}
