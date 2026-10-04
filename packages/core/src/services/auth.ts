import { getDummyHash, hashPassword, needsRehash, verifyPassword } from '@nexus/db/password';
import { isUniqueViolation } from '@nexus/db';
import type { Locale } from '@nexus/shared';
import type { AuthResult } from '@nexus/shared/schemas';
import type { Actor } from '../context.js';
import type { CoreDeps } from '../deps.js';
import {
  AlreadyExistsError,
  AuthenticationError,
  EmailNotVerifiedError,
  RateLimitError,
  ValidationError,
} from '../errors.js';
import { transact } from '../events.js';
import { RATE_LIMITS, type RateLimitRule } from '../rate-limit.js';
import { audit } from './audit.js';
import { consumeAuthToken, issueAuthToken, TOKEN_TTL_MINUTES } from './auth-tokens.js';
import { acceptInvitationForUser } from './invitations.js';
import {
  createSession,
  revokeUserSessions,
  type ClientMeta,
  type SessionTokens,
} from './sessions.js';
import { defaultOrgSlug, ME_SELECT, meDto } from './users.js';

export interface AuthOutcome {
  result: AuthResult;
  tokens: SessionTokens;
}

function actorFor(userId: string | null, meta: ClientMeta): Actor {
  return { type: 'USER', userId, ip: meta.ip ?? null, userAgent: meta.userAgent ?? null };
}

async function limit(deps: CoreDeps, rule: RateLimitRule, key: string): Promise<void> {
  const r = await deps.rateLimiter.consume(rule, key);
  if (!r.allowed) {
    deps.metrics.increment('rate_limit_rejections_total', { bucket: rule.name });
    throw new RateLimitError(r.retryAfterSeconds);
  }
}

function link(deps: CoreDeps, path: string, token: string): string {
  return `${deps.config.appUrl}${path}?token=${encodeURIComponent(token)}`;
}

async function sendSafely(deps: CoreDeps, send: () => Promise<void>): Promise<void> {
  try {
    await send();
  } catch (err) {
    // Delivery failures are logged by EmailService; users can request a new email.
    deps.logger.warn({ err }, 'auth email could not be sent');
  }
}

/** The response body every successful authentication returns. */
export async function buildResult(
  deps: CoreDeps,
  userId: string,
  joinedOrgSlug?: string | null,
): Promise<AuthResult> {
  const user = await deps.db.user.findUniqueOrThrow({ where: { id: userId }, select: ME_SELECT });
  return {
    user: meDto(user),
    defaultOrgSlug: await defaultOrgSlug(deps, userId),
    ...(joinedOrgSlug !== undefined ? { joinedOrgSlug } : {}),
  };
}

// ---------------------------------------------------------------------------
// Registration & login
// ---------------------------------------------------------------------------

export async function register(
  deps: CoreDeps,
  input: {
    email: string;
    password: string;
    name: string;
    locale?: Locale | undefined;
    timezone?: string | undefined;
    invitationToken?: string | undefined;
  },
  meta: ClientMeta,
): Promise<AuthOutcome> {
  await limit(deps, RATE_LIMITS.registerByIp, meta.ip ?? 'unknown');
  const passwordHash = await hashPassword(input.password);
  const now = deps.now();
  let verificationToken: string | null = null;
  let joinedOrgSlug: string | null = null;

  const created = await transact(deps.db, async (tx) => {
    const existing = await tx.user.findUnique({
      where: { email: input.email },
      select: { id: true },
    });
    if (existing) throw new AlreadyExistsError('An account with this email already exists');
    let user;
    try {
      user = await tx.user.create({
        data: {
          email: input.email,
          name: input.name,
          passwordHash,
          locale: input.locale ?? 'en',
          timezone: input.timezone ?? 'UTC',
        },
        select: { id: true },
      });
    } catch (err) {
      if (isUniqueViolation(err))
        throw new AlreadyExistsError('An account with this email already exists');
      throw err;
    }
    const actor = actorFor(user.id, meta);
    if (input.invitationToken) {
      const joined = await acceptInvitationForUser(
        deps,
        tx,
        input.invitationToken,
        { userId: user.id, email: input.email },
        actor,
      );
      joinedOrgSlug = joined.orgSlug;
      // The invitation proved control of this mailbox.
      await tx.user.update({ where: { id: user.id }, data: { emailVerifiedAt: now } });
    } else {
      verificationToken = await issueAuthToken(tx, {
        userId: user.id,
        email: input.email,
        type: 'EMAIL_VERIFICATION',
        ip: meta.ip ?? null,
        now,
      });
    }
    await audit(tx, {
      orgId: null,
      actor,
      action: 'auth.register',
      targetType: 'user',
      targetId: user.id,
    });
    const tokens = await createSession(deps, tx, user.id, { rememberMe: false, ...meta });
    return { userId: user.id, tokens };
  });

  if (verificationToken) {
    const token = verificationToken;
    await sendSafely(deps, () =>
      deps.email.send({
        to: input.email,
        locale: input.locale ?? 'en',
        userId: created.userId,
        template: 'verification',
        data: { name: input.name, url: link(deps, '/verify-email', token) },
      }),
    );
  }
  deps.metrics.increment('auth_events_total', { event: 'register', outcome: 'success' });
  return { result: await buildResult(deps, created.userId, joinedOrgSlug), tokens: created.tokens };
}

