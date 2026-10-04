import {
  AuthenticationError,
  NotFoundError,
  randomToken,
  signValue,
  services,
  type CoreDeps,
} from '@nexus/core';
import {
  authResultSchema,
  forgotPasswordSchema,
  loginBodySchema,
  magicLinkConsumeSchema,
  magicLinkRequestSchema,
  oauthProviderSchema,
  realtimeTicketSchema,
  registerBodySchema,
  resetPasswordSchema,
  tokenBodySchema,
} from '@nexus/shared/schemas';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import {
  clearSessionCookies,
  COOKIE_OAUTH_STATE,
  COOKIE_REFRESH,
  csrfTokenFor,
  setSessionCookies,
} from '../http/auth.js';
import { route, type AnyRoute } from '../http/route.js';

/*
 * Authentication endpoints. Successful sign-ins set the session cookies and return the
 * CSRF token in the body as well (the SPA keeps it in memory; the readable cookie is the
 * fallback after a reload).
 */

const authResponse = authResultSchema.extend({ csrfToken: z.string() });

export function meta(req: FastifyRequest): services.sessions.ClientMeta {
  const ua = req.headers['user-agent'];
  return { ip: req.ip, userAgent: Array.isArray(ua) ? ua[0] : (ua ?? null) };
}

const WS_TICKET_TTL_MS = 60_000;

