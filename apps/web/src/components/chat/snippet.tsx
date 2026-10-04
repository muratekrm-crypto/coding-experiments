import { Fragment, type ReactNode } from 'react';

const ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&#x27;': "'",
  '&#x2F;': '/',
};

function unescape(text: string): string {
  return text.replace(/&(?:amp|lt|gt|quot|#39|#x27|#x2F);/g, (m) => ENTITIES[m] ?? m);
}

/**
 * Parse a server search snippet (escaped text whose only markup is <mark>…</mark>) into
 * segments. Returns null when anything other than balanced <mark> tags is present, so callers
 * fall back to plain text — the snippet is never handed to innerHTML.
 */
export function parseSnippet(html: string): Array<{ text: string; mark: boolean }> | null {
  const parts = html.split(/(<\/?mark>)/);
  const out: Array<{ text: string; mark: boolean }> = [];
  let inMark = false;
  for (const part of parts) {
    if (part === '<mark>') {
      if (inMark) return null;
      inMark = true;
    } else if (part === '</mark>') {
      if (!inMark) return null;
      inMark = false;
    } else if (part) {
      if (/[<>]/.test(part)) return null;
      out.push({ text: unescape(part), mark: inMark });
    }
  }
  return inMark ? null : out;
}

/** Renders a search snippet with highlighted matches as React text nodes. */
export function Snippet({ html, fallback }: { html: string | null; fallback?: string }): ReactNode {
  if (!html) return fallback ?? null;
  const segments = parseSnippet(html);
  if (!segments) return fallback ?? html.replace(/<[^>]*>/g, '');
  return segments.map((s, i) =>
    s.mark ? (
      <mark key={i} className="rounded bg-warning-soft px-0.5 text-fg">
        {s.text}
      </mark>
    ) : (
      <Fragment key={i}>{s.text}</Fragment>
    ),
  );
}
