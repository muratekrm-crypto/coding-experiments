import { randomBytes } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { utcDateToDateOnly } from '@nexus/shared';
import type { RichTextDoc } from '@nexus/shared/rich-text';
import type { CoreDeps } from '../src/deps.js';
import * as jobs from '../src/jobs/index.js';
import { jobId, QUEUE_NAMES } from '../src/queues.js';
import * as chat from '../src/services/chat.js';
import * as comments from '../src/services/comments.js';
import * as issues from '../src/services/issues/mutations.js';
import * as relations from '../src/services/issues/relations.js';
import * as teams from '../src/services/teams.js';
import { addMember, createOrg, setupCore, uniq, type TestOrg } from './support/harness.js';

const { deps, emails } = setupCore({ queuePrefix: uniq('jobs') });

function richText(text: string, ...mentionIds: string[]): RichTextDoc {
  return {
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        content: [
          { type: 'text', text },
          ...mentionIds.map((id) => ({ type: 'mention', attrs: { id } })),
        ],
      },
    ],
  } as RichTextDoc;
}

/** Runs notification fan-out for every event of the org, like the worker would. */
async function fanOut(orgId: string): Promise<void> {
  const events = await deps.db.domainEvent.findMany({
    where: { organizationId: orgId },
    orderBy: { id: 'asc' },
  });
  for (const e of events)
    await jobs.fanOutNotifications(deps, { ...e, payload: e.payload as Record<string, unknown> });
}

async function notificationsOf(orgId: string, userId: string) {
  return deps.db.notification.findMany({
    where: { organizationId: orgId, userId },
    orderBy: { createdAt: 'asc' },
  });
}

async function drainOutbox(): Promise<void> {
  while ((await jobs.relayOutboxBatch(deps, 500)) > 0);
}

async function stateIds(org: TestOrg, teamId = org.generalTeamId) {
  const team = await deps.db.team.findUniqueOrThrow({
    where: { id: teamId },
    select: { workflowId: true },
  });
  const states = await deps.db.workflowState.findMany({
    where: { workflowId: team.workflowId },
    orderBy: { position: 'asc' },
    select: { id: true, type: true },
  });
  return states;
}

describe('outbox relay', () => {
  beforeAll(drainOutbox);

  it('relays each event once, to every consumer, with deterministic job ids', async () => {
    const org = await createOrg(deps);
    const issue = await issues.createIssue(deps, org.ownerCtx, {
      teamId: org.generalTeamId,
      title: 'Relay me',
      priority: 0,
      labelIds: [],
    });
    const event = await deps.db.domainEvent.findFirstOrThrow({
      where: { organizationId: org.id, type: 'issue.created', entityId: issue.id },
    });
    expect(event.processedAt).toBeNull();
    await drainOutbox();

    const relayed = await deps.db.domainEvent.findUniqueOrThrow({ where: { id: event.id } });
    expect(relayed.processedAt).not.toBeNull();
    expect(relayed.attempts).toBe(1);
    const notify = await deps.queues
      .get(QUEUE_NAMES.notifications)
      .getJob(jobId('notify', event.id));
    expect(notify?.data).toEqual({ eventId: event.id });
    const automate = await deps.queues
      .get(QUEUE_NAMES.automations)
      .getJob(jobId('automate', event.id));
    expect(automate?.data).toEqual({ eventId: event.id });
    const hooks = await deps.queues.get(QUEUE_NAMES.webhooks).getJob(jobId('webhooks', event.id));
    expect(hooks?.data).toEqual({ kind: 'fan-out', eventId: event.id });
    const search = await deps.queues
      .get(QUEUE_NAMES.search)
      .getJob(jobId('search', 'ISSUE', issue.id, event.id));
    expect(search?.data).toEqual({ orgId: org.id, entityType: 'ISSUE', entityId: issue.id });

    // Already processed: another round does not touch it again.
    await drainOutbox();
    expect(
      (await deps.db.domainEvent.findUniqueOrThrow({ where: { id: event.id } })).attempts,
    ).toBe(1);
  });

  it('concurrent relays never claim the same event twice', async () => {
    const org = await createOrg(deps);
    for (let i = 0; i < 40; i++) {
      await issues.createIssue(deps, org.ownerCtx, {
        teamId: org.generalTeamId,
        title: `Concurrent ${i}`,
        priority: 0,
        labelIds: [],
      });
    }
    // Four relays with small batches race over the same backlog.
    const results = await Promise.all(
      Array.from({ length: 4 }, async () => {
        let total = 0;
        for (;;) {
          const n = await jobs.relayOutboxBatch(deps, 7);
          if (n === 0) return total;
          total += n;
        }
      }),
    );
    const events = await deps.db.domainEvent.findMany({ where: { organizationId: org.id } });
    expect(events.length).toBeGreaterThanOrEqual(40);
    expect(events.every((e) => e.processedAt !== null && e.attempts === 1)).toBe(true);
    // Work was actually shared (claims did not serialize on one relay).
    expect(results.filter((n) => n > 0).length).toBeGreaterThan(1);
    expect(await jobs.outboxLagSeconds(deps)).toBe(0);
  });

  it('maps events to the search documents they affect', () => {
    const base = { payload: {}, entityId: 'e1' };
    expect(jobs.searchTargets({ ...base, type: 'issue.updated', entityType: 'issue' })).toEqual([
      { entityType: 'ISSUE', entityId: 'e1' },
    ]);
    expect(jobs.searchTargets({ ...base, type: 'message.created', entityType: 'message' })).toEqual(
      [{ entityType: 'MESSAGE', entityId: 'e1' }],
    );
    expect(jobs.searchTargets({ ...base, type: 'comment.created', entityType: 'comment' })).toEqual(
      [],
    );
  });
});

