import { searchContract } from '@nexus/shared/contracts';
import { LIMITS, parseIssueIdentifier } from '@nexus/shared';

/**
 * Pure helpers for the PostgreSQL search provider: query parsing (websearch syntax + prefix
 * matching for the term being typed) and safe highlight rendering.
 *
 * Highlighting never trusts the database output to be HTML-safe. ts_headline runs on text in
 * which (1) our sentinel characters were removed and (2) "<" / ">" were swapped for private-use
 * placeholders (otherwise the default parser treats "<script>" as a tag and drops it). The
 * headline marks matches with sentinels; we HTML-escape the whole string and only then turn
 * sentinels into <mark> / </mark> and placeholders into &lt; / &gt;.
 */

/** Private-use code points: they never appear in the text handed to ts_headline. */
export const HL_START = '\uE000';
export const HL_STOP = '\uE001';
const LT_PLACEHOLDER = '\uE002';
const GT_PLACEHOLDER = '\uE003';

/** translate(text, HEADLINE_FROM, HEADLINE_TO): '<'/'>' → placeholders, sentinels removed. */
export const HEADLINE_FROM = `<>${HL_START}${HL_STOP}${LT_PLACEHOLDER}${GT_PLACEHOLDER}`;
export const HEADLINE_TO = `${LT_PLACEHOLDER}${GT_PLACEHOLDER}`;

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]!);
}

/** Escape LIKE / ILIKE wildcards (backslash is the default escape character). */
export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (c) => `\\${c}`);
}

export function hasHighlight(raw: string | null | undefined): boolean {
  return !!raw && raw.includes(HL_START);
}

/**
 * Turn ts_headline output into an HTML fragment whose only markup is balanced <mark> tags.
 * Returns null for empty input.
 */
export function renderHighlight(raw: string | null | undefined): string | null {
  if (raw == null) return null;
  const escaped = escapeHtml(raw.replace(/\s+/g, ' ').trim());
  let out = '';
  let open = false;
  for (const ch of escaped) {
    if (ch === HL_START) {
      if (!open) out += '<mark>';
      open = true;
    } else if (ch === HL_STOP) {
      if (open) out += '</mark>';
      open = false;
    } else if (ch === LT_PLACEHOLDER) out += '&lt;';
    else if (ch === GT_PLACEHOLDER) out += '&gt;';
    else out += ch;
  }
  if (open) out += '</mark>';
  out = out.replace(/<mark><\/mark>/g, '').trim();
  return out.length > 0 ? out : null;
}

/** Plain-text excerpt (titles of messages etc.): whitespace collapsed, cut on a code point boundary. */
export function excerpt(value: string, max = 140): string {
  const flat = value.replace(/\s+/g, ' ').trim();
  const chars = [...flat];
  return chars.length <= max ? flat : `${chars.slice(0, max - 1).join('')}…`;
}

export interface ParsedSearchText {
  /** Normalized query text (used for trigram similarity and ILIKE). */
  text: string;
  /** websearch_to_tsquery input for everything before the prefix term ('' = none). */
  head: string;
  /** Last bare term, matched as a prefix (lower-cased); null when not applicable. */
  prefix: string | null;
  /** True when the prefix term is OR-ed with the head ("foo or ba"). */
  prefixOr: boolean;
  /** False when the text has no letters/digits at all (full-text search would be empty). */
  fullText: boolean;
  /** Fuzzy (trigram) matching: off for very short inputs and for queries using operators. */
  trigram: boolean;
  /** ILIKE patterns (wildcards escaped). */
  likeContains: string;
  likePrefix: string;
  likeWordPrefix: string;
  /** Exact issue identifier ("ENG-42", case-insensitive). */
  identifier: { teamKey: string; number: number } | null;
}

// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u001F\u007F-\u009F]/g;
const WORD_CHAR = /[\p{L}\p{N}_]/u;
const LAST_WORD = /[\p{L}\p{N}_]+$/u;
/** Prefix expansion of one-character terms matches most of the corpus — not useful. */
const PREFIX_MIN = 2;
const TRIGRAM_MIN = 3;

/**
 * Parse search input. Supports websearch syntax ("quoted phrases", -exclusion, or) and treats
 * the last bare word as a prefix so results appear while typing ("dash" finds "dashboard").
 * Returns null when nothing searchable remains.
 */
export function parseSearchText(input: string): ParsedSearchText | null {
  const text = [...searchContract.normalizeSearchText(input.replace(CONTROL_CHARS, ' '))]
    .slice(0, LIMITS.searchQueryMax)
    .join('')
    .trim();
  if (text.length === 0) return null;

  let head = text;
  let prefix: string | null = null;
  let prefixOr = false;
  const quotes = (text.match(/"/g) ?? []).length;
  // Phrases and exclusions ask for precision: fuzzy matching would bring excluded rows back.
  const usesOperators = quotes > 0 || /(^|\s)-[\p{L}\p{N}_"]/u.test(text);
  const match = LAST_WORD.exec(text);
  if (match && quotes % 2 === 0) {
    const start = match.index;
    const before = text.slice(0, start);
    // "-word" (with the dash starting a token) is an exclusion — never a prefix.
    const negated =
      before.endsWith('-') && (before.length === 1 || /\s$/.test(before.slice(0, -1)));
    if (!negated && [...match[0]].length >= PREFIX_MIN) {
      prefix = match[0].toLowerCase();
      head = before.trim();
      if (/(^|\s)or$/i.test(head)) {
        prefixOr = true;
        head = head.replace(/(^|\s)or$/i, '').trim();
      }
    }
  }

  const likeBody = escapeLike(text);
  return {
    text,
    head,
    prefix,
    prefixOr: prefixOr && head.length > 0,
    fullText: WORD_CHAR.test(text),
    trigram: !usesOperators && [...text].length >= TRIGRAM_MIN,
    likeContains: `%${likeBody}%`,
    likePrefix: `${likeBody}%`,
    likeWordPrefix: `% ${likeBody}%`,
    identifier: parseIssueIdentifier(text),
  };
}