export async function login(
  deps: CoreDeps,
  input: { email: string; password: string; rememberMe: boolean },
  meta: ClientMeta,
): Promise<AuthOutcome> {
  await limit(deps, RATE_LIMITS.loginByIp, meta.ip ?? 'unknown');
  await limit(deps, RATE_LIMITS.loginByAccount, input.email);
  const user = await deps.db.user.findUnique({
    where: { email: input.email },
    select: { id: true, passwordHash: true, deactivatedAt: true, emailVerifiedAt: true },
  });
  if (!user || !user.passwordHash) {
    // Spend the same time as a real verification so response timing does not reveal accounts.
    await verifyPassword(await getDummyHash(), input.password);
    deps.metrics.increment('auth_events_total', { event: 'login', outcome: 'failure' });
    await audit(deps.db, {
      orgId: null,
      actor: actorFor(null, meta),
      action: 'auth.login_failed',
      metadata: { reason: 'unknown_account' },
    });
    throw new AuthenticationError('INVALID_CREDENTIALS', 'Incorrect email or password');
  }
  const valid = await verifyPassword(user.passwordHash, input.password);
  if (!valid || user.deactivatedAt) {
    deps.metrics.increment('auth_events_total', { event: 'login', outcome: 'failure' });
    await audit(deps.db, {
      orgId: null,
      actor: actorFor(user.id, meta),
      action: 'auth.login_failed',
      targetType: 'user',
      targetId: user.id,
      metadata: { reason: user.deactivatedAt ? 'deactivated' : 'bad_password' },
    });
    throw new AuthenticationError('INVALID_CREDENTIALS', 'Incorrect email or password');
  }
  if (deps.config.auth.requireEmailVerification && !user.emailVerifiedAt)
    throw new EmailNotVerifiedError();

  const tokens = await transact(deps.db, async (tx) => {
    if (needsRehash(user.passwordHash as string)) {
      await tx.user.update({
        where: { id: user.id },
        data: { passwordHash: await hashPassword(input.password) },
      });
    }
    await tx.user.update({ where: { id: user.id }, data: { lastLoginAt: deps.now() } });
    await audit(tx, {
      orgId: null,
      actor: actorFor(user.id, meta),
      action: 'auth.login',
      targetType: 'user',
      targetId: user.id,
      metadata: { rememberMe: input.rememberMe },
    });
    return createSession(deps, tx, user.id, { rememberMe: input.rememberMe, ...meta });
  });
  await deps.rateLimiter.reset(RATE_LIMITS.loginByAccount, input.email);
  deps.metrics.increment('auth_events_total', { event: 'login', outcome: 'success' });
  return { result: await buildResult(deps, user.id), tokens };
}

export async function logout(
  deps: CoreDeps,
  sessionId: string,
  userId: string,
  meta: ClientMeta,
): Promise<void> {
  await deps.db.session.updateMany({
    where: { id: sessionId, userId, revokedAt: null },
    data: { revokedAt: deps.now(), revokedReason: 'logout' },
  });
  await deps.realtime.control({ type: 'session.revoked', sessionIds: [sessionId] });
  await audit(deps.db, {
    orgId: null,
    actor: actorFor(userId, meta),
    action: 'auth.logout',
    targetType: 'session',
    targetId: sessionId,
  });
}