describe('notification fan-out', () => {
  it('notifies the assignee and mentioned readers, never people who cannot read the issue', async () => {
    const org = await createOrg(deps);
    const team = await teams.createTeam(deps, org.ownerCtx, {
      name: 'Secret',
      key: `S${randomBytes(2).toString('hex').toUpperCase()}`,
      visibility: 'PRIVATE',
    });
    const assignee = await addMember(deps, org, 'MEMBER', [team.id]);
    const mentionedInsider = await addMember(deps, org, 'MEMBER', [team.id]);
    const outsider = await addMember(deps, org, 'MEMBER');
    await issues.createIssue(deps, org.ownerCtx, {
      teamId: team.id,
      title: 'Classified',
      priority: 0,
      labelIds: [],
      assigneeId: assignee.user.id,
      description: richText('cc ', mentionedInsider.user.id, outsider.user.id),
    });
    await fanOut(org.id);

    expect((await notificationsOf(org.id, assignee.user.id)).map((n) => n.type)).toEqual([
      'ISSUE_ASSIGNED',
    ]);
    expect((await notificationsOf(org.id, mentionedInsider.user.id)).map((n) => n.type)).toEqual([
      'MENTIONED',
    ]);
    // The outsider was mentioned but cannot see the private team's issue.
    expect(await notificationsOf(org.id, outsider.user.id)).toEqual([]);
    // Nobody is notified about their own action.
    expect(await notificationsOf(org.id, org.owner.id)).toEqual([]);
  });

  it('stops notifying watchers who lost access to the issue', async () => {
    const org = await createOrg(deps);
    const team = await teams.createTeam(deps, org.ownerCtx, {
      name: 'Inner',
      key: `I${randomBytes(2).toString('hex').toUpperCase()}`,
      visibility: 'PRIVATE',
    });
    const stays = await addMember(deps, org, 'MEMBER', [team.id]);
    const leaves = await addMember(deps, org, 'MEMBER', [team.id]);
    const issue = await issues.createIssue(deps, org.ownerCtx, {
      teamId: team.id,
      title: 'Watch me',
      priority: 0,
      labelIds: [],
    });
    await relations.setWatching(deps, stays.ctx, issue.id, true);
    await relations.setWatching(deps, leaves.ctx, issue.id, true);
    await teams.removeTeamMember(deps, org.ownerCtx, team.id, leaves.user.id);
    const done = (await stateIds(org, team.id)).find((s) => s.type === 'COMPLETED');
    await issues.updateIssue(deps, org.ownerCtx, issue.id, { stateId: done?.id });
    await fanOut(org.id);

    expect((await notificationsOf(org.id, stays.user.id)).map((n) => n.type)).toEqual([
      'ISSUE_STATUS_CHANGED',
    ]);
    expect(await notificationsOf(org.id, leaves.user.id)).toEqual([]);
  });

  it('comments notify watchers and mentioned people; re-processing creates no duplicates', async () => {
    const org = await createOrg(deps);
    const watcher = await addMember(deps, org, 'MEMBER', [org.generalTeamId]);
    const commenter = await addMember(deps, org, 'MEMBER', [org.generalTeamId]);
    const mentioned = await addMember(deps, org, 'MEMBER', [org.generalTeamId]);
    const issue = await issues.createIssue(deps, org.ownerCtx, {
      teamId: org.generalTeamId,
      title: 'Discuss',
      priority: 0,
      labelIds: [],
    });
    await relations.setWatching(deps, watcher.ctx, issue.id, true);
    await comments.createComment(
      deps,
      commenter.ctx,
      { issueId: issue.id },
      { body: richText('thoughts? ', mentioned.user.id) },
    );
    await fanOut(org.id);
    await fanOut(org.id); // a redelivered job must not duplicate anything

    expect((await notificationsOf(org.id, org.owner.id)).map((n) => n.type)).toEqual([
      'ISSUE_COMMENT',
    ]);
    expect((await notificationsOf(org.id, watcher.user.id)).map((n) => n.type)).toEqual([
      'ISSUE_COMMENT',
    ]);
    expect((await notificationsOf(org.id, mentioned.user.id)).map((n) => n.type)).toEqual([
      'MENTIONED',
    ]);
    expect(await notificationsOf(org.id, commenter.user.id)).toEqual([]);
  });

  it('direct messages notify the other participant unless muted; thread followers get replies', async () => {
    const org = await createOrg(deps);
    const a = { user: org.owner, ctx: org.ownerCtx };
    const b = await addMember(deps, org, 'MEMBER');
    const c = await addMember(deps, org, 'MEMBER');

    const dm = await chat.openDirectMessage(deps, a.ctx, { userIds: [b.user.id] });
    await chat.sendMessage(deps, a.ctx, dm.id, { body: 'ping', clientMessageId: uniq('m') });
    await fanOut(org.id);
    expect((await notificationsOf(org.id, b.user.id)).map((n) => n.type)).toEqual(['MENTIONED']);

    await chat.setChannelNotificationLevel(deps, b.ctx, dm.id, 'NONE');
    await chat.sendMessage(deps, a.ctx, dm.id, { body: 'ping again', clientMessageId: uniq('m') });
    await fanOut(org.id);
    expect(await notificationsOf(org.id, b.user.id)).toHaveLength(1);

    const channel = await chat.createChannel(deps, a.ctx, {
      name: uniq('t'),
      type: 'PUBLIC',
      memberIds: [b.user.id, c.user.id],
    });
    const root = await chat.sendMessage(deps, a.ctx, channel.id, {
      body: 'root',
      clientMessageId: uniq('m'),
    });
    await chat.sendMessage(deps, b.ctx, channel.id, {
      body: 'first reply',
      parentId: root.id,
      clientMessageId: uniq('m'),
    });
    await chat.sendMessage(deps, c.ctx, channel.id, {
      body: 'second reply',
      parentId: root.id,
      clientMessageId: uniq('m'),
    });
    await fanOut(org.id);
    const replies = (userId: string) =>
      notificationsOf(org.id, userId).then((rows) => rows.filter((n) => n.type === 'THREAD_REPLY'));
    // a (root author) hears about both replies, b only about c's reply.
    expect(await replies(a.user.id)).toHaveLength(2);
    expect(await replies(b.user.id)).toHaveLength(1);
    expect(await replies(c.user.id)).toHaveLength(0);
  });
});