export function authRoutes(deps: CoreDeps): AnyRoute[] {
  const respond = (reply: FastifyReply, outcome: services.auth.AuthOutcome) => {
    const csrfToken = setSessionCookies(reply, deps.config, outcome.tokens);
    return { ...outcome.result, csrfToken };
  };
  return [
    route({
      method: 'POST',
      path: '/api/v1/auth/register',
      operationId: 'register',
      summary: 'Create an account (optionally accepting an invitation)',
      tags: ['Auth'],
      auth: 'none',
      body: registerBodySchema,
      response: authResponse,
      status: 201,
      handler: async ({ req, reply, body }) =>
        respond(reply, await services.auth.register(deps, body, meta(req))),
    }),
    route({
      method: 'POST',
      path: '/api/v1/auth/login',
      operationId: 'login',
      summary: 'Sign in with email and password',
      tags: ['Auth'],
      auth: 'none',
      body: loginBodySchema,
      response: authResponse,
      handler: async ({ req, reply, body }) =>
        respond(reply, await services.auth.login(deps, body, meta(req))),
    }),
    route({
      method: 'POST',
      path: '/api/v1/auth/logout',
      operationId: 'logout',
      summary: 'Sign out of the current session',
      tags: ['Auth'],
      auth: 'user',
      handler: async ({ req, reply, auth }) => {
        if (auth?.kind === 'session')
          await services.auth.logout(deps, auth.sessionId, auth.userId, meta(req));
        clearSessionCookies(reply, deps.config);
      },
    }),
    route({
      method: 'POST',
      path: '/api/v1/auth/refresh',
      operationId: 'refreshSession',
      summary: 'Rotate the refresh token and issue a new access token',
      tags: ['Auth'],
      auth: 'none',
      body: z.strictObject({ refreshToken: z.string().min(20).max(200).optional() }).optional(),
      response: z.object({
        accessTokenExpiresAt: z.string(),
        csrfToken: z.string().optional(),
        accessToken: z.string().optional(),
        refreshToken: z.string().optional(),
      }),
      handler: async ({ req, reply, body }) => {
        const fromBody = body?.refreshToken;
        const raw = fromBody ?? req.cookies[COOKIE_REFRESH];
        if (!raw) throw new AuthenticationError('UNAUTHENTICATED', 'No refresh token');
        try {
          const tokens = await services.sessions.rotateRefreshToken(deps, raw, meta(req));
          if (fromBody) {
            // Non-browser clients manage tokens themselves; no cookies are set.
            return {
              accessTokenExpiresAt: tokens.accessTokenExpiresAt.toISOString(),
              accessToken: tokens.accessToken,
              refreshToken: tokens.refreshToken,
            };
          }
          const csrfToken = setSessionCookies(reply, deps.config, tokens);
          return { accessTokenExpiresAt: tokens.accessTokenExpiresAt.toISOString(), csrfToken };
        } catch (err) {
          // A dead session must not leave stale cookies behind (except a benign race).
          if (
            !fromBody &&
            err instanceof AuthenticationError &&
            err.code !== 'REFRESH_TOKEN_ROTATED'
          )
            clearSessionCookies(reply, deps.config);
          throw err;
        }
      },
    }),
    route({
      method: 'GET',
      path: '/api/v1/auth/csrf',
      operationId: 'getCsrfToken',
      summary: 'Issue a fresh CSRF token for the current cookie session',
      tags: ['Auth'],
      auth: 'user',
      response: z.object({ csrfToken: z.string() }),
      handler: async ({ reply, auth }) => {
        if (auth?.kind !== 'session')
          throw new AuthenticationError('UNAUTHENTICATED', 'Session required');
        const csrfToken = csrfTokenFor(deps.config.auth.secret, auth.sessionId);
        reply.setCookie('nexus_csrf', csrfToken, {
          path: '/',
          sameSite: 'lax',
          secure: deps.config.cookies.secure,
          httpOnly: false,
          ...(deps.config.cookies.domain ? { domain: deps.config.cookies.domain } : {}),
        });
        return { csrfToken };
      },
    }),
    route({
      method: 'POST',
      path: '/api/v1/auth/verify-email',
      operationId: 'verifyEmail',
      summary: 'Confirm an email address with the emailed token',
      tags: ['Auth'],
      auth: 'none',
      body: tokenBodySchema,
      handler: async ({ req, body }) => {
        await services.auth.verifyEmail(deps, body.token, meta(req));
      },
    }),
    route({
      method: 'POST',
      path: '/api/v1/auth/verify-email/resend',
      operationId: 'resendVerification',
      summary: 'Send a new verification email',
      tags: ['Auth'],
      auth: 'user',
      handler: async ({ req, auth }) => {
        await services.auth.resendVerification(deps, auth!.userId, meta(req));
      },
    }),
    route({
      method: 'POST',
      path: '/api/v1/auth/forgot-password',
      operationId: 'forgotPassword',
      summary: 'Request a password reset email (always answers 204)',
      tags: ['Auth'],
      auth: 'none',
      body: forgotPasswordSchema,
      handler: async ({ req, body }) => {
        await services.auth.requestPasswordReset(deps, body.email, meta(req));
      },
    }),
    route({
      method: 'POST',
      path: '/api/v1/auth/reset-password',
      operationId: 'resetPassword',
      summary: 'Set a new password with a reset token (signs out all sessions)',
      tags: ['Auth'],
      auth: 'none',
      body: resetPasswordSchema,
      handler: async ({ req, body }) => {
        await services.auth.resetPassword(deps, body.token, body.password, meta(req));
      },
    }),
    route({
      method: 'POST',
      path: '/api/v1/auth/magic-link',
      operationId: 'requestMagicLink',
      summary: 'Email a one-time sign-in link (always answers 204)',
      tags: ['Auth'],
      auth: 'none',
      body: magicLinkRequestSchema,
      handler: async ({ req, body }) => {
        await services.auth.requestMagicLink(deps, body.email, meta(req));
      },
    }),
    route({
      method: 'POST',
      path: '/api/v1/auth/magic-link/consume',
      operationId: 'consumeMagicLink',
      summary: 'Sign in with a magic-link token',
      tags: ['Auth'],
      auth: 'none',
      body: magicLinkConsumeSchema,
      response: authResponse,
      handler: async ({ req, reply, body }) =>
        respond(
          reply,
          await services.auth.consumeMagicLink(deps, body.token, body.rememberMe, meta(req)),
        ),
    }),
    route({
      method: 'POST',
      path: '/api/v1/auth/confirm-email-change',
      operationId: 'confirmEmailChange',
      summary: 'Confirm a pending email change',
      tags: ['Auth'],
      auth: 'none',
      body: tokenBodySchema,
      handler: async ({ req, body }) => {
        await services.auth.confirmEmailChange(deps, body.token, meta(req));
      },
    }),
    route({
      method: 'POST',
      path: '/api/v1/realtime/ticket',
      operationId: 'createRealtimeTicket',
      summary: 'Short-lived ticket for authenticating a WebSocket connection without cookies',
      tags: ['Realtime'],
      auth: 'user',
      response: realtimeTicketSchema,
      handler: async ({ auth }) => {
        if (auth?.kind !== 'session')
          throw new AuthenticationError('UNAUTHENTICATED', 'Session required');
        const expiresAt = new Date(deps.now().getTime() + WS_TICKET_TTL_MS);
        // Single-use: the nonce is claimed in Redis when the socket connects.
        const ticket = signValue(
          JSON.stringify({
            u: auth.userId,
            s: auth.sessionId,
            n: randomToken(12),
            exp: expiresAt.getTime(),
          }),
          deps.config.auth.secret,
          'ws-ticket',
        );
        return { ticket, expiresAt: expiresAt.toISOString() };
      },
    }),
    // ---------------------------------------------------------------- OAuth
    route({
      method: 'GET',
      path: '/api/v1/auth/oauth/providers',
      operationId: 'listOAuthProviders',
      summary: 'Configured sign-in providers',
      tags: ['Auth'],
      auth: 'none',
      response: z.array(oauthProviderSchema),
      handler: async () => services.oauth.listOAuthProviders(deps),
    }),
    route({
      method: 'GET',
      path: '/api/v1/auth/oauth/:provider/start',
      operationId: 'startOAuth',
      summary: 'Begin an OAuth sign-in (redirects to the provider)',
      tags: ['Auth'],
      auth: 'none',
      params: z.object({ provider: z.string().max(32) }),
      query: z.object({ returnTo: z.string().max(512).optional() }),
      produces: 'text/html',
      status: 302,
      handler: async ({ reply, params, query }) => {
        const started = services.oauth.startOAuth(deps, params.provider, query.returnTo);
        reply.setCookie(COOKIE_OAUTH_STATE, started.stateCookie, {
          path: '/api/v1/auth/oauth',
          httpOnly: true,
          secure: deps.config.cookies.secure,
          sameSite: 'lax',
          maxAge: started.maxAgeSeconds,
        });
        return reply.redirect(started.url, 302);
      },
    }),
    route({
      method: 'GET',
      path: '/api/v1/auth/oauth/:provider/callback',
      operationId: 'completeOAuth',
      summary: 'OAuth redirect target: completes sign-in and redirects into the app',
      tags: ['Auth'],
      auth: 'none',
      params: z.object({ provider: z.string().max(32) }),
      query: z.object({
        code: z.string().max(4096).optional(),
        state: z.string().max(256).optional(),
        error: z.string().max(200).optional(),
      }),
      produces: 'text/html',
      status: 302,
      handler: async ({ req, reply, params, query }) => {
        reply.clearCookie(COOKIE_OAUTH_STATE, { path: '/api/v1/auth/oauth' });
        try {
          const outcome = await services.oauth.completeOAuth(
            deps,
            params.provider,
            { ...query, stateCookie: req.cookies[COOKIE_OAUTH_STATE] },
            meta(req),
          );
          setSessionCookies(reply, deps.config, outcome.tokens);
          const target =
            outcome.returnTo !== '/'
              ? outcome.returnTo
              : outcome.result.defaultOrgSlug
                ? `/${outcome.result.defaultOrgSlug}`
                : '/onboarding';
          return reply.redirect(`${deps.config.appUrl}${target}`, 302);
        } catch (err) {
          if (err instanceof NotFoundError) throw err;
          deps.logger.info(
            { provider: params.provider, code: (err as { code?: string }).code },
            'oauth sign-in failed',
          );
          return reply.redirect(`${deps.config.appUrl}/login?error=oauth`, 302);
        }
      },
    }),
  ];
}

