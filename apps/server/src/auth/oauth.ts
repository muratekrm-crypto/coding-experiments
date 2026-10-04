import { createHash } from 'node:crypto';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { isValidTimeZone, LOCALES, type Locale } from '@nexus/shared';
import { schema } from '@nexus/db';
import { inTransaction, type AppContext } from '../context';
import { recordAudit, type RequestMeta } from '../events/audit';
import { AuthenticationError, NotFoundError, ValidationError } from '../lib/errors';
import { randomToken } from '../lib/crypto';
import { createSession, type IssuedTokens } from './sessions';
import { claimUnverifiedAccount, type UserRow } from './service';

/** Calls to an OAuth provider (token exchange, profile) give up after this long. */
const PROVIDER_TIMEOUT_MS = 10_000;

/**
 * OAuth 2.0 / OIDC provider abstraction (authorization code + PKCE).
 * Real providers (GitHub, Google) activate when their client credentials are configured; the
 * "dev" provider simulates a provider locally so the full flow is testable without third-party
 * credentials. Account linking only happens on a provider-verified email.
 */
export interface OAuthProfile {
  providerUserId: string;
  email: string;
  emailVerified: boolean;
  name: string;
  avatarUrl: string | null;
}

export interface OAuthProvider {
  id: string;
  name: string;
  authorizationUrl(input: { state: string; codeChallenge: string; redirectUri: string }): string;
  exchange(input: {
    code: string;
    codeVerifier: string;
    redirectUri: string;
  }): Promise<OAuthProfile>;
}

class GitHubProvider implements OAuthProvider {
  readonly id = 'github';
  readonly name = 'GitHub';
  constructor(
    private readonly clientId: string,
    private readonly clientSecret: string,
  ) {}
  authorizationUrl({
    state,
    codeChallenge,
    redirectUri,
  }: {
    state: string;
    codeChallenge: string;
    redirectUri: string;
  }): string {
    const u = new URL('https://github.com/login/oauth/authorize');
    u.search = new URLSearchParams({
      client_id: this.clientId,
      redirect_uri: redirectUri,
      scope: 'read:user user:email',
      state,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
    }).toString();
    return u.toString();
  }
  async exchange({
    code,
    codeVerifier,
    redirectUri,
  }: {
    code: string;
    codeVerifier: string;
    redirectUri: string;
  }): Promise<OAuthProfile> {
    const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { accept: 'application/json', 'content-type': 'application/json' },
      body: JSON.stringify({
        client_id: this.clientId,
        client_secret: this.clientSecret,
        code,
        redirect_uri: redirectUri,
        code_verifier: codeVerifier,
      }),
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
    });
    const token = (await tokenRes.json()) as { access_token?: string };
    if (!token.access_token) throw new AuthenticationError('OAuth exchange failed');
    const headers = {
      authorization: `Bearer ${token.access_token}`,
      accept: 'application/vnd.github+json',
      'user-agent': 'nexus',
    };
    const [userRes, emailsRes] = await Promise.all([
      fetch('https://api.github.com/user', {
        headers,
        signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
      }),
      fetch('https://api.github.com/user/emails', {
        headers,
        signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
      }),
    ]);
    const user = (await userRes.json()) as {
      id: number;
      name?: string;
      login: string;
      avatar_url?: string;
    };
    const emails = (await emailsRes.json()) as Array<{
      email: string;
      primary: boolean;
      verified: boolean;
    }>;
    const primary = emails.find((e) => e.primary) ?? emails[0];
    if (!primary) throw new AuthenticationError('No email available from GitHub');
    return {
      providerUserId: String(user.id),
      email: primary.email.toLowerCase(),
      emailVerified: primary.verified,
      name: user.name || user.login,
      avatarUrl: user.avatar_url ?? null,
    };
  }
}

