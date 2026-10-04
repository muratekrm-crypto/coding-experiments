import { createHash } from 'node:crypto';
import { isUniqueViolation } from '@nexus/db';
import { z } from 'zod';
import type { Actor } from '../context.js';
import { randomToken, safeEqual, signValue, unsignValue } from '../crypto.js';
import type { CoreDeps } from '../deps.js';
import { AuthenticationError, NotFoundError, ValidationError } from '../errors.js';
import { transact } from '../events.js';
import { audit } from './audit.js';
import { buildResult, type AuthOutcome } from './auth.js';
import { createSession, type ClientMeta } from './sessions.js';

/*
 * OAuth / OpenID sign-in (authorization code flow with PKCE).
 *
 * State, the PKCE verifier and the post-login destination live in a short-lived,
 * HMAC-signed cookie bound to the provider, so the callback can verify that it answers
 * a flow this browser started (CSRF) without server-side storage.
 *
 * Account linking: an existing account is linked only when the provider asserts the
 * email is verified — otherwise anyone could register an unverified address at a
 * provider and take over the matching NEXUS account.
 *
 * Providers: GitHub and Google when configured; a built-in development provider
 * (OAUTH_DEV_ENABLED, refused in production) exercises the same flow locally without
 * third-party credentials.
 */

export type OAuthProviderId = 'github' | 'google' | 'dev';

export interface OAuthProfile {
  providerAccountId: string;
  email: string | null;
  emailVerified: boolean;
  name: string | null;
  avatarUrl: string | null;
}

interface OAuthProvider {
  id: OAuthProviderId;
  name: string;
  authorizeUrl(p: { state: string; codeChallenge: string; redirectUri: string }): string;
  exchange(p: { code: string; codeVerifier: string; redirectUri: string }): Promise<OAuthProfile>;
}

const STATE_TTL_MS = 10 * 60_000;
const HTTP_TIMEOUT_MS = 10_000;

function pkceChallenge(verifier: string): string {
  return createHash('sha256').update(verifier).digest('base64url');
}

export function oauthRedirectUri(deps: CoreDeps, provider: OAuthProviderId): string {
  return `${deps.config.appUrl}/api/v1/auth/oauth/${provider}/callback`;
}

async function fetchJson(url: string, init: RequestInit): Promise<unknown> {
  const res = await fetch(url, {
    ...init,
    redirect: 'error',
    signal: AbortSignal.timeout(HTTP_TIMEOUT_MS),
  });
  if (!res.ok)
    throw new AuthenticationError('INVALID_CREDENTIALS', `Sign-in provider returned ${res.status}`);
  return res.json();
}

function githubProvider(cfg: { clientId: string; clientSecret: string }): OAuthProvider {
  return {
    id: 'github',
    name: 'GitHub',
    authorizeUrl: ({ state, codeChallenge, redirectUri }) =>
      `https://github.com/login/oauth/authorize?${new URLSearchParams({ client_id: cfg.clientId, redirect_uri: redirectUri, scope: 'read:user user:email', state, code_challenge: codeChallenge, code_challenge_method: 'S256', allow_signup: 'true' })}`,
    async exchange({ code, codeVerifier, redirectUri }) {
      const token = z.object({ access_token: z.string() }).parse(
        await fetchJson('https://github.com/login/oauth/access_token', {
          method: 'POST',
          headers: { accept: 'application/json', 'content-type': 'application/json' },
          body: JSON.stringify({
            client_id: cfg.clientId,
            client_secret: cfg.clientSecret,
            code,
            redirect_uri: redirectUri,
            code_verifier: codeVerifier,
          }),
        }),
      );
      const headers = {
        authorization: `Bearer ${token.access_token}`,
        accept: 'application/vnd.github+json',
        'user-agent': 'NEXUS',
      };
      const user = z
        .object({
          id: z.number(),
          login: z.string(),
          name: z.string().nullable(),
          avatar_url: z.string().nullable(),
        })
        .parse(await fetchJson('https://api.github.com/user', { headers }));
      const emails = z
        .array(z.object({ email: z.string(), primary: z.boolean(), verified: z.boolean() }))
        .parse(await fetchJson('https://api.github.com/user/emails', { headers }));
      const primary = emails.find((e) => e.primary) ?? null;
      return {
        providerAccountId: String(user.id),
        email: primary?.email ?? null,
        emailVerified: primary?.verified ?? false,
        name: user.name ?? user.login,
        avatarUrl: user.avatar_url,
      };
    },
  };
}

