import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { AppContext } from '../../context';
import { authenticateAccessToken, authenticateApiKey } from '../../auth/authenticate';
import {
  API_KEY_PREFIX,
  COOKIE_ACCESS,
  COOKIE_CSRF,
  CSRF_HEADER,
  type Principal,
} from '../../auth/principal';
import { AppError, AuthenticationError } from '../../lib/errors';
import { safeEqual } from '../../lib/crypto';
import { RATE_LIMITS } from '../../lib/rate-limit';

declare module 'fastify' {
  interface FastifyRequest {
    principal: Principal | null;
    /** Why authentication failed (surfaced only if the route requires auth). */
    authError: AppError | null;
  }
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export function isSafeMethod(method: string): boolean {
  return SAFE_METHODS.has(method.toUpperCase());
}

/** Double-submit CSRF check for cookie-authenticated, state-changing requests. */
export function csrfValid(req: FastifyRequest): boolean {
  const cookie = req.cookies[COOKIE_CSRF];
  const header = req.headers[CSRF_HEADER];
  return (
    typeof cookie === 'string' &&
    cookie.length >= 16 &&
    typeof header === 'string' &&
    safeEqual(cookie, header)
  );
}

/**
 * Authentication hook. Credentials, in priority order:
 *   1. `Authorization: Bearer nxk_…`   — organization API key
 *   2. `Authorization: Bearer <jwt>`   — access token (non-browser clients)
 *   3. `nx_at` cookie                  — browser session (requires CSRF header on unsafe methods)
 * Failures do not reject here: routes declaring `auth: 'required'` raise `req.authError`.
 */
export async function registerAuth(app: FastifyInstance, ctx: AppContext): Promise<void> {
  app.decorateRequest('principal', null);
  app.decorateRequest('authError', null);

  app.addHook('preHandler', async (req, reply) => {
    req.principal = null;
    req.authError = null;
    const header = req.headers.authorization;
    let result;
    if (typeof header === 'string' && header.length > 0) {
      const match = /^Bearer\s+(\S+)$/i.exec(header);
      if (!match) {
        req.authError = new AuthenticationError('Malformed Authorization header');
      } else if (match[1]!.startsWith(API_KEY_PREFIX)) {
        result = await authenticateApiKey(ctx, match[1]!, req.ip ?? null);
      } else {
        result = await authenticateAccessToken(ctx, match[1]!, 'bearer');
      }
    } else {
      const cookie = req.cookies[COOKIE_ACCESS];
      if (cookie) result = await authenticateAccessToken(ctx, cookie, 'cookie');
    }

    if (result?.ok) {
      if (result.principal.via === 'cookie' && !isSafeMethod(req.method) && !csrfValid(req)) {
        req.authError = new AppError('csrf_failed', 'Missing or invalid CSRF token');
      } else {
        req.principal = result.principal;
      }
    } else if (result && !result.ok) {
      req.authError =
        result.reason === 'expired'
          ? new AuthenticationError('Access token expired', 'session_expired')
          : new AuthenticationError(
              result.reason === 'revoked' ? 'Session has been revoked' : 'Invalid credentials',
            );
    }

    // Global per-principal (or per-IP for anonymous callers) request budget.
    const routeUrl = req.routeOptions.url ?? '';
    if (routeUrl.startsWith('/api/') && ctx.env.RATE_LIMIT_ENABLED) {
      const principal = req.principal;
      const rule = principal ? RATE_LIMITS.api : RATE_LIMITS.apiAnonymousIp;
      const subject = principal
        ? (principal.apiKey?.id ?? principal.userId)
        : (req.ip ?? 'unknown');
      const r = await ctx.rateLimiter.consume(rule, subject);
      if (!r.allowed) {
        ctx.metrics.rateLimitedTotal.inc({ rule: rule.name });
        const retry = Math.max(1, Math.ceil(r.resetMs / 1000));
        reply.header('Retry-After', String(retry));
        throw new AppError('rate_limited', 'Too many requests, please slow down', {
          retryAfterSeconds: retry,
        });
      }
    }
  });
}
