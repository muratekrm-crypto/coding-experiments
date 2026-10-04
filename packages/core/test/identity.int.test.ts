import { describe, expect, it } from 'vitest';
import { AppError } from '../src/errors.js';
import { MemoryRateLimiter } from '../src/rate-limit.js';
import * as auth from '../src/services/auth.js';
import {
  rotateRefreshToken,
  SessionValidator,
  listSessions,
  revokeSession,
} from '../src/services/sessions.js';
import { setupCore, uniq } from './support/harness.js';

const env = setupCore();
const { deps } = env;
const meta = { ip: '203.0.113.7', userAgent: 'Mozilla/5.0 (X11; Linux x86_64) Firefox/140.0' };
const PASSWORD = 'correct horse battery staple';

async function expectCode(promise: Promise<unknown>, code: string): Promise<void> {
  await expect(promise).rejects.toSatisfy(
    (err: unknown) => err instanceof AppError && err.code === code,
  );
}

function lastTokenFor(email: string, path: string): string {
  const mail = [...env.emails.sent].reverse().find((m) => m.to === email && m.text.includes(path));
  if (!mail) throw new Error(`no email to ${email} containing ${path}`);
  const match = new RegExp(`${path.replace('/', '\\/')}\\?token=([A-Za-z0-9_%-]+)`).exec(mail.text);
  return decodeURIComponent(match![1]!);
}

async function registered() {
  const email = `${uniq('id')}@example.test`;
  const outcome = await auth.register(deps, { email, password: PASSWORD, name: 'Ida' }, meta);
  return { email, outcome };
}