function googleProvider(cfg: { clientId: string; clientSecret: string }): OAuthProvider {
  return {
    id: 'google',
    name: 'Google',
    authorizeUrl: ({ state, codeChallenge, redirectUri }) =>
      `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({ client_id: cfg.clientId, redirect_uri: redirectUri, response_type: 'code', scope: 'openid email profile', state, code_challenge: codeChallenge, code_challenge_method: 'S256', prompt: 'select_account' })}`,
    async exchange({ code, codeVerifier, redirectUri }) {
      const token = z.object({ access_token: z.string() }).parse(
        await fetchJson('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'content-type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            client_id: cfg.clientId,
            client_secret: cfg.clientSecret,
            code,
            code_verifier: codeVerifier,
            grant_type: 'authorization_code',
            redirect_uri: redirectUri,
          }).toString(),
        }),
      );
      const info = z
        .object({
          sub: z.string(),
          email: z.string().optional(),
          email_verified: z.boolean().optional(),
          name: z.string().optional(),
          picture: z.string().optional(),
        })
        .parse(
          await fetchJson('https://openidconnect.googleapis.com/v1/userinfo', {
            headers: { authorization: `Bearer ${token.access_token}` },
          }),
        );
      return {
        providerAccountId: info.sub,
        email: info.email ?? null,
        emailVerified: info.email_verified === true,
        name: info.name ?? null,
        avatarUrl: info.picture ?? null,
      };
    },
  };
}

const devCodeSchema = z.object({
  email: z.email(),
  name: z.string().min(1).max(120),
  challenge: z.string(),
  exp: z.number(),
});

/** Development provider: the "consent screen" is a NEXUS page that mints a signed code. */
function devProvider(deps: CoreDeps): OAuthProvider {
  return {
    id: 'dev',
    name: 'Dev OAuth (local only)',
    authorizeUrl: ({ state, codeChallenge, redirectUri }) =>
      `${deps.config.appUrl}/api/v1/auth/oauth/dev/authorize?${new URLSearchParams({ state, code_challenge: codeChallenge, redirect_uri: redirectUri })}`,
    async exchange({ code, codeVerifier }) {
      const raw = unsignValue(code, deps.config.auth.secret, 'oauth-dev-code');
      const parsed = raw ? devCodeSchema.safeParse(JSON.parse(raw)) : null;
      if (!parsed?.success || parsed.data.exp < deps.now().getTime())
        throw new AuthenticationError('INVALID_CREDENTIALS', 'Invalid authorization code');
      if (!safeEqual(parsed.data.challenge, pkceChallenge(codeVerifier)))
        throw new AuthenticationError('INVALID_CREDENTIALS', 'PKCE verification failed');
      const email = parsed.data.email.toLowerCase();
      return {
        providerAccountId: `dev:${email}`,
        email,
        emailVerified: true,
        name: parsed.data.name,
        avatarUrl: null,
      };
    },
  };
}

function providers(deps: CoreDeps): Map<OAuthProviderId, OAuthProvider> {
  const map = new Map<OAuthProviderId, OAuthProvider>();
  if (deps.config.oauth.github) map.set('github', githubProvider(deps.config.oauth.github));
  if (deps.config.oauth.google) map.set('google', googleProvider(deps.config.oauth.google));
  if (deps.config.oauth.devEnabled && !deps.config.isProduction) map.set('dev', devProvider(deps));
  return map;
}

function provider(deps: CoreDeps, id: string): OAuthProvider {
  const p = providers(deps).get(id as OAuthProviderId);
  if (!p) throw new NotFoundError('Sign-in provider');
  return p;
}

export function listOAuthProviders(deps: CoreDeps): { id: OAuthProviderId; name: string }[] {
  return [...providers(deps).values()].map((p) => ({ id: p.id, name: p.name }));
}

/** Only same-origin relative paths are accepted as post-login destinations (no open redirect). */
export function safeReturnTo(value: string | null | undefined): string {
  if (
    !value ||
    !value.startsWith('/') ||
    value.startsWith('//') ||
    value.includes('\\') ||
    // eslint-disable-next-line no-control-regex -- rejecting control characters is the point
    /[\u0000-\u001f]/.test(value) ||
    value.length > 512
  )
    return '/';
  return value;
}

const stateSchema = z.object({
  p: z.string(),
  s: z.string(),
  v: z.string(),
  r: z.string(),
  exp: z.number(),
});

export function startOAuth(
  deps: CoreDeps,
  providerId: string,
  returnTo: string | null | undefined,
): { url: string; stateCookie: string; maxAgeSeconds: number } {
  const p = provider(deps, providerId);
  const state = randomToken(24);
  const verifier = randomToken(48);
  const payload = {
    p: p.id,
    s: state,
    v: verifier,
    r: safeReturnTo(returnTo),
    exp: deps.now().getTime() + STATE_TTL_MS,
  };
  return {
    url: p.authorizeUrl({
      state,
      codeChallenge: pkceChallenge(verifier),
      redirectUri: oauthRedirectUri(deps, p.id),
    }),
    stateCookie: signValue(JSON.stringify(payload), deps.config.auth.secret, 'oauth-state'),
    maxAgeSeconds: STATE_TTL_MS / 1000,
  };
}

