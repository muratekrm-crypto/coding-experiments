import type { DbOrTx, Prisma } from '@nexus/db';
import { buildPage, type Page } from '@nexus/shared';
import type { AuditLogEntryDto } from '@nexus/shared/schemas';
import type { Actor, OrgContext } from '../context.js';
import { assertCan } from '../authz.js';
import type { CoreDeps } from '../deps.js';
import { beforeCreatedAt, readCursor } from '../pagination.js';
import { iso, userSummary, USER_SUMMARY_SELECT } from '../presenters.js';

/*
 * Security audit log. Append-only (enforced by trigger). Metadata is sanitized: keys
 * that look like secrets are dropped before writing, so call sites cannot accidentally
 * persist credentials.
 */

/** Keys whose values are credentials (by suffix) — never persisted in audit metadata. */
const SECRET_KEY = /(password|secret|token|hash|authorization|cookie|signature|^apiKey|^key)$/i;

export function sanitizeMetadata(value: unknown, depth = 0): unknown {
  if (depth > 4) return '[truncated]';
  if (Array.isArray(value)) return value.slice(0, 50).map((v) => sanitizeMetadata(v, depth + 1));
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SECRET_KEY.test(k)) continue;
      out[k] = sanitizeMetadata(v, depth + 1);
    }
    return out;
  }
  if (typeof value === 'string') return value.slice(0, 500);
  return value;
}

export interface AuditEntry {
  orgId: string | null;
  actor: Actor;
  action: string;
  targetType?: string | null;
  targetId?: string | null;
  metadata?: Record<string, unknown>;
}

export async function audit(db: DbOrTx, entry: AuditEntry): Promise<void> {
  await db.auditLog.create({
    data: {
      organizationId: entry.orgId,
      actorId: entry.actor.userId,
      actorType: entry.actor.type,
      action: entry.action,
      targetType: entry.targetType ?? null,
      targetId: entry.targetId ?? null,
      ipAddress: entry.actor.ip ?? null,
      userAgent: entry.actor.userAgent?.slice(0, 512) ?? null,
      metadata: sanitizeMetadata({
        ...(entry.metadata ?? {}),
        ...(entry.actor.apiKeyId ? { apiKeyId: entry.actor.apiKeyId } : {}),
        ...(entry.actor.requestId ? { requestId: entry.actor.requestId } : {}),
      }) as Prisma.InputJsonValue,
    },
  });
}

export async function listAuditLogs(
  deps: CoreDeps,
  ctx: OrgContext,
  q: {
    action?: string | undefined;
    actorId?: string | undefined;
    targetType?: string | undefined;
    targetId?: string | undefined;
    limit: number;
    cursor?: string | undefined;
  },
): Promise<Page<AuditLogEntryDto>> {
  assertCan(ctx.principal, 'read', { kind: 'auditLog' }, 'Audit log');
  const where: Prisma.AuditLogWhereInput = {
    organizationId: ctx.orgId,
    ...(q.action ? { action: { startsWith: q.action } } : {}),
    ...(q.actorId ? { actorId: q.actorId } : {}),
    ...(q.targetType ? { targetType: q.targetType } : {}),
    ...(q.targetId ? { targetId: q.targetId } : {}),
    ...(beforeCreatedAt(readCursor(q.cursor, 2)) as Prisma.AuditLogWhereInput),
  };
  const rows = await deps.db.auditLog.findMany({
    where,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: q.limit + 1,
  });
  const actorIds = [...new Set(rows.map((r) => r.actorId).filter((x): x is string => x !== null))];
  const actors = actorIds.length
    ? await deps.db.user.findMany({ where: { id: { in: actorIds } }, select: USER_SUMMARY_SELECT })
    : [];
  const byId = new Map(actors.map((a) => [a.id, a]));
  const page = buildPage(rows, q.limit, (r) => [iso(r.createdAt), r.id]);
  return {
    pageInfo: page.pageInfo,
    data: page.data.map((r) => ({
      id: r.id,
      action: r.action,
      actor: userSummary(r.actorId ? byId.get(r.actorId) : null),
      actorType: r.actorType,
      targetType: r.targetType,
      targetId: r.targetId,
      ipAddress: r.ipAddress,
      userAgent: r.userAgent,
      metadata: (r.metadata ?? {}) as Record<string, unknown>,
      createdAt: iso(r.createdAt),
    })),
  };
}
