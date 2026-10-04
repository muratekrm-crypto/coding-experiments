import { and, asc, eq, isNull, sql } from 'drizzle-orm';
import type { Locale, ThemePreference } from '@nexus/shared';
import type { User } from '@nexus/shared/contracts';
import { schema, type Executor } from '@nexus/db';
import { inTransaction, type AppContext } from '../context';
import { recordAudit, type RequestMeta } from '../events/audit';
import { isUniqueViolation } from '../lib/db-errors';
import { AuthenticationError, ConflictError, GoneError, ValidationError } from '../lib/errors';
import {
  hashPassword,
  needsRehash,
  verifyAgainstDummy,
  verifyPassword,
  weakPasswordReason,
} from '../lib/password';
import { RATE_LIMITS } from '../lib/rate-limit';
import { RateLimitError } from '../lib/errors';
import { createSession, revokeAllSessions, type IssuedTokens } from './sessions';
import { TOKEN_TTL_MS, consumeVerificationToken, issueVerificationToken } from './tokens';

export type UserRow = typeof schema.users.$inferSelect;

export function toUserDto(u: UserRow): User {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    avatarUrl: u.avatarUrl,
    emailVerified: u.emailVerifiedAt !== null,
    locale: u.locale,
    timezone: u.timezone,
    theme: u.theme,
    hasPassword: u.passwordHash !== null,
    createdAt: u.createdAt.toISOString(),
  };
}

async function findUserByEmail(db: Executor, email: string): Promise<UserRow | null> {
  const [u] = await db
    .select()
    .from(schema.users)
    .where(
      and(
        sql`lower(${schema.users.email}) = ${email.toLowerCase()}`,
        isNull(schema.users.deletedAt),
      ),
    )
    .limit(1);
  return u ?? null;
}

export async function getUser(db: Executor, userId: string): Promise<UserRow> {
  const [u] = await db
    .select()
    .from(schema.users)
    .where(and(eq(schema.users.id, userId), isNull(schema.users.deletedAt)))
    .limit(1);
  if (!u) throw new AuthenticationError();
  return u;
}

async function limit(
  ctx: AppContext,
  rule: (typeof RATE_LIMITS)[keyof typeof RATE_LIMITS],
  subject: string,
): Promise<void> {
  if (!ctx.env.RATE_LIMIT_ENABLED) return;
  const r = await ctx.rateLimiter.consume(rule, subject);
  if (!r.allowed) {
    ctx.metrics.rateLimitedTotal.inc({ rule: rule.name });
    throw new RateLimitError(Math.max(1, Math.ceil(r.resetMs / 1000)));
  }
}

const appUrl = (ctx: AppContext, path: string, token: string) =>
  `${ctx.env.APP_URL.replace(/\/$/, '')}${path}?token=${encodeURIComponent(token)}`;

// --------------------------------------------------------------------------- registration

export async function register(
  ctx: AppContext,
  input: { email: string; password: string; name: string; locale?: Locale; timezone?: string },
  meta: RequestMeta,
): Promise<{ user: UserRow; tokens: IssuedTokens }> {
  await limit(ctx, RATE_LIMITS.registerIp, meta.ip ?? 'unknown');
  const weak = weakPasswordReason(input.password, { email: input.email, name: input.name });
  if (weak) throw new ValidationError(weak, [{ path: 'body.password', message: weak }]);
  const passwordHash = await hashPassword(input.password);
  const now = ctx.clock.now();
  try {
    return await inTransaction(ctx, async (tx, hooks) => {
      const [user] = await tx
        .insert(schema.users)
        .values({
          email: input.email,
          name: input.name,
          passwordHash,
          passwordChangedAt: now,
          locale: input.locale ?? 'en',
          timezone: input.timezone ?? 'UTC',
          lastLoginAt: now,
        })
        .returning();
      const token = await issueVerificationToken(tx, {
        userId: user!.id,
        email: user!.email,
        purpose: 'email_verify',
        now,
      });
      await ctx.email.queue(tx, hooks, {
        to: user!.email,
        template: 'verify_email',
        locale: user!.locale,
        data: { name: user!.name, url: appUrl(ctx, '/verify-email', token) },
        userId: user!.id,
      });
      const tokens = await createSession(ctx, tx, user!.id, false, meta);
      await recordAudit(tx, {
        organizationId: null,
        actor: { type: 'user', id: user!.id },
        action: 'auth.registered',
        targetType: 'user',
        targetId: user!.id,
        request: meta,
      });
      return { user: user!, tokens };
    });
  } catch (err) {
    if (isUniqueViolation(err, 'users_email_lower_key')) {
      throw new ConflictError('An account with this email already exists', 'already_exists');
    }
    throw err;
  }
}

