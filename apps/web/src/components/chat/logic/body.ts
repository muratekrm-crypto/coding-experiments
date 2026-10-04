import { safeUrl, type RichTextDoc, type RichTextMark, type RichTextNode } from '@nexus/shared';

/**
 * Chat message bodies are stored as plain text with `<@userId>` mention tokens (server
 * contract). The composer edits rich text, so this module converts between the two using a
 * small Markdown-like subset that round-trips:
 *
 *   **bold**  _italic_  ~~strike~~  `code`  [label](https://…)  bare URLs  <@user-id>
 *   "> quote"  "- item"  "1. item"  "- [ ] task"  fenced ``` code blocks ```
 *
 * Rendering goes through `bodyToDoc` → RichTextView (React elements, URL re-validation), so a
 * message body can never inject markup.
 */

/**
 * Marks the body format can store. The chat composer offers exactly these (RichTextEditor
 * `markSet="markdown"`): underline / highlight have no plain-text form and would be lost.
 */
export const BODY_MARKS = ['bold', 'italic', 'strike', 'code', 'link'] as const;

const UUID_SRC = '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}';
const MENTION_SRC = `<@(${UUID_SRC})>`;
const UUID_ONLY = new RegExp(`^${UUID_SRC}$`);

// ------------------------------------------------------------------ rich text → body text

const MARK_ORDER = ['code', 'italic', 'strike', 'bold'] as const;
const WRAP: Record<(typeof MARK_ORDER)[number], [string, string]> = {
  code: ['`', '`'],
  italic: ['_', '_'],
  strike: ['~~', '~~'],
  bold: ['**', '**'],
};

function serializeText(node: RichTextNode): string {
  const raw = node.text ?? '';
  if (!raw) return '';
  const marks = new Set((node.marks ?? []).map((m) => m.type));
  const link = node.marks?.find((m) => m.type === 'link');
  // Keep surrounding whitespace outside of the markers ("**a **" → "**a** ").
  const lead = /^\s*/.exec(raw)![0];
  const trail = raw.length > lead.length ? /\s*$/.exec(raw)![0] : '';
  let core = raw.slice(lead.length, raw.length - trail.length);
  if (!core) return raw;
  for (const type of MARK_ORDER) {
    if (!marks.has(type)) continue;
    if (type === 'code' && core.includes('`')) continue;
    const [open, close] = WRAP[type];
    core = `${open}${core}${close}`;
  }
  // Keep the href as written (safeUrl normalizes, e.g. adds a trailing slash) so text round-trips.
  const rawHref = typeof link?.attrs?.href === 'string' ? link.attrs.href.trim() : '';
  if (rawHref && safeUrl(rawHref) && !/[\s()]/.test(rawHref))
    core = core === rawHref ? rawHref : `[${core}](${rawHref})`;
  return `${lead}${core}${trail}`;
}

function serializeInline(nodes: readonly RichTextNode[] | undefined): string {
  let out = '';
  for (const n of nodes ?? []) {
    if (n.type === 'text') out += serializeText(n);
    else if (n.type === 'hardBreak') out += '\n';
    else if (n.type === 'mention') {
      const id = typeof n.attrs?.id === 'string' ? n.attrs.id : '';
      const kind = typeof n.attrs?.kind === 'string' ? n.attrs.kind : 'user';
      out +=
        kind === 'user' && UUID_ONLY.test(id)
          ? `<@${id.toLowerCase()}>`
          : `@${String(n.attrs?.label ?? '')}`;
    } else if (n.content) out += serializeInline(n.content);
  }
  return out;
}

function serializeListItem(item: RichTextNode, depth: number, prefix: string): string[] {
  const lines: string[] = [];
  const indent = '  '.repeat(depth);
  let first = true;
  for (const child of item.content ?? []) {
    if (child.type === 'bulletList' || child.type === 'orderedList' || child.type === 'taskList') {
      lines.push(...serializeBlock(child, depth + 1));
    } else {
      const text = serializeInline(child.content);
      lines.push(first ? `${indent}${prefix}${text}` : `${indent}  ${text}`);
      first = false;
    }
  }
  if (first) lines.push(`${indent}${prefix}`.trimEnd());
  return lines;
}