describe('identity', () => {
  it('stores only an argon2id hash and never the password', async () => {
    const { email } = await registered();
    // passwordHash is omitted from query results by default; select it explicitly.
    const user = await deps.db.user.findUniqueOrThrow({
      where: { email },
      select: { id: true, passwordHash: true },
    });
    expect(user.passwordHash).toMatch(/^\$argon2id\$/);
    const defaultShape = await deps.db.user.findUniqueOrThrow({ where: { email } });
    expect('passwordHash' in defaultShape).toBe(false);
    expect(JSON.stringify(user)).not.toContain(PASSWORD);
    const audits = await deps.db.auditLog.findMany({ where: { actorId: user.id } });
    expect(JSON.stringify(audits)).not.toContain(PASSWORD);
  });

  it('rejects duplicate registration and answers login failures uniformly', async () => {
    const { email } = await registered();
    await expectCode(
      auth.register(deps, { email, password: PASSWORD, name: 'Again' }, meta),
      'ALREADY_EXISTS',
    );
    const attempts = [
      () => auth.login(deps, { email, password: 'not the password!', rememberMe: false }, meta),
      () =>
        auth.login(
          deps,
          { email: `${uniq('nobody')}@example.test`, password: PASSWORD, rememberMe: false },
          meta,
        ),
    ];
    for (const attempt of attempts) {
      await expect(attempt()).rejects.toSatisfy(
        (e: unknown) =>
          e instanceof AppError &&
          e.code === 'INVALID_CREDENTIALS' &&
          e.message === 'Incorrect email or password',
      );
    }
  });

  it('rotates refresh tokens; a concurrent duplicate is told to retry, a late replay revokes the session', async () => {
    const { outcome } = await registered();
    const first = outcome.tokens;
    const validator = new SessionValidator(deps);
    expect(await validator.validate(first.accessToken)).toEqual({
      userId: first.userId,
      sessionId: first.sessionId,
    });

    const [a, b] = await Promise.allSettled([
      rotateRefreshToken(deps, first.refreshToken, meta),
      rotateRefreshToken(deps, first.refreshToken, meta),
    ]);
    const fulfilled = [a, b].filter((r) => r.status === 'fulfilled');
    const rejected = [a, b].filter((r) => r.status === 'rejected') as PromiseRejectedResult[];
    expect(fulfilled).toHaveLength(1);
    expect((rejected[0]?.reason as AppError).code).toBe('REFRESH_TOKEN_ROTATED');
    const second = (
      fulfilled[0] as PromiseFulfilledResult<Awaited<ReturnType<typeof rotateRefreshToken>>>
    ).value;
    expect(second.sessionId).toBe(first.sessionId);

    // Pretend the original token was used long ago: replaying it now is theft.
    await deps.db.refreshToken.updateMany({
      where: { sessionId: first.sessionId, usedAt: { not: null } },
      data: { usedAt: new Date(Date.now() - 10 * 60_000) },
    });
    await expectCode(rotateRefreshToken(deps, first.refreshToken, meta), 'REFRESH_TOKEN_REUSED');
    // The whole session is gone, including the legitimately rotated token.
    await expectCode(rotateRefreshToken(deps, second.refreshToken, meta), 'SESSION_REVOKED');
    validator.clear();
    await expectCode(validator.validate(second.accessToken), 'SESSION_REVOKED');
    expect(
      await deps.db.auditLog.count({
        where: { action: 'auth.refresh_token_reuse_detected', targetId: first.sessionId },
      }),
    ).toBe(1);
  });

  it('password reset: enumeration-safe, single-use, signs out other sessions', async () => {
    const { email } = await registered();
    const before = env.emails.sent.length;
    await auth.requestPasswordReset(deps, `${uniq('ghost')}@example.test`, meta);
    expect(env.emails.sent.length).toBe(before);
    await auth.requestPasswordReset(deps, email, meta);
    const token = lastTokenFor(email, '/reset-password');
    const stored = await deps.db.authToken.findFirstOrThrow({
      where: { email, type: 'PASSWORD_RESET' },
    });
    expect(stored.tokenHash).not.toContain(token);
    const otherSession = await auth.login(
      deps,
      { email, password: PASSWORD, rememberMe: true },
      meta,
    );
    await auth.resetPassword(deps, token, 'a brand new passphrase', meta);
    await expectCode(auth.resetPassword(deps, token, 'yet another passphrase', meta), 'GONE');
    await expectCode(
      rotateRefreshToken(deps, otherSession.tokens.refreshToken, meta),
      'SESSION_REVOKED',
    );
    await expectCode(
      auth.login(deps, { email, password: PASSWORD, rememberMe: false }, meta),
      'INVALID_CREDENTIALS',
    );
    await auth.login(deps, { email, password: 'a brand new passphrase', rememberMe: false }, meta);
  });

  it('magic links sign in once', async () => {
    const { email } = await registered();
    await auth.requestMagicLink(deps, email, meta);
    const token = lastTokenFor(email, '/magic-link');
    const outcome = await auth.consumeMagicLink(deps, token, false, meta);
    expect(outcome.result.user.email).toBe(email);
    await expectCode(auth.consumeMagicLink(deps, token, false, meta), 'GONE');
  });

  it('changing the password keeps the current session and revokes the others', async () => {
    const { email, outcome } = await registered();
    const other = await auth.login(deps, { email, password: PASSWORD, rememberMe: false }, meta);
    await auth.changePassword(
      deps,
      outcome.tokens.userId,
      outcome.tokens.sessionId,
      { currentPassword: PASSWORD, newPassword: 'changed passphrase 1' },
      meta,
    );
    await rotateRefreshToken(deps, outcome.tokens.refreshToken, meta);
    await expectCode(rotateRefreshToken(deps, other.tokens.refreshToken, meta), 'SESSION_REVOKED');
    await expectCode(
      auth.changePassword(
        deps,
        outcome.tokens.userId,
        outcome.tokens.sessionId,
        { currentPassword: 'wrong wrong wrong', newPassword: 'whatever 123456' },
        meta,
      ),
      'VALIDATION_FAILED',
    );
  });

  it('lists sessions with device labels and revokes one at a time', async () => {
    const { email, outcome } = await registered();
    const second = await auth.login(
      deps,
      { email, password: PASSWORD, rememberMe: false },
      { ip: '198.51.100.2', userAgent: 'curl/8.0' },
    );
    const sessions = await listSessions(deps, outcome.tokens.userId, outcome.tokens.sessionId);
    expect(sessions.map((s) => s.deviceLabel).sort()).toEqual(['Firefox on Linux', 'curl'].sort());
    expect(sessions.find((s) => s.id === outcome.tokens.sessionId)?.current).toBe(true);
    await revokeSession(deps, second.tokens.sessionId, 'user_revoked');
    await expectCode(rotateRefreshToken(deps, second.tokens.refreshToken, meta), 'SESSION_REVOKED');
    expect(
      env.realtime.controls.some(
        (c) => c.type === 'session.revoked' && c.sessionIds.includes(second.tokens.sessionId),
      ),
    ).toBe(true);
  });
});

describe('authentication rate limits', () => {
  const limited = setupCore({ rateLimiter: new MemoryRateLimiter() });

  it('throttles repeated failed logins per account', async () => {
    const email = `${uniq('rl')}@example.test`;
    await auth.register(limited.deps, { email, password: PASSWORD, name: 'R' }, meta);
    const results: string[] = [];
    for (let i = 0; i < 12; i++) {
      try {
        await auth.login(
          limited.deps,
          { email, password: `wrong-${i}-password`, rememberMe: false },
          meta,
        );
      } catch (err) {
        results.push((err as AppError).code);
      }
    }
    expect(results.filter((c) => c === 'INVALID_CREDENTIALS').length).toBe(10);
    expect(results.slice(10)).toEqual(['RATE_LIMITED', 'RATE_LIMITED']);
  });
});