const devAuthorizePage = (q: {
  state: string;
  code_challenge: string;
  redirect_uri: string;
}) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Dev sign-in — NEXUS</title>
<style>body{font:16px system-ui;margin:0;display:grid;place-items:center;min-height:100vh;background:#f6f7f9;color:#111}
form{background:#fff;padding:2rem;border-radius:12px;box-shadow:0 1px 3px #0002;width:min(360px,90vw)}label{display:block;margin:.75rem 0 .25rem}
input{width:100%;padding:.6rem;border:1px solid #888;border-radius:8px;box-sizing:border-box}button{margin-top:1.25rem;width:100%;padding:.7rem;border:0;border-radius:8px;background:#4f46e5;color:#fff;font-weight:600}
p{font-size:.875rem;color:#444}</style></head>
<body><form method="get" action="/api/v1/auth/oauth/dev/approve">
<h1>Development sign-in provider</h1><p>Local testing only. Any email works; the account is created on first sign-in.</p>
<label for="email">Email</label><input id="email" name="email" type="email" required autocomplete="email">
<label for="name">Name</label><input id="name" name="name" required autocomplete="name">
<input type="hidden" name="state" value="${escapeAttr(q.state)}"><input type="hidden" name="code_challenge" value="${escapeAttr(q.code_challenge)}"><input type="hidden" name="redirect_uri" value="${escapeAttr(q.redirect_uri)}">
<button type="submit">Continue</button></form></body></html>`;

function escapeAttr(s: string): string {
  return s.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string,
  );
}

/** The mock provider's consent screen. Registered only when OAUTH_DEV_ENABLED (never in production). */
export function devOAuthRoutes(deps: CoreDeps): AnyRoute[] {
  if (!deps.config.oauth.devEnabled || deps.config.isProduction) return [];
  const q = z.object({
    state: z.string().min(1).max(256),
    code_challenge: z.string().min(1).max(256),
    redirect_uri: z.string().max(512),
  });
  return [
    route({
      method: 'GET',
      path: '/api/v1/auth/oauth/dev/authorize',
      operationId: 'devOAuthAuthorize',
      summary: 'Development OAuth consent page',
      tags: ['Dev'],
      auth: 'none',
      internal: true,
      query: q,
      produces: 'text/html',
      handler: async ({ reply, query }) => {
        reply.header(
          'content-security-policy',
          "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'",
        );
        return reply.type('text/html; charset=utf-8').send(devAuthorizePage(query));
      },
    }),
    route({
      method: 'GET',
      path: '/api/v1/auth/oauth/dev/approve',
      operationId: 'devOAuthApprove',
      summary: 'Development OAuth consent submission',
      tags: ['Dev'],
      auth: 'none',
      internal: true,
      query: q.extend({ email: z.string().max(254), name: z.string().max(120) }),
      status: 302,
      handler: async ({ reply, query }) => {
        const location = services.oauth.devAuthorize(deps, {
          email: query.email,
          name: query.name,
          codeChallenge: query.code_challenge,
          state: query.state,
          redirectUri: query.redirect_uri,
        });
        return reply.redirect(location, 302);
      },
    }),
  ];
}
