import type { AppContext } from '../context';
import type { Principal } from '../auth/principal';
import { RateLimitError } from '../lib/errors';
import type { RateLimitResult, RateLimitRule } from '../lib/rate-limit';

/** Rate-limit subject of a principal: the API key, else the user (same as REST `by: 'principal'`). */
export const principalSubject = (principal: Principal): string =>
  principal.apiKey?.id ?? principal.userId;

/** Consume `cost` units of `rule`; throws RATE_LIMITED (with retry-after) when exhausted. */
export async function consumeRate(
  app: Pick<AppContext, 'rateLimiter' | 'metrics'>,
  rule: RateLimitRule,
  subject: string,
  cost = 1,
): Promise<RateLimitResult> {
  const result = await app.rateLimiter.consume(rule, subject, cost);
  if (!result.allowed) {
    app.metrics.rateLimitedTotal.inc({ rule: rule.name });
    throw new RateLimitError(Math.max(1, Math.ceil(result.resetMs / 1000)));
  }
  return result;
}
