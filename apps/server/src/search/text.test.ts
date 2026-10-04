import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { mergeCandidates, TYPE_WEIGHT, type SearchCandidate } from './postgres';
import { SEARCH_ENTITY_TYPES } from './provider';
import {
  HEADLINE_FROM,
  HEADLINE_TO,
  HL_START,
  HL_STOP,
  escapeHtml,
  escapeLike,
  excerpt,
  parseSearchText,
  renderHighlight,
} from './text';

/** Simulates SQL translate(text, HEADLINE_FROM, HEADLINE_TO). */
function translate(text: string): string {
  let out = '';
  for (const ch of text) {
    const i = HEADLINE_FROM.indexOf(ch);
    if (i === -1) out += ch;
    else if (i < HEADLINE_TO.length) out += HEADLINE_TO[i];
  }
  return out;
}

const unescape = (html: string) =>
  html
    .replace(/<\/?mark>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');

const collapse = (s: string) => s.replace(/\s+/g, ' ').trim();

/** Strings biased towards HTML metacharacters, entities and our private-use code points. */
const nasty = fc.string({
  unit: fc.oneof(
    fc.constantFrom('<', '>', '&', '"', "'", '/', ' ', '\n', 'a', 'é', '😀', 'script', '&lt;'),
    fc.constantFrom(HL_START, HL_STOP, '\uE002', '\uE003'),
    fc.string({ unit: 'binary', minLength: 1, maxLength: 1 }),
  ),
  maxLength: 60,
});

describe('renderHighlight', () => {
  it('only ever emits balanced, non-nested <mark> tags', () => {
    fc.assert(
      fc.property(nasty, (raw) => {
        const html = renderHighlight(raw) ?? '';
        const tags = html.match(/<[^>]*>/g) ?? [];
        let open = false;
        for (const tag of tags) {
          expect(['<mark>', '</mark>']).toContain(tag);
          expect(tag === '<mark>').toBe(!open);
          open = tag === '<mark>';
        }
        expect(open).toBe(false);
        expect(html.replace(/<\/?mark>/g, '')).not.toMatch(/[<>]/);
      }),
    );
  });

  it('preserves the text of the translated headline input', () => {
    fc.assert(
      fc.property(nasty, (text) => {
        const html = renderHighlight(translate(text));
        const expected = collapse(
          translate(text)
            .replace(/\uE002/g, '<')
            .replace(/\uE003/g, '>'),
        );
        expect(html === null ? '' : unescape(html)).toBe(expected);
      }),
    );
  });

  it('wraps sentinel-delimited matches in <mark> with escaped content', () => {
    fc.assert(
      fc.property(nasty, nasty, nasty, (a, b, c) => {
        const match = collapse(translate(b));
        fc.pre(match.length > 0);
        const raw = `${translate(a)} ${HL_START}${match}${HL_STOP} ${translate(c)}`;
        const html = renderHighlight(raw)!;
        const inner = escapeHtml(match.replace(/\uE002/g, '<').replace(/\uE003/g, '>'));
        expect(html).toContain(`<mark>${inner}</mark>`);
      }),
    );
  });

  it('turns tag placeholders into escaped angle brackets', () => {
    const raw = `${'\uE002'}script${'\uE003'}alert(1) ${HL_START}Payload${HL_STOP}`;
    expect(renderHighlight(raw)).toBe('&lt;script&gt;alert(1) <mark>Payload</mark>');
    expect(renderHighlight('')).toBeNull();
    expect(renderHighlight(null)).toBeNull();
  });
});

describe('parseSearchText', () => {
  it('treats the last bare word as a prefix', () => {
    expect(parseSearchText('quantum calib')).toMatchObject({
      head: 'quantum',
      prefix: 'calib',
      prefixOr: false,
      trigram: true,
    });
    expect(parseSearchText('foo or Ba')).toMatchObject({
      head: 'foo',
      prefix: 'ba',
      prefixOr: true,
    });
    expect(parseSearchText('a')).toMatchObject({ prefix: null, trigram: false });
  });

  it('never prefixes excluded words or open phrases, and disables fuzzy matching for operators', () => {
    expect(parseSearchText('zephyr -onboarding')).toMatchObject({ prefix: null, trigram: false });
    expect(parseSearchText('"exact phr')).toMatchObject({ prefix: null, trigram: false });
    expect(parseSearchText('"exact phrase" more')).toMatchObject({
      head: '"exact phrase"',
      prefix: 'more',
      trigram: false,
    });
    // A dash inside a word is not an exclusion.
    expect(parseSearchText('foo-ba')).toMatchObject({ prefix: 'ba', trigram: true });
  });

  it('recognizes issue identifiers and escapes LIKE wildcards', () => {
    expect(parseSearchText(' eng-42 ')?.identifier).toEqual({ teamKey: 'ENG', number: 42 });
    expect(parseSearchText('100%_done')?.likeContains).toBe('%100\\%\\_done%');
    expect(escapeLike('a\\b')).toBe('a\\\\b');
  });

  it('is total and bounded for arbitrary input', () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 400 }), (input) => {
        const p = parseSearchText(input);
        if (p === null) return;
        expect([...p.text].length).toBeLessThanOrEqual(200);
        expect(p.text).toBe(p.text.trim());
        // eslint-disable-next-line no-control-regex
        expect(p.text).not.toMatch(/[\u0000-\u001F\u007F-\u009F]/);
        if (p.prefix) {
          expect(p.prefix).toMatch(/^[\p{L}\p{N}_]+$/u);
          expect(p.text.toLowerCase().endsWith(p.prefix)).toBe(true);
        }
      }),
    );
  });
});

describe('excerpt', () => {
  it('collapses whitespace and cuts on code points', () => {
    expect(excerpt('a\n\n b')).toBe('a b');
    const long = '😀'.repeat(200);
    const cut = excerpt(long, 10);
    expect([...cut]).toHaveLength(10);
    expect(cut.endsWith('…')).toBe(true);
  });
});

describe('mergeCandidates', () => {
  const candidate = fc.record({
    type: fc.constantFrom(...SEARCH_ENTITY_TYPES),
    id: fc.uuid(),
    title: fc.string({ maxLength: 8 }),
    score: fc.double({ min: 0, max: 0.99, noNaN: true }),
    exact: fc.boolean(),
    url: fc.constant('/x'),
    meta: fc.constant({}),
  }) as fc.Arbitrary<SearchCandidate>;

  it('puts exact matches first, then orders by weighted score, within the limit', () => {
    fc.assert(
      fc.property(
        fc.array(candidate, { maxLength: 40 }),
        fc.integer({ min: 1, max: 50 }),
        (cs, limit) => {
          const merged = mergeCandidates(cs, limit);
          expect(merged.length).toBe(Math.min(cs.length, limit));
          const weight = (c: SearchCandidate) => (c.exact ? 2 : c.score * TYPE_WEIGHT[c.type]);
          for (let i = 1; i < merged.length; i++)
            expect(weight(merged[i - 1]!)).toBeGreaterThanOrEqual(weight(merged[i]!));
          const exactCount = cs.filter((c) => c.exact).length;
          expect(merged.slice(0, Math.min(exactCount, limit)).every((c) => c.exact)).toBe(true);
        },
      ),
    );
  });
});
