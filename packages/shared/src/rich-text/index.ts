import { LIMITS } from '../constants.js';

/**
 * Rich text is stored as ProseMirror/TipTap JSON. This module is the single gate for
 * rich text crossing a trust boundary:
 *
 *  - `sanitizeRichText` validates structure against an allowlist of node and mark
 *    types, strips unknown attributes, enforces size/depth limits and rejects unsafe
 *    URLs. Documents are rendered through TipTap on the client (never via
 *    `dangerouslySetInnerHTML`), and through `richTextToHtml` for emails, which escapes
 *    all text — so even a bypass of this function cannot inject markup.
 *  - `richTextToPlainText` feeds search indexing and notification previews.
 *  - `extractMentionedUserIds` drives mention notifications.
 */

export interface RichTextMark {
  type: string;
  attrs?: Record<string, unknown>;
}

export interface RichTextNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: RichTextNode[];
  marks?: RichTextMark[];
  text?: string;
}

export interface RichTextDoc extends RichTextNode {
  type: 'doc';
  content: RichTextNode[];
}

type AttrValidator = (value: unknown) => unknown; // returns sanitized value or undefined to drop

const intIn =
  (min: number, max: number): AttrValidator =>
  (v) =>
    typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : undefined;
const bool: AttrValidator = (v) => (typeof v === 'boolean' ? v : undefined);
const shortString =
  (max: number): AttrValidator =>
  (v) =>
    typeof v === 'string' && v.length <= max ? v : undefined;
const nullableShortString =
  (max: number): AttrValidator =>
  (v) =>
    v === null ? null : shortString(max)(v);
const uuidAttr: AttrValidator = (v) =>
  typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)
    ? v.toLowerCase()
    : undefined;
const colWidths: AttrValidator = (v) =>
  v === null
    ? null
    : Array.isArray(v) &&
        v.length <= 64 &&
        v.every((n) => typeof n === 'number' && n >= 0 && n < 10_000)
      ? v
      : undefined;
