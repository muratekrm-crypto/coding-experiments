import { and, eq, isNull } from 'drizzle-orm';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { schema } from '@nexus/db';
import { notificationsContract } from '@nexus/shared/contracts';
import { notificationsConsumer } from '../../src/modules/notifications/consumer';
import { INSTANT_EMAIL_LIMIT } from '../../src/modules/notifications/service';
import { sendNotificationDigests } from '../../src/modules/notifications/maintenance';
import { loadOutboxEvent } from '../../src/jobs/dispatcher';
import { RecordingRealtimePublisher } from '../../src/realtime/publisher';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import {
  createIssue,
  createTeam,
  emailsTo,
  emitEvent,
  notificationsOf,
  runNotifications,
  setSettings,
  userActor,
  watch,
} from './helpers';

let t: TestApp;
let f: OrgFixture;
let realtime: RecordingRealtimePublisher;

beforeAll(async () => {
  realtime = new RecordingRealtimePublisher();
  t = await createTestApp({ overrides: { realtime } });
  f = await createOrgFixture(t, 'Notify Org');
});

beforeEach(async () => {
  // Every test starts from default settings for the fixture users.
  await t.ctx.db
    .delete(schema.notificationSettings)
    .where(eq(schema.notificationSettings.organizationId, f.orgId));
});

const api = () => apiClient(t.app);

async function assignEvent(assigneeId: string, actorId: string, teamId?: string) {
  const issue = await createIssue(t.ctx, f, { assigneeId, teamId });
  const eventId = await emitEvent(
    t.ctx,
    f.orgId,
    'issue.created',
    { issue },
    userActor(actorId),
    issue.id,
  );
  return { issue, eventId };
}

