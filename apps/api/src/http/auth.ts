import {
  AuthenticationError,
  CsrfError,
  hmacSha256,
  loadPrincipal,
  NotFoundError,
  randomToken,
  safeEqual,
  services,
  type Actor,
  type Config,
  type CoreDeps,
  type OrgContext,
} from '@nexus/core';
import type { ApiKeyScope } from '@nexus/shared';
import type { FastifyReply, FastifyRequest } from 'fastify';

/*
 * Request authentication.
 *
 * Browsers use HttpOnly cookies: a short-lived access token (`nexus_at`) and a rotating
 * refresh token scoped to the auth endpoints (`nexus_rt`). Because cookies are sent
 * automatically, every state-changing cookie-authenticated request must also carry the
 * `x-csrf-token` header: a value readable only by same-origin script and bound to the
 * session by an HMAC, so it can be neither read nor forged cross-site.
 *
 * Other clients send `Authorization: Bearer <access token>` or `Bearer nxk_...` (API
 * key); those requests never rely on ambient credentials and skip the CSRF check.
 */

export const COOKIE_ACCESS = 'nexus_at';
export const COOKIE_REFRESH = 'nexus_rt';
export const COOKIE_CSRF = 'nexus_csrf';
export const COOKIE_OAUTH_STATE = 'nexus_oauth';
export const CSRF_HEADER = 'x-csrf-token';
const REFRESH_PATH = '/api/v1/auth';

export type AuthState =
  | { kind: 'session'; userId: string; sessionId: string; viaCookie: boolean }
  | { kind: 'apiKey'; userId: string; apiKeyId: string; orgId: string; scopes: ApiKeyScope[] };

// ---------------------------------------------------------------------------
// CSRF
// ---------------------------------------------------------------------------

export function csrfTokenFor(secret: string, sessionId: string): string {
  const nonce = randomToken(16);
  const mac = hmacSha256(secret, `csrf:${sessionId}:${nonce}`).toString('base64url');
  return `${nonce}.${mac}`;
}

