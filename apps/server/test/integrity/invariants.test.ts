import { and, eq, sql } from 'drizzle-orm';
import { schema } from '@nexus/db';
import { beforeAll, describe, expect, it } from 'vitest';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { findIntegrityViolations } from '../helpers/integrity';
import { seedEveryResource } from '../security/seed';

/**
 * The integrity audit itself (it must detect planted violations) and a mixed real workload that
 * must leave the data consistent: every resource kind created through the API, members removed
 * from the organization, a team moved issue, a label deleted, a project deleted.
 */
let t: TestApp;
let a: OrgFixture;
let b: OrgFixture;

beforeAll(async () => {
  t = await createTestApp();
  a = await createOrgFixture(t, 'Integrity A');
  b = await createOrgFixture(t, 'Integrity B');
}, 60_000);

describe('integrity audit', () => {
  it('detects a cross-tenant reference and a broken domain invariant', async () => {
    const api = apiClient(t.app).as(a.owner);
    const issue = (
      await api.post(`/api/v1/orgs/${a.orgId}/issues`, { teamId: a.teamId, title: 'Target' })
    ).json().data as { id: string };
    const foreignLabel = (
      await apiClient(t.app)
        .as(b.owner)
        .post(`/api/v1/orgs/${b.orgId}/labels`, { name: 'Foreign', color: '#123456' })
    ).json().data as { id: string };
    const [otherState] = await t.ctx.db
      .select({ id: schema.workflowStates.id })
      .from(schema.workflowStates)
      .where(eq(schema.workflowStates.organizationId, b.orgId))
      .limit(1);
    const [original] = await t.ctx.db
      .select({ stateId: schema.issues.stateId })
      .from(schema.issues)
      .where(eq(schema.issues.id, issue.id));

    // Plant violations directly (as a buggy code path would).
    await t.ctx.db
      .insert(schema.issueLabels)
      .values({ issueId: issue.id, labelId: foreignLabel.id, organizationId: a.orgId });
    await t.ctx.db.execute(
      sql`UPDATE issues SET state_id = ${otherState!.id} WHERE id = ${issue.id}`,
    );
    try {
      const found = await findIntegrityViolations(t.ctx.db, { orgIds: [a.orgId, b.orgId] });
      expect(found.join('\n')).toMatch(
        /cross-tenant reference issue_labels\.label_id -> labels\.id: 1/,
      );
      expect(found.join('\n')).toMatch(/issue state belongs to another team: 1/);
      // Issues → workflow_states is also a cross-tenant reference.
      expect(found.join('\n')).toMatch(
        /cross-tenant reference issues\.state_id -> workflow_states\.id: 1/,
      );
    } finally {
      await t.ctx.db
        .delete(schema.issueLabels)
        .where(
          and(
            eq(schema.issueLabels.issueId, issue.id),
            eq(schema.issueLabels.labelId, foreignLabel.id),
          ),
        );
      await t.ctx.db.execute(
        sql`UPDATE issues SET state_id = ${original!.stateId} WHERE id = ${issue.id}`,
      );
    }
    expect(await findIntegrityViolations(t.ctx.db, { orgIds: [a.orgId, b.orgId] })).toEqual([]);
  });

  it('a mixed workload through the API leaves the data consistent', async () => {
    const c = await createOrgFixture(t, 'Integrity C');
    const { ids } = await seedEveryResource(t, c);
    const owner = apiClient(t.app).as(c.owner);
    const base = `/api/v1/orgs/${c.orgId}`;

    const ok = (res: { statusCode: number; body: string }, step: string) =>
      expect(res.statusCode, `${step}: ${res.body}`).toBeLessThan(300);

    // A member joins a team, a space, a channel and a project, gets an issue, then leaves.
    const teamRes = await owner.post(`${base}/teams`, { name: 'Leavers', key: 'LVR' });
    ok(teamRes, 'create team');
    const team = teamRes.json().data as { id: string };
    ok(
      await owner.post(`${base}/teams/${team.id}/members`, { userId: c.member.id }),
      'team member',
    );
    ok(
      await owner.post(`${base}/spaces/${c.spaceId}/members`, {
        userId: c.member.id,
        role: 'member',
      }),
      'space member',
    );
    ok(
      await owner.post(`${base}/channels/${c.channelId}/members`, { userIds: [c.member.id] }),
      'channel member',
    );
    expect(ids.projectId && ids.issueId && ids.labelId).toBeTruthy();
    ok(
      await owner.post(`${base}/projects/${ids.projectId}/members`, { userId: c.member.id }),
      'project member',
    );
    ok(await owner.patch(`${base}/issues/${ids.issueId}`, { assigneeId: c.member.id }), 'assign');
    // …also leads a project and has a direct conversation (kept for the other participant).
    const ledRes = await owner.post(`${base}/projects`, {
      name: 'Led by the leaver',
      teamIds: [team.id],
      leadId: c.member.id,
    });
    ok(ledRes, 'project led by the member');
    const led = ledRes.json().data as { id: string };
    ok(await owner.post(`${base}/channels/direct`, { userIds: [c.member.id] }), 'direct message');
    ok(await owner.delete(`${base}/members/${c.member.id}`), 'remove member');
    const ledAfter = (await owner.get(`${base}/projects/${led.id}`)).json().data as {
      leadId: string | null;
    };
    expect(ledAfter.leadId).toBeNull();

    // Move an issue to another team, then delete a label and a project.
    ok(await owner.patch(`${base}/issues/${ids.issueId}`, { teamId: team.id }), 'move team');
    ok(await owner.delete(`${base}/labels/${ids.labelId}`), 'delete label');
    const project = (await owner.get(`${base}/projects/${ids.projectId}`)).json().data as {
      name: string;
    };
    ok(
      await owner.delete(`${base}/projects/${ids.projectId}`, { confirmName: project.name }),
      'delete project',
    );

    expect(await findIntegrityViolations(t.ctx.db, { orgIds: [c.orgId] })).toEqual([]);
  });
});
