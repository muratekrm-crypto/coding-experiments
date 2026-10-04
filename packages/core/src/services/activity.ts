import type { DbOrTx, Prisma } from '@nexus/db';
import { buildPage, type Page } from '@nexus/shared';
import type { ActivityDto } from '@nexus/shared/schemas';
import type { Actor } from '../context.js';
import type { CoreDeps } from '../deps.js';
import { beforeCreatedAt, readCursor } from '../pagination.js';
import { iso, userSummary, USER_SUMMARY_SELECT } from '../presenters.js';

/*
 * Append-only activity history for issues, projects, documents, etc.
 * Records actor, time, action and before/after values for changed fields. Fields that
 * must never be recorded (credentials, encrypted values, large blobs) are dropped, and
 * long values are truncated, so history cannot become a data-leak channel.
 */

const NEVER_RECORD = new Set([
  'passwordHash',
  'secretEncrypted',
  'credentialsEncrypted',
  'ydocState',
  'keyHash',
  'tokenHash',
  'description',
  'content',
  'body',
]);

export type FieldChanges = Record<string, { from: unknown; to: unknown }>;

function clip(v: unknown): unknown {
  if (typeof v === 'string') return v.length > 300 ? `${v.slice(0, 300)}…` : v;
  if (Array.isArray(v)) return v.slice(0, 50).map(clip);
  return v;
}

/** Computes field-level changes between two plain objects for the given keys. */
export function diffFields<T extends Record<string, unknown>>(
  before: T,
  after: Partial<T>,
  keys: readonly (keyof T & string)[],
): FieldChanges {
  const changes: FieldChanges = {};
  for (const key of keys) {
    if (!(key in after)) continue;
    const from = before[key];
    const to = after[key];
    if (JSON.stringify(from) !== JSON.stringify(to))
      changes[key] = { from: from ?? null, to: to ?? null };
  }
  return changes;
}

export async function recordActivity(
  db: DbOrTx,
  entry: {
    orgId: string;
    actor: Actor;
    entityType: string;
    entityId: string;
    action: string;
    changes?: FieldChanges;
    metadata?: Record<string, unknown>;
  },
): Promise<void> {
  const changes: FieldChanges = {};
  for (const [field, change] of Object.entries(entry.changes ?? {})) {
    if (NEVER_RECORD.has(field)) {
      changes[field] = { from: '[changed]', to: '[changed]' };
      continue;
    }
    changes[field] = { from: clip(change.from), to: clip(change.to) };
  }
  await db.activity.create({
    data: {
      organizationId: entry.orgId,
      entityType: entry.entityType,
      entityId: entry.entityId,
      actorId: entry.actor.userId,
      actorType: entry.actor.type,
      action: entry.action,
      changes: changes as Prisma.InputJsonValue,
      metadata: {
        ...(entry.metadata ?? {}),
        ...(entry.actor.automationRuleId ? { automationRuleId: entry.actor.automationRuleId } : {}),
        ...(entry.actor.apiKeyId ? { viaApiKey: true } : {}),
      } as Prisma.InputJsonValue,
    },
  });
}

/** Lists history for one entity (caller must have authorized read access to it). */
export async function listEntityActivity(
  deps: CoreDeps,
  orgId: string,
  entityId: string,
  q: { limit: number; cursor?: string | undefined },
): Promise<Page<ActivityDto>> {
  const cursor = readCursor(q.cursor, 2);
  const rows = await deps.db.activity.findMany({
    where: {
      organizationId: orgId,
      entityId,
      ...(beforeCreatedAt(cursor) as Prisma.ActivityWhereInput),
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: q.limit + 1,
  });
  return presentActivities(deps.db, rows, q.limit);
}

export async function presentActivities(
  db: DbOrTx,
  rows: {
    id: string;
    entityType: string;
    entityId: string;
    action: string;
    actorId: string | null;
    actorType: ActivityDto['actorType'];
    changes: unknown;
    metadata: unknown;
    createdAt: Date;
  }[],
  limit: number,
): Promise<Page<ActivityDto>> {
  const actorIds = [...new Set(rows.map((r) => r.actorId).filter((x): x is string => x !== null))];
  const actors = actorIds.length
    ? await db.user.findMany({ where: { id: { in: actorIds } }, select: USER_SUMMARY_SELECT })
    : [];
  const byId = new Map(actors.map((a) => [a.id, a]));
  const page = buildPage(rows, limit, (r) => [iso(r.createdAt), r.id]);
  return {
    pageInfo: page.pageInfo,
    data: page.data.map((r) => ({
      id: r.id,
      entityType: r.entityType,
      entityId: r.entityId,
      action: r.action,
      actor: userSummary(r.actorId ? byId.get(r.actorId) : null),
      actorType: r.actorType,
      changes: (r.changes ?? {}) as ActivityDto['changes'],
      metadata: (r.metadata ?? {}) as Record<string, unknown>,
      createdAt: iso(r.createdAt),
    })),
  };
}
