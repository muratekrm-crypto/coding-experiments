import type { ApiKeyScope } from '@nexus/shared';
import { isOrgAdmin } from '@nexus/shared/authz';
import type { ApiKeyDto } from '@nexus/shared/schemas';
import { assertCan } from '../authz.js';
import type { OrgContext } from '../context.js';
import { generateApiKey, parseApiKey } from '../crypto.js';
import type { CoreDeps } from '../deps.js';
import { ConflictError, NotFoundError, ValidationError } from '../errors.js';
import { transact } from '../events.js';
import { iso, isoOrNull, userSummary, USER_SUMMARY_SELECT } from '../presenters.js';
import { audit } from './audit.js';

/*
 * Personal API keys: `nxk_<prefix>_<secret>`. Only SHA-256(key) is stored; the full key
 * is shown once. A key acts as its owner, restricted to its scopes (the authorization
 * policy intersects scopes with the owner's current role), and stops working when it is
 * revoked, expires, or the owner leaves the organization (FK cascade).
 */

const MAX_ACTIVE_KEYS_PER_USER = 25;
/** Scopes that only administrators can ever exercise; granting them to others is refused. */
const ADMIN_SCOPES: ReadonlySet<ApiKeyScope> = new Set(['org:admin', 'webhooks:manage']);
/** lastUsedAt is written at most this often per key (avoids a write per request). */
const LAST_USED_THROTTLE_MS = 60_000;

const KEY_SELECT = {
  id: true,
  name: true,
  prefix: true,
  scopes: true,
  createdAt: true,
  expiresAt: true,
  lastUsedAt: true,
  revokedAt: true,
  userId: true,
  owner: { select: { user: { select: USER_SUMMARY_SELECT } } },
} as const;

type KeyRow = {
  id: string;
  name: string;
  prefix: string;
  scopes: string[];
  createdAt: Date;
  expiresAt: Date | null;
  lastUsedAt: Date | null;
  revokedAt: Date | null;
  userId: string;
  owner: { user: { id: string; name: string; avatarUrl: string | null } };
};

function keyDto(k: KeyRow): ApiKeyDto {
  return {
    id: k.id,
    name: k.name,
    prefix: k.prefix,
    scopes: k.scopes as ApiKeyScope[],
    owner: userSummary(k.owner.user),
    createdAt: iso(k.createdAt),
    expiresAt: isoOrNull(k.expiresAt),
    lastUsedAt: isoOrNull(k.lastUsedAt),
    revokedAt: isoOrNull(k.revokedAt),
  };
}

/** Own keys; organization admins may list everyone's keys with `all`. */
export async function listApiKeys(
  deps: CoreDeps,
  ctx: OrgContext,
  q: { all?: boolean | undefined } = {},
): Promise<ApiKeyDto[]> {
  if (q.all) assertCan(ctx.principal, 'administer', { kind: 'apiKey' }, 'API key');
  else assertCan(ctx.principal, 'read', { kind: 'apiKey' }, 'API key');
  const rows = await deps.db.apiKey.findMany({
    where: { organizationId: ctx.orgId, ...(q.all ? {} : { userId: ctx.principal.userId }) },
    orderBy: [{ revokedAt: { sort: 'desc', nulls: 'first' } }, { createdAt: 'desc' }],
    take: 500,
    select: KEY_SELECT,
  });
  return rows.map(keyDto);
}

