import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  extractMentionedUserIds,
  isSafeUrl,
  plainTextToRichText,
  richTextToHtml,
  richTextToPlainText,
  sanitizeRichText,
  type RichTextDoc,
} from '../src/rich-text/index.js';

const U1 = '11111111-1111-7111-8111-111111111111';

const doc = (...content: unknown[]) => ({ type: 'doc', content });
const p = (...content: unknown[]) => ({ type: 'paragraph', content });
const text = (t: string, marks?: unknown[]) => ({
  type: 'text',
  text: t,
  ...(marks ? { marks } : {}),
});

describe('sanitizeRichText', () => {
  it('accepts a typical document and preserves structure', () => {
    const input = doc(
      { type: 'heading', attrs: { level: 2 }, content: [text('Plan')] },
      p(text('Hello '), text('world', [{ type: 'bold' }]), {
        type: 'mention',
        attrs: { id: U1, label: 'Ada' },
      }),
      {
        type: 'taskList',
        content: [{ type: 'taskItem', attrs: { checked: true }, content: [p(text('done'))] }],
      },
      { type: 'codeBlock', attrs: { language: 'ts' }, content: [text('const x = 1;')] },
    );
    const result = sanitizeRichText(input);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.doc).toEqual(input);
  });

  it('drops unsafe link hrefs but keeps the text', () => {
    for (const href of [
      'javascript:alert(1)',
      'JAVASCRIPT:alert(1)',
      ' javascript:alert(1)',
      'java\nscript:alert(1)',
      'data:text/html,<script>',
      'vbscript:x',
      '//evil.com',
    ]) {
      const result = sanitizeRichText(doc(p(text('click', [{ type: 'link', attrs: { href } }]))));
      expect(result.ok).toBe(true);
      if (result.ok)
        expect(result.doc.content[0]?.content?.[0]).toEqual({ type: 'text', text: 'click' });
    }
  });

  it('keeps safe links', () => {
    const result = sanitizeRichText(
      doc(
        p(
          text('docs', [
            {
              type: 'link',
              attrs: { href: 'https://example.com/a?b=1', target: '_blank', onclick: 'x' },
            },
          ]),
        ),
      ),
    );
    expect(result.ok && result.doc.content[0]?.content?.[0]?.marks).toEqual([
      { type: 'link', attrs: { href: 'https://example.com/a?b=1', target: '_blank' } },
    ]);
  });

  it('rejects unknown node types (e.g. raw html or iframes)', () => {
    expect(sanitizeRichText(doc({ type: 'html', content: [text('<script>')] })).ok).toBe(false);
    expect(sanitizeRichText(doc({ type: 'iframe', attrs: { src: 'https://evil' } })).ok).toBe(
      false,
    );
  });

  it('strips unknown attributes and event handlers', () => {
    const result = sanitizeRichText(
      doc({ type: 'paragraph', attrs: { onclick: 'steal()', style: 'x' }, content: [text('a')] }),
    );
    expect(result.ok && result.doc.content[0]).toEqual({ type: 'paragraph', content: [text('a')] });
  });

  it('only allows images that point at NEXUS attachments', () => {
    expect(
      sanitizeRichText(doc({ type: 'image', attrs: { src: 'https://tracker.example/pixel.gif' } }))
        .ok,
    ).toBe(false);
    expect(
      sanitizeRichText(
        doc({ type: 'image', attrs: { src: `/api/v1/attachments/${U1}/content`, alt: 'x' } }),
      ).ok,
    ).toBe(true);
  });

  it('is not vulnerable to prototype pollution', () => {
    const malicious = JSON.parse(
      '{"type":"doc","content":[{"type":"paragraph","attrs":{"__proto__":{"polluted":true}},"content":[{"type":"text","text":"x"}]}],"__proto__":{"polluted":true}}',
    );
    const result = sanitizeRichText(malicious);
    expect(result.ok).toBe(true);
    expect(({} as Record<string, unknown>)['polluted']).toBeUndefined();
    if (result.ok) expect(Object.getPrototypeOf(result.doc)).toBe(Object.prototype);
  });

  it('enforces depth, node and size limits', () => {
    let deep: unknown = text('x');
    for (let i = 0; i < 40; i++) deep = { type: 'blockquote', content: [deep] };
    expect(sanitizeRichText(doc(deep)).ok).toBe(false);
    const huge = doc(p(text('x'.repeat(600_000))));
    expect(sanitizeRichText(huge).ok).toBe(false);
  });

  it('enforces parent constraints (listItem outside a list)', () => {
    expect(sanitizeRichText(doc({ type: 'listItem', content: [p(text('a'))] })).ok).toBe(false);
  });

  it('fuzz: arbitrary JSON never throws', () => {
    fc.assert(
      fc.property(fc.jsonValue({ maxDepth: 6 }), (value) => {
        const r = sanitizeRichText(value);
        expect(typeof r.ok).toBe('boolean');
      }),
      { numRuns: 1000 },
    );
  });

  it('fuzz: sanitized output is a fixed point', () => {
    const nodeArb = fc.letrec((tie) => ({
      node: fc.oneof(
        { depthSize: 'small' },
        fc.record({ type: fc.constant('text'), text: fc.string({ minLength: 1, maxLength: 10 }) }),
        fc.record({
          type: fc.constantFrom(
            'paragraph',
            'blockquote',
            'bulletList',
            'listItem',
            'heading',
            'bogus',
          ),
          attrs: fc.option(
            fc.dictionary(fc.string({ maxLength: 8 }), fc.jsonValue({ maxDepth: 1 })),
          ),
          content: fc.array(tie('node'), { maxLength: 3 }),
        }),
      ),
    }));
    fc.assert(
      fc.property(fc.array(nodeArb.node, { maxLength: 4 }), (content) => {
        const r = sanitizeRichText({ type: 'doc', content });
        if (r.ok) {
          const again = sanitizeRichText(r.doc);
          expect(again.ok).toBe(true);
          if (again.ok) expect(again.doc).toEqual(r.doc);
        }
      }),
      { numRuns: 500 },
    );
  });
});

describe('isSafeUrl', () => {
  it.each([
    ['https://example.com', true],
    ['http://localhost:3000/x', true],
    ['mailto:a@b.co', true],
    ['/acme/issue/ENG-1', true],
    ['#heading', true],
    ['//evil.com', false],
    ['/\\evil.com', false],
    ['javascript:alert(1)', false],
    ['ftp://x', false],
    ['', false],
  ])('%s -> %s', (url, safe) => expect(isSafeUrl(url)).toBe(safe));
});

describe('derived representations', () => {
  const sample: RichTextDoc = {
    type: 'doc',
    content: [
      { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'Title' }] },
      {
        type: 'paragraph',
        content: [
          { type: 'text', text: 'Hi ' },
          { type: 'mention', attrs: { id: U1, label: 'Ada' } },
          { type: 'text', text: ' <b>' },
        ],
      },
    ],
  };

  it('extracts plain text', () => {
    expect(richTextToPlainText(sample)).toBe('Title\nHi @Ada <b>');
  });

  it('extracts unique mentions', () => {
    expect(
      extractMentionedUserIds({ ...sample, content: [...sample.content, ...sample.content] }),
    ).toEqual([U1]);
  });

  it('renders escaped HTML', () => {
    const html = richTextToHtml(sample);
    expect(html).toContain('&lt;b&gt;');
    expect(html).not.toContain('<b>');
  });

  it('converts plain text to paragraphs with hard breaks', () => {
    expect(plainTextToRichText('a\nb\n\nc')).toEqual({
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
  });
});