/** Dev provider consent: mints a short-lived signed code bound to the PKCE challenge. */
export function devAuthorize(
  deps: CoreDeps,
  input: { email: string; name: string; codeChallenge: string; state: string; redirectUri: string },
): string {
  if (!deps.config.oauth.devEnabled || deps.config.isProduction)
    throw new NotFoundError('Sign-in provider');
  if (input.redirectUri !== oauthRedirectUri(deps, 'dev'))
    throw ValidationError.field('redirect_uri', 'Unexpected redirect URI');
  const parsed = devCodeSchema
    .omit({ exp: true })
    .safeParse({ email: input.email, name: input.name, challenge: input.codeChallenge });
  if (!parsed.success) throw ValidationError.field('email', 'Enter a valid email and name');
  const code = signValue(
    JSON.stringify({ ...parsed.data, exp: deps.now().getTime() + 60_000 }),
    deps.config.auth.secret,
    'oauth-dev-code',
  );
  return `${input.redirectUri}?${new URLSearchParams({ code, state: input.state })}`;
}

export async function completeOAuth(
  deps: CoreDeps,
  providerId: string,
  input: {
    code?: string | undefined;
    state?: string | undefined;
    stateCookie?: string | undefined;
    error?: string | undefined;
  },
  meta: ClientMeta,
): Promise<AuthOutcome & { returnTo: string }> {
  const p = provider(deps, providerId);
  const fail = (reason: string) => {
    deps.metrics.increment('auth_events_total', { event: 'oauth', outcome: 'failure' });
    return new AuthenticationError('INVALID_CREDENTIALS', reason);
  };
  if (input.error) throw fail('Sign-in was cancelled');
  if (!input.code || !input.state || !input.stateCookie)
    throw fail('Missing authorization response');
  const raw = unsignValue(input.stateCookie, deps.config.auth.secret, 'oauth-state');
  const state = raw ? stateSchema.safeParse(JSON.parse(raw)) : null;
  if (
    !state?.success ||
    state.data.p !== p.id ||
    state.data.exp < deps.now().getTime() ||
    !safeEqual(state.data.s, input.state)
  ) {
    throw fail('The sign-in request expired or did not originate from this browser');
  }
  const profile = await p.exchange({
    code: input.code,
    codeVerifier: state.data.v,
    redirectUri: oauthRedirectUri(deps, p.id),
  });
  const actor = (userId: string | null): Actor => ({
    type: 'USER',
    userId,
    ip: meta.ip ?? null,
    userAgent: meta.userAgent ?? null,
  });

  const userId = await transact(deps.db, async (tx) => {
    const linked = await tx.oAuthAccount.findUnique({
      where: {
        provider_providerAccountId: {
          provider: p.id,
          providerAccountId: profile.providerAccountId,
        },
      },
      select: { user: { select: { id: true, deactivatedAt: true } } },
    });
    if (linked) {
      if (linked.user.deactivatedAt) throw fail('This account is deactivated');
      return linked.user.id;
    }
    if (!profile.email || !profile.emailVerified)
      throw fail('Your sign-in provider did not share a verified email address');
    const email = profile.email.trim().toLowerCase();
    const existing = await tx.user.findUnique({
      where: { email },
      select: { id: true, deactivatedAt: true, emailVerifiedAt: true },
    });
    let id: string;
    if (existing) {
      if (existing.deactivatedAt) throw fail('This account is deactivated');
      id = existing.id;
      // The provider proved control of this address.
      if (!existing.emailVerifiedAt)
        await tx.user.update({ where: { id }, data: { emailVerifiedAt: deps.now() } });
    } else {
      const created = await tx.user.create({
        data: {
          email,
          name: (profile.name ?? email.split('@')[0] ?? 'New user').slice(0, 120),
          avatarUrl: profile.avatarUrl?.startsWith('https://')
            ? profile.avatarUrl.slice(0, 2048)
            : null,
          emailVerifiedAt: deps.now(),
        },
        select: { id: true },
      });
      id = created.id;
      await audit(tx, {
        orgId: null,
        actor: actor(id),
        action: 'auth.registered',
        targetType: 'user',
        targetId: id,
        metadata: { method: `oauth:${p.id}` },
      });
    }
    await tx.oAuthAccount.create({
      data: { userId: id, provider: p.id, providerAccountId: profile.providerAccountId, email },
    });
    await audit(tx, {
      orgId: null,
      actor: actor(id),
      action: 'auth.oauth_linked',
      targetType: 'user',
      targetId: id,
      metadata: { provider: p.id },
    });
    return id;
  }).catch((err: unknown) => {
    // Two callbacks for the same new account raced; the other one created it.
    if (isUniqueViolation(err)) throw fail('Please try signing in again');
    throw err;
  });

  const tokens = await transact(deps.db, async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { lastLoginAt: deps.now() } });
    await audit(tx, {
      orgId: null,
      actor: actor(userId),
      action: 'auth.login',
      targetType: 'user',
      targetId: userId,
      metadata: { method: `oauth:${p.id}` },
    });
    return createSession(deps, tx, userId, { rememberMe: true, ...meta });
  });
  deps.metrics.increment('auth_events_total', { event: 'oauth', outcome: 'success' });
  return { result: await buildResult(deps, userId), tokens, returnTo: state.data.r };
}
