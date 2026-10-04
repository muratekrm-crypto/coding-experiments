import { describe, expect, it } from 'vitest';
import type { RichTextDoc, RichTextNode } from '@nexus/shared';
import { bodyPreview, bodyToDoc, docToBody, mentionedIds } from '../logic/body';
import { ADA, BO, rng } from './fixtures';

const names: Record<string, string> = { [ADA]: 'Ada', [BO]: 'Bo' };
const resolve = (id: string) => names[id] ?? null;
const text = (t: string, marks?: string[]): RichTextNode =>
  marks
    ? { type: 'text', text: t, marks: marks.map((type) => ({ type })) }
    : { type: 'text', text: t };
const p = (...content: RichTextNode[]): RichTextNode => ({ type: 'paragraph', content });
const doc = (...content: RichTextNode[]): RichTextDoc => ({ type: 'doc', content });

describe('docToBody (composer → message text)', () => {
  it('serializes marks, mentions, hard breaks and links', () => {
    const d = doc(
      p(
        text('Hi '),
        { type: 'mention', attrs: { id: ADA.toUpperCase(), label: 'Ada', kind: 'user' } },
        text(' this is '),
        text('bold', ['bold']),
        text(', '),
        text('it', ['italic']),
        text(' and '),
        text('x()', ['code']),
        { type: 'hardBreak' },
        {
          type: 'text',
          text: 'docs',
          marks: [{ type: 'link', attrs: { href: 'https://example.com/a' } }],
        },
        text(' '),
        {
          type: 'text',
          text: 'https://x.dev',
          marks: [{ type: 'link', attrs: { href: 'https://x.dev' } }],
        },
      ),
    );
    expect(docToBody(d)).toBe(
      `Hi <@${ADA}> this is **bold**, _it_ and \`x()\`\n[docs](https://example.com/a) https://x.dev`,
    );
  });

  it('keeps whitespace outside of markers and drops unsafe links', () => {
    expect(docToBody(doc(p(text('a '), text(' b ', ['bold']), text('c'))))).toBe('a  **b** c');
    const evil = {
      type: 'text',
      text: 'click',
      marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }],
    };
    expect(docToBody(doc(p(evil)))).toBe('click');
  });

  it('serializes lists, quotes, code blocks and trims the result', () => {
    const d = doc(
      p(),
      {
        type: 'bulletList',
        content: [
          { type: 'listItem', content: [p(text('one'))] },
          { type: 'listItem', content: [p(text('two'))] },
        ],
      },
      {
        type: 'orderedList',
        attrs: { start: 3 },
        content: [{ type: 'listItem', content: [p(text('three'))] }],
      },
      {
        type: 'taskList',
        content: [{ type: 'taskItem', attrs: { checked: true }, content: [p(text('done'))] }],
      },
      { type: 'blockquote', content: [p(text('quoted'))] },
      { type: 'codeBlock', content: [text('const a = 1;\nconst b = 2;')] },
      p(),
    );
    expect(docToBody(d)).toBe(
      [
        '- one',
        '- two',
        '3. three',
        '- [x] done',
        '> quoted',
        '```',
        'const a = 1;',
        'const b = 2;',
        '```',
      ].join('\n'),
    );
  });

  it('returns an empty string for empty content', () => {
    expect(docToBody(doc(p()))).toBe('');
    expect(docToBody(null)).toBe('');
    expect(docToBody(doc(p(text('   '))))).toBe('');
  });
});

