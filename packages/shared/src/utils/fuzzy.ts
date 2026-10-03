/**
 * Small fuzzy matcher used by the command palette and client-side filtering.
 * Subsequence match with bonuses for consecutive characters, word starts and exact prefix.
 * Returns null when `query` is not a subsequence of `text`.
 */
export interface FuzzyMatch {
  score: number;
  /** Indices into `text` of matched characters, for highlighting. */
  indices: number[];
}

const isWordStart = (text: string, i: number): boolean => {
  if (i === 0) return true;
  const prev = text[i - 1] ?? '';
  const cur = text[i] ?? '';
  return /[\s\-_/.:]/.test(prev) || (prev === prev.toLowerCase() && cur !== cur.toLowerCase());
};

export function fuzzyMatch(query: string, text: string): FuzzyMatch | null {
  const q = query.trim().toLocaleLowerCase();
  if (q.length === 0) return { score: 0, indices: [] };
  const t = text.toLocaleLowerCase();
  if (q.length > t.length) return null;

  const indices: number[] = [];
  let score = 0;
  let ti = 0;
  let prevMatch = -2;
  for (let qi = 0; qi < q.length; qi++) {
    const ch = q[qi];
    let found = -1;
    // Prefer a word-start occurrence if one exists before the next plain occurrence's run ends.
    for (let j = ti; j < t.length; j++) {
      if (t[j] === ch) {
        found = j;
        if (j === prevMatch + 1 || isWordStart(text, j)) break;
        // look ahead for a better (word start) match of this char
        for (let k = j + 1; k < t.length; k++) {
          if (t[k] === ch && isWordStart(text, k)) {
            found = k;
            break;
          }
        }
        break;
      }
    }
    if (found === -1) return null;
    indices.push(found);
    score += 1;
    if (found === prevMatch + 1) score += 4;
    if (isWordStart(text, found)) score += 3;
    prevMatch = found;
    ti = found + 1;
  }
  if (t.startsWith(q)) score += 10;
  if (t === q) score += 20;
  // Shorter targets rank higher for the same match quality.
  score -= Math.min(10, Math.floor((t.length - q.length) / 8));
  return { score, indices };
}

export function fuzzyFilter<T>(
  items: readonly T[],
  query: string,
  getText: (item: T) => string,
): Array<{ item: T; match: FuzzyMatch }> {
  const out: Array<{ item: T; match: FuzzyMatch }> = [];
  for (const item of items) {
    const match = fuzzyMatch(query, getText(item));
    if (match) out.push({ item, match });
  }
  return out.sort((a, b) => b.match.score - a.match.score);
}
