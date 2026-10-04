import type { DbOrTx } from '@nexus/db';
import type { SessionInfo } from '@nexus/shared/schemas';
import type { Actor } from '../context.js';
import { randomToken, sha256Hex, signAccessToken, verifyAccessToken } from '../crypto.js';
import type { CoreDeps } from '../deps.js';
import { AuthenticationError } from '../errors.js';
import { transact } from '../events.js';
import { iso } from '../presenters.js';
import { audit } from './audit.js';

/*
 * Sessions & tokens
 *
 *  access token  — HS256 JWT (≈15 min) carrying user id + session id. Every use is checked
 *                  against the session row (cached ≤15 s, evicted instantly on revocation
 *                  via pub/sub), so logout and "log out all devices" take effect at once.
 *  refresh token — 256-bit random, single use, stored as SHA-256. Rotation claims the old
 *                  token atomically (UPDATE … WHERE used_at IS NULL). Presenting a used token
 *                  within the grace window means two tabs raced (answer: retry with the new
 *                  cookie); after the window it means the token was stolen and replayed, so
 *                  the whole session is revoked.
 */

export interface SessionTokens {
  sessionId: string;
  userId: string;
  accessToken: string;
  accessTokenExpiresAt: Date;
  refreshToken: string;
  /** Absolute session expiry (refresh cookie lifetime). */
  sessionExpiresAt: Date;
  rememberMe: boolean;
}

export interface ClientMeta {
  ip?: string | null;
  userAgent?: string | null;
}

/** Human-readable device label from a User-Agent ("Firefox on macOS"). */
export function deviceLabel(userAgent: string | null | undefined): string {
  if (!userAgent) return 'Unknown device';
  const ua = userAgent;
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /OPR\//.test(ua)
      ? 'Opera'
      : /Firefox\//.test(ua)
        ? 'Firefox'
        : /Chrome\//.test(ua)
          ? 'Chrome'
          : /Safari\//.test(ua)
            ? 'Safari'
            : /curl\//i.test(ua)
              ? 'curl'
              : /node|undici|axios|python|go-http/i.test(ua)
                ? 'API client'
                : 'Browser';
  const os = /iPhone|iPad/.test(ua)
    ? 'iOS'
    : /Android/.test(ua)
      ? 'Android'
      : /Mac OS X|Macintosh/.test(ua)
        ? 'macOS'
        : /Windows/.test(ua)
          ? 'Windows'
          : /Linux/.test(ua)
            ? 'Linux'
            : null;
  return os ? `${browser} on ${os}` : browser;
}

function issueAccessToken(
  deps: CoreDeps,
  userId: string,
  sessionId: string,
): { token: string; expiresAt: Date } {
  const nowS = Math.floor(deps.now().getTime() / 1000);
  const exp = nowS + deps.config.auth.accessTokenTtlSeconds;
  return {
    token: signAccessToken(
      { sub: userId, sid: sessionId, iat: nowS, exp },
      deps.config.auth.secret,
    ),
    expiresAt: new Date(exp * 1000),
  };
}

export async function createSession(
  deps: CoreDeps,
  db: DbOrTx,
  userId: string,
  options: { rememberMe: boolean } & ClientMeta,
): Promise<SessionTokens> {
  const now = deps.now();
  const ttlMs = options.rememberMe
    ? deps.config.auth.refreshTokenTtlDays * 86_400_000
    : deps.config.auth.sessionTtlHours * 3_600_000;
  const expiresAt = new Date(now.getTime() + ttlMs);
  const session = await db.session.create({
    data: {
      userId,
      rememberMe: options.rememberMe,
      expiresAt,
      lastSeenAt: now,
      ipAddress: options.ip ?? null,
      userAgent: options.userAgent?.slice(0, 512) ?? null,
      deviceLabel: deviceLabel(options.userAgent),
    },
    select: { id: true },
  });
  const refreshToken = randomToken(32);
  await db.refreshToken.create({
    data: { sessionId: session.id, tokenHash: sha256Hex(refreshToken), expiresAt },
  });
  const access = issueAccessToken(deps, userId, session.id);
  return {
    sessionId: session.id,
    userId,
    accessToken: access.token,
    accessTokenExpiresAt: access.expiresAt,
    refreshToken,
    sessionExpiresAt: expiresAt,
    rememberMe: options.rememberMe,
  };
}

function idleExpired(deps: CoreDeps, lastSeenAt: Date, now: Date): boolean {
  return (
    now.getTime() - lastSeenAt.getTime() > deps.config.auth.sessionIdleTimeoutHours * 3_600_000
  );
}

