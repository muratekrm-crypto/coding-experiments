import { existsSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  RichTextError,
  extractMentionedUserIds,
  extractPlainText,
  richTextSchema,
  sanitizeRichText,
  textToDoc,
  type RichTextNode,
} from '../src/utils/richtext';
import { RESERVED_SLUGS, isValidSlug, slugify } from '../src/utils/slug';

const UUID = '0190f0f0-0000-7000-8000-000000000001';
const doc = (...content: RichTextNode[]) => ({ type: 'doc', content });
const one = (node: RichTextNode): RichTextNode => sanitizeRichText(doc(node)).content[0]!;
const attrsOf = (node: RichTextNode) => one(node).attrs;

describe('rich text attribute sanitizers (exact boundaries)', () => {
  it('heading level and alignment', () => {
    expect(attrsOf({ type: 'heading', attrs: { level: 6 } })).toEqual({ level: 6 });
    for (const bad of [0, 7, 1.5, '2', null])
      expect(attrsOf({ type: 'heading', attrs: { level: bad } })).toEqual({ level: 1 });
    expect(attrsOf({ type: 'paragraph', attrs: { textAlign: 'center' } })).toEqual({
      textAlign: 'center',
    });
    for (const bad of ['xcenter', 'centerx', 'middle', 'center '.repeat(3)])
      expect(attrsOf({ type: 'paragraph', attrs: { textAlign: bad } })).toBeUndefined();
  });

  it('ordered list start, task checkbox, code language', () => {
    expect(attrsOf({ type: 'orderedList', attrs: { start: 0 } })).toEqual({ start: 0 });
    expect(attrsOf({ type: 'orderedList', attrs: { start: 1_000_000 } })).toEqual({
      start: 1_000_000,
    });
    expect(attrsOf({ type: 'orderedList', attrs: { start: 1_000_001 } })).toEqual({ start: 1 });
    expect(attrsOf({ type: 'orderedList', attrs: { start: -1 } })).toEqual({ start: 1 });
    expect(attrsOf({ type: 'taskItem', attrs: { checked: true } })).toEqual({ checked: true });
    expect(attrsOf({ type: 'taskItem', attrs: { checked: 'true' } })).toEqual({ checked: false });
    expect(attrsOf({ type: 'taskItem' })).toEqual({ checked: false });
    expect(attrsOf({ type: 'codeBlock', attrs: { language: 'c++' } })).toEqual({ language: 'c++' });
    expect(attrsOf({ type: 'codeBlock', attrs: { language: 'a'.repeat(32) } })).toEqual({
      language: 'a'.repeat(32),
    });
    for (const bad of ['a'.repeat(33), '<script>', 'x y', 5])
      expect(attrsOf({ type: 'codeBlock', attrs: { language: bad } })).toEqual({ language: null });
  });

  it('table cell spans and column widths', () => {
    const cell = (attrs: Record<string, unknown>) => attrsOf({ type: 'tableCell', attrs });
    expect(cell({ colspan: 2, rowspan: 64, colwidth: [100, 200] })).toEqual({
      colspan: 2,
      rowspan: 64,
      colwidth: [100, 200],
    });
    expect(cell({ colspan: 0, rowspan: 65 })).toEqual({ colspan: 1, rowspan: 1, colwidth: null });
    for (const bad of [[0], [-5], [5000], ['100'], 'x', Array.from({ length: 65 }, () => 10)])
      expect(cell({ colwidth: bad })?.colwidth).toBeNull();
    expect(cell({ colwidth: Array.from({ length: 64 }, () => 10) })?.colwidth).toHaveLength(64);
    expect(attrsOf({ type: 'tableHeader', attrs: { colspan: 3 } })).toEqual({
      colspan: 3,
      rowspan: 1,
      colwidth: null,
    });
  });

  it('image alt/title length, mention label/kind, highlight color', () => {
    const img = (attrs: Record<string, unknown>) =>
      attrsOf({ type: 'image', attrs: { src: 'https://cdn.example/a.png', ...attrs } });
    expect(img({ alt: 'a'.repeat(500), title: 't' })).toEqual({
      src: 'https://cdn.example/a.png',
      alt: 'a'.repeat(500),
      title: 't',
    });
    expect(img({ alt: 'a'.repeat(501), title: 7 })).toEqual({
      src: 'https://cdn.example/a.png',
      alt: null,
      title: null,
    });
    const mention = (attrs: Record<string, unknown>) =>
      sanitizeRichText(doc({ type: 'paragraph', content: [{ type: 'mention', attrs }] }))
        .content[0]!.content?.[0];
    expect(mention({ id: UUID, label: 'x'.repeat(121), kind: 'document' })?.attrs).toEqual({
      id: UUID,
      label: null,
      kind: 'document',
    });
    expect(mention({ id: UUID, kind: 'issue' })?.attrs).toEqual({
      id: UUID,
      label: null,
      kind: 'issue',
    });
    expect(mention({ id: 42 })).toBeUndefined();
    const mark = (color: unknown) =>
      sanitizeRichText(
        doc({
          type: 'paragraph',
          content: [{ type: 'text', text: 'x', marks: [{ type: 'highlight', attrs: { color } }] }],
        }),
      ).content[0]!.content![0]!.marks;
    expect(mark('#ffcc00')).toEqual([{ type: 'highlight', attrs: { color: '#ffcc00' } }]);
    expect(mark('yellow')).toEqual([{ type: 'highlight', attrs: { color: 'yellow' } }]);
    for (const bad of ['url(x)', 'red;x', '#ff', 'Red', 'x'.repeat(33)])
      expect(mark(bad)).toEqual([{ type: 'highlight' }]);
  });
});

