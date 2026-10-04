import { describe, expect, it } from 'vitest';
import { isDependencyUnavailable, mapDependencyError } from './dependency-errors';
import { ServiceUnavailableError } from './errors';

const withCode = (code: string) => Object.assign(new Error('connect failed'), { code });

describe('dependency error mapping', () => {
  it.each([
    withCode('ECONNREFUSED'),
    withCode('ECONNRESET'),
    Object.assign(new Error('x'), { name: 'MaxRetriesPerRequestError' }),
    new Error('Connection is closed.'),
    new Error("Stream isn't writeable and enableOfflineQueue options is false"),
    new Error('Connection terminated unexpectedly'),
    new Error('timeout exceeded when trying to connect'),
    new Error('Failed query', { cause: withCode('ETIMEDOUT') }),
  ])('recognizes %s', (err) => {
    expect(isDependencyUnavailable(err)).toBe(true);
    expect(mapDependencyError(err)).toBeInstanceOf(ServiceUnavailableError);
  });

  it.each([
    new Error('boom'),
    new TypeError('x is undefined'),
    Object.assign(new Error('dup'), { code: '23505' }),
    null,
    'string error',
  ])('leaves application errors alone: %s', (err) => {
    expect(isDependencyUnavailable(err)).toBe(false);
    expect(mapDependencyError(err)).toBe(err);
  });

  it('does not loop on cyclic cause chains', () => {
    const a: Error & { cause?: unknown } = new Error('a');
    a.cause = a;
    expect(isDependencyUnavailable(a)).toBe(false);
  });
});
