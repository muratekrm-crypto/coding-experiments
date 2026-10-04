import { z } from 'zod';
import { LIMITS } from '../domain/constants';
import { UUID_RE } from './identifiers';

/**
 * Rich text is stored as ProseMirror/Tiptap JSON — never as HTML. The server validates and
 * re-serializes every document through `sanitizeRichText`, which:
 *   - accepts only allow-listed node and mark types,
 *   - copies only allow-listed, type-checked attributes (unknown keys are dropped, which also
 *     neutralizes prototype-pollution payloads such as "__proto__"),
 *   - permits only http(s)/mailto/relative URLs in links and images,
 *   - bounds nesting depth, node count and text length.
 * The client renders the JSON through Tiptap/React; no stored markup is ever injected as HTML.
 */

export interface RichTextMark {
  type: string;
  attrs?: Record<string, unknown>;
}

export interface RichTextNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: RichTextNode[];
  text?: string;
  marks?: RichTextMark[];
}

export interface RichTextDoc extends RichTextNode {
  type: 'doc';
  content: RichTextNode[];
}

const MAX_NODES = 50_000;
const MAX_TEXT_NODE = 100_000;

type AttrSanitizer = (value: unknown) => unknown;

const intIn =
  (min: number, max: number, fallback?: number): AttrSanitizer =>
  (v) =>
    typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : fallback;
const bool: AttrSanitizer = (v) => (typeof v === 'boolean' ? v : false);
const shortString =
  (max: number, re?: RegExp): AttrSanitizer =>
  (v) =>
    typeof v === 'string' && v.length <= max && (!re || re.test(v)) ? v : undefined;
const nullableString =
  (max: number): AttrSanitizer =>
  (v) =>
    typeof v === 'string' && v.length <= max ? v : null;

export function safeUrl(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > LIMITS.urlMax) return undefined;
  // Protocol-relative URLs ("//evil.com") are treated as external and must be absolute instead.
  if (trimmed.startsWith('//')) return undefined;
  if (trimmed.startsWith('/') || trimmed.startsWith('#')) {
    // eslint-disable-next-line no-control-regex -- rejecting control characters is the point
    return /[\u0000-\u001f\\]/.test(trimmed) ? undefined : trimmed;
  }
  try {
    const url = new URL(trimmed);
    if (url.protocol === 'http:' || url.protocol === 'https:' || url.protocol === 'mailto:') {
      return url.toString();
    }
  } catch {
    return undefined;
  }
  return undefined;
}

const colwidth: AttrSanitizer = (v) =>
  Array.isArray(v) && v.length <= 64 && v.every((n) => typeof n === 'number' && n > 0 && n < 5000)
    ? v
    : null;

