import { and, eq, sql } from 'drizzle-orm';
import type { WorkflowStateType } from '@nexus/shared';
import { schema } from '@nexus/db';
import { createDefaultWorkflow } from '../../src/modules/organizations/provision';
import type { TestApp } from '../helpers/app';

/**
 * Direct-insert seeding for search / analytics / views tests. These suites must not depend on
 * other modules' HTTP APIs, so rows are written with the same invariants those modules keep
 * (per-team issue numbers, plain-text projections, membership rows).
 */

export async function seedTeam(
  t: TestApp,
  orgId: string,
  input: {
    name: string;
    key: string;
    visibility?: 'public' | 'private';
    members?: Array<{ userId: string; role?: 'lead' | 'member' }>;
    archived?: boolean;
  },
): Promise<{ id: string; key: string }> {
  const [team] = await t.ctx.db
    .insert(schema.teams)
    .values({
      organizationId: orgId,
      name: input.name,
      key: input.key,
      visibility: input.visibility ?? 'public',
      archivedAt: input.archived ? new Date() : null,
    })
    .returning({ id: schema.teams.id, key: schema.teams.key });
  await createDefaultWorkflow(t.ctx.db, orgId, team!.id);
  for (const m of input.members ?? []) {
    await t.ctx.db
      .insert(schema.teamMembers)
      .values({
        teamId: team!.id,
        userId: m.userId,
        organizationId: orgId,
        role: m.role ?? 'member',
      })
      .onConflictDoNothing();
  }
  return team!;
}

export async function stateId(
  t: TestApp,
  teamId: string,
  type: WorkflowStateType,
): Promise<string> {
  const [row] = await t.ctx.db
    .select({ id: schema.workflowStates.id })
    .from(schema.workflowStates)
    .where(and(eq(schema.workflowStates.teamId, teamId), eq(schema.workflowStates.type, type)))
    .orderBy(schema.workflowStates.position)
    .limit(1);
  if (!row) throw new Error(`team ${teamId} has no ${type} state`);
  return row.id;
}

export interface SeededIssue {
  id: string;
  number: number;
  identifier: string;
}

export async function seedIssue(
  t: TestApp,
  input: {
    orgId: string;
    teamId: string;
    title: string;
    description?: string;
    stateType?: WorkflowStateType;
    priority?: number;
    assigneeId?: string | null;
    creatorId?: string | null;
    projectId?: string | null;
    dueDate?: string | null;
    createdAt?: Date;
    completedAt?: Date | null;
    archived?: boolean;
    labelIds?: string[];
  },
): Promise<SeededIssue> {
  const [counter] = await t.ctx.db
    .update(schema.teams)
    .set({ issueCounter: sql`${schema.teams.issueCounter} + 1` })
    .where(eq(schema.teams.id, input.teamId))
    .returning({ number: schema.teams.issueCounter, key: schema.teams.key });
  const stateType = input.stateType ?? 'unstarted';
  const [issue] = await t.ctx.db
    .insert(schema.issues)
    .values({
      organizationId: input.orgId,
      teamId: input.teamId,
      number: counter!.number,
      title: input.title,
      descriptionText: input.description ?? '',
      stateId: await stateId(t, input.teamId, stateType),
      priority: input.priority ?? 0,
      assigneeId: input.assigneeId ?? null,
      creatorId: input.creatorId ?? null,
      projectId: input.projectId ?? null,
      dueDate: input.dueDate ?? null,
      createdAt: input.createdAt ?? new Date(),
      completedAt:
        input.completedAt !== undefined
          ? input.completedAt
          : stateType === 'completed'
            ? new Date()
            : null,
      archivedAt: input.archived ? new Date() : null,
    })
    .returning({ id: schema.issues.id });
  for (const labelId of input.labelIds ?? []) {
    await t.ctx.db
      .insert(schema.issueLabels)
      .values({ issueId: issue!.id, labelId, organizationId: input.orgId });
  }
  return {
    id: issue!.id,
    number: counter!.number,
    identifier: `${counter!.key}-${counter!.number}`,
  };
}

