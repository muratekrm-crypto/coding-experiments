import { and, eq, inArray } from 'drizzle-orm';
import { canReadChannel, type ChannelCtx, type Resource } from '@nexus/shared/authz';
import { schema, type Executor } from '@nexus/db';
import { authorize, channelCtxOf, loadChannel, type ChannelRow } from '../../authz/resources';
import { AppError } from '../../lib/errors';
import type { OrgContext } from '../../http/route';

/**
 * Chat-specific access helpers on top of the central loaders in authz/resources.ts.
 * All decisions go through `authorize()` / the shared policy; the helpers here only load
 * truthful context and express state preconditions (archived, direct conversation).
 */

export interface ChannelAccess {
  channel: ChannelRow;
  ctx: ChannelCtx;
  resource: Extract<Resource, { kind: 'channel' }>;
}

/** Load a channel and require read access (non-readable → 404, also for org admins). */
export async function readableChannel(
  db: Executor,
  org: OrgContext,
  channelId: string,
): Promise<ChannelAccess> {
  const { channel, ctx } = await loadChannel(db, org, channelId);
  const resource = { kind: 'channel' as const, channel: ctx };
  authorize(org, 'read', resource, 'Channel');
  return { channel, ctx, resource };
}

export function messageResource(
  access: ChannelAccess,
  authorId: string | null,
  org: OrgContext,
): Extract<Resource, { kind: 'message' }> {
  return { kind: 'message', channel: access.ctx, isAuthor: authorId === org.subject.userId };
}

export const isDirect = (type: ChannelRow['type']): boolean => type === 'dm' || type === 'group_dm';

/** Archived channels are read-only. */
export function assertNotArchived(channel: Pick<ChannelRow, 'archivedAt'>): void {
  if (channel.archivedAt !== null)
    throw new AppError('unprocessable', 'Channel is archived', { reason: 'archived' });
}

export function unprocessable(message: string, reason: string): AppError {
  return new AppError('unprocessable', message, { reason });
}

/**
 * The subset of `userIds` (org members) who can read the channel — used to decide who may be
 * told about a message (mentions, thread replies) so private content never leaks via events.
 */
export async function readersAmong(
  db: Executor,
  orgId: string,
  channel: ChannelRow,
  userIds: readonly string[],
): Promise<string[]> {
  const unique = [...new Set(userIds)];
  if (unique.length === 0) return [];
  const rows = await db
    .select({
      userId: schema.memberships.userId,
      role: schema.memberships.role,
      channelRole: schema.channelMembers.role,
    })
    .from(schema.memberships)
    .leftJoin(
      schema.channelMembers,
      and(
        eq(schema.channelMembers.channelId, channel.id),
        eq(schema.channelMembers.userId, schema.memberships.userId),
      ),
    )
    .where(
      and(eq(schema.memberships.organizationId, orgId), inArray(schema.memberships.userId, unique)),
    );
  const readers = new Set(
    rows
      .filter((r) => canReadChannel(r.role, channelCtxOf(channel, r.channelRole, r.userId)))
      .map((r) => r.userId),
  );
  return unique.filter((id) => readers.has(id));
}
