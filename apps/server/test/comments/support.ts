import { and, eq, sql } from 'drizzle-orm';
import { schema } from '@nexus/db';
import type { TestApp } from '../helpers/app';

/**
 * Direct-insert builders for the content that comments / attachments / activity hang off.
 * The issues, documents and projects modules own the HTTP flows for these rows; going through
 * the database keeps these suites independent of them.
 */

let keySeq = 0;
function teamKey(): string {
  keySeq += 1;
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let n = keySeq * 7919 + Number(process.env.VITEST_POOL_ID ?? 0) * 104729 + Date.now();
  let key = 'Q';
  for (let i = 0; i < 4; i++) {
    key += letters[n % letters.length];
    n = Math.floor(n / letters.length);
  }
  return key;
}

export async function createTeam(
  t: TestApp,
  orgId: string,
  input: {
    visibility?: 'public' | 'private';
    members?: Array<{ userId: string; role?: 'lead' | 'member' }>;
    archived?: boolean;
  } = {},
): Promise<{ id: string; key: string }> {
  const key = teamKey();
  const [team] = await t.ctx.db
    .insert(schema.teams)
    .values({
      organizationId: orgId,
      name: `Team ${key}`,
      key,
      visibility: input.visibility ?? 'public',
      archivedAt: input.archived ? new Date() : null,
    })
    .returning({ id: schema.teams.id });
  await t.ctx.db.insert(schema.workflowStates).values({
    organizationId: orgId,
    teamId: team!.id,
    name: 'Todo',
    type: 'unstarted',
    color: '#888888',
    isDefault: true,
  });
  for (const m of input.members ?? []) {
    await t.ctx.db.insert(schema.teamMembers).values({
      teamId: team!.id,
      userId: m.userId,
      organizationId: orgId,
      role: m.role ?? 'member',
    });
  }
  return { id: team!.id, key };
}

export interface IssueFixture {
  id: string;
  identifier: string;
  teamId: string;
}

export async function createIssue(
  t: TestApp,
  orgId: string,
  teamId: string,
  input: { title?: string; creatorId?: string; projectId?: string; archived?: boolean } = {},
): Promise<IssueFixture> {
  const [team] = await t.ctx.db
    .update(schema.teams)
    .set({ issueCounter: sql`${schema.teams.issueCounter} + 1` })
    .where(eq(schema.teams.id, teamId))
    .returning({ number: schema.teams.issueCounter, key: schema.teams.key });
  const [state] = await t.ctx.db
    .select({ id: schema.workflowStates.id })
    .from(schema.workflowStates)
    .where(and(eq(schema.workflowStates.teamId, teamId), eq(schema.workflowStates.isDefault, true)))
    .limit(1);
  const [issue] = await t.ctx.db
    .insert(schema.issues)
    .values({
      organizationId: orgId,
      teamId,
      number: team!.number,
      title: input.title ?? `Issue ${team!.number}`,
      stateId: state!.id,
      creatorId: input.creatorId ?? null,
      projectId: input.projectId ?? null,
      archivedAt: input.archived ? new Date() : null,
    })
    .returning({ id: schema.issues.id });
  return { id: issue!.id, identifier: `${team!.key}-${team!.number}`, teamId };
}

export async function createSpace(
  t: TestApp,
  orgId: string,
  input: {
    visibility?: 'public' | 'private';
    members?: Array<{ userId: string; role?: 'admin' | 'member' }>;
  } = {},
): Promise<{ id: string }> {
  keySeq += 1;
  const [space] = await t.ctx.db
    .insert(schema.spaces)
    .values({
      organizationId: orgId,
      name: `Space ${keySeq}-${Date.now().toString(36)}`,
      visibility: input.visibility ?? 'public',
    })
    .returning({ id: schema.spaces.id });
  for (const m of input.members ?? []) {
    await t.ctx.db.insert(schema.spaceMembers).values({
      spaceId: space!.id,
      userId: m.userId,
      organizationId: orgId,
      role: m.role ?? 'member',
    });
  }
  return { id: space!.id };
}

export async function createDocument(
  t: TestApp,
  orgId: string,
  spaceId: string,
  input: { title?: string; createdById?: string; projectId?: string; archived?: boolean } = {},
): Promise<{ id: string }> {
  const [doc] = await t.ctx.db
    .insert(schema.documents)
    .values({
      organizationId: orgId,
      spaceId,
      title: input.title ?? 'Design doc',
      createdById: input.createdById ?? null,
      projectId: input.projectId ?? null,
      archivedAt: input.archived ? new Date() : null,
    })
    .returning({ id: schema.documents.id });
  return { id: doc!.id };
}

export async function createProject(
  t: TestApp,
  orgId: string,
  input: { name?: string; teamIds?: string[]; memberIds?: string[]; leadId?: string } = {},
): Promise<{ id: string }> {
  const [project] = await t.ctx.db
    .insert(schema.projects)
    .values({ organizationId: orgId, name: input.name ?? 'Launch', leadId: input.leadId ?? null })
    .returning({ id: schema.projects.id });
  for (const teamId of input.teamIds ?? [])
    await t.ctx.db
      .insert(schema.projectTeams)
      .values({ projectId: project!.id, teamId, organizationId: orgId });
  for (const userId of input.memberIds ?? [])
    await t.ctx.db
      .insert(schema.projectMembers)
      .values({ projectId: project!.id, userId, organizationId: orgId });
  return { id: project!.id };
}

export async function createProjectUpdate(
  t: TestApp,
  orgId: string,
  projectId: string,
  input: { authorId?: string; deleted?: boolean } = {},
): Promise<{ id: string }> {
  const [update] = await t.ctx.db
    .insert(schema.projectUpdates)
    .values({
      organizationId: orgId,
      projectId,
      authorId: input.authorId ?? null,
      health: 'on_track',
      body: doc('On track'),
      bodyText: 'On track',
      deletedAt: input.deleted ? new Date() : null,
    })
    .returning({ id: schema.projectUpdates.id });
  return { id: update!.id };
}

export function doc(text: string) {
  return {
    type: 'doc' as const,
    content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
  };
}

export function mentionDoc(text: string, users: Array<{ id: string; name: string }>) {
  return {
    type: 'doc' as const,
    content: [
      {
        type: 'paragraph',
        content: [
          { type: 'text', text },
          ...users.flatMap((u) => [
            { type: 'text', text: ' ' },
            { type: 'mention', attrs: { id: u.id, label: u.name } },
          ]),
        ],
      },
    ],
  };
}

/** Latest outbox event of a type for an aggregate. */
export async function lastEvent(t: TestApp, type: string, aggregateId: string) {
  const rows = await t.ctx.db
    .select()
    .from(schema.outboxEvents)
    .where(
      and(eq(schema.outboxEvents.type, type), eq(schema.outboxEvents.aggregateId, aggregateId)),
    )
    .orderBy(sql`${schema.outboxEvents.createdAt} DESC`)
    .limit(1);
  return rows[0];
}
