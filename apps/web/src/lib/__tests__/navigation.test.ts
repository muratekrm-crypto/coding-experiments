import { describe, expect, it } from 'vitest';
import { safeNext } from '@/lib/utils/navigation';

/**
 * Regression (security review SR-01): dot segments used to normalize a same-origin looking
 * path into a protocol-relative URL ("/..//evil.example" → "//evil.example"), which the router
 * then resolved to another host after sign-in.
 */
describe('safeNext rejects paths that normalize to another host', () => {
  it.each([
    '/..//evil.example',
    '/.//evil.example/x',
    '/a/..//evil.example',
    '/%2e%2e//evil.example',
    '/%2E%2E//evil.example?x=1',
    '/./..//evil.example#y',
  ])('%s → /', (input) => {
    expect(safeNext(input)).toBe('/');
    expect(safeNext(input, '/fallback')).toBe('/fallback');
  });

  it('keeps legitimate paths (also after harmless normalization)', () => {
    expect(safeNext('/acme/issue/ENG-1?tab=activity#c1')).toBe('/acme/issue/ENG-1?tab=activity#c1');
    expect(safeNext('/acme/./inbox')).toBe('/acme/inbox');
    expect(safeNext('/acme/docs/../inbox')).toBe('/acme/inbox');
  });

  it('every accepted value stays on the app origin', () => {
    const inputs = ['/', '/x', '/..//a.b', '/./', '/a//b', '//a', '/\\a', '/%2F%2Fa', '/..%2F/a'];
    for (const input of inputs) {
      const out = safeNext(input);
      expect(new URL(out, 'https://app.example').origin, input).toBe('https://app.example');
    }
  });
});