describe('rich text structural limits (exact boundaries)', () => {
  it('text nodes up to 100 000 characters are accepted, longer ones rejected', () => {
    expect(() =>
      sanitizeRichText(
        doc({ type: 'paragraph', content: [{ type: 'text', text: 'x'.repeat(100_000) }] }),
      ),
    ).not.toThrow();
    expect(() =>
      sanitizeRichText(
        doc({ type: 'paragraph', content: [{ type: 'text', text: 'x'.repeat(100_001) }] }),
      ),
    ).toThrow(/Text node too long/);
  });

  it('nesting is allowed up to the depth limit (24)', () => {
    const nest = (levels: number): RichTextNode => {
      let node: RichTextNode = { type: 'paragraph' };
      for (let i = 1; i < levels; i++) node = { type: 'blockquote', content: [node] };
      return node;
    };
    // doc is depth 0; the innermost node of nest(n) sits at depth n.
    expect(() => sanitizeRichText(doc(nest(24)))).not.toThrow();
    expect(() => sanitizeRichText(doc(nest(25)))).toThrow(/too deeply/);
  });

  it('node budget is exactly 50 000 (doc included)', () => {
    const paragraphs = (n: number) =>
      doc(...Array.from({ length: n }, () => ({ type: 'paragraph' })));
    expect(() => sanitizeRichText(paragraphs(49_999))).not.toThrow();
    expect(() => sanitizeRichText(paragraphs(50_000))).toThrow(/too many nodes/);
  });

  it('only the first 16 marks of a text node are considered', () => {
    const marks = [...Array.from({ length: 16 }, () => ({ type: 'evil' })), { type: 'bold' }];
    const out = sanitizeRichText(
      doc({ type: 'paragraph', content: [{ type: 'text', text: 'x', marks }] }),
    );
    expect(out.content[0]!.content![0]).toEqual({ type: 'text', text: 'x' });
  });

  it('rejects non-object nodes and marks with a typed, named error', () => {
    for (const bad of [null, 42, 'p', ['paragraph']]) {
      let err: unknown;
      try {
        sanitizeRichText(doc(bad as never));
      } catch (e) {
        err = e;
      }
      expect(err).toBeInstanceOf(RichTextError);
      expect((err as RichTextError).name).toBe('RichTextError');
      expect((err as RichTextError).path).toBe('doc.content[0]');
    }
    const out = sanitizeRichText(
      doc({
        type: 'paragraph',
        content: [
          {
            type: 'text',
            text: 'x',
            marks: [null, 'bold', { type: 5 }, { type: 'italic' }] as never,
          },
        ],
      }),
    );
    expect(out.content[0]!.content![0]!.marks).toEqual([{ type: 'italic' }]);
  });

  it('omits empty attrs and empty content instead of emitting {} / []', () => {
    const out = sanitizeRichText(
      doc({ type: 'blockquote', attrs: { x: 1 }, content: [{ type: 'text', text: '' }] }),
    );
    expect(out.content[0]).toEqual({ type: 'blockquote' });
    expect(Object.keys(out.content[0]!)).toEqual(['type']);
  });
});