class GoogleProvider implements OAuthProvider {
  readonly id = 'google';
  readonly name = 'Google';
  constructor(
    private readonly clientId: string,
    private readonly clientSecret: string,
  ) {}
  authorizationUrl({
    state,
    codeChallenge,
    redirectUri,
  }: {
    state: string;
    codeChallenge: string;
    redirectUri: string;
  }): string {
    const u = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    u.search = new URLSearchParams({
      client_id: this.clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      state,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
    }).toString();
    return u.toString();
  }
  async exchange({
    code,
    codeVerifier,
    redirectUri,
  }: {
    code: string;
    codeVerifier: string;
    redirectUri: string;
  }): Promise<OAuthProfile> {
    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: this.clientId,
        client_secret: this.clientSecret,
        code,
        code_verifier: codeVerifier,
        grant_type: 'authorization_code',
        redirect_uri: redirectUri,
      }),
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
    });
    const token = (await res.json()) as { access_token?: string };
    if (!token.access_token) throw new AuthenticationError('OAuth exchange failed');
    const info = (await (
      await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
        headers: { authorization: `Bearer ${token.access_token}` },
        signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
      })
    ).json()) as {
      sub: string;
      email: string;
      email_verified: boolean;
      name?: string;
      picture?: string;
    };
    return {
      providerUserId: info.sub,
      email: info.email.toLowerCase(),
      emailVerified: info.email_verified,
      name: info.name ?? info.email,
      avatarUrl: info.picture ?? null,
    };
  }
}

/** Local simulated provider: the "authorization page" immediately returns a code encoding a test identity. */
export class DevOAuthProvider implements OAuthProvider {
  readonly id = 'dev';
  readonly name = 'Dev SSO';
  constructor(private readonly apiUrl: string) {}
  authorizationUrl({
    state,
    redirectUri,
  }: {
    state: string;
    codeChallenge: string;
    redirectUri: string;
  }): string {
    const u = new URL('/api/v1/auth/oauth/dev/authorize', this.apiUrl);
    u.search = new URLSearchParams({ state, redirect_uri: redirectUri }).toString();
    return u.toString();
  }
  async exchange({ code }: { code: string }): Promise<OAuthProfile> {
    const decoded = JSON.parse(Buffer.from(code, 'base64url').toString('utf8')) as {
      email?: string;
      name?: string;
    };
    if (!decoded.email) throw new AuthenticationError('Invalid dev OAuth code');
    return {
      providerUserId: `dev:${decoded.email}`,
      email: decoded.email.toLowerCase(),
      emailVerified: true,
      name: decoded.name ?? decoded.email,
      avatarUrl: null,
    };
  }
}

export function configuredProviders(ctx: AppContext): Map<string, OAuthProvider> {
  const providers = new Map<string, OAuthProvider>();
  const e = ctx.env;
  if (e.GITHUB_CLIENT_ID && e.GITHUB_CLIENT_SECRET)
    providers.set('github', new GitHubProvider(e.GITHUB_CLIENT_ID, e.GITHUB_CLIENT_SECRET));
  if (e.GOOGLE_CLIENT_ID && e.GOOGLE_CLIENT_SECRET)
    providers.set('google', new GoogleProvider(e.GOOGLE_CLIENT_ID, e.GOOGLE_CLIENT_SECRET));
  if (e.OAUTH_DEV_PROVIDER && !e.isProd)
    providers.set('dev', new DevOAuthProvider(e.API_PUBLIC_URL));
  return providers;
}

const STATE_TTL_SECONDS = 600;
const stateKey = (state: string) => `oauth:state:${state}`;

/** Only same-app relative paths are allowed as post-login destinations (open redirect defense). */
export function safeRedirectPath(value: string | undefined | null): string {
  if (!value || typeof value !== 'string') return '/';
  if (
    !value.startsWith('/') ||
    value.startsWith('//') ||
    value.startsWith('/\\') ||
    /[\r\n\t]/.test(value)
  )
    return '/';
  try {
    const u = new URL(value, 'https://nexus.invalid');
    if (u.origin !== 'https://nexus.invalid') return '/';
    const path = u.pathname + u.search + u.hash;
    // Dot segments normalize "/..//evil.example" into the protocol-relative "//evil.example",
    // which a later `new URL(path, APP_URL)` would resolve to another host: check the result too.
    return path.startsWith('//') || path.startsWith('/\\') ? '/' : path;
  } catch {
    return '/';
  }
}

/**
 * The browser's language and time zone, offered when starting a sign-in: they become the
 * profile defaults if the sign-in creates the account (like registration does). Unusable
 * values are ignored rather than failing the sign-in.
 */
export function signupDefaults(input: { locale?: string; timezone?: string }): {
  locale?: Locale;
  timezone?: string;
} {
  return {
    ...(input.locale && (LOCALES as readonly string[]).includes(input.locale)
      ? { locale: input.locale as Locale }
      : {}),
    ...(input.timezone && isValidTimeZone(input.timezone) ? { timezone: input.timezone } : {}),
  };
}