const languageAttr: AttrValidator = (v) =>
  v === null ? null : typeof v === 'string' && /^[a-z0-9+#._-]{1,32}$/i.test(v) ? v : undefined;
const hrefAttr: AttrValidator = (v) => (typeof v === 'string' && isSafeUrl(v) ? v : undefined);
const imageSrcAttr: AttrValidator = (v) =>
  typeof v === 'string' && isAttachmentUrl(v) ? v : undefined;

interface NodeSpec {
  attrs?: Record<string, AttrValidator>;
  /** Attributes that must survive sanitization or the node is rejected. */
  required?: string[];
  leaf?: boolean;
  /** Only valid as a child of these node types. */
  parents?: string[];
}

const NODE_SPECS: Readonly<Record<string, NodeSpec>> = {
  doc: {},
  paragraph: { attrs: { textAlign: shortString(10) } },
  text: { leaf: true },
  heading: { attrs: { level: intIn(1, 4), textAlign: shortString(10) }, required: ['level'] },
  bulletList: {},
  orderedList: { attrs: { start: intIn(0, 100_000), type: nullableShortString(4) } },
  listItem: { parents: ['bulletList', 'orderedList'] },
  taskList: {},
  taskItem: { attrs: { checked: bool }, parents: ['taskList'] },
  codeBlock: { attrs: { language: languageAttr } },
  blockquote: {},
  horizontalRule: { leaf: true },
  hardBreak: { leaf: true },
  table: {},
  tableRow: { parents: ['table'] },
  tableHeader: {
    attrs: { colspan: intIn(1, 64), rowspan: intIn(1, 64), colwidth: colWidths },
    parents: ['tableRow'],
  },
  tableCell: {
    attrs: { colspan: intIn(1, 64), rowspan: intIn(1, 64), colwidth: colWidths },
    parents: ['tableRow'],
  },
  mention: {
    leaf: true,
    attrs: {
      id: uuidAttr,
      label: shortString(LIMITS.nameMax),
      mentionSuggestionChar: shortString(1),
    },
    required: ['id'],
  },
  image: {
    leaf: true,
    attrs: { src: imageSrcAttr, alt: nullableShortString(500), title: nullableShortString(500) },
    required: ['src'],
  },
};

const MARK_SPECS: Readonly<Record<string, Record<string, AttrValidator>>> = {
  bold: {},
  italic: {},
  strike: {},
  underline: {},
  code: {},
  link: {
    href: hrefAttr,
    // target/rel are normalized on render; accept and drop anything else.
    target: (v) => (v === '_blank' || v === null ? v : undefined),
  },
};

/** Allowed URL schemes for links. Relative app paths are allowed; protocol-relative are not. */
export function isSafeUrl(raw: string): boolean {
  if (raw.length === 0 || raw.length > 2048) return false;
  const value = raw.trim();
  // Reject control characters and whitespace tricks such as "java\nscript:".
  // eslint-disable-next-line no-control-regex -- rejecting control characters is the point
  if (/[\u0000-\u001f\u007f\s]/.test(value)) return false;
  if (value.startsWith('/')) return !value.startsWith('//') && !value.startsWith('/\\');
  if (value.startsWith('#')) return true;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  return url.protocol === 'https:' || url.protocol === 'http:' || url.protocol === 'mailto:';
}

/** Images may only reference NEXUS attachments, preventing tracking pixels and mixed content. */
export function isAttachmentUrl(value: string): boolean {
  return /^\/api\/v1\/attachments\/[0-9a-f-]{36}\/content$/i.test(value);
}

export interface RichTextIssue {
  path: (string | number)[];
  message: string;
}

export type SanitizeResult =
  { ok: true; doc: RichTextDoc; textLength: number } | { ok: false; issues: RichTextIssue[] };

export interface SanitizeOptions {
  maxBytes?: number;
  maxDepth?: number;
  maxNodes?: number;
  maxTextLength?: number;
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return false;
  const proto = Object.getPrototypeOf(v) as unknown;
  return proto === Object.prototype || proto === null;
}

/**
 * Validates and sanitizes untrusted rich-text JSON. Never mutates the input; returns
 * a fresh object built only from allowlisted keys (so `__proto__`/`constructor`
 * payloads cannot pollute prototypes).
 */
export function sanitizeRichText(input: unknown, opts: SanitizeOptions = {}): SanitizeResult {
  const maxBytes = opts.maxBytes ?? LIMITS.richTextMaxBytes;
  const maxDepth = opts.maxDepth ?? LIMITS.richTextMaxDepth;
  const maxNodes = opts.maxNodes ?? 50_000;
  const maxTextLength = opts.maxTextLength ?? LIMITS.descriptionTextMax;
  const issues: RichTextIssue[] = [];

  let size: number;
  try {
    size = new TextEncoder().encode(JSON.stringify(input) ?? '').length;
  } catch {
    return { ok: false, issues: [{ path: [], message: 'Rich text is not serializable' }] };
  }
  if (size > maxBytes) {
    return { ok: false, issues: [{ path: [], message: `Rich text exceeds ${maxBytes} bytes` }] };
  }

  let nodeCount = 0;
  let textLength = 0;

  const visit = (
    raw: unknown,
    path: (string | number)[],
    depth: number,
    parentType: string | null,
  ): RichTextNode | null => {
    if (issues.length > 20) return null;
    if (depth > maxDepth) {
      issues.push({ path, message: `Nesting deeper than ${maxDepth} levels` });
      return null;
    }
    if (!isPlainObject(raw)) {
      issues.push({ path, message: 'Node must be an object' });
      return null;
    }
    nodeCount++;
    if (nodeCount > maxNodes) {
      issues.push({ path, message: `More than ${maxNodes} nodes` });
      return null;
    }
    const type = raw['type'];
    if (typeof type !== 'string' || !Object.hasOwn(NODE_SPECS, type)) {
      issues.push({
        path: [...path, 'type'],
        message: `Unsupported node type ${JSON.stringify(type)}`,
      });
      return null;
    }
    const spec = NODE_SPECS[type] as NodeSpec;
    if (type === 'doc' && depth !== 0) {
      issues.push({ path, message: 'Nested doc node' });
      return null;
    }
    if (spec.parents && (parentType === null || !spec.parents.includes(parentType))) {
      issues.push({ path, message: `${type} cannot appear inside ${parentType ?? 'root'}` });
      return null;
    }
    const node: RichTextNode = { type };

    // Attributes
    if (raw['attrs'] !== undefined && raw['attrs'] !== null) {
      if (!isPlainObject(raw['attrs'])) {
        issues.push({ path: [...path, 'attrs'], message: 'attrs must be an object' });
        return null;
      }
      const attrs: Record<string, unknown> = {};
      for (const [key, validator] of Object.entries(spec.attrs ?? {})) {
        if (!Object.hasOwn(raw['attrs'], key)) continue;
        const value = validator(raw['attrs'][key]);
        if (value !== undefined) attrs[key] = value;
      }
      if (Object.keys(attrs).length > 0) node.attrs = attrs;
    }
    for (const req of spec.required ?? []) {
      if (node.attrs?.[req] === undefined) {
        issues.push({ path: [...path, 'attrs', req], message: `${type} requires a valid ${req}` });
        return null;
      }
    }

    if (type === 'text') {
      const text = raw['text'];
      if (typeof text !== 'string' || text.length === 0) {
        issues.push({ path: [...path, 'text'], message: 'Text nodes need non-empty text' });
        return null;
      }
      textLength += text.length;
      node.text = text;
      if (raw['marks'] !== undefined) {
        if (!Array.isArray(raw['marks']) || raw['marks'].length > 10) {
          issues.push({
            path: [...path, 'marks'],
            message: 'marks must be an array of at most 10',
          });
          return null;
        }
        const marks: RichTextMark[] = [];
        const seen = new Set<string>();
        raw['marks'].forEach((m: unknown, i: number) => {
          if (
            !isPlainObject(m) ||
            typeof m['type'] !== 'string' ||
            !Object.hasOwn(MARK_SPECS, m['type'])
          ) {
            issues.push({ path: [...path, 'marks', i], message: 'Unsupported mark' });
            return;
          }
          if (seen.has(m['type'])) return;
          seen.add(m['type']);
          const mark: RichTextMark = { type: m['type'] };
          const attrSpecs = MARK_SPECS[m['type']] as Record<string, AttrValidator>;
          if (isPlainObject(m['attrs'])) {
            const attrs: Record<string, unknown> = {};
            for (const [key, validator] of Object.entries(attrSpecs)) {
              if (!Object.hasOwn(m['attrs'], key)) continue;
              const value = validator(m['attrs'][key]);
              if (value !== undefined) attrs[key] = value;
            }
            if (Object.keys(attrs).length > 0) mark.attrs = attrs;
          }
          if (mark.type === 'link' && typeof mark.attrs?.['href'] !== 'string') {
            // Unsafe or missing href: drop the link mark but keep the text.
            return;
          }
          marks.push(mark);
        });
        if (marks.length > 0) node.marks = marks;
      }
      return node;
    }

    if (raw['content'] !== undefined) {
      if (spec.leaf) {
        issues.push({ path: [...path, 'content'], message: `${type} cannot have content` });
        return null;
      }
      if (!Array.isArray(raw['content'])) {
        issues.push({ path: [...path, 'content'], message: 'content must be an array' });
        return null;
      }
      const children: RichTextNode[] = [];
      raw['content'].forEach((child: unknown, i: number) => {
        const c = visit(child, [...path, 'content', i], depth + 1, type);
        if (c) children.push(c);
      });
      if (children.length > 0) node.content = children;
    }
    return node;
  };

  const root = visit(input, [], 0, null);
  if (issues.length > 0 || !root)
    return {
      ok: false,
      issues: issues.length ? issues : [{ path: [], message: 'Invalid document' }],
    };
  if (root.type !== 'doc')
    return { ok: false, issues: [{ path: ['type'], message: 'Root node must be doc' }] };
  if (textLength > maxTextLength) {
    return {
      ok: false,
      issues: [{ path: [], message: `Text exceeds ${maxTextLength} characters` }],
    };
  }
  return { ok: true, doc: { ...root, type: 'doc', content: root.content ?? [] }, textLength };
}

export const EMPTY_DOC: RichTextDoc = { type: 'doc', content: [] };

/** Converts plain text (newline separated) into a rich-text document. */
export function plainTextToRichText(text: string): RichTextDoc {
  const paragraphs = text.replace(/\r\n?/g, '\n').split(/\n{2,}/);
  return {
    type: 'doc',
    content: paragraphs
      .filter((p) => p.length > 0)
      .map((p) => {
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

const BLOCK_TYPES = new Set([
  'paragraph',
  'heading',
  'listItem',
  'taskItem',
  'codeBlock',
  'blockquote',
  'tableRow',
  'horizontalRule',
]);

/** Extracts readable text (block-separated by newlines) for search and previews. */
export function richTextToPlainText(
  doc: RichTextNode | null | undefined,
  maxLength = Infinity,
): string {
  if (!doc) return '';
  const out: string[] = [];
  let length = 0;
  const walk = (node: RichTextNode): void => {
    if (length >= maxLength) return;
    if (node.type === 'text' && node.text) {
      out.push(node.text);
      length += node.text.length;
      return;
    }
    if (node.type === 'mention') {
      const label = typeof node.attrs?.['label'] === 'string' ? node.attrs['label'] : 'someone';
      out.push(`@${label}`);
      return;
    }
    if (node.type === 'hardBreak') {
      out.push('\n');
      return;
    }
    if (node.type === 'tableCell' || node.type === 'tableHeader') out.push(' ');
    node.content?.forEach(walk);
    if (BLOCK_TYPES.has(node.type)) out.push('\n');
  };
  walk(doc);
  const text = out
    .join('')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return text.length > maxLength ? text.slice(0, maxLength) : text;
}

/** User IDs referenced by mention nodes, de-duplicated, in document order. */
export function extractMentionedUserIds(doc: RichTextNode | null | undefined): string[] {
  const ids: string[] = [];
  const seen = new Set<string>();
  const walk = (node: RichTextNode): void => {
    if (node.type === 'mention') {
      const id = node.attrs?.['id'];
      if (typeof id === 'string' && !seen.has(id)) {
        seen.add(id);
        ids.push(id);
      }
    }
    node.content?.forEach(walk);
  };
  if (doc) walk(doc);
  return ids;
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Renders sanitized rich text to escaped HTML (emails and exports only). */
export function richTextToHtml(doc: RichTextNode | null | undefined, appBaseUrl = ''): string {
  if (!doc) return '';
  const renderMarks = (text: string, marks: RichTextMark[] | undefined): string => {
    let html = escapeHtml(text);
    for (const mark of marks ?? []) {
      switch (mark.type) {
        case 'bold':
          html = `<strong>${html}</strong>`;
          break;
        case 'italic':
          html = `<em>${html}</em>`;
          break;
        case 'strike':
          html = `<s>${html}</s>`;
          break;
        case 'underline':
          html = `<u>${html}</u>`;
          break;
        case 'code':
          html = `<code>${html}</code>`;
          break;
        case 'link': {
          const href = typeof mark.attrs?.['href'] === 'string' ? mark.attrs['href'] : null;
          if (href && isSafeUrl(href)) {
            const abs = href.startsWith('/') ? appBaseUrl + href : href;
            html = `<a href="${escapeHtml(abs)}" rel="noopener noreferrer nofollow">${html}</a>`;
          }
          break;
        }
      }
    }
    return html;
  };
  const render = (node: RichTextNode): string => {
    const inner = (node.content ?? []).map(render).join('');
    switch (node.type) {
      case 'doc':
        return inner;
      case 'text':
        return renderMarks(node.text ?? '', node.marks);
      case 'paragraph':
        return `<p>${inner}</p>`;
      case 'heading': {
        const level =
          typeof node.attrs?.['level'] === 'number'
            ? Math.min(Math.max(node.attrs['level'], 1), 4)
            : 2;
        return `<h${level}>${inner}</h${level}>`;
      }
      case 'bulletList':
        return `<ul>${inner}</ul>`;
      case 'orderedList':
        return `<ol>${inner}</ol>`;
      case 'listItem':
        return `<li>${inner}</li>`;
      case 'taskList':
        return `<ul>${inner}</ul>`;
      case 'taskItem':
        return `<li>${node.attrs?.['checked'] === true ? '&#9745;' : '&#9744;'} ${inner}</li>`;
      case 'codeBlock':
        return `<pre><code>${inner}</code></pre>`;
      case 'blockquote':
        return `<blockquote>${inner}</blockquote>`;
      case 'horizontalRule':
        return '<hr>';
      case 'hardBreak':
        return '<br>';
      case 'table':
        return `<table>${inner}</table>`;
      case 'tableRow':
        return `<tr>${inner}</tr>`;
      case 'tableHeader':
        return `<th>${inner}</th>`;
      case 'tableCell':
        return `<td>${inner}</td>`;
      case 'mention':
        return `<strong>@${escapeHtml(String(node.attrs?.['label'] ?? 'someone'))}</strong>`;
      case 'image':
        return `<em>[image]</em>`;
      default:
        return inner;
    }
  };
  return render(doc);
}