describe('plain text projection details', () => {
  it('separates table cells, joins blocks with newlines and collapses blank runs', () => {
    const d = sanitizeRichText(
      doc(
        {
          type: 'table',
          content: [
            {
              type: 'tableRow',
              content: [
                {
                  type: 'tableHeader',
                  content: [{ type: 'paragraph', content: [{ type: 'text', text: 'A' }] }],
                },
                {
                  type: 'tableCell',
                  content: [{ type: 'paragraph', content: [{ type: 'text', text: 'B' }] }],
                },
              ],
            },
          ],
        },
        { type: 'paragraph' },
        { type: 'paragraph' },
        { type: 'paragraph' },
        { type: 'codeBlock', content: [{ type: 'text', text: 'code   ' }] },
        { type: 'paragraph', content: [{ type: 'mention', attrs: { id: UUID } }] },
      ),
    );
    expect(extractPlainText(d)).toBe('A\n B\n\ncode\n@');
  });

  it('stops collecting once maxLength is reached', () => {
    const d = doc(
      ...Array.from({ length: 5 }, (_, i) => ({
        type: 'paragraph',
        content: [{ type: 'text', text: `p${i}` }],
      })),
    );
    expect(extractPlainText(d, 4)).toBe('p0\np');
  });

  it('textToDoc handles CRLF, single newlines (hard breaks) and blank paragraphs', () => {
    expect(textToDoc('a\r\nb\r\n\r\nc')).toEqual({
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'a' },
            { type: 'hardBreak' },
            { type: 'text', text: 'b' },
          ],
        },
        { type: 'paragraph', content: [{ type: 'text', text: 'c' }] },
      ],
    });
    expect(textToDoc('')).toEqual({ type: 'doc', content: [{ type: 'paragraph' }] });
    expect(textToDoc('a\rb').content[0]!.content).toHaveLength(3);
    expect(extractMentionedUserIds(undefined)).toEqual([]);
    expect(extractMentionedUserIds({ type: 'mention' })).toEqual([]);
  });
});

describe('richTextSchema boundaries', () => {
  it('reports non-serializable values and exact size limit', () => {
    const r = richTextSchema.safeParse({ type: 'doc', content: [], big: 1n });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toBe('Rich text is not serializable');
    const base = JSON.stringify(
      doc({ type: 'paragraph', content: [{ type: 'text', text: '' }] }),
    ).length;
    const exact = doc({
      type: 'paragraph',
      content: [{ type: 'text', text: 'x'.repeat(512 * 1024 - base) }],
    });
    expect(new TextEncoder().encode(JSON.stringify(exact)).length).toBe(512 * 1024);
    // Within budget by bytes but over the 100 000 character text limit: the sanitizer decides.
    expect(richTextSchema.safeParse(exact).error?.issues[0]?.message).toMatch(/Text node too long/);
    const over = doc({
      type: 'paragraph',
      content: [{ type: 'text', text: 'x'.repeat(512 * 1024 - base + 1) }],
    });
    expect(richTextSchema.safeParse(over).error?.issues[0]?.message).toBe(
      'Rich text document is too large',
    );
  });
});

describe('slug hardening', () => {
  it('maps every Turkish/Nordic/Slavic special letter', () => {
    expect(slugify('ıİşŞğĞçÇöÖüÜ')).toBe('iissggccoouu');
    expect(slugify('ßæÆøØđĐłŁ')).toBe('ssaeaeooddll');
  });

  it('collapses separators and trims dashes after truncation', () => {
    expect(slugify('--a---b--')).toBe('a-b');
    expect(slugify('ab-cd', 3)).toBe('ab');
    expect(slugify('abc', 3)).toBe('abc');
    expect(slugify('a--', 3)).toBe('a');
  });

  it('length bounds and single-character edges', () => {
    expect(isValidSlug('ab')).toBe(true);
    expect(isValidSlug('a'.repeat(48))).toBe(true);
    expect(isValidSlug('a'.repeat(49))).toBe(false);
    expect(isValidSlug('a1')).toBe(true);
  });

  it('reserves every top-level web route so organizations can never be shadowed', () => {
    // Walk up to the workspace root (works from the package and from mutation-test sandboxes).
    let root = __dirname;
    while (!existsSync(join(root, 'pnpm-workspace.yaml')) && dirname(root) !== root)
      root = dirname(root);
    const appDir = join(root, 'apps/web/src/app');
    const routes = readdirSync(appDir).filter(
      (name) =>
        statSync(join(appDir, name)).isDirectory() &&
        !name.startsWith('[') &&
        !name.startsWith('('),
    );
    expect(routes.length).toBeGreaterThan(5);
    for (const route of routes) expect(RESERVED_SLUGS.has(route), route).toBe(true);
    for (const r of ['api', 'graphql', 'ws', 'health', '_next', 'admin', 'settings'])
      expect(RESERVED_SLUGS.has(r)).toBe(true);
    for (const r of RESERVED_SLUGS) expect(isValidSlug(r)).toBe(false);
  });
});
