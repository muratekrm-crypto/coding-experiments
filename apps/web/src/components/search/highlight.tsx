import { Fragment } from 'react';
import { cn } from '@/lib/utils/cn';

/**
 * Safe renderer for search highlights. The server sends an HTML fragment whose only markup is
 * `<mark>` / `</mark>` with everything else entity-escaped. We never inject it as HTML: the
 * string is split on the exact mark tags, any other `<` or `>` makes the whole input untrusted
 * (rendered as plain text instead), and entities are decoded in a single pass so that
 * `&amp;lt;` stays the literal text `&lt;`. React then renders text nodes only.
 */
export interface HighlightSegment {
  text: string;
  mark: boolean;
}

const ENTITIES: Record<string, string> = {
  '&lt;': '<',
  '&gt;': '>',
  '&amp;': '&',
  '&quot;': '"',
  '&#39;': "'",
  '&#039;': "'",
  '&#x27;': "'",
};

export function decodeEntities(value: string): string {
  return value.replace(/&(?:lt|gt|amp|quot|#39|#039|#x27);/g, (m) => ENTITIES[m]!);
}

/** Segments of a highlight fragment, or null when it contains markup other than <mark>. */
export function parseHighlight(html: string): HighlightSegment[] | null {
  const segments: HighlightSegment[] = [];
  let open = false;
  for (const part of html.split(/(<\/?mark>)/)) {
    if (part === '<mark>') {
      open = true; // nested opens collapse into one highlight
      continue;
    }
    if (part === '</mark>') {
      open = false; // stray closes are ignored
      continue;
    }
    if (part === '') continue;
    if (part.includes('<') || part.includes('>')) return null;
    const text = decodeEntities(part);
    const last = segments.at(-1);
    if (last && last.mark === open) last.text += text;
    else segments.push({ text, mark: open });
  }
  return segments;
}

/** Plain-text fallback: tags removed, entities decoded (still rendered as text). */
export function highlightToText(html: string): string {
  return decodeEntities(html.replace(/<[^>]*>?/g, ''));
}

export function Highlight({
  html,
  fallback,
  className,
}: {
  html: string | null | undefined;
  /** Plain text shown when `html` is missing or not a valid highlight fragment. */
  fallback?: string;
  className?: string;
}) {
  const segments = html ? parseHighlight(html) : null;
  if (!segments) {
    const text = fallback ?? (html ? highlightToText(html) : '');
    return text ? <span className={className}>{text}</span> : null;
  }
  return (
    <span className={className}>
      {segments.map((s, i) =>
        s.mark ? (
          <mark key={i} className={cn('rounded-sm bg-warning-soft px-0.5 font-semibold text-fg')}>
            {s.text}
          </mark>
        ) : (
          <Fragment key={i}>{s.text}</Fragment>
        ),
      )}
    </span>
  );
}
