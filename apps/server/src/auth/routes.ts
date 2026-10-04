import { and, desc, eq, gt, isNull } from 'drizzle-orm';
import { z } from 'zod';
import {
  authResponse,
  changeEmailBody,
  changePasswordBody,
  emailBody,
  loginBody,
  magicLinkVerifyBody,
  meResponse,
  oauthProvidersResponse,
  okResponse,
  refreshBody,
  registerBody,
  resetPasswordBody,
  sessionSchema,
  tokenBody,
  updateProfileBody,
  userSchema,
  wsTicketResponse,
} from '@nexus/shared/contracts';
import { schema } from '@nexus/db';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { AppContext } from '../context';
import { AppError, AuthenticationError, NotFoundError } from '../lib/errors';
import { randomToken } from '../lib/crypto';
import { defineRoute, type AnyRoute } from '../http/route';
import { csrfValid } from '../http/plugins/auth';
import { recordAudit } from '../events/audit';
import { clearAuthCookies, ensureCsrfCookie, setAuthCookies } from './cookies';
import { COOKIE_CSRF, COOKIE_REFRESH } from './principal';
import {
  beginOAuth,
  completeOAuth,
  configuredProviders,
  safeRedirectPath,
  signupDefaults,
} from './oauth';
import * as auth from './service';
import {
  revokeAllSessions,
  revokeSession,
  rotateRefreshToken,
  type IssuedTokens,
} from './sessions';

const TAG = ['Auth'];
const ACCOUNT = ['Account'];
const OAUTH_BINDING_COOKIE = 'nx_oauth';
export const WS_TICKET_TTL_SECONDS = 30;

function respondWithTokens(
  ctx: AppContext,
  reply: FastifyReply,
  user: auth.UserRow,
  tokens: IssuedTokens,
  transport: 'cookie' | 'body',
) {
  if (transport === 'cookie') setAuthCookies(reply, ctx.env, tokens);
  return {
    user: auth.toUserDto(user),
    accessTokenExpiresAt: tokens.accessTokenExpiresAt.toISOString(),
    sessionExpiresAt: tokens.sessionExpiresAt.toISOString(),
    ...(transport === 'body'
      ? { accessToken: tokens.accessToken, refreshToken: tokens.refreshToken }
      : {}),
  };
}

/** Cookie-borne refresh/logout requests are state-changing: require the CSRF header. */
function assertCookieCsrf(req: FastifyRequest): void {
  if (!csrfValid(req)) throw new AppError('csrf_failed', 'Missing or invalid CSRF token');
}