/** Exchanges a refresh token for a new token pair (rotation with reuse detection). */
export async function rotateRefreshToken(
  deps: CoreDeps,
  rawToken: string,
  meta: ClientMeta,
): Promise<SessionTokens> {
  const now = deps.now();
  const tokenHash = sha256Hex(rawToken);
  const token = await deps.db.refreshToken.findUnique({
    where: { tokenHash },
    select: {
      id: true,
      usedAt: true,
      expiresAt: true,
      session: {
        select: {
          id: true,
          userId: true,
          revokedAt: true,
          expiresAt: true,
          lastSeenAt: true,
          rememberMe: true,
          user: { select: { deactivatedAt: true } },
        },
      },
    },
  });
  if (!token) throw new AuthenticationError('TOKEN_INVALID', 'Invalid refresh token');
  const session = token.session;
  if (session.revokedAt)
    throw new AuthenticationError('SESSION_REVOKED', 'Session has been revoked');
  if (session.user.deactivatedAt) {
    await revokeSession(deps, session.id, 'user_deactivated');
    throw new AuthenticationError('SESSION_REVOKED', 'Session has been revoked');
  }
  if (token.expiresAt <= now || session.expiresAt <= now)
    throw new AuthenticationError('SESSION_EXPIRED', 'Session expired');
  if (idleExpired(deps, session.lastSeenAt, now)) {
    await revokeSession(deps, session.id, 'idle_timeout');
    throw new AuthenticationError('SESSION_EXPIRED', 'Session expired');
  }
  if (token.usedAt) return handleReuse(deps, session.id, session.userId, token.usedAt, meta);

  const refreshToken = randomToken(32);
  const rotated = await transact(deps.db, async (tx) => {
    const claim = await tx.refreshToken.updateMany({
      where: { id: token.id, usedAt: null },
      data: { usedAt: now },
    });
    if (claim.count === 0) return null; // lost the race to a concurrent rotation
    const next = await tx.refreshToken.create({
      data: {
        sessionId: session.id,
        tokenHash: sha256Hex(refreshToken),
        expiresAt: session.expiresAt,
      },
      select: { id: true },
    });
    await tx.refreshToken.update({ where: { id: token.id }, data: { replacedById: next.id } });
    await tx.session.update({
      where: { id: session.id },
      data: { lastSeenAt: now, ...(meta.ip ? { ipAddress: meta.ip } : {}) },
    });
    return next;
  });
  if (!rotated) {
    const current = await deps.db.refreshToken.findUnique({
      where: { id: token.id },
      select: { usedAt: true },
    });
    return handleReuse(deps, session.id, session.userId, current?.usedAt ?? now, meta);
  }
  const access = issueAccessToken(deps, session.userId, session.id);
  return {
    sessionId: session.id,
    userId: session.userId,
    accessToken: access.token,
    accessTokenExpiresAt: access.expiresAt,
    refreshToken,
    sessionExpiresAt: session.expiresAt,
    rememberMe: session.rememberMe,
  };
}

async function handleReuse(
  deps: CoreDeps,
  sessionId: string,
  userId: string,
  usedAt: Date,
  meta: ClientMeta,
): Promise<never> {
  const ageMs = deps.now().getTime() - usedAt.getTime();
  if (ageMs <= deps.config.auth.refreshReuseGraceSeconds * 1000) {
    // A concurrent request (another tab) rotated it moments ago; the client should retry.
    throw new AuthenticationError('REFRESH_TOKEN_ROTATED', 'Refresh token was already rotated');
  }
  await revokeSession(deps, sessionId, 'refresh_token_reuse');
  const actor: Actor = {
    type: 'USER',
    userId,
    ip: meta.ip ?? null,
    userAgent: meta.userAgent ?? null,
  };
  await audit(deps.db, {
    orgId: null,
    actor,
    action: 'auth.refresh_token_reuse_detected',
    targetType: 'session',
    targetId: sessionId,
  });
  deps.metrics.increment('auth_events_total', { event: 'refresh_reuse', outcome: 'revoked' });
  throw new AuthenticationError(
    'REFRESH_TOKEN_REUSED',
    'Session revoked: refresh token reuse detected',
  );
}

// ---------------------------------------------------------------------------
// Access-token validation with a short positive cache.
// ---------------------------------------------------------------------------

interface CachedSession {
  userId: string;
  checkedAt: number;
}

export class SessionValidator {
  private readonly cache = new Map<string, CachedSession>();
  private readonly lastTouch = new Map<string, number>();

  constructor(
    private readonly deps: CoreDeps,
    private readonly cacheTtlMs = 15_000,
    private readonly maxEntries = 20_000,
  ) {}

  evict(sessionId: string): void {
    this.cache.delete(sessionId);
  }

  evictUser(userId: string, exceptSessionId?: string | null): void {
    for (const [sid, entry] of this.cache)
      if (entry.userId === userId && sid !== exceptSessionId) this.cache.delete(sid);
  }

  clear(): void {
    this.cache.clear();
  }