export function csrfTokenValid(
  secret: string,
  sessionId: string,
  token: string | undefined,
): boolean {
  if (!token || token.length > 200) return false;
  const dot = token.indexOf('.');
  if (dot <= 0) return false;
  const nonce = token.slice(0, dot);
  const expected = hmacSha256(secret, `csrf:${sessionId}:${nonce}`).toString('base64url');
  return safeEqual(token.slice(dot + 1), expected);
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function headerValue(req: FastifyRequest, name: string): string | undefined {
  const v = req.headers[name];
  return Array.isArray(v) ? v[0] : v;
}

// ---------------------------------------------------------------------------
// Cookies
// ---------------------------------------------------------------------------

export function setSessionCookies(
  reply: FastifyReply,
  config: Config,
  tokens: services.sessions.SessionTokens,
): string {
  const secure = config.cookies.secure;
  const domain = config.cookies.domain;
  const base = { secure, httpOnly: true, ...(domain ? { domain } : {}) } as const;
  // Remember-me sessions survive browser restarts; others end with the browser session.
  const persistent = tokens.rememberMe ? { expires: tokens.sessionExpiresAt } : {};
  reply.setCookie(COOKIE_ACCESS, tokens.accessToken, {
    ...base,
    sameSite: 'lax',
    path: '/',
    maxAge: config.auth.accessTokenTtlSeconds,
  });
  reply.setCookie(COOKIE_REFRESH, tokens.refreshToken, {
    ...base,
    sameSite: 'strict',
    path: REFRESH_PATH,
    ...persistent,
  });
  const csrf = csrfTokenFor(config.auth.secret, tokens.sessionId);
  reply.setCookie(COOKIE_CSRF, csrf, {
    secure,
    httpOnly: false,
    sameSite: 'lax',
    path: '/',
    ...(domain ? { domain } : {}),
    ...persistent,
  });
  return csrf;
}

export function clearSessionCookies(reply: FastifyReply, config: Config): void {
  const domain = config.cookies.domain ? { domain: config.cookies.domain } : {};
  reply.clearCookie(COOKIE_ACCESS, { path: '/', ...domain });
  reply.clearCookie(COOKIE_REFRESH, { path: REFRESH_PATH, ...domain });
  reply.clearCookie(COOKIE_CSRF, { path: '/', ...domain });
}

// ---------------------------------------------------------------------------
// Resolution
// ---------------------------------------------------------------------------

/**
 * Identifies the caller from the request, or null for anonymous requests. Presenting
 * invalid credentials is an error (401) rather than silently anonymous, so clients
 * learn to refresh instead of seeing confusingly empty responses.
 */
export async function resolveAuth(
  deps: CoreDeps,
  validator: services.sessions.SessionValidator,
  req: FastifyRequest,
): Promise<AuthState | null> {
  const authorization = headerValue(req, 'authorization');
  if (authorization) {
    const match = /^Bearer\s+(\S+)$/i.exec(authorization);
    if (!match) throw new AuthenticationError('TOKEN_INVALID', 'Malformed Authorization header');
    const token = match[1] as string;
    if (token.startsWith('nxk_')) {
      const key = await services.apiKeys.authenticateApiKey(deps, token, req.ip);
      if (!key) throw new AuthenticationError('TOKEN_INVALID', 'Invalid API key');
      return {
        kind: 'apiKey',
        userId: key.userId,
        apiKeyId: key.id,
        orgId: key.orgId,
        scopes: key.scopes,
      };
    }
    const session = await validator.validate(token);
    return { kind: 'session', ...session, viaCookie: false };
  }
  const cookie = req.cookies[COOKIE_ACCESS];
  if (!cookie) return null;
  const session = await validator.validate(cookie);
  return { kind: 'session', ...session, viaCookie: true };
}

export function assertCsrf(deps: CoreDeps, req: FastifyRequest, auth: AuthState | null): void {
  if (!auth || auth.kind !== 'session' || !auth.viaCookie || SAFE_METHODS.has(req.method)) return;
  const header = headerValue(req, CSRF_HEADER);
  const cookie = req.cookies[COOKIE_CSRF];
  if (
    !header ||
    header !== cookie ||
    !csrfTokenValid(deps.config.auth.secret, auth.sessionId, header)
  ) {
    throw new CsrfError();
  }
}

export function actorFor(req: FastifyRequest, auth: AuthState | null): Actor {
  return {
    type: auth?.kind === 'apiKey' ? 'API_KEY' : 'USER',
    userId: auth?.userId ?? null,
    ...(auth?.kind === 'apiKey' ? { apiKeyId: auth.apiKeyId } : {}),
    ip: req.ip,
    userAgent: headerValue(req, 'user-agent') ?? null,
    requestId: req.id,
  };
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Builds the organization context for `:org` (UUID or slug). Non-members — and API keys
 * of other organizations — get the same 404 as a non-existent organization.
 */
export async function resolveOrgContext(
  deps: CoreDeps,
  req: FastifyRequest,
  auth: AuthState,
  orgRef: string,
): Promise<OrgContext> {
  const orgId = UUID_RE.test(orgRef)
    ? orgRef.toLowerCase()
    : ((
        await deps.db.organization.findFirst({
          where: { slug: orgRef.toLowerCase(), deletedAt: null },
          select: { id: true },
        })
      )?.id ?? null);
  if (!orgId) throw new NotFoundError('Organization');
  if (auth.kind === 'apiKey' && auth.orgId !== orgId) throw new NotFoundError('Organization');
  const loaded = await loadPrincipal(
    deps.db,
    auth.userId,
    orgId,
    auth.kind === 'apiKey' ? auth.scopes : null,
  );
  if (!loaded) throw new NotFoundError('Organization');
  return { orgId, principal: loaded.principal, actor: actorFor(req, auth) };
}
