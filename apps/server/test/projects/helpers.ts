import { randomBytes } from 'node:crypto';
import { and, eq, sql } from 'drizzle-orm';
import type { WorkflowStateType } from '@nexus/shared';
import { schema } from '@nexus/db';
import { createDefaultWorkflow } from '../../src/modules/organizations/provision';
import { apiClient, type TestApp, type TestUser } from '../helpers/app';

/**
 * Test data for the projects suites. Teams and issues are inserted directly: their own modules
 * own the HTTP flows, and these suites only need rows in a realistic shape.
 */

export const projectsUrl = (orgId: string) => `/api/v1/orgs/${orgId}/projects`;
export const projectUrl = (orgId: string, projectId: string) =>
  `${projectsUrl(orgId)}/${projectId}`;

let teamSeq = 0;

export async function createTeam(
  t: TestApp,
  orgId: string,
  options: {
    visibility?: 'public' | 'private';
    archived?: boolean;
    members?: Array<{ userId: string; role?: 'lead' | 'member' }>;
  } = {},
): Promise<string> {
  teamSeq += 1;
  const suffix = randomBytes(3)
    .toString('hex')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, 'X');
  const [team] = await t.ctx.db
    .insert(schema.teams)
    .values({
      organizationId: orgId,
      name: `Team ${teamSeq} ${suffix}`,
      key: `T${suffix.slice(0, 5)}`,
      visibility: options.visibility ?? 'public',
      archivedAt: options.archived ? new Date() : null,
    })
    .returning({ id: schema.teams.id });
  await createDefaultWorkflow(t.ctx.db, orgId, team!.id);
  for (const m of options.members ?? []) {
    await t.ctx.db.insert(schema.teamMembers).values({
      teamId: team!.id,
      userId: m.userId,
      organizationId: orgId,
      role: m.role ?? 'member',
    });
  }
  return team!.id;
}

export async function createIssue(
  t: TestApp,
  orgId: string,
  teamId: string,
  options: {
    projectId?: string | null;
    milestoneId?: string | null;
    state?: WorkflowStateType;
    assigneeId?: string | null;
    createdAt?: Date;
    completedAt?: Date | null;
    archived?: boolean;
  } = {},
): Promise<string> {
  const [state] = await t.ctx.db
    .select({ id: schema.workflowStates.id })
    .from(schema.workflowStates)
    .where(
      and(
        eq(schema.workflowStates.teamId, teamId),
        eq(schema.workflowStates.type, options.state ?? 'unstarted'),
      ),
    )
    .limit(1);
  const [counter] = await t.ctx.db
    .update(schema.teams)
    .set({ issueCounter: sql`${schema.teams.issueCounter} + 1` })
    .where(eq(schema.teams.id, teamId))
    .returning({ n: schema.teams.issueCounter });
  const completedAt =
    options.completedAt !== undefined
      ? options.completedAt
      : options.state === 'completed'
        ? new Date()
        : null;
  const [issue] = await t.ctx.db
    .insert(schema.issues)
    .values({
      organizationId: orgId,
      teamId,
      number: counter!.n,
      title: `Issue ${counter!.n}`,
      stateId: state!.id,
      projectId: options.projectId ?? null,
      milestoneId: options.milestoneId ?? null,
      assigneeId: options.assigneeId ?? null,
      completedAt,
      archivedAt: options.archived ? new Date() : null,
      ...(options.createdAt ? { createdAt: options.createdAt } : {}),
    })
    .returning({ id: schema.issues.id });
  return issue!.id;
}

/** Create a project through the API and return its id (fails the test on any other status). */
export async function createProject(
  t: TestApp,
  orgId: string,
  as: TestUser,
  body: Record<string, unknown> = {},
): Promise<string> {
  const res = await apiClient(t.app)
    .as(as)
    .post(projectsUrl(orgId), { name: `Project ${randomBytes(3).toString('hex')}`, ...body });
  if (res.statusCode !== 201)
    throw new Error(`project create failed: ${res.statusCode} ${res.body}`);
  return res.json().data.id as string;
}

/** A minimal valid ProseMirror document. */
export const doc = (text: string) => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});

/** Outbox events of a type for an aggregate, oldest first. */
export async function eventsFor(t: TestApp, type: string, aggregateId: string) {
  return t.ctx.db
    .select()
    .from(schema.outboxEvents)
    .where(
      and(eq(schema.outboxEvents.type, type), eq(schema.outboxEvents.aggregateId, aggregateId)),
    )
    .orderBy(schema.outboxEvents.createdAt, schema.outboxEvents.id);
}

/** Wait until at least one backend of this test database is blocked on a lock. */
export async function waitForLockWait(t: TestApp, timeoutMs = 5_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const res = await t.ctx.pool.query<{ n: string }>(
      `SELECT count(*) AS n FROM pg_stat_activity
        WHERE datname = current_database() AND wait_event_type = 'Lock'`,
    );
    if (Number(res.rows[0]!.n) > 0) return;
    await new Promise((r) => setTimeout(r, 20));
  }
  throw new Error('no backend started waiting for a lock');
}
