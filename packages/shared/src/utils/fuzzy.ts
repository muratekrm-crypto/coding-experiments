/**
 * Small fuzzy matcher for the command palette and quick pickers.
 *
 * Scores subsequence matches, rewarding consecutive characters, matches at word
 * boundaries and prefix matches. Returns matched character indices so the UI can
 * highlight them without ever building HTML from user input.
 */

export interface FuzzyMatch {
  score: number;
  indices: number[];
}

const WORD_BOUNDARY = /[\s\-_/.:#@]/;

function fold(s: string): string {
  // Locale-independent case folding; Turkish dotted/dotless i both fold to "i".
  return s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ı/g, 'i')
    .toLowerCase();
}

export function fuzzyMatch(query: string, target: string): FuzzyMatch | null {
  const q = fold(query.trim());
  if (q.length === 0) return { score: 0, indices: [] };
  const t = fold(target);
  if (q.length > t.length) return null;
  // Folding can change length (ligatures, decomposed input); indices are only
  // meaningful for highlighting when positions still line up with the original.
  const aligned = t.length === target.length;

  // Fast path: contiguous substring match gets a strong score.
  const sub = t.indexOf(q);
  if (sub !== -1) {
    const atBoundary = sub === 0 || WORD_BOUNDARY.test(t[sub - 1] ?? '');
    const score = 100 + q.length * 10 + (sub === 0 ? 50 : atBoundary ? 25 : 0) - t.length * 0.1;
    return { score, indices: aligned ? Array.from({ length: q.length }, (_, i) => sub + i) : [] };
  }

  const indices: number[] = [];
  let score = 0;
  let ti = 0;
  let prev = -2;
  for (let qi = 0; qi < q.length; qi++) {
    const ch = q[qi];
    let found = -1;
    // Prefer the next occurrence at a word boundary within reach, else the next occurrence.
    for (let j = ti; j < t.length; j++) {
      if (t[j] === ch) {
        if (found === -1) found = j;
        if (j === 0 || WORD_BOUNDARY.test(t[j - 1] ?? '')) {
          found = j;
          break;
        }
      }
    }
    if (found === -1) return null;
    indices.push(found);
    if (found === prev + 1) score += 15;
    if (found === 0 || WORD_BOUNDARY.test(t[found - 1] ?? '')) score += 10;
    score += 1;
    score -= Math.min(found - ti, 10) * 0.5;
    prev = found;
    ti = found + 1;
  }
  score -= t.length * 0.1;
  return { score, indices: aligned ? indices : [] };
}

/** Filters and sorts items by fuzzy score (stable for equal scores). */
export function fuzzyFilter<T>(
  items: readonly T[],
  query: string,
  text: (item: T) => string,
  limit = 50,
): { item: T; match: FuzzyMatch }[] {
  const out: { item: T; match: FuzzyMatch; i: number }[] = [];
  items.forEach((item, i) => {
    const match = fuzzyMatch(query, text(item));
    if (match) out.push({ item, match, i });
  });
  out.sort((a, b) => b.match.score - a.match.score || a.i - b.i);
  return out.slice(0, limit).map(({ item, match }) => ({ item, match }));
}

export interface TextSegment {
  text: string;
  match: boolean;
}

/** Splits text into highlighted/non-highlighted segments from match indices. */
export function segmentsFromIndices(text: string, indices: readonly number[]): TextSegment[] {
  if (indices.length === 0) return [{ text, match: false }];
  const set = new Set(indices);
  const segments: TextSegment[] = [];
  let current: TextSegment | null = null;
  for (let i = 0; i < text.length; i++) {
    const match = set.has(i);
    if (current && current.match === match) {
      current.text += text[i];
    } else {
      current = { text: text[i] as string, match };
      segments.push(current);
    }
  }
  return segments;
}

/** Highlights whole-term occurrences of query words (for search result snippets). */
export function highlightTerms(text: string, query: string): TextSegment[] {
  const terms = [
    ...new Set(
      query
        .split(/\s+/)
        .map((t) => t.replace(/[^\p{L}\p{N}_-]/gu, ''))
        .filter((t) => t.length > 0),
    ),
  ];
  if (terms.length === 0) return [{ text, match: false }];
  const folded = fold(text);
  // fold() can change string length for some characters; only highlight when lengths agree.
  if (folded.length !== text.length) return [{ text, match: false }];
  const marks = new Array<boolean>(text.length).fill(false);
  for (const term of terms) {
    const ft = fold(term);
    let from = 0;
    for (;;) {
      const idx = folded.indexOf(ft, from);
      if (idx === -1) break;
      for (let i = idx; i < idx + ft.length; i++) marks[i] = true;
      from = idx + ft.length;
    }
  }
  return segmentsFromIndices(
    text,
    marks.flatMap((m, i) => (m ? [i] : [])),
  );
}