export async function beginOAuth(
  ctx: AppContext,
  provider: OAuthProvider,
  redirectTo: string | undefined,
  defaults: { locale?: Locale; timezone?: string } = {},
): Promise<{ url: string; browserBinding: string }> {
  const state = randomToken(24);
  const codeVerifier = randomToken(48);
  const codeChallenge = createHash('sha256').update(codeVerifier).digest('base64url');
  const browserBinding = randomToken(24);
  const redirectUri = `${ctx.env.API_PUBLIC_URL.replace(/\/$/, '')}/api/v1/auth/oauth/${provider.id}/callback`;
  await ctx.redis.set(
    stateKey(state),
    JSON.stringify({
      codeVerifier,
      redirectTo: safeRedirectPath(redirectTo),
      browserBinding,
      provider: provider.id,
      defaults,
    }),
    'EX',
    STATE_TTL_SECONDS,
  );
  return { url: provider.authorizationUrl({ state, codeChallenge, redirectUri }), browserBinding };
}

export async function completeOAuth(
  ctx: AppContext,
  provider: OAuthProvider,
  input: { code: string; state: string; browserBinding: string | undefined },
  meta: RequestMeta,
): Promise<{ user: UserRow; tokens: IssuedTokens; redirectTo: string }> {
  const raw = await ctx.redis.getdel(stateKey(input.state));
  if (!raw) throw new ValidationError('OAuth state is invalid or expired');
  const stored = JSON.parse(raw) as {
    codeVerifier: string;
    redirectTo: string;
    browserBinding: string;
    provider: string;
    defaults?: { locale?: string; timezone?: string };
  };
  // The state must have been started by this browser (login CSRF defense).
  if (
    stored.provider !== provider.id ||
    !input.browserBinding ||
    stored.browserBinding !== input.browserBinding
  ) {
    throw new ValidationError('OAuth state does not match this browser');
  }
  const redirectUri = `${ctx.env.API_PUBLIC_URL.replace(/\/$/, '')}/api/v1/auth/oauth/${provider.id}/callback`;
  const profile = await provider.exchange({
    code: input.code,
    codeVerifier: stored.codeVerifier,
    redirectUri,
  });

  const result = await inTransaction(ctx, async (tx) => {
    const now = ctx.clock.now();
    const [identity] = await tx
      .select({ userId: schema.userIdentities.userId })
      .from(schema.userIdentities)
      .where(
        and(
          eq(schema.userIdentities.provider, provider.id),
          eq(schema.userIdentities.providerUserId, profile.providerUserId),
        ),
      )
      .limit(1);
    let user: UserRow | undefined;
    if (identity) {
      [user] = await tx
        .select()
        .from(schema.users)
        .where(and(eq(schema.users.id, identity.userId), isNull(schema.users.deletedAt)))
        .limit(1);
      if (!user) throw new NotFoundError('User');
    } else {
      if (!profile.emailVerified)
        throw new AuthenticationError('Your provider account email is not verified');
      [user] = await tx
        .select()
        .from(schema.users)
        .where(
          and(sql`lower(${schema.users.email}) = ${profile.email}`, isNull(schema.users.deletedAt)),
        )
        .limit(1);
      if (!user) {
        [user] = await tx
          .insert(schema.users)
          .values({
            email: profile.email,
            name: profile.name.slice(0, 120) || profile.email,
            avatarUrl: profile.avatarUrl,
            emailVerifiedAt: now,
            // The browser's language / time zone (re-validated), as registration stores them.
            ...signupDefaults(stored.defaults ?? {}),
          })
          .returning();
      } else {
        // Linking to an account nobody ever verified: the provider has just proven who owns
        // the address, so a password / sessions set up by the registrant are discarded.
        user = await claimUnverifiedAccount(ctx, tx, user, 'oauth', meta);
      }
      await tx.insert(schema.userIdentities).values({
        userId: user!.id,
        provider: provider.id,
        providerUserId: profile.providerUserId,
        email: profile.email,
      });
    }
    await tx.update(schema.users).set({ lastLoginAt: now }).where(eq(schema.users.id, user!.id));
    const tokens = await createSession(ctx, tx, user!.id, true, meta);
    await recordAudit(tx, {
      organizationId: null,
      actor: { type: 'user', id: user!.id },
      action: 'auth.oauth_login',
      targetType: 'session',
      targetId: tokens.sessionId,
      metadata: { provider: provider.id },
      request: meta,
    });
    return { user: user!, tokens };
  });
  return { ...result, redirectTo: stored.redirectTo };
}
