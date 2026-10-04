import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { escapeLike } from './sql';

/** Reference LIKE matcher (default escape character `\`), for checking escaped patterns. */
function like(text: string, pattern: string): boolean {
  let re = '';
  for (let i = 0; i < pattern.length; i++) {
    const c = pattern[i]!;
    if (c === '\\') re += (pattern[++i] ?? '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    else if (c === '%') re += '[\\s\\S]*';
    else if (c === '_') re += '[\\s\\S]';
    else re += c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${re}$`).test(text);
}

describe('escapeLike', () => {
  it('escapes wildcards and the escape character', () => {
    expect(escapeLike('50%_off\\now')).toBe('50\\%\\_off\\\\now');
  });

  it('an escaped value only matches itself, and is found inside any text containing it', () => {
    fc.assert(
      fc.property(fc.string(), fc.string(), fc.string(), (value, before, after) => {
        expect(like(value, escapeLike(value))).toBe(true);
        expect(like(`${before}${value}${after}`, `%${escapeLike(value)}%`)).toBe(true);
      }),
    );
    fc.assert(
      fc.property(fc.string(), fc.string(), (value, other) => {
        fc.pre(value !== other);
        expect(like(other, escapeLike(value))).toBe(false);
      }),
    );
  });
});
