import { and, desc, eq, gt, inArray, isNull, ne } from 'drizzle-orm';
import { QUOTAS } from '@nexus/shared';
import { schema, type Executor } from '@nexus/db';
import type { AppContext } from '../context';
import type { RequestMeta } from '../events/audit';
import { recordAudit } from '../events/audit';
import { randomToken, sha256Hex } from '../lib/crypto';

/**
 * Session & refresh-token lifecycle.
 *
 *  - A session = one signed-in device. Access tokens (JWT, ~15 min) reference it via `sid`.
 *  - Refresh tokens rotate on every use. The old token is marked used and linked to its
 *    replacement. Presenting an already-used token after the grace window is treated as theft
 *    (token-family reuse detection): the whole session is revoked.
 *  - The grace window tolerates legitimate races (two tabs refreshing simultaneously):
 *    within it, a reused token yields a fresh sibling token instead of a revocation.
 */
export const SESSION_TTL = {
  remember: { slidingMs: 30 * 24 * 3600_000, absoluteMs: 90 * 24 * 3600_000 },
  standard: { slidingMs: 24 * 3600_000, absoluteMs: 7 * 24 * 3600_000 },
} as const;

export const REFRESH_REUSE_GRACE_MS = 30_000;

export function sessionExpiry(createdAt: Date, now: Date, rememberMe: boolean): Date {
  const ttl = rememberMe ? SESSION_TTL.remember : SESSION_TTL.standard;
  return new Date(Math.min(now.getTime() + ttl.slidingMs, createdAt.getTime() + ttl.absoluteMs));
}

export interface IssuedTokens {
  sessionId: string;
  accessToken: string;
  accessTokenExpiresAt: Date;
  refreshToken: string;
  sessionExpiresAt: Date;
  rememberMe: boolean;
}

function deviceLabel(userAgent: string | null): string | null {
  if (!userAgent) return null;
  const browser = /Edg\//.test(userAgent)
    ? 'Edge'
    : /Firefox\//.test(userAgent)
      ? 'Firefox'
      : /Chrome\//.test(userAgent)
        ? 'Chrome'
        : /Safari\//.test(userAgent)
          ? 'Safari'
          : null;
  const os = /Windows/.test(userAgent)
    ? 'Windows'
    : /Mac OS X|Macintosh/.test(userAgent)
      ? 'macOS'
      : /Android/.test(userAgent)
        ? 'Android'
        : /iPhone|iPad/.test(userAgent)
          ? 'iOS'
          : /Linux/.test(userAgent)
            ? 'Linux'
            : null;
  if (!browser && !os) return userAgent.slice(0, 60);
  return [browser, os].filter(Boolean).join(' on ');
}

export async function createSession(
  ctx: Pick<AppContext, 'jwt' | 'clock' | 'realtime'>,
  tx: Executor,
  userId: string,
  rememberMe: boolean,
  meta: RequestMeta,
): Promise<IssuedTokens> {
  const now = ctx.clock.now();
  const expiresAt = sessionExpiry(now, now, rememberMe);
  const [session] = await tx
    .insert(schema.sessions)
    .values({
      userId,
      rememberMe,
      userAgent: meta.userAgent?.slice(0, 512) ?? null,
      deviceLabel: deviceLabel(meta.userAgent),
      ipAddress: meta.ip,
      createdAt: now,
      lastUsedAt: now,
      expiresAt,
    })
    .returning({ id: schema.sessions.id });
  await evictSessionsBeyondQuota(ctx, tx, userId, session!.id, now);
  const refreshToken = randomToken(32);
  await tx.insert(schema.refreshTokens).values({
    sessionId: session!.id,
    tokenHash: sha256Hex(refreshToken),
    expiresAt,
    createdAt: now,
  });
  const access = await ctx.jwt.signAccessToken({ sub: userId, sid: session!.id });
  return {
    sessionId: session!.id,
    accessToken: access.token,
    accessTokenExpiresAt: access.expiresAt,
    refreshToken,
    sessionExpiresAt: expiresAt,
    rememberMe,
  };
}

/**
 * Active sessions are listed whole (device management), so they are bounded: signing in beyond
 * `QUOTAS.sessionsPerUser` revokes the least recently used ones instead of refusing the sign-in.
 */
async function evictSessionsBeyondQuota(
  ctx: Pick<AppContext, 'realtime'>,
  tx: Executor,
  userId: string,
  keepSessionId: string,
  now: Date,
): Promise<void> {
  const s = schema.sessions;
  // The new session is always kept; the others are ranked by recency of use.
  const surplus = await tx
    .select({ id: s.id })
    .from(s)
    .where(
      and(eq(s.userId, userId), ne(s.id, keepSessionId), isNull(s.revokedAt), gt(s.expiresAt, now)),
    )
    .orderBy(desc(s.lastUsedAt), desc(s.createdAt), desc(s.id))
    .offset(QUOTAS.sessionsPerUser - 1);
  if (surplus.length === 0) return;
  const revoked = await tx
    .update(s)
    .set({ revokedAt: now, revokedReason: 'session_limit' })
    .where(
      and(
        inArray(
          s.id,
          surplus.map((r) => r.id),
        ),
        isNull(s.revokedAt),
      ),
    )
    .returning({ id: s.id });
  for (const r of revoked) await ctx.realtime.control({ type: 'session_revoked', sessionId: r.id });
}