export async function createApiKey(
  deps: CoreDeps,
  ctx: OrgContext,
  input: { name: string; scopes: ApiKeyScope[]; expiresInDays: number | null },
): Promise<ApiKeyDto & { secret: string }> {
  assertCan(ctx.principal, 'create', { kind: 'apiKey' }, 'API key');
  const scopes = [...new Set(input.scopes)].sort();
  if (!isOrgAdmin(ctx.principal)) {
    const forbidden = scopes.filter((s) => ADMIN_SCOPES.has(s));
    if (forbidden.length > 0)
      throw ValidationError.field(
        'scopes',
        `Only administrators can grant: ${forbidden.join(', ')}`,
      );
  }
  const now = deps.now();
  const generated = generateApiKey();
  const row = await transact(deps.db, async (tx) => {
    const active = await tx.apiKey.count({
      where: {
        organizationId: ctx.orgId,
        userId: ctx.principal.userId,
        revokedAt: null,
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
    });
    if (active >= MAX_ACTIVE_KEYS_PER_USER)
      throw new ConflictError(`You can have at most ${MAX_ACTIVE_KEYS_PER_USER} active API keys`);
    const created = await tx.apiKey.create({
      data: {
        organizationId: ctx.orgId,
        userId: ctx.principal.userId,
        name: input.name,
        prefix: generated.prefix,
        keyHash: generated.hash,
        scopes,
        expiresAt:
          input.expiresInDays === null
            ? null
            : new Date(now.getTime() + input.expiresInDays * 86_400_000),
      },
      select: KEY_SELECT,
    });
    await audit(tx, {
      orgId: ctx.orgId,
      actor: ctx.actor,
      action: 'api_key.created',
      targetType: 'api_key',
      targetId: created.id,
      metadata: {
        name: input.name,
        prefix: generated.prefix,
        scopes,
        expiresAt: isoOrNull(created.expiresAt),
      },
    });
    return created;
  });
  return { ...keyDto(row), secret: generated.key };
}

async function loadKey(deps: CoreDeps, ctx: OrgContext, id: string): Promise<KeyRow> {
  const row = await deps.db.apiKey.findFirst({
    where: { id, organizationId: ctx.orgId },
    select: KEY_SELECT,
  });
  if (!row) throw new NotFoundError('API key');
  return row;
}

export async function renameApiKey(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
  name: string,
): Promise<ApiKeyDto> {
  const key = await loadKey(deps, ctx, id);
  assertCan(ctx.principal, 'update', { kind: 'apiKey', apiKey: { userId: key.userId } }, 'API key');
  const row = await deps.db.apiKey.update({ where: { id }, data: { name }, select: KEY_SELECT });
  return keyDto(row);
}

export async function revokeApiKey(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
): Promise<ApiKeyDto> {
  const key = await loadKey(deps, ctx, id);
  assertCan(ctx.principal, 'delete', { kind: 'apiKey', apiKey: { userId: key.userId } }, 'API key');
  if (key.revokedAt) return keyDto(key);
  const row = await transact(deps.db, async (tx) => {
    const updated = await tx.apiKey.update({
      where: { id },
      data: { revokedAt: deps.now(), revokedById: ctx.principal.userId },
      select: KEY_SELECT,
    });
    await audit(tx, {
      orgId: ctx.orgId,
      actor: ctx.actor,
      action: 'api_key.revoked',
      targetType: 'api_key',
      targetId: id,
      metadata: { prefix: key.prefix, ownerId: key.userId },
    });
    return updated;
  });
  return keyDto(row);
}

export interface AuthenticatedApiKey {
  id: string;
  userId: string;
  orgId: string;
  scopes: ApiKeyScope[];
}

/**
 * Resolves a presented key. Returns null for anything invalid (malformed, unknown,
 * revoked, expired, deactivated owner) — callers answer 401 without saying which.
 */
export async function authenticateApiKey(
  deps: CoreDeps,
  presented: string,
  ip: string | null,
): Promise<AuthenticatedApiKey | null> {
  const parsed = parseApiKey(presented.trim());
  if (!parsed) return null;
  const key = await deps.db.apiKey.findUnique({
    where: { keyHash: parsed.hash },
    select: {
      id: true,
      userId: true,
      organizationId: true,
      prefix: true,
      scopes: true,
      expiresAt: true,
      revokedAt: true,
      lastUsedAt: true,
      owner: {
        select: {
          user: { select: { deactivatedAt: true } },
          organization: { select: { deletedAt: true } },
        },
      },
    },
  });
  const now = deps.now();
  if (
    !key ||
    key.prefix !== parsed.prefix ||
    key.revokedAt ||
    (key.expiresAt && key.expiresAt <= now)
  )
    return null;
  if (key.owner.user.deactivatedAt || key.owner.organization.deletedAt) return null;
  if (!key.lastUsedAt || now.getTime() - key.lastUsedAt.getTime() > LAST_USED_THROTTLE_MS) {
    await deps.db.apiKey.updateMany({
      where: {
        id: key.id,
        OR: [
          { lastUsedAt: null },
          { lastUsedAt: { lt: new Date(now.getTime() - LAST_USED_THROTTLE_MS) } },
        ],
      },
      data: { lastUsedAt: now, lastUsedIp: ip?.slice(0, 64) ?? null },
    });
  }
  return {
    id: key.id,
    userId: key.userId,
    orgId: key.organizationId,
    scopes: key.scopes as ApiKeyScope[],
  };
}