// ---------------------------------------------------------------------------------- login

export async function login(
  ctx: AppContext,
  input: { email: string; password: string; rememberMe: boolean },
  meta: RequestMeta,
): Promise<{ user: UserRow; tokens: IssuedTokens }> {
  await limit(ctx, RATE_LIMITS.loginIp, meta.ip ?? 'unknown');
  await limit(ctx, RATE_LIMITS.loginAccount, input.email);
  const user = await findUserByEmail(ctx.db, input.email);
  const valid = user?.passwordHash
    ? await verifyPassword(user.passwordHash, input.password)
    : await verifyAgainstDummy(input.password);
  if (!user || !valid) {
    if (user) {
      await recordAudit(ctx.db, {
        organizationId: null,
        actor: { type: 'user', id: user.id },
        action: 'auth.login_failed',
        targetType: 'user',
        targetId: user.id,
        request: meta,
      });
    }
    throw new AuthenticationError('Invalid email or password', 'invalid_credentials');
  }
  // Successful login clears the per-account failure budget.
  await ctx.rateLimiter.reset(RATE_LIMITS.loginAccount, input.email);
  const rehash = needsRehash(user.passwordHash!) ? await hashPassword(input.password) : null;
  const tokens = await inTransaction(ctx, async (tx) => {
    await tx
      .update(schema.users)
      .set({ lastLoginAt: ctx.clock.now(), ...(rehash ? { passwordHash: rehash } : {}) })
      .where(eq(schema.users.id, user.id));
    const t = await createSession(ctx, tx, user.id, input.rememberMe, meta);
    await recordAudit(tx, {
      organizationId: null,
      actor: { type: 'user', id: user.id },
      action: 'auth.login',
      targetType: 'session',
      targetId: t.sessionId,
      metadata: { rememberMe: input.rememberMe },
      request: meta,
    });
    return t;
  });
  return { user, tokens };
}

// -------------------------------------------------------------------- email verification

export async function verifyEmail(
  ctx: AppContext,
  token: string,
  meta: RequestMeta,
): Promise<UserRow> {
  await limit(ctx, RATE_LIMITS.tokenVerifyIp, meta.ip ?? 'unknown');
  return inTransaction(ctx, async (tx) => {
    const now = ctx.clock.now();
    const row = await consumeVerificationToken(tx, token, 'email_verify', now);
    if (!row?.userId) throw new GoneError('This verification link is invalid or has expired');
    const [user] = await tx
      .update(schema.users)
      .set({ emailVerifiedAt: now })
      .where(
        and(
          eq(schema.users.id, row.userId),
          sql`lower(${schema.users.email}) = ${row.email.toLowerCase()}`,
        ),
      )
      .returning();
    if (!user) throw new GoneError('This verification link no longer matches your email address');
    await recordAudit(tx, {
      organizationId: null,
      actor: { type: 'user', id: user.id },
      action: 'auth.email_verified',
      targetType: 'user',
      targetId: user.id,
      request: meta,
    });
    return user;
  });
}

export async function resendVerification(ctx: AppContext, userId: string): Promise<void> {
  await limit(ctx, RATE_LIMITS.emailLinkAccount, userId);
  await inTransaction(ctx, async (tx, hooks) => {
    const user = await getUser(tx, userId);
    if (user.emailVerifiedAt) return;
    const token = await issueVerificationToken(tx, {
      userId,
      email: user.email,
      purpose: 'email_verify',
      now: ctx.clock.now(),
    });
    await ctx.email.queue(tx, hooks, {
      to: user.email,
      template: 'verify_email',
      locale: user.locale,
      data: { name: user.name, url: appUrl(ctx, '/verify-email', token) },
      userId,
    });
  });
}

// ------------------------------------------------------------------------ password reset

