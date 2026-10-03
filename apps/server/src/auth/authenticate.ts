import { and, eq, gt, isNull, or, sql } from 'drizzle-orm';
import type { ApiKeyScope, Locale } from '@nexus/shared';
import { schema } from '@nexus/db';
import type { AppContext } from '../context';
import { sha256Hex } from '../lib/crypto';
import { API_KEY_PREFIX, type Principal } from './principal';

const SESSION_TOUCH_INTERVAL_MS = 5 * 60_000;
const API_KEY_TOUCH_INTERVAL_MS = 60_000;

export type AuthResult =
  | { ok: true; principal: Principal }
  | { ok: false; reason: 'missing' | 'invalid' | 'expired' | 'revoked' };

/** Validate an access token (JWT) and its session. Used by HTTP and WebSocket authentication. */
export async function authenticateAccessToken(
  ctx: Pick<AppContext, 'db' | 'jwt' | 'clock' | 'logger'>,
  token: string,
  via: 'cookie' | 'bearer',
): Promise<AuthResult> {
  const verified = await ctx.jwt.verifyAccessToken(token);
  if (!verified.ok) return { ok: false, reason: verified.reason };
  const { sub, sid } = verified.claims;
  const now = ctx.clock.now();
  const [row] = await ctx.db
    .select({
      sessionId: schema.sessions.id,
      revokedAt: schema.sessions.revokedAt,
      expiresAt: schema.sessions.expiresAt,
      lastUsedAt: schema.sessions.lastUsedAt,
      userId: schema.users.id,
      email: schema.users.email,
      name: schema.users.name,
      emailVerifiedAt: schema.users.emailVerifiedAt,
      locale: schema.users.locale,
      timezone: schema.users.timezone,
      deletedAt: schema.users.deletedAt,
    })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.users.id, schema.sessions.userId))
    .where(and(eq(schema.sessions.id, sid), eq(schema.sessions.userId, sub)))
    .limit(1);
  if (!row || row.deletedAt) return { ok: false, reason: 'invalid' };
  if (row.revokedAt) return { ok: false, reason: 'revoked' };
  if (row.expiresAt <= now) return { ok: false, reason: 'expired' };

  if (now.getTime() - row.lastUsedAt.getTime() > SESSION_TOUCH_INTERVAL_MS) {
    // Throttled "last active" bookkeeping for device management; never blocks the request.
    ctx.db
      .update(schema.sessions)
      .set({ lastUsedAt: now })
      .where(eq(schema.sessions.id, sid))
      .catch((err: unknown) => ctx.logger.debug({ err }, 'session touch failed'));
  }
  return {
    ok: true,
    principal: {
      userId: row.userId,
      email: row.email,
      name: row.name,
      emailVerified: row.emailVerifiedAt !== null,
      locale: row.locale as Locale,
      timezone: row.timezone,
      sessionId: row.sessionId,
      apiKey: null,
      via,
    },
  };
}

/**
 * Validate an organization API key ("nxk_<prefix>_<secret>"). The key acts as its creator and
 * stops working when revoked, expired, or when the creator is no longer a member of the org.
 */
export async function authenticateApiKey(
  ctx: Pick<AppContext, 'db' | 'clock' | 'logger'>,
  rawKey: string,
  ip: string | null,
): Promise<AuthResult> {
  if (!rawKey.startsWith(API_KEY_PREFIX) || rawKey.length > 200)
    return { ok: false, reason: 'invalid' };
  const now = ctx.clock.now();
  const [row] = await ctx.db
    .select({
      id: schema.apiKeys.id,
      organizationId: schema.apiKeys.organizationId,
      scopes: schema.apiKeys.scopes,
      lastUsedAt: schema.apiKeys.lastUsedAt,
      userId: schema.users.id,
      email: schema.users.email,
      name: schema.users.name,
      emailVerifiedAt: schema.users.emailVerifiedAt,
      locale: schema.users.locale,
      timezone: schema.users.timezone,
    })
    .from(schema.apiKeys)
    .innerJoin(schema.users, eq(schema.users.id, schema.apiKeys.createdById))
    .innerJoin(
      schema.memberships,
      and(
        eq(schema.memberships.userId, schema.apiKeys.createdById),
        eq(schema.memberships.organizationId, schema.apiKeys.organizationId),
      ),
    )
    .innerJoin(schema.organizations, eq(schema.organizations.id, schema.apiKeys.organizationId))
    .where(
      and(
        eq(schema.apiKeys.keyHash, sha256Hex(rawKey)),
        isNull(schema.apiKeys.revokedAt),
        or(isNull(schema.apiKeys.expiresAt), gt(schema.apiKeys.expiresAt, now)),
        isNull(schema.users.deletedAt),
        isNull(schema.organizations.deletedAt),
      ),
    )
    .limit(1);
  if (!row) return { ok: false, reason: 'invalid' };

  if (!row.lastUsedAt || now.getTime() - row.lastUsedAt.getTime() > API_KEY_TOUCH_INTERVAL_MS) {
    ctx.db
      .update(schema.apiKeys)
      .set({ lastUsedAt: now, lastUsedIp: ip })
      .where(
        and(
          eq(schema.apiKeys.id, row.id),
          or(
            isNull(schema.apiKeys.lastUsedAt),
            sql`${schema.apiKeys.lastUsedAt} < ${new Date(now.getTime() - API_KEY_TOUCH_INTERVAL_MS)}`,
          ),
        ),
      )
      .catch((err: unknown) => ctx.logger.debug({ err }, 'api key touch failed'));
  }
  return {
    ok: true,
    principal: {
      userId: row.userId,
      email: row.email,
      name: row.name,
      emailVerified: row.emailVerifiedAt !== null,
      locale: row.locale as Locale,
      timezone: row.timezone,
      sessionId: null,
      apiKey: {
        id: row.id,
        organizationId: row.organizationId,
        scopes: row.scopes as ApiKeyScope[],
      },
      via: 'api_key',
    },
  };
}