export const authRoutes: AnyRoute[] = [
  defineRoute({
    method: 'GET',
    url: '/api/v1/auth/csrf',
    tags: TAG,
    summary: 'Get (or rotate) the CSRF token cookie',
    auth: 'none',
    response: { 200: z.object({ csrfToken: z.string() }) },
    handler: async ({ ctx, req, reply }) => ({
      csrfToken: ensureCsrfCookie(reply, ctx.env, false, req.cookies[COOKIE_CSRF]),
    }),
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/auth/register',
    tags: TAG,
    summary: 'Create an account',
    auth: 'none',
    body: registerBody,
    response: { 201: authResponse },
    handler: async ({ ctx, body, reply, meta }) => {
      const { user, tokens } = await auth.register(ctx, body, meta);
      reply.code(201);
      return respondWithTokens(ctx, reply, user, tokens, body.tokenTransport);
    },
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/auth/login',
    tags: TAG,
    summary: 'Sign in with email and password',
    auth: 'none',
    body: loginBody,
    response: { 200: authResponse },
    handler: async ({ ctx, body, reply, meta }) => {
      const { user, tokens } = await auth.login(ctx, body, meta);
      return respondWithTokens(ctx, reply, user, tokens, body.tokenTransport);
    },
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/auth/refresh',
    tags: TAG,
    summary: 'Rotate the refresh token and issue a new access token',
    description:
      'Refresh tokens are single-use. Reusing an already-rotated token outside a 30-second grace window revokes the whole session (theft detection).',
    auth: 'none',
    body: refreshBody.optional(),
    response: { 200: authResponse },
    handler: async ({ ctx, req, reply, body, meta }) => {
      const fromBody = body?.refreshToken;
      const raw = fromBody ?? req.cookies[COOKIE_REFRESH];
      if (!raw) throw new AuthenticationError('No refresh token');
      if (!fromBody) assertCookieCsrf(req);
      const outcome = await rotateRefreshToken(ctx, raw, meta);
      if (!outcome.ok) {
        if (!fromBody) clearAuthCookies(reply, ctx.env);
        throw new AuthenticationError(
          outcome.reason === 'reuse_detected'
            ? 'Session revoked: refresh token reuse detected'
            : 'Session expired, please sign in again',
          'session_expired',
        );
      }
      const user = await auth.getUser(ctx.db, outcome.userId);
      // A refresh token presented in the body implies a non-browser client: answer in the body.
      return respondWithTokens(ctx, reply, user, outcome.tokens, fromBody ? 'body' : 'cookie');
    },
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/auth/logout',
    tags: TAG,
    summary: 'Sign out of the current session',
    auth: 'optional',
    body: refreshBody.optional(),
    response: { 200: okResponse },
    handler: async ({ ctx, req, reply, principal, meta, body }) => {
      if (!body?.refreshToken && req.cookies[COOKIE_REFRESH]) assertCookieCsrf(req);
      if (principal?.sessionId) {
        await revokeSession(ctx, principal.userId, principal.sessionId, 'logout');
        await recordAudit(ctx.db, {
          organizationId: null,
          actor: { type: 'user', id: principal.userId },
          action: 'auth.logout',
          targetType: 'session',
          targetId: principal.sessionId,
          request: meta,
        });
      }
      clearAuthCookies(reply, ctx.env);
      return { ok: true as const };
    },
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/auth/logout-all',
    tags: TAG,
    summary: 'Sign out of every device (including this one)',
    auth: 'required',
    response: { 200: okResponse },
    handler: async ({ ctx, reply, principal, meta }) => {
      await ctx.db.transaction(async (tx) => {
        await revokeAllSessions(ctx, tx, principal.userId, 'logout_all');
        await recordAudit(tx, {
          organizationId: null,
          actor: { type: 'user', id: principal.userId },
          action: 'auth.logout_all',
          request: meta,
        });
      });
      clearAuthCookies(reply, ctx.env);
      return { ok: true as const };
    },
  }),

  defineRoute({
    method: 'GET',
    url: '/api/v1/auth/me',
    tags: TAG,
    summary: 'Current user, memberships and session',
    auth: 'required',
    allowApiKey: true,
    response: { 200: meResponse },
    handler: async ({ ctx, principal }) => {
      const [user, memberships] = await Promise.all([
        auth.getUser(ctx.db, principal.userId),
        auth.listMemberships(ctx.db, principal.userId),
      ]);
      let session = null;
      if (principal.sessionId) {
        const [s] = await ctx.db
          .select({ id: schema.sessions.id, expiresAt: schema.sessions.expiresAt })
          .from(schema.sessions)
          .where(eq(schema.sessions.id, principal.sessionId))
          .limit(1);
        if (s) session = { id: s.id, expiresAt: s.expiresAt.toISOString() };
      }
      const visible = principal.apiKey
        ? memberships.filter((m) => m.organizationId === principal.apiKey!.organizationId)
        : memberships;
      return { user: auth.toUserDto(user), memberships: visible, session };
    },
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/auth/verify-email',
    tags: TAG,
    summary: 'Confirm an email address with the emailed token',
    auth: 'none',
    body: tokenBody,
    response: { 200: z.object({ user: userSchema }) },
    handler: async ({ ctx, body, meta }) => ({
      user: auth.toUserDto(await auth.verifyEmail(ctx, body.token, meta)),
    }),
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/auth/verify-email/resend',
    tags: TAG,
    summary: 'Send a new verification email',
    auth: 'required',
    response: { 202: okResponse },
    handler: async ({ ctx, principal, reply }) => {
      await auth.resendVerification(ctx, principal.userId);
      reply.code(202);
      return { ok: true as const };
    },
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/auth/password/forgot',
    tags: TAG,
    summary: 'Request a password reset email',
    description:
      'Always returns 202 whether or not the account exists (prevents account enumeration).',
    auth: 'none',
    body: emailBody,
    response: { 202: okResponse },
    handler: async ({ ctx, body, meta, reply }) => {
      await auth.requestPasswordReset(ctx, body.email, meta);
      reply.code(202);
      return { ok: true as const };
    },
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/auth/password/reset',
    tags: TAG,
    summary: 'Set a new password with a reset token (signs out all sessions)',
    auth: 'none',
    body: resetPasswordBody,
    response: { 200: okResponse },
    handler: async ({ ctx, body, meta, reply }) => {
      await auth.resetPassword(ctx, body.token, body.password, meta);
      clearAuthCookies(reply, ctx.env);
      return { ok: true as const };
    },
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/auth/magic-link',
    tags: TAG,
    summary: 'Email a one-time sign-in link',
    auth: 'none',
    body: emailBody,
    response: { 202: okResponse },
    handler: async ({ ctx, body, meta, reply }) => {
      await auth.requestMagicLink(ctx, body.email, meta);
      reply.code(202);
      return { ok: true as const };
    },
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/auth/magic-link/verify',
    tags: TAG,
    summary: 'Sign in with a magic-link token',
    auth: 'none',
    body: magicLinkVerifyBody,
    response: { 200: authResponse },
    handler: async ({ ctx, body, meta, reply }) => {
      const { user, tokens } = await auth.loginWithMagicLink(
        ctx,
        body.token,
        body.rememberMe,
        meta,
      );
      return respondWithTokens(ctx, reply, user, tokens, body.tokenTransport);
    },
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/auth/email-change/confirm',
    tags: TAG,
    summary: 'Confirm an email change with the token sent to the new address',
    auth: 'none',
    body: tokenBody,
    response: { 200: z.object({ user: userSchema }) },
    handler: async ({ ctx, body, meta }) => ({
      user: auth.toUserDto(await auth.confirmEmailChange(ctx, body.token, meta)),
    }),
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/auth/ws-ticket',
    tags: TAG,
    summary: 'Issue a single-use, 30-second ticket for opening a WebSocket connection',
    auth: 'required',
    response: { 200: wsTicketResponse },
    handler: async ({ ctx, principal }) => {
      const ticket = randomToken(32);
      const expiresAt = new Date(ctx.clock.now().getTime() + WS_TICKET_TTL_SECONDS * 1000);
      await ctx.redis.set(
        `wsticket:${ticket}`,
        JSON.stringify({ userId: principal.userId, sessionId: principal.sessionId }),
        'EX',
        WS_TICKET_TTL_SECONDS,
      );
      const url = new URL('/ws', ctx.env.API_PUBLIC_URL);
      url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
      return { ticket, expiresAt: expiresAt.toISOString(), url: url.toString() };
    },
  }),

  // ------------------------------------------------------------------------------ OAuth
  defineRoute({
    method: 'GET',
    url: '/api/v1/auth/oauth/providers',
    tags: TAG,
    summary: 'List configured OAuth providers',
    auth: 'none',
    response: { 200: oauthProvidersResponse },
    handler: async ({ ctx }) => ({
      providers: [...configuredProviders(ctx).values()].map((p) => ({ id: p.id, name: p.name })),
    }),
  }),

  defineRoute({
    method: 'GET',
    url: '/api/v1/auth/oauth/:provider/start',
    tags: TAG,
    summary: 'Begin an OAuth sign-in (redirects to the provider)',
    auth: 'none',
    params: z.object({ provider: z.string().max(32) }),
    query: z.object({
      redirectTo: z.string().max(512).optional(),
      /** Browser language / IANA time zone: profile defaults if the sign-in creates the account. */
      locale: z.string().max(8).optional(),
      timezone: z.string().max(64).optional(),
    }),
    response: { 200: z.object({}) },
    handler: async ({ ctx, params, query, reply }) => {
      const provider = configuredProviders(ctx).get(params.provider);
      if (!provider) throw new NotFoundError('OAuth provider');
      const { url, browserBinding } = await beginOAuth(
        ctx,
        provider,
        query.redirectTo,
        signupDefaults(query),
      );
      reply.setCookie(OAUTH_BINDING_COOKIE, browserBinding, {
        httpOnly: true,
        secure: ctx.env.cookieSecure,
        sameSite: 'lax',
        path: '/api/v1/auth/oauth',
        maxAge: 600,
      });
      return reply.redirect(url, 302);
    },
  }),

  defineRoute({
    method: 'GET',
    url: '/api/v1/auth/oauth/:provider/callback',
    tags: TAG,
    summary: 'OAuth redirect target',
    auth: 'none',
    params: z.object({ provider: z.string().max(32) }),
    query: z.object({
      code: z.string().max(2048).optional(),
      state: z.string().max(256).optional(),
      error: z.string().max(256).optional(),
    }),
    response: { 200: z.object({}) },
    handler: async ({ ctx, params, query, req, reply, meta }) => {
      const provider = configuredProviders(ctx).get(params.provider);
      const loginUrl = new URL('/login', ctx.env.APP_URL);
      if (!provider || !query.code || !query.state || query.error) {
        loginUrl.searchParams.set('error', 'oauth_failed');
        return reply.redirect(loginUrl.toString(), 302);
      }
      try {
        const { tokens, redirectTo } = await completeOAuth(
          ctx,
          provider,
          {
            code: query.code,
            state: query.state,
            browserBinding: req.cookies[OAUTH_BINDING_COOKIE],
          },
          meta,
        );
        setAuthCookies(reply, ctx.env, tokens);
        reply.clearCookie(OAUTH_BINDING_COOKIE, { path: '/api/v1/auth/oauth' });
        const appOrigin = new URL(ctx.env.APP_URL).origin;
        const target = new URL(safeRedirectPath(redirectTo), ctx.env.APP_URL);
        // Defense in depth: never leave the app's origin, whatever the stored path resolves to.
        return reply.redirect(
          target.origin === appOrigin ? target.toString() : `${appOrigin}/`,
          302,
        );
      } catch (err) {
        req.log.warn({ err }, 'oauth callback failed');
        loginUrl.searchParams.set('error', 'oauth_failed');
        return reply.redirect(loginUrl.toString(), 302);
      }
    },
  }),

  defineRoute({
    method: 'GET',
    url: '/api/v1/auth/oauth/dev/authorize',
    tags: TAG,
    summary: 'Development OAuth provider authorization page',
    hidden: true,
    auth: 'none',
    query: z.object({
      state: z.string().max(256),
      redirect_uri: z.string().max(1024),
      email: z.email().optional(),
      name: z.string().max(120).optional(),
    }),
    response: { 200: z.object({}) },
    handler: async ({ ctx, query, reply }) => {
      if (!ctx.env.OAUTH_DEV_PROVIDER || ctx.env.isProd) throw new NotFoundError('OAuth provider');
      const expected = `${ctx.env.API_PUBLIC_URL.replace(/\/$/, '')}/api/v1/auth/oauth/dev/callback`;
      if (query.redirect_uri !== expected) throw new NotFoundError('OAuth client');
      if (query.email) {
        const code = Buffer.from(JSON.stringify({ email: query.email, name: query.name })).toString(
          'base64url',
        );
        const target = new URL(expected);
        target.searchParams.set('code', code);
        target.searchParams.set('state', query.state);
        return reply.redirect(target.toString(), 302);
      }
      reply.type('text/html; charset=utf-8');
      return reply.send(
        `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Dev SSO</title></head><body style="font-family:sans-serif;max-width:420px;margin:60px auto">
<h1>Dev SSO</h1><p>Simulated identity provider for local development.</p>
<form method="get"><input type="hidden" name="state" value="${encodeURIComponent(query.state)}"><input type="hidden" name="redirect_uri" value="${expected}">
<label>Email <input name="email" type="email" required></label><br><br><label>Name <input name="name"></label><br><br><button type="submit">Continue</button></form></body></html>`,
      );
    },
  }),

  // ---------------------------------------------------------------------------- Account
  defineRoute({
    method: 'PATCH',
    url: '/api/v1/account/profile',
    tags: ACCOUNT,
    summary: 'Update profile and preferences',
    auth: 'required',
    body: updateProfileBody,
    response: { 200: z.object({ user: userSchema }) },
    handler: async ({ ctx, principal, body }) => ({
      user: auth.toUserDto(await auth.updateProfile(ctx, principal.userId, body)),
    }),
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/account/password',
    tags: ACCOUNT,
    summary: 'Change password (optionally signing out other devices)',
    auth: 'required',
    body: changePasswordBody,
    response: { 200: okResponse },
    handler: async ({ ctx, principal, body, meta }) => {
      await auth.changePassword(ctx, principal.userId, principal.sessionId, body, meta);
      return { ok: true as const };
    },
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/account/email',
    tags: ACCOUNT,
    summary: 'Request an email change (confirmation sent to the new address)',
    auth: 'required',
    body: changeEmailBody,
    response: { 202: okResponse },
    handler: async ({ ctx, principal, body, meta, reply }) => {
      await auth.requestEmailChange(ctx, principal.userId, body, meta);
      reply.code(202);
      return { ok: true as const };
    },
  }),

  defineRoute({
    method: 'GET',
    url: '/api/v1/account/sessions',
    tags: ACCOUNT,
    summary: 'List active sessions (devices)',
    auth: 'required',
    response: { 200: z.object({ data: z.array(sessionSchema) }) },
    handler: async ({ ctx, principal }) => {
      const rows = await ctx.db
        .select()
        .from(schema.sessions)
        .where(
          and(
            eq(schema.sessions.userId, principal.userId),
            isNull(schema.sessions.revokedAt),
            gt(schema.sessions.expiresAt, ctx.clock.now()),
          ),
        )
        .orderBy(desc(schema.sessions.lastUsedAt))
        .limit(100);
      return {
        data: rows.map((s) => ({
          id: s.id,
          current: s.id === principal.sessionId,
          userAgent: s.userAgent,
          deviceLabel: s.deviceLabel,
          ipAddress: s.ipAddress,
          createdAt: s.createdAt.toISOString(),
          lastUsedAt: s.lastUsedAt.toISOString(),
          expiresAt: s.expiresAt.toISOString(),
          rememberMe: s.rememberMe,
        })),
      };
    },
  }),

  defineRoute({
    method: 'DELETE',
    url: '/api/v1/account/sessions/:sessionId',
    tags: ACCOUNT,
    summary: 'Sign out a specific device',
    auth: 'required',
    params: z.object({ sessionId: z.uuid() }),
    response: { 204: z.null() },
    handler: async ({ ctx, principal, params, meta, reply }) => {
      const revoked = await revokeSession(ctx, principal.userId, params.sessionId, 'user_revoked');
      if (!revoked) throw new NotFoundError('Session');
      await recordAudit(ctx.db, {
        organizationId: null,
        actor: { type: 'user', id: principal.userId },
        action: 'auth.session_revoked',
        targetType: 'session',
        targetId: params.sessionId,
        request: meta,
      });
      if (params.sessionId === principal.sessionId) clearAuthCookies(reply, ctx.env);
      reply.code(204);
    },
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/account/sessions/revoke-others',
    tags: ACCOUNT,
    summary: 'Sign out every other device (e.g. after suspicious activity)',
    auth: 'required',
    response: { 200: z.object({ revoked: z.number().int() }) },
    handler: async ({ ctx, principal, meta }) => {
      const revoked = await ctx.db.transaction(async (tx) => {
        const n = await revokeAllSessions(
          ctx,
          tx,
          principal.userId,
          'suspicious_activity',
          principal.sessionId,
        );
        await recordAudit(tx, {
          organizationId: null,
          actor: { type: 'user', id: principal.userId },
          action: 'auth.logout_all',
          metadata: { keptCurrent: true, revoked: n },
          request: meta,
        });
        return n;
      });
      return { revoked };
    },
  }),
];