describe('notification emails', () => {
  async function assignTwice(org: TestOrg, userId: string) {
    for (const title of ['First', 'Second']) {
      await issues.createIssue(deps, org.ownerCtx, {
        teamId: org.generalTeamId,
        title,
        priority: 0,
        labelIds: [],
        assigneeId: userId,
      });
    }
    await fanOut(org.id);
  }

  it('batches instant notifications into one email and never sends one twice', async () => {
    const org = await createOrg(deps);
    const member = await addMember(deps, org, 'MEMBER', [org.generalTeamId]);
    await assignTwice(org, member.user.id);

    const [first, second] = await Promise.all([
      jobs.sendInstantNotificationEmail(deps, member.user.id, org.id),
      jobs.sendInstantNotificationEmail(deps, member.user.id, org.id),
    ]);
    // Concurrent jobs split nothing and duplicate nothing: one email with both items.
    expect([first, second].sort()).toEqual([0, 2]);
    const sent = emails.sent.filter((e) => e.to === member.user.email);
    expect(sent).toHaveLength(1);
    expect(sent[0]?.text).toContain('First');
    expect(sent[0]?.text).toContain('Second');
    const rows = await notificationsOf(org.id, member.user.id);
    expect(rows.every((n) => n.emailStatus === 'SENT')).toBe(true);
    expect(await jobs.sendInstantNotificationEmail(deps, member.user.id, org.id)).toBe(0);
  });

  it('does not email notifications already read in the app', async () => {
    const org = await createOrg(deps);
    const member = await addMember(deps, org, 'MEMBER', [org.generalTeamId]);
    await assignTwice(org, member.user.id);
    await deps.db.notification.updateMany({
      where: { organizationId: org.id, userId: member.user.id },
      data: { readAt: new Date() },
    });
    expect(await jobs.sendInstantNotificationEmail(deps, member.user.id, org.id)).toBe(0);
    expect(emails.sent.filter((e) => e.to === member.user.email)).toHaveLength(0);
    const rows = await notificationsOf(org.id, member.user.id);
    expect(rows.every((n) => n.emailStatus === 'SKIPPED')).toBe(true);
  });

  it("sends the daily digest at the user's local hour, once", async () => {
    const org = await createOrg(deps);
    const member = await addMember(deps, org, 'MEMBER', [org.generalTeamId]);
    await deps.db.user.update({
      where: { id: member.user.id },
      data: { timezone: 'Europe/Istanbul' },
    });
    const issue = await issues.createIssue(deps, org.ownerCtx, {
      teamId: org.generalTeamId,
      title: 'Digest me',
      priority: 0,
      labelIds: [],
    });
    await relations.setWatching(deps, member.ctx, issue.id, true);
    await comments.createComment(
      deps,
      org.ownerCtx,
      { issueId: issue.id },
      { body: richText('fyi') },
    );
    await fanOut(org.id);
    expect((await notificationsOf(org.id, member.user.id)).map((n) => n.type)).toEqual([
      'ISSUE_COMMENT',
    ]);

    // 06:30Z tomorrow is 09:30 in Istanbul (UTC+3): the default digest hour (9).
    const at = new Date();
    at.setUTCDate(at.getUTCDate() + 1);
    at.setUTCHours(6, 30, 0, 0);
    const later: CoreDeps = { ...deps, now: () => at };
    const wrongHour: CoreDeps = { ...deps, now: () => new Date(at.getTime() + 3_600_000) };
    const isDue = async (d: CoreDeps) =>
      (await jobs.dueDigests(d)).some((x) => x.userId === member.user.id && x.orgId === org.id);

    expect(await isDue(wrongHour)).toBe(false);
    expect(await isDue(later)).toBe(true);
    expect(await jobs.sendDigest(later, member.user.id, org.id)).toBe(1);
    const sent = emails.sent.filter((e) => e.to === member.user.email);
    expect(sent.map((e) => e.template)).toEqual(['digest']);
    expect(await isDue(later)).toBe(false);
  });
});

