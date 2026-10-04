import { randomBytes } from 'node:crypto';
import { and, desc, eq, inArray, isNull, lt } from 'drizzle-orm';
import { decodeCursor, isUuid, toPage, type ApiKeyScope, type Page } from '@nexus/shared';
import type { apiKeysContract } from '@nexus/shared/contracts';
import { formatRoom } from '@nexus/shared/realtime';
import { schema, type Executor } from '@nexus/db';
import { inTransaction, type AppContext } from '../../context';
import { recordAudit, type RequestMeta } from '../../events/audit';
import type { EventActor } from '../../events/outbox';
import { allowed, authorize } from '../../authz/resources';
import { isUniqueViolation } from '../../lib/db-errors';
import { sha256Hex } from '../../lib/crypto';
import { ConflictError, NotFoundError, ValidationError } from '../../lib/errors';
import type { OrgContext } from '../../http/route';
import { API_KEY_PREFIX } from '../../auth/principal';

type ApiKey = apiKeysContract.ApiKey;
type CreatedApiKey = apiKeysContract.CreatedApiKey;
type CreateApiKeyInput = apiKeysContract.CreateApiKeyInput;

export type ApiKeyRow = typeof schema.apiKeys.$inferSelect;

/** RFC 4648 base32 alphabet, lower-cased (no 0/1/8/9 look-alikes). */
const BASE32 = 'abcdefghijklmnopqrstuvwxyz234567';
export const KEY_PREFIX_LENGTH = 8;

/** 8 random base32 characters (40 bits): public identifier shown in listings. */
export function generateKeyPrefix(): string {
  const bytes = randomBytes(KEY_PREFIX_LENGTH);
  let out = '';
  for (const b of bytes) out += BASE32[b & 31];
  return out;
}

/**
 * Generate a key `nxk_<prefix>_<secret>` (secret: 32 random bytes, base64url). Only the sha256 of
 * the full key is stored — the format authenticateApiKey (auth/authenticate.ts) verifies.
 */
export function generateApiKey(): { key: string; prefix: string; hash: string } {
  const prefix = generateKeyPrefix();
  const key = `${API_KEY_PREFIX}${prefix}_${randomBytes(32).toString('base64url')}`;
  return { key, prefix, hash: sha256Hex(key) };
}

export function apiKeyStatus(
  row: Pick<ApiKeyRow, 'revokedAt' | 'expiresAt'>,
  now: Date,
): ApiKey['status'] {
  if (row.revokedAt) return 'revoked';
  if (row.expiresAt && row.expiresAt.getTime() <= now.getTime()) return 'expired';
  return 'active';
}

async function toDtos(db: Executor, rows: ApiKeyRow[], now: Date): Promise<ApiKey[]> {
  const creatorIds = [...new Set(rows.map((r) => r.createdById))];
  const users =
    creatorIds.length === 0
      ? []
      : await db
          .select({
            id: schema.users.id,
            name: schema.users.name,
            avatarUrl: schema.users.avatarUrl,
          })
          .from(schema.users)
          .where(inArray(schema.users.id, creatorIds));
  const byId = new Map(users.map((u) => [u.id, u]));
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    prefix: r.prefix,
    scopes: r.scopes,
    status: apiKeyStatus(r, now),
    createdBy: byId.get(r.createdById) ?? null,
    createdAt: r.createdAt.toISOString(),
    expiresAt: r.expiresAt?.toISOString() ?? null,
    lastUsedAt: r.lastUsedAt?.toISOString() ?? null,
    revokedAt: r.revokedAt?.toISOString() ?? null,
  }));
}

async function loadKey(db: Executor, org: OrgContext, keyId: string): Promise<ApiKeyRow> {
  if (!isUuid(keyId)) throw new NotFoundError('API key');
  const [row] = await db
    .select()
    .from(schema.apiKeys)
    .where(and(eq(schema.apiKeys.id, keyId), eq(schema.apiKeys.organizationId, org.id)))
    .limit(1);
  if (!row) throw new NotFoundError('API key');
  return row;
}

const keyResource = (org: OrgContext, row: Pick<ApiKeyRow, 'createdById'>) =>
  ({ kind: 'apiKey', isOwner: row.createdById === org.subject.userId }) as const;

export async function listApiKeys(
  ctx: AppContext,
  org: OrgContext,
  query: { cursor?: string; limit: number; mine?: boolean; includeRevoked?: boolean },
): Promise<Page<ApiKey>> {
  authorize(org, 'read', { kind: 'apiKey', isOwner: true }, 'API key');
  // Admins (policy: may read keys they do not own) see the whole organization.
  const seeAll = !query.mine && allowed(org, 'read', { kind: 'apiKey', isOwner: false });
  const k = schema.apiKeys;
  const cursor = decodeCursor(query.cursor);
  const rows = await ctx.db
    .select()
    .from(k)
    .where(
      and(
        eq(k.organizationId, org.id),
        seeAll ? undefined : eq(k.createdById, org.subject.userId),
        query.includeRevoked === false ? isNull(k.revokedAt) : undefined,
        cursor && isUuid(cursor.id) ? lt(k.id, cursor.id) : undefined,
      ),
    )
    .orderBy(desc(k.id))
    .limit(query.limit + 1);
  const page = toPage(rows, query.limit, (r) => ({ k: null, id: r.id }));
  return { data: await toDtos(ctx.db, page.data, ctx.clock.now()), pageInfo: page.pageInfo };
}