const NODE_ATTRS: Record<string, Record<string, AttrSanitizer> | null> = {
  doc: null,
  paragraph: { textAlign: shortString(10, /^(left|center|right|justify)$/) },
  text: null,
  heading: { level: intIn(1, 6, 1), textAlign: shortString(10, /^(left|center|right|justify)$/) },
  bulletList: null,
  orderedList: { start: intIn(0, 1_000_000, 1) },
  listItem: null,
  taskList: null,
  taskItem: { checked: bool },
  codeBlock: {
    language: (v) => (typeof v === 'string' && /^[a-zA-Z0-9+#._-]{0,32}$/.test(v) ? v : null),
  },
  blockquote: null,
  horizontalRule: null,
  hardBreak: null,
  table: null,
  tableRow: null,
  tableHeader: { colspan: intIn(1, 64, 1), rowspan: intIn(1, 64, 1), colwidth },
  tableCell: { colspan: intIn(1, 64, 1), rowspan: intIn(1, 64, 1), colwidth },
  mention: {
    id: (v) => (typeof v === 'string' && UUID_RE.test(v) ? v : undefined),
    label: nullableString(LIMITS.nameMax),
    kind: (v) => (v === 'issue' || v === 'document' || v === 'user' ? v : 'user'),
  },
  image: { src: safeUrl, alt: nullableString(500), title: nullableString(500) },
  details: null,
  detailsSummary: null,
  detailsContent: null,
};

const MARK_ATTRS: Record<string, Record<string, AttrSanitizer> | null> = {
  bold: null,
  italic: null,
  strike: null,
  underline: null,
  code: null,
  subscript: null,
  superscript: null,
  highlight: { color: shortString(32, /^(#[0-9a-fA-F]{3,8}|[a-z]+)$/) },
  link: { href: safeUrl },
};

/** Allow-listed node / mark type names (editor schemas must use exactly these names). */
export const RICH_TEXT_NODE_TYPES: readonly string[] = Object.freeze(Object.keys(NODE_ATTRS));
export const RICH_TEXT_MARK_TYPES: readonly string[] = Object.freeze(Object.keys(MARK_ATTRS));

/** Nodes whose required attributes make them meaningless when the attribute is invalid. */
const REQUIRED_ATTRS: Record<string, string> = { mention: 'id', image: 'src' };

export class RichTextError extends Error {
  constructor(
    message: string,
    readonly path: string,
  ) {
    super(message);
    this.name = 'RichTextError';
  }
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function sanitizeAttrs(
  raw: unknown,
  spec: Record<string, AttrSanitizer> | null,
): Record<string, unknown> | undefined {
  if (!spec) return undefined;
  const out: Record<string, unknown> = {};
  const source = isPlainObject(raw) ? raw : {};
  for (const key of Object.keys(spec)) {
    const value = spec[key]!(
      Object.prototype.hasOwnProperty.call(source, key) ? source[key] : undefined,
    );
    if (value !== undefined) out[key] = value;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/**
 * Validate and canonicalize untrusted rich text. Throws RichTextError on structural problems;
 * silently drops unsafe attribute values (e.g. a javascript: link loses its href and therefore
 * the link mark entirely).
 */
export function sanitizeRichText(input: unknown): RichTextDoc {
  let count = 0;

  const visit = (node: unknown, depth: number, path: string): RichTextNode | null => {
    if (++count > MAX_NODES) throw new RichTextError('Document has too many nodes', path);
    if (depth > LIMITS.richTextDepthMax)
      throw new RichTextError('Document is nested too deeply', path);
    if (!isPlainObject(node)) throw new RichTextError('Node must be an object', path);
    const type = node.type;
    if (typeof type !== 'string' || !Object.prototype.hasOwnProperty.call(NODE_ATTRS, type)) {
      throw new RichTextError(`Unsupported node type`, path);
    }
    if (depth === 0 && type !== 'doc') throw new RichTextError('Root must be a doc node', path);
    if (depth > 0 && type === 'doc') throw new RichTextError('Nested doc node', path);

    if (type === 'text') {
      const text = node.text;
      if (typeof text !== 'string' || text.length === 0) return null; // ProseMirror forbids empty text nodes
      if (text.length > MAX_TEXT_NODE) throw new RichTextError('Text node too long', path);
      const out: RichTextNode = { type: 'text', text };
      if (Array.isArray(node.marks)) {
        const marks: RichTextMark[] = [];
        const seen = new Set<string>();
        for (const m of node.marks.slice(0, 16)) {
          if (!isPlainObject(m) || typeof m.type !== 'string') continue;
          if (!Object.prototype.hasOwnProperty.call(MARK_ATTRS, m.type) || seen.has(m.type))
            continue;
          const attrs = sanitizeAttrs(m.attrs, MARK_ATTRS[m.type]!);
          if (m.type === 'link' && !attrs?.href) continue;
          seen.add(m.type);
          marks.push(attrs ? { type: m.type, attrs } : { type: m.type });
        }
        if (marks.length > 0) out.marks = marks;
      }
      return out;
    }

    const attrs = sanitizeAttrs(node.attrs, NODE_ATTRS[type]!);
    const required = REQUIRED_ATTRS[type];
    if (required && attrs?.[required] === undefined) return null;

    const out: RichTextNode = { type };
    if (attrs) out.attrs = attrs;
    if (node.content !== undefined) {
      if (!Array.isArray(node.content)) throw new RichTextError('content must be an array', path);
      const children: RichTextNode[] = [];
      node.content.forEach((child, i) => {
        const c = visit(child, depth + 1, `${path}.content[${i}]`);
        if (c) children.push(c);
      });
      if (children.length > 0) out.content = children;
    }
    return out;
  };

  const result = visit(input, 0, 'doc');
  if (!result) throw new RichTextError('Empty document', 'doc');
  return { ...result, type: 'doc', content: result.content ?? [] };
}

const BLOCK_TYPES = new Set([
  'paragraph',
  'heading',
  'listItem',
  'taskItem',
  'codeBlock',
  'blockquote',
  'tableRow',
  'detailsSummary',
]);

/** Plain text projection used for search indexing, previews, notifications and emails. */
export function extractPlainText(
  doc: RichTextNode | null | undefined,
  maxLength = 1_000_000,
): string {
  if (!doc) return '';
  const parts: string[] = [];
  let length = 0;
  const walk = (node: RichTextNode) => {
    if (length >= maxLength) return;
    if (node.type === 'text' && node.text) {
      parts.push(node.text);
      length += node.text.length;
    } else if (node.type === 'mention') {
      const label = typeof node.attrs?.label === 'string' ? node.attrs.label : '';
      parts.push(`@${label}`);
    } else if (node.type === 'hardBreak') {
      parts.push('\n');
    } else if (node.type === 'tableCell' || node.type === 'tableHeader') {
      parts.push(' ');
    }
    node.content?.forEach(walk);
    if (BLOCK_TYPES.has(node.type)) parts.push('\n');
  };
  walk(doc);
  return parts
    .join('')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, maxLength);
}

/** User ids mentioned in a document (deduplicated, in order of appearance). */
export function extractMentionedUserIds(doc: RichTextNode | null | undefined): string[] {
  const ids: string[] = [];
  const walk = (node: RichTextNode) => {
    if (node.type === 'mention' && (node.attrs?.kind ?? 'user') === 'user') {
      const id = node.attrs?.id;
      if (typeof id === 'string' && !ids.includes(id)) ids.push(id);
    }
    node.content?.forEach(walk);
  };
  if (doc) walk(doc);
  return ids;
}

export function emptyDoc(): RichTextDoc {
  return { type: 'doc', content: [{ type: 'paragraph' }] };
}

/** Convert plain text (e.g. from an API client or email) into a rich text document. */
export function textToDoc(text: string): RichTextDoc {
  const paragraphs = text.replace(/\r\n?/g, '\n').split(/\n{2,}/);
  return {
    type: 'doc',
    content: paragraphs.map((p) => {
      const lines = p.split('\n');
      const content: RichTextNode[] = [];
      lines.forEach((line, i) => {
        if (i > 0) content.push({ type: 'hardBreak' });
        if (line.length > 0) content.push({ type: 'text', text: line });
      });
      return content.length > 0 ? { type: 'paragraph', content } : { type: 'paragraph' };
    }),
  };
}

/**
 * zod schema for rich text fields at the network boundary: enforces the JSON byte budget,
 * then canonicalizes through `sanitizeRichText`.
 */
export const richTextSchema = z.unknown().transform((value, ctx): RichTextDoc => {
  let size = 0;
  try {
    size = new TextEncoder().encode(JSON.stringify(value)).length;
  } catch {
    ctx.addIssue({ code: 'custom', message: 'Rich text is not serializable' });
    return z.NEVER;
  }
  if (size > LIMITS.richTextJsonBytesMax) {
    ctx.addIssue({ code: 'custom', message: 'Rich text document is too large' });
    return z.NEVER;
  }
  try {
    return sanitizeRichText(value);
  } catch (err) {
    ctx.addIssue({
      code: 'custom',
      message: err instanceof RichTextError ? `${err.message} at ${err.path}` : 'Invalid rich text',
    });
    return z.NEVER;
  }
});
