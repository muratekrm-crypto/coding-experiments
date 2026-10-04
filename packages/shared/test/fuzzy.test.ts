import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  fuzzyFilter,
  fuzzyMatch,
  highlightTerms,
  segmentsFromIndices,
} from '../src/utils/fuzzy.js';
import { extractIssueIdentifiers, parseIssueIdentifier } from '../src/utils/identifiers.js';

describe('fuzzyMatch', () => {
  it('matches subsequences and ranks prefix/word-boundary matches higher', () => {
    expect(fuzzyMatch('ci', 'Create issue')).not.toBeNull();
    expect(fuzzyMatch('xyz', 'Create issue')).toBeNull();
    const ranked = fuzzyFilter(
      ['Open settings', 'Toggle theme', 'Go to settings', 'Settings'],
      'set',
      (s) => s,
    );
    expect(ranked[0]?.item).toBe('Settings');
  });

  it('is case and diacritic insensitive, including Turkish dotless i', () => {
    expect(fuzzyMatch('ayarlar', 'AYARLAR')).not.toBeNull();
    expect(fuzzyMatch('isik', 'Işık')).not.toBeNull();
    expect(fuzzyMatch('cozum', 'Çözüm')).not.toBeNull();
  });

  it('property: match indices point at characters that spell the query in order', () => {
    fc.assert(
      fc.property(
        fc.string({ unit: 'grapheme-ascii', maxLength: 30 }),
        fc.string({ unit: 'grapheme-ascii', maxLength: 6 }),
        (target, query) => {
          const m = fuzzyMatch(query, target);
          if (!m || query.trim() === '') return;
          const q = query.trim().toLowerCase();
          expect(m.indices.map((i) => target[i]?.toLowerCase()).join('')).toBe(q);
          for (let i = 1; i < m.indices.length; i++)
            expect(m.indices[i]! > m.indices[i - 1]!).toBe(true);
        },
      ),
      { numRuns: 1000 },
    );
  });

  it('segments rebuild the original text', () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 40 }), fc.array(fc.nat({ max: 50 })), (text, idx) => {
        expect(
          segmentsFromIndices(text, idx)
            .map((s) => s.text)
            .join(''),
        ).toBe(text);
      }),
    );
  });

  it('highlightTerms marks whole query terms and preserves text', () => {
    const segs = highlightTerms('Fix login crash on Safari', 'login safari');
    expect(segs.filter((s) => s.match).map((s) => s.text)).toEqual(['login', 'Safari']);
    expect(segs.map((s) => s.text).join('')).toBe('Fix login crash on Safari');
  });
});

describe('issue identifiers', () => {
  it('parses and normalizes', () => {
    expect(parseIssueIdentifier('eng-42')).toEqual({ teamKey: 'ENG', number: 42 });
    expect(parseIssueIdentifier('ENG-0')).toBeNull();
    expect(parseIssueIdentifier('E-1')).toBeNull();
    expect(parseIssueIdentifier('ENG-1234567890')).toBeNull();
  });

  it('extracts identifiers from branch names and commit messages', () => {
    expect(extractIssueIdentifiers('feature/eng-12-login fixes ENG-13, closes OPS-7')).toEqual([
      'ENG-12',
      'ENG-13',
      'OPS-7',
    ]);
    expect(extractIssueIdentifiers('no ids here: sha-256 utf-8')).toEqual(['SHA-256', 'UTF-8']);
  });
});