/** Always resolves successfully (no account enumeration); emails only existing accounts. */
export async function requestPasswordReset(
  ctx: AppContext,
  email: string,
  meta: RequestMeta,
): Promise<void> {
  await limit(ctx, RATE_LIMITS.emailLinkIp, meta.ip ?? 'unknown');
  await limit(ctx, RATE_LIMITS.emailLinkAccount, email);
  const user = await findUserByEmail(ctx.db, email);
  if (!user) return;
  await inTransaction(ctx, async (tx, hooks) => {
    const token = await issueVerificationToken(tx, {
      userId: user.id,
      email: user.email,
      purpose: 'password_reset',
      now: ctx.clock.now(),
    });
    await ctx.email.queue(tx, hooks, {
      to: user.email,
      template: 'password_reset',
      locale: user.locale,
      data: {
        name: user.name,
        url: appUrl(ctx, '/reset-password', token),
        expiresMinutes: TOKEN_TTL_MS.password_reset / 60_000,
      },
      userId: user.id,
    });
    await recordAudit(tx, {
      organizationId: null,
      actor: { type: 'user', id: user.id },
      action: 'auth.password_reset_requested',
      targetType: 'user',
      targetId: user.id,
      request: meta,
    });
  });
}

export async function resetPassword(
  ctx: AppContext,
  token: string,
  password: string,
  meta: RequestMeta,
): Promise<void> {
  await limit(ctx, RATE_LIMITS.tokenVerifyIp, meta.ip ?? 'unknown');
  const passwordHash = await hashPassword(password);
  await inTransaction(ctx, async (tx, hooks) => {
    const now = ctx.clock.now();
    const row = await consumeVerificationToken(tx, token, 'password_reset', now);
    if (!row?.userId) throw new GoneError('This password reset link is invalid or has expired');
    const user = await getUser(tx, row.userId);
    const weak = weakPasswordReason(password, { email: user.email, name: user.name });
    if (weak) throw new ValidationError(weak, [{ path: 'body.password', message: weak }]);
    // A completed reset also proves control of the mailbox.
    await tx
      .update(schema.users)
      .set({ passwordHash, passwordChangedAt: now, emailVerifiedAt: user.emailVerifiedAt ?? now })
      .where(eq(schema.users.id, user.id));
    // Every existing session may belong to whoever caused the reset: sign out everywhere.
    await revokeAllSessions(ctx, tx, user.id, 'password_reset');
    await recordAudit(tx, {
      organizationId: null,
      actor: { type: 'user', id: user.id },
      action: 'auth.password_reset',
      targetType: 'user',
      targetId: user.id,
      request: meta,
    });
    await ctx.email.queue(tx, hooks, {
      to: user.email,
      template: 'security_alert',
      locale: user.locale,
      data: { name: user.name, event: 'Password reset', when: now.toISOString(), ip: meta.ip },
      userId: user.id,
    });
  });
}

// ------------------------------------------------------------ unverified account claims

/**
 * Pre-account-takeover defense. An account whose email was never verified may have been
 * registered by someone who does not own the address ("pre-hijacking": register victim@…
 * with a password, wait for the real owner to sign in with a provider or a magic link).
 * When ownership of the address is proven for the first time by a sign-in method other than
 * the password, everything the unverified party could have set up is discarded before the
 * account is used: the password, every existing session and the API keys it minted.
 * Returns the (re-read) user row.
 */
export async function claimUnverifiedAccount(
  ctx: Pick<AppContext, 'clock' | 'realtime'>,
  tx: Executor,
  user: UserRow,
  via: 'oauth' | 'magic_link',
  meta: RequestMeta,
): Promise<UserRow> {
  if (user.emailVerifiedAt !== null) return user;
  const now = ctx.clock.now();
  const [claimed] = await tx
    .update(schema.users)
    .set({ passwordHash: null, passwordChangedAt: now, emailVerifiedAt: now })
    .where(and(eq(schema.users.id, user.id), isNull(schema.users.emailVerifiedAt)))
    .returning();
  if (!claimed) return getUser(tx, user.id); // verified concurrently: nothing to discard
  const sessions = await revokeAllSessions(ctx, tx, user.id, 'unverified_account_claimed');
  const keys = await tx
    .update(schema.apiKeys)
    .set({ revokedAt: now })
    .where(and(eq(schema.apiKeys.createdById, user.id), isNull(schema.apiKeys.revokedAt)))
    .returning({ id: schema.apiKeys.id });
  await recordAudit(tx, {
    organizationId: null,
    actor: { type: 'user', id: user.id },
    action: 'auth.unverified_account_claimed',
    targetType: 'user',
    targetId: user.id,
    // (Key names avoid the redactor's sensitive words: these are counts, not secrets.)
    metadata: {
      via,
      localLoginDisabled: user.passwordHash !== null,
      devicesSignedOut: sessions,
      keysRevoked: keys.length,
    },
    request: meta,
  });
  return claimed;
}

