import { and, eq, inArray } from 'drizzle-orm';
import { schema, type Executor } from '@nexus/db';
import {
  assertMembers,
  authorize,
  loadIssue,
  loadProject,
  loadTeam,
  readableTeamIds,
} from '../../authz/resources';
import { NotFoundError } from '../../lib/errors';
import type { OrgContext } from '../../http/route';

/**
 * Ids referenced from stored configurations (dashboard widgets, saved-view filters). They come
 * from request bodies, so each one must belong to the caller's organization AND be readable by
 * the caller — otherwise a stored config could be used to probe other tenants or private teams.
 * Every failure is a 404 naming the resource kind, like a direct lookup would be.
 */
export interface ReferencedIds {
  teamIds?: Iterable<string>;
  projectIds?: Iterable<string>;
  labelIds?: Iterable<string>;
  userIds?: Iterable<string>;
  stateIds?: Iterable<string>;
  milestoneIds?: Iterable<string>;
  issueIds?: Iterable<string>;
}

const uniq = (values: Iterable<string> | undefined): string[] => [...new Set(values ?? [])];

export async function assertReadableRefs(
  db: Executor,
  org: OrgContext,
  refs: ReferencedIds,
): Promise<void> {
  for (const teamId of uniq(refs.teamIds)) {
    const { ctx } = await loadTeam(db, org, teamId);
    authorize(org, 'read', { kind: 'team', team: ctx }, 'Team');
  }
  for (const projectId of uniq(refs.projectIds)) {
    const project = await loadProject(db, org, projectId);
    authorize(org, 'read', project.resource, 'Project');
  }
  for (const issueId of uniq(refs.issueIds)) {
    const issue = await loadIssue(db, org, issueId);
    authorize(org, 'read', issue.resource, 'Issue');
  }
  await assertMembers(db, org.id, uniq(refs.userIds));

  const labelIds = uniq(refs.labelIds);
  const stateIds = uniq(refs.stateIds);
  if (labelIds.length === 0 && stateIds.length === 0) {
    await assertMilestones(db, org, uniq(refs.milestoneIds));
    return;
  }
  const readable = new Set(await readableTeamIds(db, org));
  if (labelIds.length > 0) {
    const rows = await db
      .select({ id: schema.labels.id, teamId: schema.labels.teamId })
      .from(schema.labels)
      .where(and(eq(schema.labels.organizationId, org.id), inArray(schema.labels.id, labelIds)));
    // Org-wide labels are visible to everyone; team labels only through a readable team.
    const ok = rows.filter((r) => r.teamId === null || readable.has(r.teamId));
    if (ok.length !== labelIds.length) throw new NotFoundError('Label');
  }
  if (stateIds.length > 0) {
    const rows = await db
      .select({ id: schema.workflowStates.id, teamId: schema.workflowStates.teamId })
      .from(schema.workflowStates)
      .where(
        and(
          eq(schema.workflowStates.organizationId, org.id),
          inArray(schema.workflowStates.id, stateIds),
        ),
      );
    if (rows.length !== stateIds.length || rows.some((r) => !readable.has(r.teamId)))
      throw new NotFoundError('Workflow state');
  }
  await assertMilestones(db, org, uniq(refs.milestoneIds));
}

async function assertMilestones(db: Executor, org: OrgContext, ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const rows = await db
    .select({ id: schema.milestones.id, projectId: schema.milestones.projectId })
    .from(schema.milestones)
    .where(and(eq(schema.milestones.organizationId, org.id), inArray(schema.milestones.id, ids)));
  if (rows.length !== ids.length) throw new NotFoundError('Milestone');
  for (const projectId of new Set(rows.map((r) => r.projectId))) {
    const project = await loadProject(db, org, projectId);
    authorize(org, 'read', project.resource, 'Milestone');
  }
}
