import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { decodeBase64Url, encodeBase64Url } from '../src/utils/base64url';
import { fuzzyFilter, fuzzyMatch } from '../src/utils/fuzzy';
import {
  findIssueIdentifiers,
  formatIssueIdentifier,
  isUuid,
  isValidTeamKey,
  parseIssueIdentifier,
  suggestTeamKey,
} from '../src/utils/identifiers';
import { decodeCursor, encodeCursor, toPage } from '../src/utils/pagination';
import { RESERVED_SLUGS, isValidSlug, slugify } from '../src/utils/slug';
import {
  DEFAULT_WORKFLOW,
  needsRebalance,
  positionBetween,
  sortWorkflowStates,
  validateWorkflow,
  type WorkflowStateInput,
} from '../src/workflow/validate';

describe('slugify / isValidSlug', () => {
  it.each([
    ['Acme Corp', 'acme-corp'],
    ['  --Hello__World--  ', 'hello-world'],
    ['Şirket Çalışanları İçin Öğün', 'sirket-calisanlari-icin-ogun'],
    ['Crème brûlée', 'creme-brulee'],
    ['Straße', 'strasse'],
    ['日本語', ''],
    ['a'.repeat(60), 'a'.repeat(48)],
  ])('%s → %s', (input, expected) => expect(slugify(input)).toBe(expected));

  it('never ends with a dash after truncation', () => {
    expect(slugify('a'.repeat(47) + ' bcd')).toBe('a'.repeat(47));
  });

  it('rejects reserved, too short, malformed slugs', () => {
    for (const s of RESERVED_SLUGS) expect(isValidSlug(s)).toBe(false);
    for (const s of ['a', '-ab', 'ab-', 'a--b', 'AB', 'a_b', 'a b'])
      expect(isValidSlug(s)).toBe(false);
    expect(isValidSlug('acme-corp')).toBe(true);
  });

  it('property: slugify output is empty or URL-safe and stable', () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 80 }), (input) => {
        const s = slugify(input);
        expect(s).toMatch(/^([a-z0-9]+(-[a-z0-9]+)*)?$/);
        expect(s.length).toBeLessThanOrEqual(48);
        expect(slugify(s)).toBe(s);
      }),
      { numRuns: 500 },
    );
  });
});

describe('base64url', () => {
  it('property: round-trips any UTF-8 string and uses the URL-safe alphabet', () => {
    fc.assert(
      fc.property(fc.string({ unit: 'grapheme', maxLength: 50 }), (s) => {
        const enc = encodeBase64Url(s);
        expect(enc).toMatch(/^[A-Za-z0-9_-]*$/);
        expect(decodeBase64Url(enc)).toBe(s);
      }),
    );
  });

  it('returns null for malformed input instead of throwing', () => {
    for (const bad of ['a', 'ab+c', 'ab/c', 'ab=', '!!', '/w', '_w']) {
      expect(() => decodeBase64Url(bad)).not.toThrow();
    }
    expect(decodeBase64Url('a')).toBeNull();
    expect(decodeBase64Url('ab+c')).toBeNull();
    expect(decodeBase64Url(encodeBase64Url('x').slice(0, 1))).toBeNull();
    // Invalid UTF-8 (0xff) is rejected (fatal decoder).
    expect(decodeBase64Url('_w')).toBeNull();
  });
});

