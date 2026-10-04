import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { chatContract } from '@nexus/shared/contracts';
import {
  directTypeFor,
  dmKeyOf,
  excerptOf,
  historyWindow,
  newlyAdded,
  participantsOfDmKey,
  prefixTsQuery,
} from './logic';

const { parseMentionTokens, mentionToken, channelNameSchema, emojiSchema, listMessagesQuery } =
  chatContract;

describe('dmKeyOf', () => {
  it('is independent of order, duplicates and case', () => {
    fc.assert(
      fc.property(fc.array(fc.uuid(), { minLength: 1, maxLength: 9 }), (ids) => {
        const shuffled = [...ids].reverse();
        const noisy = [...ids, ...ids.map((id) => id.toUpperCase())];
        expect(dmKeyOf(shuffled)).toBe(dmKeyOf(ids));
        expect(dmKeyOf(noisy)).toBe(dmKeyOf(ids));
      }),
    );
  });

  it('round-trips to the unique sorted participant set', () => {
    fc.assert(
      fc.property(fc.array(fc.uuid(), { minLength: 1, maxLength: 9 }), (ids) => {
        const parts = participantsOfDmKey(dmKeyOf(ids));
        expect(parts).toEqual([...new Set(ids.map((i) => i.toLowerCase()))].sort());
      }),
    );
  });

  it('fits the dm_key column for the largest group DM', () => {
    const ids = Array.from({ length: 9 }, (_, i) => `00000000-0000-4000-8000-00000000000${i}`);
    expect(dmKeyOf(ids).length).toBeLessThanOrEqual(2048);
  });
});

describe('directTypeFor', () => {
  it('maps participant counts to conversation types', () => {
    expect(directTypeFor(1)).toBeNull();
    expect(directTypeFor(2)).toBe('dm');
    expect(directTypeFor(3)).toBe('group_dm');
    expect(directTypeFor(9)).toBe('group_dm');
    expect(directTypeFor(10)).toBeNull();
  });
});

describe('parseMentionTokens', () => {
  it('extracts lower-cased, de-duplicated ids in order of appearance', () => {
    const a = '0190a7b2-1111-7000-8000-00000000000a';
    const b = '0190A7B2-2222-7000-8000-00000000000B';
    const body = `hi <@${a}> and <@${b}>, again <@${a}> and <@not-a-uuid> <@${b.toLowerCase()}>`;
    expect(parseMentionTokens(body)).toEqual([a, b.toLowerCase()]);
  });

  it('finds every rendered token (property)', () => {
    fc.assert(
      fc.property(
        fc.array(fc.tuple(fc.string({ maxLength: 20 }), fc.uuid()), { maxLength: 10 }),
        (parts) => {
          const body = parts.map(([text, id]) => `${text}${mentionToken(id)}`).join(' ');
          const expected = [...new Set(parts.map(([, id]) => id.toLowerCase()))];
          expect(parseMentionTokens(body)).toEqual(expected);
        },
      ),
    );
  });
});

describe('excerptOf', () => {
  it('flattens whitespace and truncates without splitting surrogate pairs', () => {
    expect(excerptOf('  a\n\n b  ')).toBe('a b');
    fc.assert(
      fc.property(fc.string({ unit: 'grapheme', maxLength: 400 }), (s) => {
        const out = excerptOf(s, 50);
        expect(out.length).toBeLessThanOrEqual(50);
        expect(() => encodeURIComponent(out)).not.toThrow(); // lone surrogates would throw
      }),
    );
  });
});

describe('newlyAdded', () => {
  it('returns ids absent from the previous list', () => {
    expect(newlyAdded(['a', 'b'], ['b', 'c', 'a', 'd'])).toEqual(['c', 'd']);
    fc.assert(
      fc.property(fc.array(fc.uuid()), fc.array(fc.uuid()), (prev, next) => {
        const added = newlyAdded(prev, next);
        for (const id of added) expect(prev).not.toContain(id);
        for (const id of next) if (!prev.includes(id)) expect(added).toContain(id);
      }),
    );
  });
});

describe('historyWindow', () => {
  it('splits an around window so both halves add up to the limit and include the anchor', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 100 }), fc.nat(), (limit, seq) => {
        const w = historyWindow({ around: seq, limit });
        expect(w.mode).toBe('around');
        if (w.mode !== 'around') return;
        expect(w.olderLimit + w.newerLimit).toBe(limit);
        expect(w.newerLimit).toBeGreaterThanOrEqual(1);
      }),
    );
  });

  it('defaults to the latest page', () => {
    expect(historyWindow({ limit: 10 })).toEqual({ mode: 'latest', limit: 10 });
    expect(historyWindow({ before: 5, limit: 10 })).toEqual({ mode: 'before', seq: 5, limit: 10 });
  });
});

describe('prefixTsQuery', () => {
  it('builds a prefix AND query from words', () => {
    expect(prefixTsQuery('Deploy  the API!')).toBe('deploy:* & the:* & api:*');
    expect(prefixTsQuery('çalışma planı')).toBe('çalışma:* & planı:*');
    expect(prefixTsQuery(' !!! ')).toBeNull();
  });

  it('never lets tsquery operators through (property)', () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 200 }), (s) => {
        const q = prefixTsQuery(s);
        if (q === null) return;
        const terms = q.split(' & ');
        expect(terms.length).toBeLessThanOrEqual(10);
        for (const t of terms) expect(t).toMatch(/^[\p{L}\p{M}\p{N}]+:\*$/u);
      }),
    );
  });
});

describe('contract schemas', () => {
  it('normalizes and validates channel names', () => {
    expect(channelNameSchema.parse('  Design-Team_2 ')).toBe('design-team_2');
    for (const bad of ['', 'has space', '-leading', 'x'.repeat(81), 'emoji🚀', 'dots.no']) {
      expect(channelNameSchema.safeParse(bad).success, bad).toBe(false);
    }
  });

  it('accepts emoji and shortcodes but not arbitrary text', () => {
    for (const ok of ['👍', '👍🏽', '❤️', '👨‍👩‍👧', 'thumbsup', '+1', 'party_parrot'])
      expect(emojiSchema.safeParse(ok).success, ok).toBe(true);
    for (const bad of ['', 'two words', '<script>', 'a'.repeat(40), 'Ünicode'])
      expect(emojiSchema.safeParse(bad).success, bad).toBe(false);
  });

  it('rejects combined history cursors', () => {
    expect(listMessagesQuery.safeParse({ before: '3', after: '1' }).success).toBe(false);
    expect(listMessagesQuery.parse({ around: '7' })).toMatchObject({ around: 7, limit: 50 });
  });
});
