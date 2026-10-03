import { and, eq, sql } from 'drizzle-orm';
import { schema } from '@nexus/db';
import { apiClient, type TestApp } from '../helpers/app';

let keySeq = 0;
/** A team key unique within this test process (keys are unique per org). */
export function uniqueTeamKey(prefix = 'T'): string {
  keySeq += 1;
  return `${prefix}${keySeq.toString(36).toUpperCase()}${process.env.VITEST_POOL_ID ?? 0}`.slice(
    0,
    6,
  );
}

/** Create a team through the API as `user` in `orgId` (throws unless 201). */
export async function createTeamAs(
  t: TestApp,
  orgId: string,
  user: { accessToken: string },
  body: Record<string, unknown> = {},
): Promise<{ id: string; key: string; name: string }> {
  const key = uniqueTeamKey();
  const res = await apiClient(t.app)
    .as(user)
    .post(`/api/v1/orgs/${orgId}/teams`, { name: `Team ${key}`, key, ...body });
  if (res.statusCode !== 201) throw new Error(`team create failed: ${res.statusCode} ${res.body}`);
  return res.json().data;
}

export async function stateIdByName(t: TestApp, teamId: string, name: string): Promise<string> {
  const [row] = await t.ctx.db
    .select({ id: schema.workflowStates.id })
    .from(schema.workflowStates)
    .where(and(eq(schema.workflowStates.teamId, teamId), eq(schema.workflowStates.name, name)))
    .limit(1);
  if (!row) throw new Error(`state ${name} not found`);
  return row.id;
}

/**
 * Insert an issue directly (the issues module owns the API); numbers come from the team's
 * counter exactly like the real allocator.
 */
export async function insertIssue(
  t: TestApp,
  input: {
    orgId: string;
    teamId: string;
    stateId: string;
    title?: string;
    archived?: boolean;
    customFields?: Record<string, unknown>;
    labelIds?: string[];
  },
): Promise<{ id: string; number: number }> {
  const [team] = await t.ctx.db
    .update(schema.teams)
    .set({ issueCounter: sql`${schema.teams.issueCounter} + 1` })
    .where(eq(schema.teams.id, input.teamId))
    .returning({ n: schema.teams.issueCounter });
  const [issue] = await t.ctx.db
    .insert(schema.issues)
    .values({
      organizationId: input.orgId,
      teamId: input.teamId,
      number: team!.n,
      title: input.title ?? `Issue ${team!.n}`,
      stateId: input.stateId,
      customFields: input.customFields ?? {},
      archivedAt: input.archived ? new Date() : null,
    })
    .returning({ id: schema.issues.id, number: schema.issues.number });
  for (const labelId of input.labelIds ?? [])
    await t.ctx.db
      .insert(schema.issueLabels)
      .values({ issueId: issue!.id, labelId, organizationId: input.orgId });
  return issue!;
}