describe('maintenance', () => {
  it('creates the next recurring instance exactly once, even when runs overlap', async () => {
    const org = await createOrg(deps);
    const today = utcDateToDateOnly(new Date());
    const source = await issues.createIssue(deps, org.ownerCtx, {
      teamId: org.generalTeamId,
      title: 'Weekly report',
      priority: 2,
      labelIds: [],
      recurrence: { frequency: 'DAILY', interval: 1, anchorDate: today },
    });
    // Simulate the worker having been down for five days.
    const missed = new Date(Date.parse(`${today}T00:00:00Z`) - 5 * 86_400_000);
    await deps.db.issue.update({ where: { id: source.id }, data: { nextRecurrenceAt: missed } });

    await Promise.all([jobs.createRecurringIssues(deps), jobs.createRecurringIssues(deps)]);
    await jobs.createRecurringIssues(deps);

    const instances = await deps.db.issue.findMany({
      where: { recurrenceSourceId: source.id },
      select: { title: true, priority: true, dueDate: true, recurrence: true },
    });
    // One catch-up instance (not five), due on the missed occurrence.
    expect(instances).toHaveLength(1);
    expect(instances[0]).toMatchObject({ title: 'Weekly report', priority: 2, recurrence: null });
    expect(instances[0]?.dueDate?.toISOString().slice(0, 10)).toBe(utcDateToDateOnly(missed));
    const next = await deps.db.issue.findUniqueOrThrow({
      where: { id: source.id },
      select: { nextRecurrenceAt: true },
    });
    expect(next.nextRecurrenceAt?.getTime()).toBeGreaterThan(Date.parse(`${today}T00:00:00Z`));
  });

  it('expires stale invitations and purges trash past retention', async () => {
    const org = await createOrg(deps);
    const invitation = await deps.db.invitation.create({
      data: {
        organizationId: org.id,
        email: `${uniq('inv')}@example.test`,
        role: 'MEMBER',
        tokenHash: randomBytes(32).toString('hex'),
        expiresAt: new Date(Date.now() - 60_000),
      },
    });
    await jobs.expireInvitations(deps);
    expect(
      (await deps.db.invitation.findUniqueOrThrow({ where: { id: invitation.id } })).status,
    ).toBe('EXPIRED');

    const [old, recent] = await Promise.all(
      ['old', 'recent'].map((title) =>
        issues.createIssue(deps, org.ownerCtx, {
          teamId: org.generalTeamId,
          title,
          priority: 0,
          labelIds: [],
        }),
      ),
    );
    await issues.deleteIssue(deps, org.ownerCtx, old!.id);
    await issues.deleteIssue(deps, org.ownerCtx, recent!.id);
    await deps.db.issue.update({
      where: { id: old!.id },
      data: { deletedAt: new Date(Date.now() - 31 * 86_400_000) },
    });
    await jobs.purgeTrash(deps);
    expect(await deps.db.issue.findUnique({ where: { id: old!.id } })).toBeNull();
    expect(await deps.db.issue.findUnique({ where: { id: recent!.id } })).not.toBeNull();
  });

  it('retention removes old processed events but never unprocessed ones', async () => {
    const org = await createOrg(deps);
    const [a, b] = await Promise.all(
      ['a', 'b'].map((title) =>
        issues.createIssue(deps, org.ownerCtx, {
          teamId: org.generalTeamId,
          title,
          priority: 0,
          labelIds: [],
        }),
      ),
    );
    const longAgo = new Date(Date.now() - 30 * 86_400_000);
    const processed = await deps.db.domainEvent.findFirstOrThrow({
      where: { organizationId: org.id, entityId: a!.id },
    });
    const pending = await deps.db.domainEvent.findFirstOrThrow({
      where: { organizationId: org.id, entityId: b!.id },
    });
    await deps.db.domainEvent.update({
      where: { id: processed.id },
      data: { processedAt: longAgo, createdAt: longAgo },
    });
    await deps.db.domainEvent.update({
      where: { id: pending.id },
      data: { processedAt: null, createdAt: longAgo },
    });
    await jobs.applyRetention(deps);
    expect(await deps.db.domainEvent.findUnique({ where: { id: processed.id } })).toBeNull();
    expect(await deps.db.domainEvent.findUnique({ where: { id: pending.id } })).not.toBeNull();
    // Leave nothing stale behind for the relay lag assertion in other tests.
    await drainOutbox();
  });

  it('every maintenance task runs cleanly', async () => {
    for (const task of Object.keys(
      jobs.MAINTENANCE_SCHEDULE,
    ) as (keyof typeof jobs.MAINTENANCE_SCHEDULE)[]) {
      await expect(jobs.runMaintenanceTask(deps, task)).resolves.toBeDefined();
    }
  });
});