describe('keyset cursors', () => {
  const id = '0190f0f0-0000-7000-8000-000000000001';
  it('property: encode/decode round-trips valid cursors', () => {
    fc.assert(
      fc.property(
        fc.oneof(
          fc.string({ maxLength: 256 }),
          fc.double({ noNaN: true, noDefaultInfinity: true }),
          fc.integer(),
          fc.boolean(),
          fc.constant(null),
        ),
        (k) => {
          const decoded = decodeCursor(encodeCursor({ k, id }));
          expect(decoded).toEqual({ k: Object.is(k, -0) ? 0 : k, id });
        },
      ),
    );
  });

  it('rejects tampered or hostile cursors', () => {
    const enc = (v: unknown) => encodeBase64Url(JSON.stringify(v));
    for (const raw of [
      undefined,
      '',
      'not base64!',
      enc({ k: 1, id }),
      enc([1]),
      enc([1, id, 3]),
      enc([{ $ne: null }, id]),
      enc([[1], id]),
      enc([1, '']),
      enc([1, 'x'.repeat(65)]),
      enc(['x'.repeat(257), id]),
      encodeBase64Url('[1e999,"' + id + '"]'),
      'a'.repeat(600),
    ]) {
      expect(decodeCursor(raw)).toBeNull();
    }
  });

  it('toPage uses the extra row only as a has-more signal', () => {
    const rows = [1, 2, 3].map((n) => ({ n, id: `id${n}` }));
    const page = toPage(rows, 2, (r) => ({ k: r.n, id: r.id }));
    expect(page.data).toHaveLength(2);
    expect(page.pageInfo.hasMore).toBe(true);
    expect(decodeCursor(page.pageInfo.nextCursor)).toEqual({ k: 2, id: 'id2' });
    expect(toPage(rows, 3, (r) => ({ k: r.n, id: r.id })).pageInfo).toEqual({
      hasMore: false,
      nextCursor: null,
    });
    expect(toPage([], 10, () => ({ k: null, id: 'x' })).pageInfo.nextCursor).toBeNull();
  });
});

describe('identifiers', () => {
  it('parses and formats issue identifiers case-insensitively', () => {
    expect(parseIssueIdentifier('eng-42')).toEqual({ teamKey: 'ENG', number: 42 });
    expect(parseIssueIdentifier(' WEB2-7 ')).toEqual({ teamKey: 'WEB2', number: 7 });
    for (const bad of [
      'ENG-0',
      'ENG-',
      '-1',
      'E-1',
      'ENGINEER-1',
      'ENG-1234567890',
      '1ENG-1',
      'ENG_1',
    ])
      expect(parseIssueIdentifier(bad)).toBeNull();
    expect(formatIssueIdentifier('ENG', 7)).toBe('ENG-7');
  });

  it('property: format → parse round-trips', () => {
    fc.assert(
      fc.property(
        fc.stringMatching(/^[A-Z][A-Z0-9]{1,5}$/),
        fc.integer({ min: 1, max: 999_999_999 }),
        (key, n) => {
          expect(parseIssueIdentifier(formatIssueIdentifier(key, n))).toEqual({
            teamKey: key,
            number: n,
          });
        },
      ),
    );
  });

  it('finds identifiers in commit messages and branch names, deduplicated', () => {
    expect(
      findIssueIdentifiers(
        'Fix ENG-12 and eng-12, refs WEB-3; feature/eng-99-login (not E-1, not X12345678-1)',
      ),
    ).toEqual(['ENG-12', 'WEB-3', 'ENG-99']);
  });

  it('validates team keys and suggests sensible ones', () => {
    expect(isValidTeamKey('ENG')).toBe(true);
    expect(isValidTeamKey('E')).toBe(false);
    expect(isValidTeamKey('eng')).toBe(false);
    expect(isValidTeamKey('ENGINEE')).toBe(false);
    expect(suggestTeamKey('Platform Engineering')).toBe('PE');
    expect(suggestTeamKey('Design')).toBe('DES');
    expect(isValidTeamKey(suggestTeamKey('x'))).toBe(true);
    expect(isValidTeamKey(suggestTeamKey('123 456'))).toBe(true);
    expect(isUuid('0190F0F0-0000-7000-8000-000000000001')).toBe(true);
    expect(isUuid('0190f0f0-0000-7000-8000-00000000000')).toBe(false);
  });

  it('property: suggested keys are always valid', () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 40 }), (name) => {
        expect(isValidTeamKey(suggestTeamKey(name))).toBe(true);
      }),
      { numRuns: 500 },
    );
  });
});

