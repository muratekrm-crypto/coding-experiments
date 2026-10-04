import { and, asc, eq } from 'drizzle-orm';
import type { DomainEventType, NotificationType } from '@nexus/shared';
import { schema } from '@nexus/db';
import { inTransaction, type AppContext } from '../../src/context';
import { emit, type EventPayloads, type IssueSnapshotPayload } from '../../src/events/catalog';
import type { EventActor } from '../../src/events/outbox';
import { processJob } from '../../src/jobs/process';
import type { OrgFixture } from '../helpers/fixtures';

/**
 * Helpers for worker/notification tests. Other modules (issues, comments, chat) are not needed:
 * entities are inserted directly and events emitted through the real typed `emit()`.
 */
let seq = 0;
const nextNumber = () => 1_000 + Math.floor(Math.random() * 1_000_000) * 10 + (seq++ % 10);

export async function defaultState(ctx: AppContext, teamId: string) {
  const [state] = await ctx.db
    .select()
    .from(schema.workflowStates)
    .where(eq(schema.workflowStates.teamId, teamId))
    .orderBy(asc(schema.workflowStates.position))
    .limit(1);
  return state!;
}

export async function createIssue(
  ctx: AppContext,
  f: Pick<OrgFixture, 'orgId' | 'teamId'>,
  input: {
    title?: string;
    teamId?: string;
    assigneeId?: string | null;
    creatorId?: string | null;
  } = {},
): Promise<IssueSnapshotPayload> {
  const teamId = input.teamId ?? f.teamId;
  const state = await defaultState(ctx, teamId);
  const [team] = await ctx.db.select().from(schema.teams).where(eq(schema.teams.id, teamId));
  const number = nextNumber();
  const [row] = await ctx.db
    .insert(schema.issues)
    .values({
      organizationId: f.orgId,
      teamId,
      number,
      title: input.title ?? `Issue ${number}`,
      stateId: state.id,
      assigneeId: input.assigneeId ?? null,
      creatorId: input.creatorId ?? null,
    })
    .returning();
  return {
    id: row!.id,
    identifier: `${team!.key}-${number}`,
    title: row!.title,
    teamId,
    stateId: state.id,
    stateType: state.type,
    stateName: state.name,
    priority: 0,
    assigneeId: row!.assigneeId,
    creatorId: row!.creatorId,
    projectId: null,
    labelIds: [],
    estimate: null,
    dueDate: null,
    parentId: null,
  };
}

let teamSeq = 0;
export async function createTeam(
  ctx: AppContext,
  orgId: string,
  visibility: 'public' | 'private',
  memberIds: string[] = [],
): Promise<string> {
  teamSeq += 1;
  const key = `T${Math.floor(Math.random() * 9000 + 1000)}${teamSeq % 10}`.slice(0, 6);
  const [team] = await ctx.db
    .insert(schema.teams)
    .values({ organizationId: orgId, name: `Team ${key} ${teamSeq}`, key, visibility })
    .returning({ id: schema.teams.id });
  await ctx.db.insert(schema.workflowStates).values([
    {
      organizationId: orgId,
      teamId: team!.id,
      name: 'Todo',
      type: 'unstarted',
      color: '#aaaaaa',
      position: 1,
      isDefault: true,
    },
    {
      organizationId: orgId,
      teamId: team!.id,
      name: 'Done',
      type: 'completed',
      color: '#00aa00',
      position: 2,
    },
  ]);
  for (const userId of memberIds)
    await ctx.db
      .insert(schema.teamMembers)
      .values({ teamId: team!.id, userId, organizationId: orgId, role: 'member' });
  return team!.id;
}

export async function watch(ctx: AppContext, orgId: string, issueId: string, userIds: string[]) {
  for (const userId of userIds)
    await ctx.db
      .insert(schema.issueSubscribers)
      .values({ issueId, userId, organizationId: orgId })
      .onConflictDoNothing();
}

export const userActor = (id: string): EventActor => ({ type: 'user', id });

export async function emitEvent<T extends DomainEventType>(
  ctx: AppContext,
  orgId: string,
  type: T,
  payload: EventPayloads[T],
  actor: EventActor,
  aggregateId: string = orgId,
): Promise<string> {
  return inTransaction(ctx, (tx) =>
    emit(tx, type, {
      organizationId: orgId,
      aggregateType: type.split('.')[0]!,
      aggregateId,
      actor,
      payload,
    }),
  );
}

/** Run the notifications consumer job for an event inline (same path as the BullMQ worker). */
export function runNotifications(ctx: AppContext, eventId: string) {
  return processJob(ctx, 'notifications:event', { eventId });
}

export async function notificationsOf(ctx: AppContext, userId: string, orgId?: string) {
  return ctx.db
    .select()
    .from(schema.notifications)
    .where(
      and(
        eq(schema.notifications.userId, userId),
        orgId ? eq(schema.notifications.organizationId, orgId) : undefined,
      ),
    )
    .orderBy(asc(schema.notifications.id));
}

export async function emailsTo(ctx: AppContext, email: string) {
  return ctx.db
    .select()
    .from(schema.emailOutbox)
    .where(eq(schema.emailOutbox.toAddress, email))
    .orderBy(asc(schema.emailOutbox.createdAt));
}

export async function insertNotification(
  ctx: AppContext,
  input: {
    orgId: string;
    userId: string;
    type?: NotificationType;
    groupKey?: string;
    actorId?: string | null;
    createdAt?: Date;
    readAt?: Date | null;
    archivedAt?: Date | null;
    emailedAt?: Date | null;
    title?: string;
    /**
     * What the notification is about. Default: an org-level subject (always readable), so tests
     * that do not care about access re-checks are not affected by them.
     */
    entity?: { type: string; id: string; data?: Record<string, unknown> };
  },
) {
  const entityId = input.entity?.id ?? crypto.randomUUID();
  const [row] = await ctx.db
    .insert(schema.notifications)
    .values({
      organizationId: input.orgId,
      userId: input.userId,
      type: input.type ?? 'mention',
      actorId: input.actorId ?? null,
      entityType: input.entity?.type ?? 'user',
      entityId,
      groupKey: input.groupKey ?? `issue:${entityId}`,
      data: {
        title: input.title ?? 'Something happened',
        url: `/issue/${entityId}`,
        ...(input.entity?.data ?? {}),
      },
      readAt: input.readAt ?? null,
      archivedAt: input.archivedAt ?? null,
      emailedAt: input.emailedAt ?? null,
      ...(input.createdAt ? { createdAt: input.createdAt } : {}),
    })
    .returning();
  return row!;
}

export async function setSettings(
  ctx: AppContext,
  orgId: string,
  userId: string,
  settings: typeof schema.notificationSettings.$inferInsert.settings,
  lastDigestAt: Date | null = null,
) {
  await ctx.db
    .insert(schema.notificationSettings)
    .values({ userId, organizationId: orgId, settings, lastDigestAt })
    .onConflictDoUpdate({
      target: [schema.notificationSettings.userId, schema.notificationSettings.organizationId],
      set: { settings, lastDigestAt },
    });
}