export async function getApiKey(ctx: AppContext, org: OrgContext, keyId: string): Promise<ApiKey> {
  const row = await loadKey(ctx.db, org, keyId);
  authorize(org, 'read', keyResource(org, row), 'API key');
  return (await toDtos(ctx.db, [row], ctx.clock.now()))[0]!;
}

export async function createApiKey(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  input: CreateApiKeyInput,
  meta: RequestMeta,
): Promise<CreatedApiKey> {
  // API keys can only mint keys with the 'admin' scope (policy: apiKey writes need 'admin').
  authorize(org, 'create', { kind: 'apiKey', isOwner: true }, 'API key');
  const now = ctx.clock.now();
  const expiresAt = input.expiresAt ? new Date(input.expiresAt) : null;
  if (expiresAt && expiresAt.getTime() <= now.getTime())
    throw new ValidationError('The expiry must be in the future', [
      { path: 'body.expiresAt', message: 'Must be in the future' },
    ]);
  const scopes = [...new Set(input.scopes)] as ApiKeyScope[];

  for (let attempt = 0; attempt < 3; attempt++) {
    const generated = generateApiKey();
    try {
      const row = await inTransaction(ctx, async (tx, hooks) => {
        const [created] = await tx
          .insert(schema.apiKeys)
          .values({
            organizationId: org.id,
            createdById: org.subject.userId,
            name: input.name,
            prefix: generated.prefix,
            keyHash: generated.hash,
            scopes,
            expiresAt,
          })
          .returning();
        await recordAudit(tx, {
          organizationId: org.id,
          actor,
          action: 'api_key.created',
          targetType: 'api_key',
          targetId: created!.id,
          // Never the key itself: only its public prefix and settings.
          metadata: {
            name: input.name,
            prefix: generated.prefix,
            scopes,
            expiresAt: expiresAt?.toISOString() ?? null,
          },
          request: meta,
        });
        hooks.afterCommit(() =>
          ctx.realtime.publish([formatRoom('user', org.subject.userId)], {
            type: 'api_key.created',
            orgId: org.id,
            actorId: org.subject.userId,
            data: { id: created!.id },
          }),
        );
        return created!;
      });
      const [dto] = await toDtos(ctx.db, [row], now);
      return { ...dto!, key: generated.key };
    } catch (err) {
      // 40 bits of prefix: a collision is astronomically rare, but retry rather than fail.
      if (isUniqueViolation(err, 'api_keys_prefix_key')) continue;
      throw err;
    }
  }
  throw new ConflictError('Could not allocate a unique key prefix; please retry');
}

export async function renameApiKey(
  ctx: AppContext,
  org: OrgContext,
  keyId: string,
  name: string,
): Promise<ApiKey> {
  const row = await inTransaction(ctx, async (tx) => {
    const current = await loadKey(tx, org, keyId);
    authorize(org, 'update', keyResource(org, current), 'API key');
    const [updated] = await tx
      .update(schema.apiKeys)
      .set({ name })
      .where(and(eq(schema.apiKeys.id, current.id), eq(schema.apiKeys.organizationId, org.id)))
      .returning();
    return updated!;
  });
  return (await toDtos(ctx.db, [row], ctx.clock.now()))[0]!;
}

/** Revoke (owner or admin). Idempotent: revoking a revoked key succeeds without a new audit entry. */
export async function revokeApiKey(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  keyId: string,
  meta: RequestMeta,
): Promise<void> {
  await inTransaction(ctx, async (tx, hooks) => {
    const current = await loadKey(tx, org, keyId);
    authorize(org, 'delete', keyResource(org, current), 'API key');
    const revoked = await tx
      .update(schema.apiKeys)
      .set({ revokedAt: ctx.clock.now() })
      .where(
        and(
          eq(schema.apiKeys.id, current.id),
          eq(schema.apiKeys.organizationId, org.id),
          isNull(schema.apiKeys.revokedAt),
        ),
      )
      .returning({ id: schema.apiKeys.id });
    if (revoked.length === 0) return;
    await recordAudit(tx, {
      organizationId: org.id,
      actor,
      action: 'api_key.revoked',
      targetType: 'api_key',
      targetId: current.id,
      metadata: { name: current.name, prefix: current.prefix, ownerId: current.createdById },
      request: meta,
    });
    hooks.afterCommit(() =>
      ctx.realtime.publish([formatRoom('user', current.createdById)], {
        type: 'api_key.revoked',
        orgId: org.id,
        actorId: actor.id,
        data: { id: current.id },
      }),
    );
  });
}