  /**
   * Checks that a session (identified without an access token — WebSocket tickets,
   * periodic re-validation of long-lived sockets) is still live. Bypasses the cache.
   */
  async checkSession(userId: string, sessionId: string): Promise<boolean> {
    const session = await this.deps.db.session.findUnique({
      where: { id: sessionId },
      select: {
        userId: true,
        revokedAt: true,
        expiresAt: true,
        lastSeenAt: true,
        user: { select: { deactivatedAt: true } },
      },
    });
    const now = this.deps.now();
    const live =
      !!session &&
      session.userId === userId &&
      !session.revokedAt &&
      !session.user.deactivatedAt &&
      session.expiresAt > now &&
      !idleExpired(this.deps, session.lastSeenAt, now);
    if (!live) this.cache.delete(sessionId);
    return live;
  }

  /** Verifies the token and that its session is still live. Returns ids or throws 401. */
  async validate(accessToken: string): Promise<{ userId: string; sessionId: string }> {
    const result = verifyAccessToken(
      accessToken,
      this.deps.config.auth.secret,
      Math.floor(this.deps.now().getTime() / 1000),
    );
    if (!result.ok) {
      throw new AuthenticationError(
        result.reason === 'expired' ? 'SESSION_EXPIRED' : 'TOKEN_INVALID',
        result.reason === 'expired' ? 'Access token expired' : 'Invalid access token',
      );
    }
    const { sub: userId, sid: sessionId } = result.claims;
    const now = this.deps.now().getTime();
    const cached = this.cache.get(sessionId);
    if (cached && cached.userId === userId && now - cached.checkedAt < this.cacheTtlMs)
      return { userId, sessionId };

    const session = await this.deps.db.session.findUnique({
      where: { id: sessionId },
      select: {
        userId: true,
        revokedAt: true,
        expiresAt: true,
        lastSeenAt: true,
        user: { select: { deactivatedAt: true } },
      },
    });
    if (!session || session.userId !== userId || session.revokedAt || session.user.deactivatedAt) {
      this.cache.delete(sessionId);
      throw new AuthenticationError('SESSION_REVOKED', 'Session has been revoked');
    }
    if (
      session.expiresAt.getTime() <= now ||
      idleExpired(this.deps, session.lastSeenAt, new Date(now))
    ) {
      throw new AuthenticationError('SESSION_EXPIRED', 'Session expired');
    }
    if (this.cache.size >= this.maxEntries)
      this.cache.delete(this.cache.keys().next().value as string);
    this.cache.set(sessionId, { userId, checkedAt: now });
    this.touch(sessionId, session.lastSeenAt.getTime(), now);
    return { userId, sessionId };
  }

  /** Updates last_seen_at at most every 5 minutes per session (cheap idle tracking). */
  private touch(sessionId: string, lastSeen: number, now: number): void {
    const last = Math.max(lastSeen, this.lastTouch.get(sessionId) ?? 0);
    if (now - last < 5 * 60_000) return;
    this.lastTouch.set(sessionId, now);
    if (this.lastTouch.size > this.maxEntries)
      this.lastTouch.delete(this.lastTouch.keys().next().value as string);
    this.deps.db.session
      .update({ where: { id: sessionId }, data: { lastSeenAt: new Date(now) } })
      .catch(() => undefined);
  }
}

// ---------------------------------------------------------------------------
// Revocation & listing
// ---------------------------------------------------------------------------

export async function revokeSession(
  deps: CoreDeps,
  sessionId: string,
  reason: string,
): Promise<void> {
  await deps.db.session.updateMany({
    where: { id: sessionId, revokedAt: null },
    data: { revokedAt: deps.now(), revokedReason: reason.slice(0, 64) },
  });
  await deps.realtime.control({ type: 'session.revoked', sessionIds: [sessionId] });
}

export async function revokeUserSessions(
  deps: CoreDeps,
  userId: string,
  options: { exceptSessionId?: string | null; reason: string },
): Promise<number> {
  const result = await deps.db.session.updateMany({
    where: {
      userId,
      revokedAt: null,
      ...(options.exceptSessionId ? { id: { not: options.exceptSessionId } } : {}),
    },
    data: { revokedAt: deps.now(), revokedReason: options.reason.slice(0, 64) },
  });
  await deps.realtime.control({
    type: 'user.sessions_revoked',
    userId,
    exceptSessionId: options.exceptSessionId ?? null,
  });
  return result.count;
}

export async function listSessions(
  deps: CoreDeps,
  userId: string,
  currentSessionId: string | null,
): Promise<SessionInfo[]> {
  const now = deps.now();
  const rows = await deps.db.session.findMany({
    where: { userId, revokedAt: null, expiresAt: { gt: now } },
    orderBy: { lastSeenAt: 'desc' },
    take: 100,
  });
  return rows
    .filter((s) => !idleExpired(deps, s.lastSeenAt, now))
    .map((s) => ({
      id: s.id,
      current: s.id === currentSessionId,
      deviceLabel: s.deviceLabel,
      ipAddress: s.ipAddress,
      createdAt: iso(s.createdAt),
      lastSeenAt: iso(s.lastSeenAt),
      expiresAt: iso(s.expiresAt),
      rememberMe: s.rememberMe,
    }));
}
