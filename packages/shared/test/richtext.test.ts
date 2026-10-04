import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  RICH_TEXT_MARK_TYPES,
  RICH_TEXT_NODE_TYPES,
  RichTextError,
  emptyDoc,
  extractMentionedUserIds,
  extractPlainText,
  richTextSchema,
  safeUrl,
  sanitizeRichText,
  textToDoc,
  type RichTextNode,
} from '../src/utils/richtext';

const p = (...content: RichTextNode[]): RichTextNode => ({ type: 'paragraph', content });
const t = (text: string, marks?: RichTextNode['marks']): RichTextNode =>
  marks ? { type: 'text', text, marks } : { type: 'text', text };
const doc = (...content: RichTextNode[]) => ({ type: 'doc', content });
const UUID = '0190f0f0-0000-7000-8000-000000000001';

/** Every node/mark/attribute in a sanitized tree must be allow-listed and every URL safe. */
function assertCanonical(node: RichTextNode): void {
  expect(RICH_TEXT_NODE_TYPES).toContain(node.type);
  for (const m of node.marks ?? []) {
    expect(RICH_TEXT_MARK_TYPES).toContain(m.type);
    if (m.type === 'link') expect(safeUrl(m.attrs?.href)).toBe(m.attrs?.href);
  }
  if (node.type === 'image') expect(safeUrl(node.attrs?.src)).toBe(node.attrs?.src);
  if (node.type === 'text')
    expect(typeof node.text === 'string' && node.text.length > 0).toBe(true);
  for (const key of Object.keys(node.attrs ?? {}))
    expect(key).not.toMatch(/^(__proto__|constructor|prototype)$/);
  node.content?.forEach(assertCanonical);
}

describe('safeUrl', () => {
  it.each([
    ['https://example.com/a?b=c#d', 'https://example.com/a?b=c#d'],
    ['http://example.com', 'http://example.com/'],
    ['mailto:a@example.com', 'mailto:a@example.com'],
    ['/acme/issue/ENG-1', '/acme/issue/ENG-1'],
    ['#heading', '#heading'],
    ['  https://example.com  ', 'https://example.com/'],
  ])('allows %s', (input, expected) => expect(safeUrl(input)).toBe(expected));

  it.each([
    'javascript:alert(1)',
    'JaVaScRiPt:alert(1)',
    ' javascript:alert(1)',
    'java\tscript:alert(1)',
    'data:text/html;base64,PHNjcmlwdD4=',
    'vbscript:msgbox',
    'file:///etc/passwd',
    '//evil.example/x',
    '/\\evil.example',
    '/ok\n/evil',
    '',
    'https://' + 'a'.repeat(3000) + '.com',
    42,
    null,
  ])('rejects %s', (input) => expect(safeUrl(input)).toBeUndefined());
});