// ---------------------------------------------------------------------------
// Email verification
// ---------------------------------------------------------------------------

export async function verifyEmail(deps: CoreDeps, token: string, meta: ClientMeta): Promise<void> {
  const now = deps.now();
  await transact(deps.db, async (tx) => {
    const t = await consumeAuthToken(tx, token, 'EMAIL_VERIFICATION', now);
    if (!t.userId) throw new ValidationError('Invalid verification token');
    // Only verify if the address is still the one the token was issued for.
    await tx.user.updateMany({
      where: { id: t.userId, email: t.email },
      data: { emailVerifiedAt: now },
    });
    await audit(tx, {
      orgId: null,
      actor: actorFor(t.userId, meta),
      action: 'auth.email_verified',
      targetType: 'user',
      targetId: t.userId,
    });
  });
}

export async function resendVerification(
  deps: CoreDeps,
  userId: string,
  meta: ClientMeta,
): Promise<void> {
  await limit(deps, RATE_LIMITS.verificationResend, userId);
  const user = await deps.db.user.findUniqueOrThrow({
    where: { id: userId },
    select: { email: true, name: true, locale: true, emailVerifiedAt: true },
  });
  if (user.emailVerifiedAt) return;
  const token = await issueAuthToken(deps.db, {
    userId,
    email: user.email,
    type: 'EMAIL_VERIFICATION',
    ip: meta.ip ?? null,
    now: deps.now(),
  });
  await sendSafely(deps, () =>
    deps.email.send({
      to: user.email,
      locale: user.locale as Locale,
      userId,
      template: 'verification',
      data: { name: user.name, url: link(deps, '/verify-email', token) },
    }),
  );
}

// ---------------------------------------------------------------------------
// Password reset (enumeration-safe: always succeeds from the caller's view)
// ---------------------------------------------------------------------------

export async function requestPasswordReset(
  deps: CoreDeps,
  email: string,
  meta: ClientMeta,
): Promise<void> {
  await limit(deps, RATE_LIMITS.passwordResetByIp, meta.ip ?? 'unknown');
  const accountLimit = await deps.rateLimiter.consume(RATE_LIMITS.passwordResetByAccount, email);
  if (!accountLimit.allowed) return; // silently drop: do not reveal throttling per account
  const user = await deps.db.user.findUnique({
    where: { email },
    select: { id: true, name: true, locale: true, deactivatedAt: true },
  });
  if (!user || user.deactivatedAt) {
    await getDummyHash(); // keep timing roughly uniform
    return;
  }
  const token = await issueAuthToken(deps.db, {
    userId: user.id,
    email,
    type: 'PASSWORD_RESET',
    ip: meta.ip ?? null,
    now: deps.now(),
  });
  await audit(deps.db, {
    orgId: null,
    actor: actorFor(null, meta),
    action: 'auth.password_reset_requested',
    targetType: 'user',
    targetId: user.id,
  });
  await sendSafely(deps, () =>
    deps.email.send({
      to: email,
      locale: user.locale as Locale,
      userId: user.id,
      template: 'password-reset',
      data: {
        name: user.name,
        url: link(deps, '/reset-password', token),
        minutes: TOKEN_TTL_MINUTES.PASSWORD_RESET,
      },
    }),
  );
}