describe('bodyToDoc (message text → safe rich text)', () => {
  it('renders mention tokens with resolved names and unknown users', () => {
    const d = bodyToDoc(`hey <@${ADA}> and <@${'00000000-0000-4000-8000-00000000ffff'}>`, resolve);
    const inline = d.content[0]!.content!;
    expect(inline[1]).toEqual({ type: 'mention', attrs: { id: ADA, label: 'Ada', kind: 'user' } });
    expect(inline[3]).toMatchObject({ type: 'mention', attrs: { label: 'unknown' } });
  });

  it('parses emphasis without touching snake_case or arithmetic', () => {
    const d = bodyToDoc('a **b** _c_ ~~d~~ `e` snake_case_name 2*3*4');
    const inline = d.content[0]!.content!;
    expect(inline.filter((n) => n.marks).map((n) => [n.text, n.marks![0]!.type])).toEqual([
      ['b', 'bold'],
      ['c', 'italic'],
      ['d', 'strike'],
      ['e', 'code'],
    ]);
    expect(inline.map((n) => n.text).join('')).toContain('snake_case_name 2*3*4');
  });

  it('autolinks http(s) URLs (trailing punctuation excluded) and never javascript: URLs', () => {
    const d = bodyToDoc(
      'see https://example.com/x?y=1. and [site](https://a.b/c) [bad](javascript:alert(1))',
    );
    const links = d.content[0]!.content!.filter((n) => n.marks?.some((m) => m.type === 'link'));
    expect(
      links.map((n) => [n.text, n.marks!.find((m) => m.type === 'link')!.attrs!.href]),
    ).toEqual([
      ['https://example.com/x?y=1', 'https://example.com/x?y=1'],
      ['site', 'https://a.b/c'],
    ]);
    const hrefs = JSON.stringify(links);
    expect(hrefs).not.toContain('javascript');
    expect(d.content[0]!.content!.map((n) => n.text).join('')).toContain(
      '[bad](javascript:alert(1))',
    );
  });

  it('keeps raw HTML as text', () => {
    const d = bodyToDoc('<img src=x onerror=alert(1)> <b>x</b>');
    expect(d.content[0]!.content).toEqual([
      { type: 'text', text: '<img src=x onerror=alert(1)> <b>x</b>' },
    ]);
  });

  it('parses blocks: lines, blank lines, lists, quotes and code fences', () => {
    const d = bodyToDoc(
      'line 1\nline 2\n\nafter\n- a\n- b\n2. two\n> q1\n> q2\n```\ncode **not bold**\n```',
    );
    expect(d.content.map((b) => b.type)).toEqual([
      'paragraph',
      'bulletList',
      'orderedList',
      'blockquote',
      'codeBlock',
    ]);
    expect(d.content[0]!.content!.filter((n) => n.type === 'hardBreak')).toHaveLength(3);
    expect(d.content[2]!.attrs).toEqual({ start: 2 });
    expect(d.content[4]!.content![0]!.text).toBe('code **not bold**');
  });

  it('round-trips: docToBody(bodyToDoc(body)) === body for normalized bodies (property)', () => {
    const random = rng(99);
    const atoms = [
      'word',
      'x',
      `<@${ADA}>`,
      '**b**',
      '_i_',
      '`c`',
      '~~s~~',
      'https://e.com/p',
      '[l](https://l.io)',
      'snake_case',
      '2*3',
    ];
    for (let run = 0; run < 300; run++) {
      const lines = Array.from({ length: 1 + Math.floor(random() * 4) }, () => {
        const prefix = ['', '', '', '- ', '> ', '1. '][Math.floor(random() * 6)]!;
        const words = Array.from(
          { length: 1 + Math.floor(random() * 5) },
          () => atoms[Math.floor(random() * atoms.length)]!,
        );
        return prefix + words.join(' ');
      });
      const body = lines.join('\n');
      const once = docToBody(bodyToDoc(body, resolve));
      // Ordered lists are renumbered (1. 1. → 1. 2.); everything else is preserved exactly.
      if (!lines.some((l) => l.startsWith('1. '))) expect(once).toBe(body);
      expect(docToBody(bodyToDoc(once, resolve))).toBe(once);
    }
  });
});

describe('helpers', () => {
  it('lists mentioned ids once, lower-cased', () => {
    expect(mentionedIds(`<@${ADA.toUpperCase()}> <@${BO}> <@${ADA}>`)).toEqual([ADA, BO]);
  });

  it('builds one-line previews with names', () => {
    expect(bodyPreview(`hi <@${ADA}>\n\nthere`, resolve)).toBe('hi @Ada there');
    expect(bodyPreview('x'.repeat(200), resolve, 10)).toBe(`${'x'.repeat(9)}…`);
  });
});