export type RefreshOutcome =
  | { ok: true; userId: string; tokens: IssuedTokens }
  | { ok: false; reason: 'invalid' | 'expired' | 'revoked' | 'reuse_detected' };

export async function rotateRefreshToken(
  ctx: Pick<AppContext, 'db' | 'jwt' | 'clock' | 'realtime'>,
  rawToken: string,
  meta: RequestMeta,
): Promise<RefreshOutcome> {
  const now = ctx.clock.now();
  const outcome = await ctx.db.transaction(
    async (tx): Promise<RefreshOutcome & { revokeSessionId?: string }> => {
      // Row lock serializes concurrent refreshes of the same token.
      const [row] = await tx
        .select({ token: schema.refreshTokens, session: schema.sessions })
        .from(schema.refreshTokens)
        .innerJoin(schema.sessions, eq(schema.sessions.id, schema.refreshTokens.sessionId))
        .where(eq(schema.refreshTokens.tokenHash, sha256Hex(rawToken)))
        .for('update', { of: schema.refreshTokens })
        .limit(1);
      if (!row) return { ok: false, reason: 'invalid' };
      const { token, session } = row;
      if (session.revokedAt) return { ok: false, reason: 'revoked' };
      if (session.expiresAt <= now || token.expiresAt <= now)
        return { ok: false, reason: 'expired' };

      if (token.usedAt && now.getTime() - token.usedAt.getTime() > REFRESH_REUSE_GRACE_MS) {
        await tx
          .update(schema.sessions)
          .set({ revokedAt: now, revokedReason: 'refresh_token_reuse' })
          .where(eq(schema.sessions.id, session.id));
        await recordAudit(tx, {
          organizationId: null,
          actor: { type: 'system', id: null },
          action: 'auth.refresh_reuse_detected',
          targetType: 'session',
          targetId: session.id,
          metadata: { userId: session.userId },
          request: meta,
        });
        return { ok: false, reason: 'reuse_detected', revokeSessionId: session.id };
      }

      const newExpiry = sessionExpiry(session.createdAt, now, session.rememberMe);
      const newRaw = randomToken(32);
      const [replacement] = await tx
        .insert(schema.refreshTokens)
        .values({
          sessionId: session.id,
          tokenHash: sha256Hex(newRaw),
          expiresAt: newExpiry,
          createdAt: now,
        })
        .returning({ id: schema.refreshTokens.id });
      if (!token.usedAt) {
        await tx
          .update(schema.refreshTokens)
          .set({ usedAt: now, replacedById: replacement!.id })
          .where(eq(schema.refreshTokens.id, token.id));
      }
      await tx
        .update(schema.sessions)
        .set({ expiresAt: newExpiry, lastUsedAt: now, ipAddress: meta.ip ?? session.ipAddress })
        .where(eq(schema.sessions.id, session.id));
      const access = await ctx.jwt.signAccessToken({ sub: session.userId, sid: session.id });
      return {
        ok: true,
        userId: session.userId,
        tokens: {
          sessionId: session.id,
          accessToken: access.token,
          accessTokenExpiresAt: access.expiresAt,
          refreshToken: newRaw,
          sessionExpiresAt: newExpiry,
          rememberMe: session.rememberMe,
        },
      };
    },
  );
  if (!outcome.ok && outcome.revokeSessionId) {
    await ctx.realtime.control({ type: 'session_revoked', sessionId: outcome.revokeSessionId });
  }
  return outcome;
}

export async function revokeSession(
  ctx: Pick<AppContext, 'db' | 'clock' | 'realtime'>,
  userId: string,
  sessionId: string,
  reason: string,
): Promise<boolean> {
  const rows = await ctx.db
    .update(schema.sessions)
    .set({ revokedAt: ctx.clock.now(), revokedReason: reason })
    .where(
      and(
        eq(schema.sessions.id, sessionId),
        eq(schema.sessions.userId, userId),
        isNull(schema.sessions.revokedAt),
      ),
    )
    .returning({ id: schema.sessions.id });
  if (rows.length > 0) await ctx.realtime.control({ type: 'session_revoked', sessionId });
  return rows.length > 0;
}

/** Revoke every active session of a user, optionally keeping one (the caller's). */
export async function revokeAllSessions(
  ctx: Pick<AppContext, 'clock' | 'realtime'>,
  tx: Executor,
  userId: string,
  reason: string,
  exceptSessionId?: string | null,
): Promise<number> {
  const rows = await tx
    .update(schema.sessions)
    .set({ revokedAt: ctx.clock.now(), revokedReason: reason })
    .where(
      and(
        eq(schema.sessions.userId, userId),
        isNull(schema.sessions.revokedAt),
        exceptSessionId ? ne(schema.sessions.id, exceptSessionId) : undefined,
      ),
    )
    .returning({ id: schema.sessions.id });
  for (const r of rows) await ctx.realtime.control({ type: 'session_revoked', sessionId: r.id });
  return rows.length;
}