describe('sanitizeRichText', () => {
  it('keeps allow-listed structure and drops unknown attributes', () => {
    const out = sanitizeRichText(
      doc(
        { type: 'heading', attrs: { level: 2, onclick: 'x', class: 'y' }, content: [t('Hi')] },
        p(t('bold', [{ type: 'bold', attrs: { style: 'x' } }])),
      ),
    );
    expect(out).toEqual(
      doc(
        { type: 'heading', attrs: { level: 2 }, content: [t('Hi')] },
        p(t('bold', [{ type: 'bold' }])),
      ),
    );
  });

  it('removes link marks with unsafe hrefs but keeps the text', () => {
    const out = sanitizeRichText(
      doc(
        p(t('x', [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }, { type: 'italic' }])),
      ),
    );
    expect(out.content[0]!.content![0]).toEqual(t('x', [{ type: 'italic' }]));
  });

  it('drops images with unsafe sources and mentions without a valid id', () => {
    const out = sanitizeRichText(
      doc(
        { type: 'image', attrs: { src: 'javascript:alert(1)' } },
        p({ type: 'mention', attrs: { id: 'not-a-uuid', label: 'x' } }, t('ok')),
        p({ type: 'mention', attrs: { id: UUID, label: 'Ada', kind: 'evil' } }),
      ),
    );
    expect(out.content).toEqual([
      p(t('ok')),
      p({ type: 'mention', attrs: { id: UUID, label: 'Ada', kind: 'user' } }),
    ]);
  });

  it('rejects unsupported node types, non-doc roots and nested docs', () => {
    expect(() => sanitizeRichText(doc({ type: 'script', content: [t('x')] }))).toThrow(
      RichTextError,
    );
    expect(() => sanitizeRichText(p(t('x')))).toThrow(/Root must be a doc/);
    expect(() => sanitizeRichText(doc(doc(p())))).toThrow(/Nested doc/);
    expect(() => sanitizeRichText('<b>html</b>')).toThrow(RichTextError);
    expect(() => sanitizeRichText(doc({ type: 'paragraph', content: 'x' } as never))).toThrow(
      /content must be an array/,
    );
  });

  it('bounds nesting depth and node count', () => {
    let deep: RichTextNode = p(t('x'));
    for (let i = 0; i < 40; i++) deep = { type: 'blockquote', content: [deep] };
    expect(() => sanitizeRichText(doc(deep))).toThrow(/too deeply/);
    const many = doc(...Array.from({ length: 30_000 }, () => p(t('x'))));
    expect(() => sanitizeRichText(many)).toThrow(/too many nodes/);
  });

  it('neutralizes prototype pollution payloads', () => {
    const payload = JSON.parse(
      '{"type":"doc","content":[{"type":"paragraph","attrs":{"__proto__":{"polluted":true},"textAlign":"center"},"content":[{"type":"text","text":"x","marks":[{"type":"link","attrs":{"__proto__":{"href":"javascript:1"}}}]}]}]}',
    );
    const out = sanitizeRichText(payload);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(out.content[0]).toEqual({
      type: 'paragraph',
      attrs: { textAlign: 'center' },
      content: [t('x')],
    });
  });

  it('drops empty text nodes and duplicate marks', () => {
    const out = sanitizeRichText(doc(p(t(''), t('a', [{ type: 'bold' }, { type: 'bold' }]))));
    expect(out.content[0]).toEqual(p(t('a', [{ type: 'bold' }])));
  });

  const arbText = fc.string({ minLength: 0, maxLength: 12 });
  const arbMark = fc.oneof(
    fc
      .constantFrom('bold', 'italic', 'code', 'strike', 'evil', '__proto__')
      .map((type) => ({ type })),
    fc
      .constantFrom('https://ok.example', 'javascript:alert(1)', '/rel', '//evil', 'data:x')
      .map((href) => ({ type: 'link', attrs: { href } })),
  );
  const arbNode: fc.Arbitrary<unknown> = fc.letrec<{ node: unknown }>((tie) => ({
    node: fc.oneof(
      { depthSize: 'small', withCrossShrink: true },
      fc.record({
        type: fc.constant('text'),
        text: arbText,
        marks: fc.array(arbMark, { maxLength: 3 }),
      }),
      fc.record({
        type: fc.constantFrom(
          'paragraph',
          'blockquote',
          'bulletList',
          'listItem',
          'heading',
          'taskItem',
          'table',
          'tableCell',
        ),
        attrs: fc.dictionary(
          fc.constantFrom('level', 'checked', 'onclick', 'textAlign', 'colspan'),
          fc.oneof(fc.integer(), fc.string(), fc.boolean()),
        ),
        content: fc.array(tie('node'), { maxLength: 4 }),
      }),
      fc.record({
        type: fc.constantFrom('image'),
        attrs: fc.record({ src: fc.constantFrom('https://cdn.example/a.png', 'javascript:1') }),
      }),
    ),
  })).node;

  it('property: output is canonical (allow-listed, safe URLs) and sanitizing is idempotent', () => {
    fc.assert(
      fc.property(fc.array(arbNode, { maxLength: 6 }), (content) => {
        const out = sanitizeRichText({ type: 'doc', content });
        assertCanonical(out);
        expect(sanitizeRichText(out)).toEqual(out);
        expect(sanitizeRichText(JSON.parse(JSON.stringify(out)))).toEqual(out);
      }),
      { numRuns: 300 },
    );
  });
});

describe('richTextSchema', () => {
  it('enforces the byte budget before sanitizing', () => {
    const huge = doc(p(t('x'.repeat(600 * 1024))));
    expect(richTextSchema.safeParse(huge).success).toBe(false);
    expect(richTextSchema.safeParse(doc(p(t('ok')))).success).toBe(true);
  });

  it('reports structural errors with a path', () => {
    const r = richTextSchema.safeParse(doc(p({ type: 'iframe' })));
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toContain('doc.content[0].content[0]');
  });
});

describe('plain text projection and mentions', () => {
  it('extracts readable text with line breaks and mention labels', () => {
    const d = sanitizeRichText(
      doc(
        { type: 'heading', attrs: { level: 1 }, content: [t('Title')] },
        p(
          t('Hello '),
          { type: 'mention', attrs: { id: UUID, label: 'Ada' } },
          { type: 'hardBreak' },
          t('next'),
        ),
      ),
    );
    expect(extractPlainText(d)).toBe('Title\nHello @Ada\nnext');
    expect(extractPlainText(d, 5)).toHaveLength(5);
    expect(extractPlainText(null)).toBe('');
  });

  it('collects user mentions once, in order, ignoring issue/doc mentions', () => {
    const other = '0190f0f0-0000-7000-8000-000000000002';
    const d = doc(
      p(
        { type: 'mention', attrs: { id: UUID, kind: 'user' } },
        { type: 'mention', attrs: { id: other, kind: 'issue' } },
      ),
      p({ type: 'mention', attrs: { id: UUID } }),
    );
    expect(extractMentionedUserIds(d)).toEqual([UUID]);
  });

  it('property: textToDoc round-trips through the sanitizer and plain-text projection', () => {
    fc.assert(
      fc.property(
        fc.array(fc.stringMatching(/^[a-z ]{1,10}$/), { minLength: 1, maxLength: 5 }),
        (paras) => {
          const lines = paras.map((s) => s.trim() || 'x');
          // Paragraphs (blank-line separated) become paragraph nodes; the projection joins blocks
          // with a single newline.
          const d = sanitizeRichText(textToDoc(lines.join('\n\n')));
          expect(d.content).toHaveLength(lines.length);
          expect(extractPlainText(d)).toBe(lines.join('\n'));
        },
      ),
    );
  });

  it('emptyDoc is valid', () => {
    expect(sanitizeRichText(emptyDoc())).toEqual({ type: 'doc', content: [{ type: 'paragraph' }] });
  });
});