describe('fuzzyMatch', () => {
  it('matches subsequences, ranks prefixes and word starts higher', () => {
    expect(fuzzyMatch('xyz', 'members')).toBeNull();
    expect(fuzzyMatch('', 'anything')).toEqual({ score: 0, indices: [] });
    const names = ['Settings', 'Go to settings', 'Notification settings', 'Sessions'];
    const ranked = fuzzyFilter(names, 'set', (s) => s).map((r) => r.item);
    expect(ranked[0]).toBe('Settings');
    expect(fuzzyFilter(names, 'ns', (s) => s).map((r) => r.item)).toContain(
      'Notification settings',
    );
  });

  it('property: indices are increasing and point at the query characters', () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 30 }), fc.string({ maxLength: 6 }), (text, query) => {
        const m = fuzzyMatch(query, text);
        if (!m) return;
        const q = query.trim().toLocaleLowerCase();
        expect(m.indices).toHaveLength(q.length);
        m.indices.forEach((idx, i) => {
          if (i > 0) expect(idx).toBeGreaterThan(m.indices[i - 1]!);
          expect(text.toLocaleLowerCase()[idx]).toBe(q[i]);
        });
      }),
      { numRuns: 500 },
    );
  });
});

describe('workflow validation', () => {
  const valid = (): WorkflowStateInput[] => DEFAULT_WORKFLOW.map((s) => ({ ...s }));

  it('accepts the default workflow', () => {
    expect(validateWorkflow(valid())).toEqual([]);
  });

  it('reports every violation', () => {
    expect(validateWorkflow([])).toEqual([{ code: 'empty' }]);
    const noStarted = valid().filter((s) => s.type !== 'started');
    expect(validateWorkflow(noStarted)).toContainEqual({ code: 'missing_group', group: 'started' });
    const twoDefaults = valid().map((s) => ({
      ...s,
      isDefault: s.type === 'backlog' || s.type === 'unstarted',
    }));
    expect(validateWorkflow(twoDefaults)).toContainEqual({ code: 'default_count', count: 2 });
    const doneDefault = valid().map((s) => ({ ...s, isDefault: s.type === 'completed' }));
    expect(validateWorkflow(doneDefault)).toContainEqual({ code: 'default_not_initial' });
    const dup = [...valid(), { ...valid()[1]!, name: ' todo ' }];
    expect(validateWorkflow(dup)).toContainEqual({ code: 'duplicate_name', name: 'todo' });
    const bad = [
      ...valid(),
      { name: '', type: 'started' as const, color: 'red', position: 9, isDefault: false },
    ];
    expect(validateWorkflow(bad)).toEqual(
      expect.arrayContaining([
        { code: 'invalid_name', name: '' },
        { code: 'invalid_color', color: 'red' },
      ]),
    );
    const many = Array.from({ length: 41 }, (_, i) => ({
      ...valid()[2]!,
      name: `S${i}`,
      position: i,
    }));
    expect(validateWorkflow([...valid(), ...many])).toContainEqual({
      code: 'too_many_states',
      max: 40,
    });
  });

  it('sorts by group then position', () => {
    const shuffled = [...valid()].reverse();
    expect(sortWorkflowStates(shuffled).map((s) => s.name)).toEqual([
      'Backlog',
      'Todo',
      'In Progress',
      'In Review',
      'Done',
      'Canceled',
    ]);
  });

  it('property: positionBetween is strictly between distinct neighbours', () => {
    fc.assert(
      fc.property(
        fc.double({ min: -1e6, max: 1e6, noNaN: true }),
        fc.double({ min: -1e6, max: 1e6, noNaN: true }),
        (a, b) => {
          const [lo, hi] = a < b ? [a, b] : [b, a];
          if (needsRebalance(lo, hi)) return;
          const mid = positionBetween(lo, hi);
          expect(mid).toBeGreaterThan(lo);
          expect(mid).toBeLessThan(hi);
          expect(positionBetween(null, lo)).toBeLessThan(lo);
          expect(positionBetween(hi, null)).toBeGreaterThan(hi);
        },
      ),
    );
    expect(positionBetween(null, null)).toBe(0);
    expect(needsRebalance(1, 1 + 1e-12)).toBe(true);
  });
});