// ---------------------------------------------------------------------------- magic link

export async function requestMagicLink(
  ctx: AppContext,
  email: string,
  meta: RequestMeta,
): Promise<void> {
  await limit(ctx, RATE_LIMITS.emailLinkIp, meta.ip ?? 'unknown');
  await limit(ctx, RATE_LIMITS.emailLinkAccount, email);
  const user = await findUserByEmail(ctx.db, email);
  if (!user) return;
  await inTransaction(ctx, async (tx, hooks) => {
    const token = await issueVerificationToken(tx, {
      userId: user.id,
      email: user.email,
      purpose: 'magic_link',
      now: ctx.clock.now(),
    });
    await ctx.email.queue(tx, hooks, {
      to: user.email,
      template: 'magic_link',
      locale: user.locale,
      data: {
        name: user.name,
        url: appUrl(ctx, '/magic-link', token),
        expiresMinutes: TOKEN_TTL_MS.magic_link / 60_000,
      },
      userId: user.id,
    });
    await recordAudit(tx, {
      organizationId: null,
      actor: { type: 'user', id: user.id },
      action: 'auth.magic_link_requested',
      targetType: 'user',
      targetId: user.id,
      request: meta,
    });
  });
}

export async function loginWithMagicLink(
  ctx: AppContext,
  token: string,
  rememberMe: boolean,
  meta: RequestMeta,
): Promise<{ user: UserRow; tokens: IssuedTokens }> {
  await limit(ctx, RATE_LIMITS.tokenVerifyIp, meta.ip ?? 'unknown');
  return inTransaction(ctx, async (tx) => {
    const now = ctx.clock.now();
    const row = await consumeVerificationToken(tx, token, 'magic_link', now);
    if (!row?.userId) throw new GoneError('This sign-in link is invalid or has expired');
    const found = await getUser(tx, row.userId);
    if (found.email.toLowerCase() !== row.email.toLowerCase())
      throw new GoneError('This sign-in link is no longer valid');
    // First proof of mailbox ownership: discard what an unverified registrant may have set up.
    const user = await claimUnverifiedAccount(ctx, tx, found, 'magic_link', meta);
    const [updated] = await tx
      .update(schema.users)
      .set({ lastLoginAt: now })
      .where(eq(schema.users.id, user.id))
      .returning();
    const tokens = await createSession(ctx, tx, user.id, rememberMe, meta);
    await recordAudit(tx, {
      organizationId: null,
      actor: { type: 'user', id: user.id },
      action: 'auth.magic_link_login',
      targetType: 'session',
      targetId: tokens.sessionId,
      request: meta,
    });
    return { user: updated!, tokens };
  });
}

// --------------------------------------------------------------------- account security

export async function changePassword(
  ctx: AppContext,
  userId: string,
  currentSessionId: string | null,
  input: { currentPassword: string; newPassword: string; signOutOtherSessions: boolean },
  meta: RequestMeta,
): Promise<void> {
  await limit(ctx, RATE_LIMITS.passwordChangeUser, userId);
  const user = await getUser(ctx.db, userId);
  if (!user.passwordHash || !(await verifyPassword(user.passwordHash, input.currentPassword))) {
    throw new ValidationError('Current password is incorrect', [
      { path: 'body.currentPassword', message: 'Current password is incorrect' },
    ]);
  }
  const weak = weakPasswordReason(input.newPassword, { email: user.email, name: user.name });
  if (weak) throw new ValidationError(weak, [{ path: 'body.newPassword', message: weak }]);
  const passwordHash = await hashPassword(input.newPassword);
  await inTransaction(ctx, async (tx, hooks) => {
    const now = ctx.clock.now();
    await tx
      .update(schema.users)
      .set({ passwordHash, passwordChangedAt: now })
      .where(eq(schema.users.id, userId));
    if (input.signOutOtherSessions)
      await revokeAllSessions(ctx, tx, userId, 'password_changed', currentSessionId);
    await recordAudit(tx, {
      organizationId: null,
      actor: { type: 'user', id: userId },
      action: 'auth.password_changed',
      targetType: 'user',
      targetId: userId,
      metadata: { signOutOtherSessions: input.signOutOtherSessions },
      request: meta,
    });
    await ctx.email.queue(tx, hooks, {
      to: user.email,
      template: 'security_alert',
      locale: user.locale,
      data: { name: user.name, event: 'Password changed', when: now.toISOString(), ip: meta.ip },
      userId,
    });
  });
}