function serializeBlock(node: RichTextNode, depth = 0): string[] {
  switch (node.type) {
    case 'paragraph':
    case 'heading':
      return [serializeInline(node.content)];
    case 'bulletList':
      return (node.content ?? []).flatMap((li) => serializeListItem(li, depth, '- '));
    case 'orderedList': {
      const start = typeof node.attrs?.start === 'number' ? node.attrs.start : 1;
      return (node.content ?? []).flatMap((li, i) =>
        serializeListItem(li, depth, `${start + i}. `),
      );
    }
    case 'taskList':
      return (node.content ?? []).flatMap((li) =>
        serializeListItem(li, depth, li.attrs?.checked === true ? '- [x] ' : '- [ ] '),
      );
    case 'codeBlock':
      return [
        '```',
        ...(node.content ?? [])
          .map((c) => c.text ?? '')
          .join('')
          .split('\n'),
        '```',
      ];
    case 'blockquote':
      return (node.content ?? [])
        .flatMap((c) => serializeBlock(c))
        .flatMap((l) => l.split('\n'))
        .map((l) => `> ${l}`);
    case 'horizontalRule':
      return ['---'];
    case 'table':
      return (node.content ?? []).map((row) =>
        (row.content ?? []).map((cell) => serializeInline(cell.content?.[0]?.content)).join(' | '),
      );
    default:
      return node.content ? [serializeInline(node.content)] : [];
  }
}

/** Serialize composer content to a message body (trimmed; '' when empty). */
export function docToBody(doc: RichTextDoc | null | undefined): string {
  if (!doc?.content) return '';
  const lines = doc.content.flatMap((b) => serializeBlock(b));
  return lines
    .join('\n')
    .replace(/^\s*\n/, '')
    .replace(/\s+$/, '');
}

// ------------------------------------------------------------------ body text → rich text

export type MentionResolver = (userId: string) => string | null | undefined;

interface InlineRule {
  re: RegExp;
  /** Extra condition on the preceding character (word boundaries). */
  guard?: (src: string, i: number) => boolean;
  build: (m: RegExpExecArray, marks: RichTextMark[], resolve: MentionResolver) => RichTextNode[];
}

const text = (t: string, marks: RichTextMark[]): RichTextNode =>
  marks.length ? { type: 'text', text: t, marks } : { type: 'text', text: t };

const withMark = (marks: RichTextMark[], type: string, attrs?: Record<string, unknown>) =>
  marks.some((m) => m.type === type) ? marks : [...marks, attrs ? { type, attrs } : { type }];

