import { EMOJIS, findEmoji, type EmojiEntry } from './emoji-data';

/**
 * Emoji search by name and keywords. Ranking: exact name > name prefix > keyword prefix >
 * name substring > keyword substring; ties keep the curated order. Multiple words must all
 * match ("red heart").
 */
export function searchEmojis(query: string, source: readonly EmojiEntry[] = EMOJIS): EmojiEntry[] {
  const terms = query.toLowerCase().replace(/[:_]/g, ' ').split(/\s+/).filter(Boolean);
  if (terms.length === 0) return [...source];
  const scored: Array<{ e: EmojiEntry; score: number; i: number }> = [];
  source.forEach((e, i) => {
    const words = e.name.split('_');
    let total = 0;
    for (const term of terms) {
      let s = 0;
      if (e.emoji === term) s = 100;
      else if (e.name === term) s = 90;
      else if (words.some((w) => w === term)) s = 80;
      else if (e.name.startsWith(term) || words.some((w) => w.startsWith(term))) s = 60;
      else if (e.keywords.some((k) => k === term)) s = 55;
      else if (e.keywords.some((k) => k.startsWith(term))) s = 40;
      else if (e.name.includes(term)) s = 20;
      else if (e.keywords.some((k) => k.includes(term))) s = 10;
      if (s === 0) return;
      total += s;
    }
    scored.push({ e, score: total, i });
  });
  return scored.sort((a, b) => b.score - a.score || a.i - b.i).map((x) => x.e);
}

// ------------------------------------------------------------------------------ recents

const RECENT_EMOJI_KEY = 'nx-recent-emojis';
export const RECENT_EMOJI_MAX = 16;

/** Most-recent-first list with `emoji` moved to the front, deduplicated and bounded. */
export function pushRecent(
  list: readonly string[],
  emoji: string,
  max = RECENT_EMOJI_MAX,
): string[] {
  return [emoji, ...list.filter((e) => e !== emoji)].slice(0, max);
}

export function loadRecentEmojis(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_EMOJI_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed
          .filter((e): e is string => typeof e === 'string' && e.length <= 32)
          .slice(0, RECENT_EMOJI_MAX)
      : [];
  } catch {
    return [];
  }
}

export function rememberEmoji(emoji: string): string[] {
  const next = pushRecent(loadRecentEmojis(), emoji);
  try {
    localStorage.setItem(RECENT_EMOJI_KEY, JSON.stringify(next));
  } catch {
    /* storage unavailable */
  }
  return next;
}

/** Recent emojis as entries (unknown ones get a minimal entry so they stay pickable). */
export function recentEntries(recent: readonly string[]): EmojiEntry[] {
  return recent.map(
    (emoji) => findEmoji(emoji) ?? { emoji, name: emoji, keywords: [], category: 'symbols' },
  );
}