export async function requestEmailChange(
  ctx: AppContext,
  userId: string,
  input: { newEmail: string; password: string },
  meta: RequestMeta,
): Promise<void> {
  await limit(ctx, RATE_LIMITS.emailLinkAccount, userId);
  const user = await getUser(ctx.db, userId);
  if (user.passwordHash && !(await verifyPassword(user.passwordHash, input.password))) {
    throw new ValidationError('Password is incorrect', [
      { path: 'body.password', message: 'Password is incorrect' },
    ]);
  }
  if (input.newEmail === user.email)
    throw new ValidationError('This is already your email address');
  // Do not reveal whether the new address is taken: the confirmation step re-checks uniqueness.
  await inTransaction(ctx, async (tx, hooks) => {
    const now = ctx.clock.now();
    const token = await issueVerificationToken(tx, {
      userId,
      email: input.newEmail,
      purpose: 'email_change',
      payload: { newEmail: input.newEmail, oldEmail: user.email },
      now,
    });
    await ctx.email.queue(tx, hooks, {
      to: input.newEmail,
      template: 'email_change',
      locale: user.locale,
      data: {
        name: user.name,
        newEmail: input.newEmail,
        url: appUrl(ctx, '/confirm-email-change', token),
      },
      userId,
    });
    await ctx.email.queue(tx, hooks, {
      to: user.email,
      template: 'security_alert',
      locale: user.locale,
      data: {
        name: user.name,
        event: `Email change to ${input.newEmail} requested`,
        when: now.toISOString(),
        ip: meta.ip,
      },
      userId,
    });
    await recordAudit(tx, {
      organizationId: null,
      actor: { type: 'user', id: userId },
      action: 'auth.email_change_requested',
      targetType: 'user',
      targetId: userId,
      request: meta,
    });
  });
}

export async function confirmEmailChange(
  ctx: AppContext,
  token: string,
  meta: RequestMeta,
): Promise<UserRow> {
  await limit(ctx, RATE_LIMITS.tokenVerifyIp, meta.ip ?? 'unknown');
  try {
    return await inTransaction(ctx, async (tx) => {
      const now = ctx.clock.now();
      const row = await consumeVerificationToken(tx, token, 'email_change', now);
      const newEmail = typeof row?.payload.newEmail === 'string' ? row.payload.newEmail : null;
      if (!row?.userId || !newEmail)
        throw new GoneError('This confirmation link is invalid or has expired');
      const [user] = await tx
        .update(schema.users)
        .set({ email: newEmail, emailVerifiedAt: now })
        .where(eq(schema.users.id, row.userId))
        .returning();
      if (!user) throw new GoneError();
      await recordAudit(tx, {
        organizationId: null,
        actor: { type: 'user', id: user.id },
        action: 'auth.email_changed',
        targetType: 'user',
        targetId: user.id,
        metadata: { oldEmail: row.payload.oldEmail, newEmail },
        request: meta,
      });
      return user;
    });
  } catch (err) {
    if (isUniqueViolation(err, 'users_email_lower_key'))
      throw new ConflictError('That email address is already in use', 'already_exists');
    throw err;
  }
}

export async function updateProfile(
  ctx: AppContext,
  userId: string,
  input: {
    name?: string;
    avatarUrl?: string | null;
    locale?: Locale;
    timezone?: string;
    theme?: ThemePreference;
  },
): Promise<UserRow> {
  const [user] = await ctx.db
    .update(schema.users)
    .set({
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.avatarUrl !== undefined ? { avatarUrl: input.avatarUrl } : {}),
      ...(input.locale !== undefined ? { locale: input.locale } : {}),
      ...(input.timezone !== undefined ? { timezone: input.timezone } : {}),
      ...(input.theme !== undefined ? { theme: input.theme } : {}),
    })
    .where(and(eq(schema.users.id, userId), isNull(schema.users.deletedAt)))
    .returning();
  if (!user) throw new AuthenticationError();
  return user;
}

export async function listMemberships(db: Executor, userId: string) {
  return db
    .select({
      organizationId: schema.organizations.id,
      name: schema.organizations.name,
      slug: schema.organizations.slug,
      icon: schema.organizations.icon,
      role: schema.memberships.role,
    })
    .from(schema.memberships)
    .innerJoin(schema.organizations, eq(schema.organizations.id, schema.memberships.organizationId))
    .where(and(eq(schema.memberships.userId, userId), isNull(schema.organizations.deletedAt)))
    .orderBy(asc(schema.organizations.name));
}