const URL_TRAIL = /[.,:;!?'")\]]+$/;

const RULES: InlineRule[] = [
  {
    re: new RegExp(MENTION_SRC, 'y'),
    build: (m, _marks, resolve) => {
      const id = m[1]!.toLowerCase();
      return [{ type: 'mention', attrs: { id, label: resolve(id) ?? 'unknown', kind: 'user' } }];
    },
  },
  {
    re: /`([^`\n]+)`/y,
    build: (m, marks) => [text(m[1]!, withMark(marks, 'code'))],
  },
  {
    re: /\[([^\]\n]+)\]\(([^)\s]+)\)/y,
    build: (m, marks, resolve) => {
      const href = m[2]!;
      if (!safeUrl(href) || !/^(https?:|mailto:|\/(?!\/))/i.test(href)) return [text(m[0], marks)];
      return parseInline(m[1]!, withMark(marks, 'link', { href }), resolve);
    },
  },
  {
    re: /\*\*(?=\S)([^\n]*?\S)\*\*/y,
    build: (m, marks, resolve) => parseInline(m[1]!, withMark(marks, 'bold'), resolve),
  },
  {
    re: /~~(?=\S)([^\n]*?\S)~~/y,
    build: (m, marks, resolve) => parseInline(m[1]!, withMark(marks, 'strike'), resolve),
  },
  {
    // _italic_ only at word boundaries, so snake_case_names stay plain.
    re: /_(?=\S)([^\n_]*?\S)_(?![\p{L}\p{N}_])/uy,
    guard: (src, i) => i === 0 || !/[\p{L}\p{N}_]/u.test(src[i - 1]!),
    build: (m, marks, resolve) => parseInline(m[1]!, withMark(marks, 'italic'), resolve),
  },
  {
    re: /(?:https?:\/\/|mailto:)[^\s<>]+/y,
    guard: (src, i) => i === 0 || !/[\p{L}\p{N}]/u.test(src[i - 1]!),
    build: (m, marks) => {
      const raw = m[0];
      const trail = URL_TRAIL.exec(raw)?.[0] ?? '';
      const url = raw.slice(0, raw.length - trail.length);
      if (!safeUrl(url) || url.length < 9) return [text(raw, marks)];
      return [
        text(url, withMark(marks, 'link', { href: url })),
        ...(trail ? [text(trail, marks)] : []),
      ];
    },
  },
];

/** Characters a rule may start with — everything else is copied as text quickly. */
const STARTERS = new Set(['<', '`', '[', '*', '~', '_', 'h', 'm']);

function parseInline(src: string, marks: RichTextMark[], resolve: MentionResolver): RichTextNode[] {
  const out: RichTextNode[] = [];
  let buf = '';
  const flush = () => {
    if (buf) out.push(text(buf, marks));
    buf = '';
  };
  let i = 0;
  outer: while (i < src.length) {
    const ch = src[i]!;
    if (STARTERS.has(ch)) {
      for (const rule of RULES) {
        if (rule.guard && !rule.guard(src, i)) continue;
        rule.re.lastIndex = i;
        const m = rule.re.exec(src);
        if (m) {
          flush();
          out.push(...rule.build(m, marks, resolve));
          i += m[0].length;
          continue outer;
        }
      }
    }
    buf += ch;
    i += 1;
  }
  flush();
  return out;
}

/** Inline content of a group of lines joined by hard breaks. */
function inlineLines(lines: readonly string[], resolve: MentionResolver): RichTextNode[] {
  const out: RichTextNode[] = [];
  lines.forEach((line, i) => {
    if (i > 0) out.push({ type: 'hardBreak' });
    out.push(...parseInline(line, [], resolve));
  });
  return out;
}

const paragraph = (content: RichTextNode[]): RichTextNode =>
  content.length ? { type: 'paragraph', content } : { type: 'paragraph' };

const QUOTE = /^> ?/;
const TASK = /^\s*[-*] \[( |x|X)\] /;
const BULLET = /^\s*[-*] /;
const ORDERED = /^\s*(\d{1,9})\. /;
const FENCE = /^```/;

function isBlockStart(line: string): boolean {
  return FENCE.test(line) || QUOTE.test(line) || BULLET.test(line) || ORDERED.test(line);
}

/** Parse a message body into a rich text document for RichTextView / the editor. */
export function bodyToDoc(body: string, resolve: MentionResolver = () => null): RichTextDoc {
  const lines = body.replace(/\r\n?/g, '\n').split('\n');
  const blocks: RichTextNode[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i]!;
    if (FENCE.test(line)) {
      const code: string[] = [];
      i += 1;
      while (i < lines.length && !/^```\s*$/.test(lines[i]!)) code.push(lines[i++]!);
      i += 1; // closing fence (or end of input)
      const t = code.join('\n');
      blocks.push(
        t ? { type: 'codeBlock', content: [{ type: 'text', text: t }] } : { type: 'codeBlock' },
      );
      continue;
    }
    if (QUOTE.test(line)) {
      const quoted: string[] = [];
      while (i < lines.length && QUOTE.test(lines[i]!)) quoted.push(lines[i++]!.replace(QUOTE, ''));
      blocks.push({ type: 'blockquote', content: [paragraph(inlineLines(quoted, resolve))] });
      continue;
    }
    if (TASK.test(line)) {
      const items: RichTextNode[] = [];
      while (i < lines.length && TASK.test(lines[i]!)) {
        const l = lines[i++]!;
        const checked = /x/i.test(TASK.exec(l)![1]!);
        items.push({
          type: 'taskItem',
          attrs: { checked },
          content: [paragraph(parseInline(l.replace(TASK, ''), [], resolve))],
        });
      }
      blocks.push({ type: 'taskList', content: items });
      continue;
    }
    if (BULLET.test(line)) {
      const items: RichTextNode[] = [];
      while (i < lines.length && BULLET.test(lines[i]!) && !TASK.test(lines[i]!)) {
        items.push({
          type: 'listItem',
          content: [paragraph(parseInline(lines[i++]!.replace(BULLET, ''), [], resolve))],
        });
      }
      blocks.push({ type: 'bulletList', content: items });
      continue;
    }
    if (ORDERED.test(line)) {
      const start = Number(ORDERED.exec(line)![1]);
      const items: RichTextNode[] = [];
      while (i < lines.length && ORDERED.test(lines[i]!)) {
        items.push({
          type: 'listItem',
          content: [paragraph(parseInline(lines[i++]!.replace(ORDERED, ''), [], resolve))],
        });
      }
      blocks.push(
        start === 1
          ? { type: 'orderedList', content: items }
          : { type: 'orderedList', attrs: { start }, content: items },
      );
      continue;
    }
    const group: string[] = [line];
    i += 1;
    while (i < lines.length && !isBlockStart(lines[i]!)) group.push(lines[i++]!);
    blocks.push(paragraph(inlineLines(group, resolve)));
  }
  return { type: 'doc', content: blocks.length ? blocks : [{ type: 'paragraph' }] };
}

/** User ids mentioned in a body (lower-cased, first-appearance order). */
export function mentionedIds(body: string): string[] {
  const seen = new Set<string>();
  for (const m of body.matchAll(new RegExp(MENTION_SRC, 'g'))) seen.add(m[1]!.toLowerCase());
  return [...seen];
}

/** One-line plain preview: mentions become "@Name", markup characters are kept as typed. */
export function bodyPreview(body: string, resolve: MentionResolver, max = 140): string {
  const flat = body
    .replace(
      new RegExp(MENTION_SRC, 'g'),
      (_m, id: string) => `@${resolve(id.toLowerCase()) ?? 'unknown'}`,
    )
    .replace(/\s+/g, ' ')
    .trim();
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
}
