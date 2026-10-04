import { and, eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { schema } from '@nexus/db';
import { runRecurringIssues } from '../../src/modules/issues/maintenance';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import {
  createIssue,
  createLabel,
  createTeam,
  issuesUrl,
  outboxEvents,
  type TeamFixture,
} from './helpers';

let t: TestApp;
let f: OrgFixture;
let team: TeamFixture;
const api = () => apiClient(t.app);

beforeAll(async () => {
  t = await createTestApp();
  f = await createOrgFixture(t, 'Recurring');
  team = await createTeam(t, f.orgId, { members: [{ id: f.member.id }] });
});

const today = () => new Date().toISOString().slice(0, 10);

/** Make a recurring issue due: put its next occurrence in the past. */
async function makeDue(issueId: string, date: string) {
  const [row] = await t.ctx.db.select().from(schema.issues).where(eq(schema.issues.id, issueId));
  await t.ctx.db
    .update(schema.issues)
    .set({ nextRecurrenceDate: date, recurrence: { rule: row!.recurrence!.rule, nextDate: date } })
    .where(eq(schema.issues.id, issueId));
}

async function instancesOf(title: string) {
  return t.ctx.db
    .select()
    .from(schema.issues)
    .where(
      and(
        eq(schema.issues.organizationId, f.orgId),
        eq(schema.issues.title, title),
        eq(schema.issues.teamId, team.id),
      ),
    );
}

describe('runRecurringIssues', () => {
  it('creates exactly one instance per due occurrence (idempotent across runs)', async () => {
    const label = await createLabel(t, f.orgId);
    const source = await createIssue(t, f.orgId, f.member, {
      teamId: team.id,
      title: 'Weekly sync notes',
      description: {
        type: 'doc',
        content: [{ type: 'paragraph', content: [{ type: 'text', text: 'agenda' }] }],
      },
      labelIds: [label],
      assigneeId: f.member.id,
      estimate: 2,
      priority: 3,
      stateId: team.states.inProgress,
      recurrence: { frequency: 'daily', interval: 1, startDate: '2026-01-01' },
    });
    await makeDue(source.id, '2026-01-15');
    const [before] = await t.ctx.db
      .select()
      .from(schema.issues)
      .where(eq(schema.issues.id, source.id));

    const first = await runRecurringIssues(t.ctx);
    expect(first.affected).toBeGreaterThanOrEqual(1);
    const second = await runRecurringIssues(t.ctx);
    expect(second.affected).toBe(0);

    const all = await instancesOf('Weekly sync notes');
    expect(all).toHaveLength(2);
    const instance = all.find((i) => i.id !== source.id)!;
    expect(instance).toMatchObject({
      dueDate: '2026-01-15',
      assigneeId: f.member.id,
      creatorId: f.member.id,
      estimate: 2,
      priority: 3,
      stateId: team.states.backlog,
      recurrence: null,
      nextRecurrenceDate: null,
      descriptionText: 'agenda',
    });
    const dto = (
      await api()
        .as(f.member)
        .get(`${issuesUrl(f.orgId)}/${instance.id}`)
    ).json().data;
    expect(dto.labels.map((l: { id: string }) => l.id)).toEqual([label]);
    expect(dto.number).toBeGreaterThan(source.number);

    const [after] = await t.ctx.db
      .select()
      .from(schema.issues)
      .where(eq(schema.issues.id, source.id));
    expect(after!.nextRecurrenceDate! > today()).toBe(true);
    expect(after!.recurrence?.nextDate).toBe(after!.nextRecurrenceDate);
    // Scheduling does not count as an edit of the recurring issue.
    expect(after!.version).toBe(before!.version);
    expect(after!.updatedAt.toISOString()).toBe(before!.updatedAt.toISOString());

    const events = await outboxEvents(t, instance.id);
    expect(events.map((e) => e.type)).toEqual(['issue.created']);
    expect(events[0]!.actor).toEqual({ type: 'system', id: null });
  });

  it('concurrent runs never duplicate an occurrence', async () => {
    const source = await createIssue(t, f.orgId, f.member, {
      teamId: team.id,
      title: 'Concurrent recurrence',
      recurrence: { frequency: 'weekly', interval: 1, startDate: '2026-01-05' },
    });
    await makeDue(source.id, '2026-02-02');
    await Promise.all([
      runRecurringIssues(t.ctx),
      runRecurringIssues(t.ctx),
      runRecurringIssues(t.ctx),
    ]);
    expect(await instancesOf('Concurrent recurrence')).toHaveLength(2);
  });

  it('skips archived recurring issues and stops when the rule ends', async () => {
    const archived = await createIssue(t, f.orgId, f.member, {
      teamId: team.id,
      title: 'Archived recurrence',
      recurrence: { frequency: 'daily', interval: 1, startDate: '2026-01-01' },
    });
    await makeDue(archived.id, '2026-01-02');
    await api()
      .as(f.member)
      .post(`${issuesUrl(f.orgId)}/${archived.id}/archive`);

    const ending = await createIssue(t, f.orgId, f.member, {
      teamId: team.id,
      title: 'Ending recurrence',
      recurrence: {
        frequency: 'daily',
        interval: 1,
        startDate: '2026-01-01',
        endDate: '2026-01-03',
      },
    });
    await makeDue(ending.id, '2026-01-03');
    await runRecurringIssues(t.ctx);
    expect(await instancesOf('Archived recurrence')).toHaveLength(1);
    expect(await instancesOf('Ending recurrence')).toHaveLength(2);
    const [row] = await t.ctx.db
      .select()
      .from(schema.issues)
      .where(eq(schema.issues.id, ending.id));
    expect(row!.nextRecurrenceDate).toBeNull();
    expect(row!.recurrence).toMatchObject({ nextDate: null, rule: { endDate: '2026-01-03' } });
  });

  it('drops an assignee who lost access and clearing the rule stops the schedule', async () => {
    const privateTeam = await createTeam(t, f.orgId, {
      visibility: 'private',
      members: [{ id: f.member.id }, { id: f.guest.id }],
    });
    const source = await createIssue(t, f.orgId, f.member, {
      teamId: privateTeam.id,
      title: 'Lost access',
      assigneeId: f.guest.id,
      recurrence: { frequency: 'daily', interval: 1, startDate: '2026-01-01' },
    });
    await t.ctx.db
      .delete(schema.teamMembers)
      .where(
        and(
          eq(schema.teamMembers.teamId, privateTeam.id),
          eq(schema.teamMembers.userId, f.guest.id),
        ),
      );
    await makeDue(source.id, '2026-03-01');
    await runRecurringIssues(t.ctx);
    const rows = await t.ctx.db
      .select()
      .from(schema.issues)
      .where(and(eq(schema.issues.teamId, privateTeam.id), eq(schema.issues.title, 'Lost access')));
    expect(rows).toHaveLength(2);
    expect(rows.find((r) => r.id !== source.id)!.assigneeId).toBeNull();

    const cleared = await api()
      .as(f.member)
      .patch(`${issuesUrl(f.orgId)}/${source.id}`, { recurrence: null });
    expect(cleared.json().data).toMatchObject({ recurrence: null, isRecurring: false });
    const [row] = await t.ctx.db
      .select()
      .from(schema.issues)
      .where(eq(schema.issues.id, source.id));
    expect(row!.nextRecurrenceDate).toBeNull();
  });
});