export async function seedLabel(
  t: TestApp,
  input: { orgId: string; name: string; teamId?: string | null; color?: string },
): Promise<string> {
  const [row] = await t.ctx.db
    .insert(schema.labels)
    .values({
      organizationId: input.orgId,
      teamId: input.teamId ?? null,
      name: input.name,
      color: input.color ?? '#ff0000',
    })
    .returning({ id: schema.labels.id });
  return row!.id;
}

export async function seedProject(
  t: TestApp,
  input: {
    orgId: string;
    name: string;
    description?: string;
    teamIds?: string[];
    memberIds?: string[];
    leadId?: string | null;
    archived?: boolean;
  },
): Promise<string> {
  const [project] = await t.ctx.db
    .insert(schema.projects)
    .values({
      organizationId: input.orgId,
      name: input.name,
      descriptionText: input.description ?? '',
      leadId: input.leadId ?? null,
      archivedAt: input.archived ? new Date() : null,
    })
    .returning({ id: schema.projects.id });
  for (const teamId of input.teamIds ?? [])
    await t.ctx.db
      .insert(schema.projectTeams)
      .values({ projectId: project!.id, teamId, organizationId: input.orgId });
  for (const userId of input.memberIds ?? [])
    await t.ctx.db
      .insert(schema.projectMembers)
      .values({ projectId: project!.id, userId, organizationId: input.orgId });
  return project!.id;
}

export async function seedSpace(
  t: TestApp,
  input: {
    orgId: string;
    name: string;
    visibility?: 'public' | 'private';
    teamId?: string | null;
    members?: string[];
  },
): Promise<string> {
  const [space] = await t.ctx.db
    .insert(schema.spaces)
    .values({
      organizationId: input.orgId,
      name: input.name,
      visibility: input.visibility ?? 'public',
      teamId: input.teamId ?? null,
    })
    .returning({ id: schema.spaces.id });
  for (const userId of input.members ?? [])
    await t.ctx.db
      .insert(schema.spaceMembers)
      .values({ spaceId: space!.id, userId, organizationId: input.orgId });
  return space!.id;
}

export async function seedDocument(
  t: TestApp,
  input: {
    orgId: string;
    spaceId: string;
    title: string;
    content?: string;
    archived?: boolean;
    projectId?: string | null;
  },
): Promise<string> {
  const [doc] = await t.ctx.db
    .insert(schema.documents)
    .values({
      organizationId: input.orgId,
      spaceId: input.spaceId,
      title: input.title,
      contentText: input.content ?? '',
      projectId: input.projectId ?? null,
      archivedAt: input.archived ? new Date() : null,
    })
    .returning({ id: schema.documents.id });
  return doc!.id;
}

export async function seedChannel(
  t: TestApp,
  input: {
    orgId: string;
    type: 'public' | 'private' | 'dm' | 'group_dm';
    name?: string | null;
    topic?: string | null;
    teamId?: string | null;
    members?: string[];
  },
): Promise<string> {
  const members = input.members ?? [];
  const [channel] = await t.ctx.db
    .insert(schema.channels)
    .values({
      organizationId: input.orgId,
      type: input.type,
      name: input.name ?? null,
      topic: input.topic ?? null,
      teamId: input.teamId ?? null,
      dmKey:
        input.type === 'dm' || input.type === 'group_dm' ? [...members].sort().join(',') : null,
    })
    .returning({ id: schema.channels.id });
  for (const userId of members)
    await t.ctx.db
      .insert(schema.channelMembers)
      .values({ channelId: channel!.id, userId, organizationId: input.orgId });
  return channel!.id;
}

export async function seedMessage(
  t: TestApp,
  input: {
    orgId: string;
    channelId: string;
    authorId: string | null;
    body: string;
    deleted?: boolean;
  },
): Promise<string> {
  const [ch] = await t.ctx.db
    .update(schema.channels)
    .set({ lastMessageSeq: sql`${schema.channels.lastMessageSeq} + 1` })
    .where(eq(schema.channels.id, input.channelId))
    .returning({ seq: schema.channels.lastMessageSeq });
  const [msg] = await t.ctx.db
    .insert(schema.messages)
    .values({
      organizationId: input.orgId,
      channelId: input.channelId,
      seq: ch!.seq,
      authorId: input.authorId,
      body: input.body,
      deletedAt: input.deleted ? new Date() : null,
    })
    .returning({ id: schema.messages.id });
  return msg!.id;
}
