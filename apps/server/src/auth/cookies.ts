import type { FastifyReply } from 'fastify';
import type { Env } from '../config/env';
import { randomToken } from '../lib/crypto';
import { COOKIE_ACCESS, COOKIE_CSRF, COOKIE_REFRESH } from './principal';
import type { IssuedTokens } from './sessions';

const REFRESH_PATH = '/api/v1/auth';

function base(env: Env) {
  return {
    secure: env.cookieSecure,
    sameSite: 'lax' as const,
    domain: env.COOKIE_DOMAIN || undefined,
  };
}

/**
 * Browser token transport:
 *  - nx_at  access token, httpOnly, path "/", lifetime of the access token
 *  - nx_rt  refresh token, httpOnly, path "/api/v1/auth" (never sent to other endpoints);
 *           persistent only with "remember me", otherwise a browser-session cookie
 *  - nx_csrf  double-submit CSRF token, readable by JS, sent back as the x-csrf-token header
 */
export function setAuthCookies(reply: FastifyReply, env: Env, tokens: IssuedTokens): void {
  const b = base(env);
  reply.setCookie(COOKIE_ACCESS, tokens.accessToken, {
    ...b,
    httpOnly: true,
    path: '/',
    expires: tokens.accessTokenExpiresAt,
  });
  reply.setCookie(COOKIE_REFRESH, tokens.refreshToken, {
    ...b,
    httpOnly: true,
    path: REFRESH_PATH,
    ...(tokens.rememberMe ? { expires: tokens.sessionExpiresAt } : {}),
  });
  ensureCsrfCookie(reply, env, true);
}

export function ensureCsrfCookie(
  reply: FastifyReply,
  env: Env,
  rotate = false,
  existing?: string,
): string {
  if (existing && !rotate) return existing;
  const token = randomToken(24);
  reply.setCookie(COOKIE_CSRF, token, { ...base(env), httpOnly: false, path: '/' });
  return token;
}

export function clearAuthCookies(reply: FastifyReply, env: Env): void {
  const b = base(env);
  reply.clearCookie(COOKIE_ACCESS, { ...b, path: '/' });
  reply.clearCookie(COOKIE_REFRESH, { ...b, path: REFRESH_PATH });
}
