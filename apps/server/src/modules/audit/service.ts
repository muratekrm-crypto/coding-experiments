import { and, desc, eq, gte, like, lt, or, sql } from 'drizzle-orm';
import { decodeCursor, encodeCursor } from '@nexus/shared';
import type { auditContract } from '@nexus/shared/contracts';
import { schema } from '@nexus/db';
import type { AppContext } from '../../context';
import { authorize } from '../../authz/resources';
import { redact } from '../../lib/redact';
import type { OrgContext } from '../../http/route';

type AuditLogEntry = auditContract.AuditLogEntry;

const a = schema.auditLogs;
const u = schema.users;

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (c) => `\\${c}`);
}

/**
 * Audit log listing (owners / admins; API keys need the admin scope). Keyset pagination,
 * newest first. The cursor carries created_at with microsecond precision (as text) so rows
 * created within the same millisecond are neither skipped nor repeated; uuidv7 ids break ties.
 */
export async function listAuditLogs(
  ctx: AppContext,
  org: OrgContext,
  query: {
    action?: string;
    actorId?: string;
    from?: string;
    to?: string;
    cursor?: string;
    limit: number;
  },
): Promise<{ data: AuditLogEntry[]; pageInfo: { nextCursor: string | null; hasMore: boolean } }> {
  authorize(org, 'read', { kind: 'auditLog' }, 'Audit log');
  const cursor = decodeCursor(query.cursor);
  const cursorTs = sql<string>`to_char(${a.createdAt} AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`;
  const rows = await ctx.db
    .select({ log: a, actor: { id: u.id, name: u.name, avatarUrl: u.avatarUrl }, cursorTs })
    .from(a)
    .leftJoin(u, eq(u.id, a.actorUserId))
    .where(
      and(
        eq(a.organizationId, org.id),
        query.action ? like(a.action, `${escapeLike(query.action)}%`) : undefined,
        query.actorId ? eq(a.actorUserId, query.actorId) : undefined,
        query.from ? gte(a.createdAt, new Date(query.from)) : undefined,
        query.to ? lt(a.createdAt, new Date(query.to)) : undefined,
        cursor && typeof cursor.k === 'string'
          ? or(
              sql`${a.createdAt} < ${cursor.k}::timestamptz`,
              and(sql`${a.createdAt} = ${cursor.k}::timestamptz`, lt(a.id, cursor.id)),
            )
          : undefined,
      ),
    )
    .orderBy(desc(a.createdAt), desc(a.id))
    .limit(query.limit + 1);
  const hasMore = rows.length > query.limit;
  const page = rows.slice(0, query.limit);
  const last = page.at(-1);
  return {
    data: page.map(({ log, actor }) => ({
      id: log.id,
      action: log.action,
      actorType: log.actorType,
      actor: actor?.id ? actor : null,
      targetType: log.targetType,
      targetId: log.targetId,
      // Redacted when written; redacting again on read is cheap defence in depth.
      metadata: redact(log.metadata ?? {}),
      ipAddress: log.ipAddress,
      userAgent: log.userAgent,
      requestId: log.requestId,
      createdAt: log.createdAt.toISOString(),
    })),
    pageInfo: {
      hasMore,
      nextCursor: hasMore && last ? encodeCursor({ k: last.cursorTs, id: last.log.id }) : null,
    },
  };
}
