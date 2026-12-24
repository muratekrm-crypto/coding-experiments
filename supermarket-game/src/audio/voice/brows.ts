/** What the brows do while somebody speaks. */
import type { Feeling, TextKey } from '../../data/text/remarks';

/** What is dear, dirty, missing or takes too long; and what comes as a surprise. */
const MINDS: ReadonlySet<string> = new Set<TextKey>(['dear', 'price_high', 'dirty', 'dark', 'narrow', 'not_found', 'empty', 'moved', 'waiting', 'gives_up', 'misread']);
const WONDERS: ReadonlySet<string> = new Set<TextKey>(['greets', 'surprise', 'asks']);

/** `why` is what it is about, if it is one of the reasons for a remark. */
export function browsFor(text: string, feeling: Feeling, why: string): 'up' | 'frown' | null {
  if (MINDS.has(why)) return 'frown';
  return WONDERS.has(why) || feeling === 'asks' || text.trimEnd().endsWith('?') ? 'up' : null;
}
