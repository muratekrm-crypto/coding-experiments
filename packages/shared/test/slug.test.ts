import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  RESERVED_SLUGS,
  isValidSlug,
  isValidTeamKey,
  slugFromName,
  slugify,
  suggestTeamKey,
  withSlugSuffix,
} from '../src/utils/slug.js';

describe('slugify', () => {
  it.each([
    ['Acme Inc.', 'acme-inc'],
    ['  Hello   World  ', 'hello-world'],
    ['Çalışma Alanı', 'calisma-alani'],
    ['İstanbul Şubesi', 'istanbul-subesi'],
    ['Ğüzel Öğün', 'guzel-ogun'],
    ['Straße & Söhne', 'strasse-sohne'],
    ['---weird---', 'weird'],
    ['🚀 Rockets', 'rockets'],
    ['日本語', ''],
  ])('%j -> %j', (input, expected) => {
    expect(slugify(input)).toBe(expected);
  });

  it('truncates without leaving a trailing hyphen', () => {
    const s = slugify('a'.repeat(47) + ' bbbb');
    expect(s.length).toBeLessThanOrEqual(48);
    expect(s.endsWith('-')).toBe(false);
  });

  it('property: idempotent, bounded, and only safe characters', () => {
    fc.assert(
      fc.property(fc.string({ unit: 'grapheme', maxLength: 200 }), (input) => {
        const once = slugify(input);
        expect(slugify(once)).toBe(once);
        expect(once.length).toBeLessThanOrEqual(48);
        expect(once).toMatch(/^([a-z0-9]+(-[a-z0-9]+)*)?$/);
      }),
      { numRuns: 500 },
    );
  });
});

describe('slugFromName', () => {
  it('never returns an invalid or reserved slug', () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 120 }), (name) => {
        const slug = slugFromName(name);
        expect(isValidSlug(slug)).toBe(true);
      }),
      { numRuns: 500 },
    );
  });

  it('avoids reserved words', () => {
    for (const reserved of ['admin', 'api', 'settings']) {
      expect(RESERVED_SLUGS.has(slugFromName(reserved))).toBe(false);
    }
  });

  it('falls back for names without slug characters', () => {
    expect(slugFromName('!!!')).toBe('workspace');
  });
});

describe('withSlugSuffix', () => {
  it('keeps the result within bounds', () => {
    const long = 'x'.repeat(48);
    const s = withSlugSuffix(long, 123);
    expect(s.length).toBeLessThanOrEqual(48);
    expect(s.endsWith('-123')).toBe(true);
    expect(isValidSlug(s)).toBe(true);
  });
});

describe('team keys', () => {
  it.each([
    ['Engineering', 'ENG'],
    ['Product Design', 'PD'],
    ['Customer Success Team', 'CST'],
    ['123', 'TEA'],
    ['x', 'XTE'],
  ])('suggestTeamKey(%j) = %j', (name, key) => {
    expect(suggestTeamKey(name)).toBe(key);
  });

  it('property: suggestions are always valid keys', () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 80 }), (name) => {
        expect(isValidTeamKey(suggestTeamKey(name))).toBe(true);
      }),
      { numRuns: 500 },
    );
  });

  it('validates key format', () => {
    expect(isValidTeamKey('ENG')).toBe(true);
    expect(isValidTeamKey('E')).toBe(false);
    expect(isValidTeamKey('1AB')).toBe(false);
    expect(isValidTeamKey('ABCDEFGH')).toBe(false);
    expect(isValidTeamKey('eng')).toBe(false);
  });
});
