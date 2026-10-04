import { and, asc, eq } from 'drizzle-orm';
import { expect } from 'vitest';
import { issuesContract } from '@nexus/shared/contracts';
import { schema } from '@nexus/db';
import { createDefaultWorkflow } from '../../src/modules/organizations/provision';
import { apiClient, type TestApp, type TestUser } from '../helpers/app';
import { addTeamMember, type OrgFixture } from '../helpers/fixtures';

/** Test-data builders for the issues suites (teams, labels, projects… inserted directly). */

let keySeq = 0;
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const KEY_BASE = (Date.now() % 7919) + Number(process.env.VITEST_POOL_ID ?? 0) * 10_000;
function uniqueKey(): string {
  keySeq += 1;
  let n = KEY_BASE + keySeq;
  let key = '';
  for (let i = 0; i < 4; i++) {
    key += LETTERS[n % 26];
    n = Math.floor(n / 26);
  }
  return `Q${key}`;
}

export interface TeamFixture {
  id: string;
  key: string;
  states: Record<'backlog' | 'todo' | 'inProgress' | 'inReview' | 'done' | 'canceled', string>;
}

const STATE_KEYS: Record<string, keyof TeamFixture['states']> = {
  Backlog: 'backlog',
  Todo: 'todo',
  'In Progress': 'inProgress',
  'In Review': 'inReview',
  Done: 'done',
  Canceled: 'canceled',
};

export async function teamStates(t: TestApp, teamId: string): Promise<TeamFixture['states']> {
  const rows = await t.ctx.db
    .select({ id: schema.workflowStates.id, name: schema.workflowStates.name })
    .from(schema.workflowStates)
    .where(eq(schema.workflowStates.teamId, teamId));
  const out: Partial<TeamFixture['states']> = {};
  for (const r of rows) {
    const k = STATE_KEYS[r.name];
    if (k) out[k] = r.id;
  }
  return out as TeamFixture['states'];
}

export async function defaultTeam(t: TestApp, f: OrgFixture): Promise<TeamFixture> {
  const [team] = await t.ctx.db
    .select({ key: schema.teams.key })
    .from(schema.teams)
    .where(eq(schema.teams.id, f.teamId));
  return { id: f.teamId, key: team!.key, states: await teamStates(t, f.teamId) };
}

export async function createTeam(
  t: TestApp,
  orgId: string,
  opts: {
    visibility?: 'public' | 'private';
    members?: Array<{ id: string; role?: 'lead' | 'member' }>;
    archived?: boolean;
  } = {},
): Promise<TeamFixture> {
  const key = uniqueKey();
  const [team] = await t.ctx.db
    .insert(schema.teams)
    .values({
      organizationId: orgId,
      name: `Team ${key}`,
      key,
      visibility: opts.visibility ?? 'public',
      archivedAt: opts.archived ? new Date() : null,
    })
    .returning({ id: schema.teams.id });
  await createDefaultWorkflow(t.ctx.db, orgId, team!.id);
  for (const m of opts.members ?? []) await addTeamMember(t, orgId, team!.id, m.id, m.role);
  return { id: team!.id, key, states: await teamStates(t, team!.id) };
}

export async function createLabel(
  t: TestApp,
  orgId: string,
  opts: { teamId?: string | null; name?: string; archived?: boolean } = {},
): Promise<string> {
  const [row] = await t.ctx.db
    .insert(schema.labels)
    .values({
      organizationId: orgId,
      teamId: opts.teamId ?? null,
      name: opts.name ?? `label-${Math.random().toString(36).slice(2, 10)}`,
      color: '#ff0000',
      archivedAt: opts.archived ? new Date() : null,
    })
    .returning({ id: schema.labels.id });
  return row!.id;
}

export async function createProject(
  t: TestApp,
  orgId: string,
  opts: { teamIds?: string[]; name?: string } = {},
): Promise<{ id: string; milestoneId: string }> {
  const [project] = await t.ctx.db
    .insert(schema.projects)
    .values({ organizationId: orgId, name: opts.name ?? 'Project' })
    .returning({ id: schema.projects.id });
  for (const teamId of opts.teamIds ?? [])
    await t.ctx.db
      .insert(schema.projectTeams)
      .values({ projectId: project!.id, teamId, organizationId: orgId });
  const [milestone] = await t.ctx.db
    .insert(schema.milestones)
    .values({ organizationId: orgId, projectId: project!.id, name: 'M1' })
    .returning({ id: schema.milestones.id });
  return { id: project!.id, milestoneId: milestone!.id };
}

export const issuesUrl = (orgId: string) => `/api/v1/orgs/${orgId}/issues`;

/** Create an issue through the API and assert the response contract. */
export async function createIssue(
  t: TestApp,
  orgId: string,
  user: TestUser,
  body: Record<string, unknown>,
  headers?: Record<string, string>,
) {
  const res = await apiClient(t.app).as(user).post(issuesUrl(orgId), body, headers);
  if (res.statusCode !== 201) throw new Error(`create failed: ${res.statusCode} ${res.body}`);
  return issuesContract.issueSchema.parse(res.json().data);
}

export async function outboxEvents(t: TestApp, issueId: string) {
  return t.ctx.db
    .select()
    .from(schema.outboxEvents)
    .where(eq(schema.outboxEvents.aggregateId, issueId))
    .orderBy(asc(schema.outboxEvents.createdAt), asc(schema.outboxEvents.id));
}

export async function activitiesOf(t: TestApp, issueId: string) {
  return t.ctx.db
    .select()
    .from(schema.activities)
    .where(and(eq(schema.activities.entityType, 'issue'), eq(schema.activities.entityId, issueId)))
    .orderBy(asc(schema.activities.createdAt), asc(schema.activities.id));
}

export function expectError(
  res: { statusCode: number; json: () => any },
  status: number,
  code?: string,
) {
  expect(res.statusCode, JSON.stringify(res.json())).toBe(status);
  if (code) expect(res.json().error.code).toBe(code);
}