describe('notifications consumer', () => {
  it('accepts only the event types it maps', () => {
    expect(notificationsConsumer.accepts({ type: 'issue.created' })).toBe(true);
    expect(notificationsConsumer.accepts({ type: 'team.created' })).toBe(false);
    expect(notificationsConsumer.accepts({ type: 'invitation.created' })).toBe(false);
  });

  it('assignment: one notification with snapshot, realtime push to the user room, instant email', async () => {
    const before = realtime.published.length;
    const { issue, eventId } = await assignEvent(f.member.id, f.owner.id);
    await runNotifications(t.ctx, eventId);

    const rows = (await notificationsOf(t.ctx, f.member.id, f.orgId)).filter(
      (r) => r.eventId === eventId,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      type: 'assignment',
      actorId: f.owner.id,
      entityType: 'issue',
      entityId: issue.id,
      groupKey: `issue:${issue.id}`,
      data: {
        title: issue.title,
        identifier: issue.identifier,
        url: `/issues/${issue.identifier}`,
      },
    });
    expect(rows[0]!.emailedAt).not.toBeNull();

    const pushes = realtime.published.slice(before);
    expect(pushes).toHaveLength(1);
    expect(pushes[0]!.rooms).toEqual([`user:${f.member.id}`]);
    expect(pushes[0]!.event.type).toBe('notification.created');
    notificationsContract.notificationSchema.parse(pushes[0]!.event.data);

    const mail = (await emailsTo(t.ctx, f.member.email)).filter((e) => e.template === 'mention');
    expect(mail.at(-1)!.subject).toBe(
      `Owner User assigned you to ${issue.identifier}: ${issue.title}`,
    );
    expect(mail.at(-1)!.text).toContain(
      `http://localhost:3000/${f.slug}/issues/${issue.identifier}`,
    );
    // Email delivery is enqueued after commit with the email's own job id.
    expect(t.queues.jobs.some((j) => j.key === 'email:send')).toBe(true);
  });

  it('duplicate and concurrent deliveries of the same event create one notification and one email', async () => {
    const { issue, eventId } = await assignEvent(f.admin.id, f.owner.id);
    await Promise.all([runNotifications(t.ctx, eventId), runNotifications(t.ctx, eventId)]);
    await runNotifications(t.ctx, eventId);
    const rows = (await notificationsOf(t.ctx, f.admin.id, f.orgId)).filter(
      (r) => r.eventId === eventId,
    );
    expect(rows).toHaveLength(1);
    const mails = (await emailsTo(t.ctx, f.admin.email)).filter((e) =>
      e.subject.includes(issue.identifier),
    );
    expect(mails).toHaveLength(1);
  });

  it('never notifies the actor', async () => {
    const { eventId } = await assignEvent(f.member.id, f.member.id);
    await runNotifications(t.ctx, eventId);
    expect(
      (await notificationsOf(t.ctx, f.member.id, f.orgId)).filter((r) => r.eventId === eventId),
    ).toEqual([]);

    const issue = await createIssue(t.ctx, f);
    const commentEvent = await emitEvent(
      t.ctx,
      f.orgId,
      'comment.created',
      {
        comment: {
          id: crypto.randomUUID(),
          authorId: f.admin.id,
          parentId: null,
          excerpt: 'hi',
          mentionedUserIds: [f.admin.id, f.member.id],
        },
        target: {
          type: 'issue',
          id: issue.id,
          title: issue.title,
          identifier: issue.identifier,
          teamId: f.teamId,
        },
      },
      userActor(f.admin.id),
    );
    await runNotifications(t.ctx, commentEvent);
    expect(
      (await notificationsOf(t.ctx, f.admin.id, f.orgId)).filter((r) => r.eventId === commentEvent),
    ).toEqual([]);
    expect(
      (await notificationsOf(t.ctx, f.member.id, f.orgId)).filter(
        (r) => r.eventId === commentEvent,
      ),
    ).toHaveLength(1);
  });

  it('respects settings: in-app off, email mode off, per-type email off', async () => {
    // In-app disabled for assignments → nothing at all.
    let res = await api()
      .as(f.member)
      .put(`/api/v1/orgs/${f.orgId}/notifications/settings`, {
        types: { assignment: { inApp: false } },
      });
    expect(res.statusCode).toBe(200);
    let ev = await assignEvent(f.member.id, f.owner.id);
    await runNotifications(t.ctx, ev.eventId);
    expect(
      (await notificationsOf(t.ctx, f.member.id, f.orgId)).filter((r) => r.eventId === ev.eventId),
    ).toEqual([]);

    // Email mode off → in-app notification, no email.
    res = await api()
      .as(f.member)
      .put(`/api/v1/orgs/${f.orgId}/notifications/settings`, {
        emailMode: 'off',
        types: { assignment: { inApp: true } },
      });
    expect(res.statusCode).toBe(200);
    const mailsBefore = (await emailsTo(t.ctx, f.member.email)).length;
    ev = await assignEvent(f.member.id, f.owner.id);
    await runNotifications(t.ctx, ev.eventId);
    let rows = (await notificationsOf(t.ctx, f.member.id, f.orgId)).filter(
      (r) => r.eventId === ev.eventId,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]!.emailedAt).toBeNull();
    expect((await emailsTo(t.ctx, f.member.email)).length).toBe(mailsBefore);

    // Instant mode but assignment emails disabled → no email.
    await setSettings(t.ctx, f.orgId, f.member.id, {
      emailMode: 'instant',
      types: { assignment: { email: false } },
    });
    ev = await assignEvent(f.member.id, f.owner.id);
    await runNotifications(t.ctx, ev.eventId);
    rows = (await notificationsOf(t.ctx, f.member.id, f.orgId)).filter(
      (r) => r.eventId === ev.eventId,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]!.emailedAt).toBeNull();
    expect((await emailsTo(t.ctx, f.member.email)).length).toBe(mailsBefore);
  });

  it('skips recipients who cannot read the entity (private team, outsider, removed member)', async () => {
    const privateTeam = await createTeam(t.ctx, f.orgId, 'private', [f.admin.id]);
    const issue = await createIssue(t.ctx, f, { teamId: privateTeam });
    // Member, guest and viewer are not in the private team; the outsider is not even in the org.
    await watch(t.ctx, f.orgId, issue.id, [
      f.admin.id,
      f.member.id,
      f.guest.id,
      f.viewer.id,
      f.outsider.id,
    ]);
    const eventId = await emitEvent(
      t.ctx,
      f.orgId,
      'issue.updated',
      {
        issue: {
          ...issue,
          stateId: crypto.randomUUID(),
          stateName: 'Done',
          stateType: 'completed',
        },
        previous: issue,
        changedFields: ['stateId'],
      },
      userActor(f.owner.id),
      issue.id,
    );
    await runNotifications(t.ctx, eventId);
    const recipients = (
      await t.ctx.db
        .select()
        .from(schema.notifications)
        .where(eq(schema.notifications.eventId, eventId))
    ).map((r) => r.userId);
    expect(recipients).toEqual([f.admin.id]);

    // The admin then loses access to the issue entirely (it is deleted before the job runs).
    const issue2 = await createIssue(t.ctx, f, { teamId: privateTeam });
    const ev2 = await emitEvent(
      t.ctx,
      f.orgId,
      'issue.created',
      { issue: { ...issue2, assigneeId: f.admin.id } },
      userActor(f.owner.id),
      issue2.id,
    );
    await t.ctx.db.delete(schema.issues).where(eq(schema.issues.id, issue2.id));
    await runNotifications(t.ctx, ev2);
    expect(
      await t.ctx.db
        .select()
        .from(schema.notifications)
        .where(eq(schema.notifications.eventId, ev2)),
    ).toEqual([]);

    // A guest who IS in the private team can read it.
    await t.ctx.db
      .insert(schema.teamMembers)
      .values({ teamId: privateTeam, userId: f.guest.id, organizationId: f.orgId });
    const ev3 = await emitEvent(
      t.ctx,
      f.orgId,
      'issue.created',
      { issue: { ...issue, assigneeId: f.guest.id } },
      userActor(f.owner.id),
      issue.id,
    );
    await runNotifications(t.ctx, ev3);
    expect(await notificationsOf(t.ctx, f.guest.id, f.orgId)).toHaveLength(1);
  });

  it('a member removed from the organization is no longer notified', async () => {
    const g = await createOrgFixture(t, 'Leaver Org');
    const issue = await createIssue(t.ctx, g);
    await watch(t.ctx, g.orgId, issue.id, [g.member.id, g.admin.id]);
    await t.ctx.db
      .delete(schema.memberships)
      .where(
        and(
          eq(schema.memberships.organizationId, g.orgId),
          eq(schema.memberships.userId, g.member.id),
        ),
      );
    const eventId = await emitEvent(
      t.ctx,
      g.orgId,
      'issue.updated',
      {
        issue: { ...issue, stateId: crypto.randomUUID() },
        previous: issue,
        changedFields: ['stateId'],
      },
      userActor(g.owner.id),
      issue.id,
    );
    await runNotifications(t.ctx, eventId);
    const rows = await t.ctx.db
      .select()
      .from(schema.notifications)
      .where(eq(schema.notifications.eventId, eventId));
    expect(rows.map((r) => r.userId)).toEqual([g.admin.id]);
  });

  it('issue comments: watchers get "comment", mentioned users get "mention" (not both)', async () => {
    const issue = await createIssue(t.ctx, f);
    await watch(t.ctx, f.orgId, issue.id, [f.owner.id, f.admin.id, f.member.id]);
    const commentId = crypto.randomUUID();
    const eventId = await emitEvent(
      t.ctx,
      f.orgId,
      'comment.created',
      {
        comment: {
          id: commentId,
          authorId: f.owner.id,
          parentId: null,
          excerpt: 'Looks good @admin',
          mentionedUserIds: [f.admin.id, f.viewer.id],
        },
        target: {
          type: 'issue',
          id: issue.id,
          title: issue.title,
          identifier: issue.identifier,
          teamId: f.teamId,
        },
      },
      userActor(f.owner.id),
    );
    await runNotifications(t.ctx, eventId);
    const rows = await t.ctx.db
      .select()
      .from(schema.notifications)
      .where(eq(schema.notifications.eventId, eventId));
    const got = rows
      .map(
        (r) =>
          `${r.userId === f.admin.id ? 'admin' : r.userId === f.member.id ? 'member' : r.userId === f.viewer.id ? 'viewer' : 'other'}:${r.type}`,
      )
      .sort();
    expect(got).toEqual(['admin:mention', 'member:comment', 'viewer:mention']);
    expect(rows[0]!.data).toMatchObject({ excerpt: 'Looks good @admin', commentId });
  });

  it('dependency changes notify watchers', async () => {
    const issue = await createIssue(t.ctx, f);
    await watch(t.ctx, f.orgId, issue.id, [f.member.id]);
    const eventId = await emitEvent(
      t.ctx,
      f.orgId,
      'issue.updated',
      { issue, previous: issue, changedFields: ['relations'] },
      userActor(f.owner.id),
      issue.id,
    );
    await runNotifications(t.ctx, eventId);
    const rows = await t.ctx.db
      .select()
      .from(schema.notifications)
      .where(eq(schema.notifications.eventId, eventId));
    expect(rows.map((r) => [r.userId, r.type])).toEqual([[f.member.id, 'dependency_change']]);
  });

  it('chat: thread replies and mentions only reach channel readers', async () => {
    // Private channel with owner + admin; the member is mentioned but cannot read it.
    const [channel] = await t.ctx.db
      .insert(schema.channels)
      .values({
        organizationId: f.orgId,
        type: 'private',
        name: `secret-${Date.now()}`,
        createdById: f.owner.id,
      })
      .returning();
    for (const userId of [f.owner.id, f.admin.id])
      await t.ctx.db
        .insert(schema.channelMembers)
        .values({ channelId: channel!.id, userId, organizationId: f.orgId });
    const rootId = crypto.randomUUID();
    const eventId = await emitEvent(
      t.ctx,
      f.orgId,
      'message.created',
      {
        message: {
          id: crypto.randomUUID(),
          channelId: channel!.id,
          authorId: f.owner.id,
          threadRootId: rootId,
          excerpt: 'ping',
          mentionedUserIds: [f.member.id],
        },
        channel: { id: channel!.id, type: 'private', name: channel!.name },
        threadRootAuthorId: f.admin.id,
        threadParticipantIds: [f.owner.id, f.member.id],
      },
      userActor(f.owner.id),
    );
    await runNotifications(t.ctx, eventId);
    const rows = await t.ctx.db
      .select()
      .from(schema.notifications)
      .where(eq(schema.notifications.eventId, eventId));
    expect(rows.map((r) => [r.userId, r.type])).toEqual([[f.admin.id, 'thread_reply']]);
    expect(rows[0]!.groupKey).toBe(`thread:${rootId}`);
  });

  it('project updates reach the lead and members; member.joined reaches the inviter', async () => {
    const [project] = await t.ctx.db
      .insert(schema.projects)
      .values({
        organizationId: f.orgId,
        name: 'Apollo',
        leadId: f.admin.id,
        createdById: f.owner.id,
      })
      .returning();
    const eventId = await emitEvent(
      t.ctx,
      f.orgId,
      'project.update_posted',
      {
        project: {
          id: project!.id,
          name: 'Apollo',
          leadId: f.admin.id,
          memberIds: [f.member.id, f.owner.id],
        },
        update: {
          id: crypto.randomUUID(),
          health: 'at_risk',
          excerpt: 'We are slipping',
          authorId: f.owner.id,
        },
      },
      userActor(f.owner.id),
    );
    await runNotifications(t.ctx, eventId);
    const rows = await t.ctx.db
      .select()
      .from(schema.notifications)
      .where(eq(schema.notifications.eventId, eventId));
    expect(rows.map((r) => r.userId).sort()).toEqual([f.admin.id, f.member.id].sort());
    expect(
      rows.every((r) => r.type === 'project_update' && r.groupKey === `project:${project!.id}`),
    ).toBe(true);

    const joined = await emitEvent(
      t.ctx,
      f.orgId,
      'member.joined',
      { userId: f.viewer.id, role: 'viewer', invitedById: f.admin.id },
      userActor(f.viewer.id),
      f.viewer.id,
    );
    await runNotifications(t.ctx, joined);
    const invite = await t.ctx.db
      .select()
      .from(schema.notifications)
      .where(eq(schema.notifications.eventId, joined));
    expect(invite).toHaveLength(1);
    expect(invite[0]).toMatchObject({
      userId: f.admin.id,
      type: 'invite',
      actorId: f.viewer.id,
      data: { title: 'Viewer User' },
    });
  });

  it('events of other organizations or purged events are ignored safely', async () => {
    expect(await runNotifications(t.ctx, crypto.randomUUID())).toEqual({
      skipped: 'event_not_found',
    });
    const g = await createOrgFixture(t, 'Other Org');
    // An event of org G naming a user of org F: F's member is not a member of G → skipped.
    const issue = await createIssue(t.ctx, g, { assigneeId: f.member.id });
    const eventId = await emitEvent(
      t.ctx,
      g.orgId,
      'issue.created',
      { issue },
      userActor(g.owner.id),
      issue.id,
    );
    await runNotifications(t.ctx, eventId);
    expect(
      await t.ctx.db
        .select()
        .from(schema.notifications)
        .where(eq(schema.notifications.eventId, eventId)),
    ).toEqual([]);
    const event = await loadOutboxEvent(t.ctx.db, eventId);
    expect(event?.organizationId).toBe(g.orgId);
  });

  it(`throttles instant emails at ${INSTANT_EMAIL_LIMIT} per 10 minutes and batches the rest`, async () => {
    const g = await createOrgFixture(t, 'Flood Org');
    const ids: string[] = [];
    for (let i = 0; i < INSTANT_EMAIL_LIMIT + 2; i++) {
      const { eventId } = await assignEvent2(g, g.member.id, g.owner.id);
      await runNotifications(t.ctx, eventId);
      ids.push(eventId);
    }
    const rows = await notificationsOf(t.ctx, g.member.id, g.orgId);
    expect(rows).toHaveLength(INSTANT_EMAIL_LIMIT + 2);
    expect(rows.filter((r) => r.emailedAt !== null)).toHaveLength(INSTANT_EMAIL_LIMIT);
    let mails = await emailsTo(t.ctx, g.member.email);
    expect(mails.filter((m) => m.template === 'mention')).toHaveLength(INSTANT_EMAIL_LIMIT);

    // Ten minutes later the digest job batches the throttled ones into a single email.
    await t.ctx.db
      .update(schema.notifications)
      .set({ createdAt: new Date(Date.now() - 11 * 60_000) })
      .where(
        and(eq(schema.notifications.userId, g.member.id), isNull(schema.notifications.emailedAt)),
      );
    await sendNotificationDigests(t.ctx);
    mails = await emailsTo(t.ctx, g.member.email);
    const digests = mails.filter((m) => m.template === 'digest');
    expect(digests).toHaveLength(1);
    expect(
      (await notificationsOf(t.ctx, g.member.id, g.orgId)).every((r) => r.emailedAt !== null),
    ).toBe(true);
    // Idempotent: a second run sends nothing more.
    await sendNotificationDigests(t.ctx);
    expect(
      (await emailsTo(t.ctx, g.member.email)).filter((m) => m.template === 'digest'),
    ).toHaveLength(1);
  });
});

async function assignEvent2(g: OrgFixture, assigneeId: string, actorId: string) {
  const issue = await createIssue(t.ctx, g, { assigneeId });
  const eventId = await emitEvent(
    t.ctx,
    g.orgId,
    'issue.created',
    { issue },
    userActor(actorId),
    issue.id,
  );
  return { issue, eventId };
}
