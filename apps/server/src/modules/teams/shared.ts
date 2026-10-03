import { and, eq, sql } from 'drizzle-orm';
import { isUuid } from '@nexus/shared';
import { formatRoom } from '@nexus/shared/realtime';
import { schema, type Executor } from '@nexus/db';
import type { AppContext } from '../../context';
import type { OrgContext } from '../../http/route';
import { loadTeam } from '../../authz/resources';
import { NotFoundError } from '../../lib/errors';

/**
 * Lock the team row, then load its authorization context (tenant-scoped, through the shared
 * loader). Loading *after* the lock means a concurrent archive / visibility change has either
 * committed (and is seen) or waits for us.
 *
 *  - 'update': the team row itself is modified (settings, archive).
 *  - 'share': dependent rows are modified (members, workflow, labels, templates); blocks a
 *    concurrent archive without serializing these writers against each other.
 */
export async function lockAndLoadTeam(
  tx: Executor,
  org: OrgContext,
  teamId: string,
  mode: 'update' | 'share',
) {
  if (!isUuid(teamId)) throw new NotFoundError('Team');
  const locked = await tx
    .select({ id: schema.teams.id })
    .from(schema.teams)
    .where(and(eq(schema.teams.id, teamId), eq(schema.teams.organizationId, org.id)))
    .for(mode)
    .limit(1);
  if (locked.length === 0) throw new NotFoundError('Team');
  return loadTeam(tx, org, teamId);
}

/** Serialize name-uniqueness checks that span scopes (org-wide vs team) within one org. */
export async function lockNamespace(
  tx: Executor,
  namespace: 'labels' | 'custom-fields',
  orgId: string,
): Promise<void> {
  await tx.execute(
    sql`SELECT pg_advisory_xact_lock(hashtextextended(${`${namespace}:${orgId}`}, 0))`,
  );
}

export const teamRoom = (teamId: string) => formatRoom('team', teamId);
export const userRoom = (userId: string) => formatRoom('user', userId);
export const orgRoom = (orgId: string) => formatRoom('org', orgId);

/** Publish to the team room after commit (team-scoped configuration changes). */
export function publishToTeam(
  ctx: AppContext,
  org: OrgContext,
  teamId: string,
  type: string,
  data: unknown,
): Promise<void> {
  return ctx.realtime.publish([teamRoom(teamId)], {
    type,
    orgId: org.id,
    actorId: org.subject.userId,
    data,
  });
}

/** Org-wide (team null) configuration is readable by every member → org room; else team room. */
export function publishScoped(
  ctx: AppContext,
  org: OrgContext,
  teamId: string | null,
  type: string,
  data: unknown,
): Promise<void> {
  return ctx.realtime.publish([teamId ? teamRoom(teamId) : orgRoom(org.id)], {
    type,
    orgId: org.id,
    actorId: org.subject.userId,
    data,
  });
}