export async function resetPassword(
  deps: CoreDeps,
  token: string,
  newPassword: string,
  meta: ClientMeta,
): Promise<void> {
  const passwordHash = await hashPassword(newPassword);
  const now = deps.now();
  const user = await transact(deps.db, async (tx) => {
    const t = await consumeAuthToken(tx, token, 'PASSWORD_RESET', now);
    if (!t.userId) throw new ValidationError('Invalid reset token');
    const u = await tx.user.update({
      where: { id: t.userId },
      // Completing a reset proves mailbox control.
      data: { passwordHash, emailVerifiedAt: now },
      select: { id: true, email: true, name: true, locale: true },
    });
    // Any other outstanding reset/magic links die with the old password.
    await tx.authToken.updateMany({
      where: { userId: u.id, type: { in: ['PASSWORD_RESET', 'MAGIC_LINK'] }, consumedAt: null },
      data: { consumedAt: now },
    });
    await audit(tx, {
      orgId: null,
      actor: actorFor(u.id, meta),
      action: 'auth.password_reset',
      targetType: 'user',
      targetId: u.id,
    });
    return u;
  });
  // A reset implies the old credential may be compromised: end every session.
  await revokeUserSessions(deps, user.id, { reason: 'password_reset' });
  await sendSafely(deps, () =>
    deps.email.send({
      to: user.email,
      locale: user.locale as Locale,
      userId: user.id,
      template: 'security-alert',
      data: {
        name: user.name,
        message: 'Your password was reset and all sessions were signed out.',
        settingsUrl: `${deps.config.appUrl}/settings/account/security`,
      },
    }),
  );
}

// ---------------------------------------------------------------------------
// Magic links
// ---------------------------------------------------------------------------

export async function requestMagicLink(
  deps: CoreDeps,
  email: string,
  meta: ClientMeta,
): Promise<void> {
  await limit(deps, RATE_LIMITS.passwordResetByIp, meta.ip ?? 'unknown');
  const accountLimit = await deps.rateLimiter.consume(RATE_LIMITS.magicLinkByAccount, email);
  if (!accountLimit.allowed) return;
  const user = await deps.db.user.findUnique({
    where: { email },
    select: { id: true, name: true, locale: true, deactivatedAt: true },
  });
  if (!user || user.deactivatedAt) return;
  const token = await issueAuthToken(deps.db, {
    userId: user.id,
    email,
    type: 'MAGIC_LINK',
    ip: meta.ip ?? null,
    now: deps.now(),
  });
  await sendSafely(deps, () =>
    deps.email.send({
      to: email,
      locale: user.locale as Locale,
      userId: user.id,
      template: 'magic-link',
      data: {
        name: user.name,
        url: link(deps, '/magic-link', token),
        minutes: TOKEN_TTL_MINUTES.MAGIC_LINK,
      },
    }),
  );
}

export async function consumeMagicLink(
  deps: CoreDeps,
  token: string,
  rememberMe: boolean,
  meta: ClientMeta,
): Promise<AuthOutcome> {
  const now = deps.now();
  const tokens = await transact(deps.db, async (tx) => {
    const t = await consumeAuthToken(tx, token, 'MAGIC_LINK', now);
    if (!t.userId) throw new ValidationError('Invalid login link');
    const user = await tx.user.findUnique({
      where: { id: t.userId },
      select: { id: true, email: true, deactivatedAt: true },
    });
    if (!user || user.deactivatedAt || user.email !== t.email)
      throw new AuthenticationError('TOKEN_INVALID', 'This login link is no longer valid');
    await tx.user.update({
      where: { id: user.id },
      data: { emailVerifiedAt: now, lastLoginAt: now },
    });
    await audit(tx, {
      orgId: null,
      actor: actorFor(user.id, meta),
      action: 'auth.login',
      targetType: 'user',
      targetId: user.id,
      metadata: { method: 'magic_link' },
    });
    return createSession(deps, tx, user.id, { rememberMe, ...meta });
  });
  return { result: await buildResult(deps, tokens.userId), tokens };
}

// ---------------------------------------------------------------------------
// Account security
// ---------------------------------------------------------------------------

export async function changePassword(
  deps: CoreDeps,
  userId: string,
  sessionId: string,
  input: { currentPassword: string; newPassword: string },
  meta: ClientMeta,
): Promise<void> {
  await limit(deps, RATE_LIMITS.sensitiveAccountAction, userId);
  const user = await deps.db.user.findUniqueOrThrow({
    where: { id: userId },
    select: { passwordHash: true, email: true, name: true, locale: true },
  });
  if (!user.passwordHash || !(await verifyPassword(user.passwordHash, input.currentPassword))) {
    await audit(deps.db, {
      orgId: null,
      actor: actorFor(userId, meta),
      action: 'auth.password_change_failed',
      targetType: 'user',
      targetId: userId,
    });
    throw new ValidationError('Current password is incorrect', [
      { path: ['currentPassword'], message: 'Current password is incorrect' },
    ]);
  }
  if (input.currentPassword === input.newPassword) {
    throw new ValidationError('Choose a different password', [
      { path: ['newPassword'], message: 'New password must differ from the current one' },
    ]);
  }
  await deps.db.user.update({
    where: { id: userId },
    data: { passwordHash: await hashPassword(input.newPassword) },
  });
  // Keep this device signed in; sign out every other session.
  await revokeUserSessions(deps, userId, {
    exceptSessionId: sessionId,
    reason: 'password_changed',
  });
  await audit(deps.db, {
    orgId: null,
    actor: actorFor(userId, meta),
    action: 'auth.password_changed',
    targetType: 'user',
    targetId: userId,
  });
  await sendSafely(deps, () =>
    deps.email.send({
      to: user.email,
      locale: user.locale as Locale,
      userId,
      template: 'security-alert',
      data: {
        name: user.name,
        message: 'Your password was changed. Other sessions were signed out.',
        settingsUrl: `${deps.config.appUrl}/settings/account/security`,
      },
    }),
  );
}

export async function requestEmailChange(
  deps: CoreDeps,
  userId: string,
  input: { newEmail: string; password: string },
  meta: ClientMeta,
): Promise<void> {
  await limit(deps, RATE_LIMITS.sensitiveAccountAction, userId);
  const user = await deps.db.user.findUniqueOrThrow({
    where: { id: userId },
    select: { passwordHash: true, email: true, name: true, locale: true },
  });
  if (!user.passwordHash || !(await verifyPassword(user.passwordHash, input.password))) {
    throw new ValidationError('Password is incorrect', [
      { path: ['password'], message: 'Password is incorrect' },
    ]);
  }
  if (input.newEmail === user.email)
    throw new ValidationError('That is already your email', [
      { path: ['newEmail'], message: 'Same as current email' },
    ]);
  const taken = await deps.db.user.findUnique({
    where: { email: input.newEmail },
    select: { id: true },
  });
  if (taken) throw new AlreadyExistsError('This email is already in use');
  const token = await transact(deps.db, async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { pendingEmail: input.newEmail } });
    await audit(tx, {
      orgId: null,
      actor: actorFor(userId, meta),
      action: 'auth.email_change_requested',
      targetType: 'user',
      targetId: userId,
    });
    return issueAuthToken(tx, {
      userId,
      email: input.newEmail,
      type: 'EMAIL_CHANGE',
      data: { previousEmail: user.email },
      ip: meta.ip ?? null,
      now: deps.now(),
    });
  });
  await sendSafely(deps, () =>
    deps.email.send({
      to: input.newEmail,
      locale: user.locale as Locale,
      userId,
      template: 'email-change',
      data: { name: user.name, url: link(deps, '/confirm-email', token) },
    }),
  );
  await sendSafely(deps, () =>
    deps.email.send({
      to: user.email,
      locale: user.locale as Locale,
      userId,
      template: 'security-alert',
      data: {
        name: user.name,
        message: `A change of your account email to ${input.newEmail} was requested. If this was not you, change your password now.`,
        settingsUrl: `${deps.config.appUrl}/settings/account/security`,
      },
    }),
  );
}

export async function confirmEmailChange(
  deps: CoreDeps,
  token: string,
  meta: ClientMeta,
): Promise<void> {
  const now = deps.now();
  await transact(deps.db, async (tx) => {
    const t = await consumeAuthToken(tx, token, 'EMAIL_CHANGE', now);
    if (!t.userId) throw new ValidationError('Invalid confirmation token');
    try {
      await tx.user.update({
        where: { id: t.userId },
        data: { email: t.email, emailVerifiedAt: now, pendingEmail: null },
      });
    } catch (err) {
      if (isUniqueViolation(err)) throw new AlreadyExistsError('This email is already in use');
      throw err;
    }
    await audit(tx, {
      orgId: null,
      actor: actorFor(t.userId, meta),
      action: 'auth.email_changed',
      targetType: 'user',
      targetId: t.userId,
      metadata: { previousEmail: t.data['previousEmail'] ?? null },
    });
  });
}
