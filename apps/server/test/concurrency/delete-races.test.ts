import { and, eq } from 'drizzle-orm';
import { schema } from '@nexus/db';
import { beforeAll, describe, expect, it } from 'vitest';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { findIntegrityViolations } from '../helpers/integrity';
import { waitForLockWait } from '../projects/helpers';
import { rich } from '../security/seed';

/**
 * Bug hunt round 3: a resource is deleted (or archived) while another request attaches something
 * to it. Whatever the interleaving, the API must answer 2xx/4xx (never a raw foreign-key error as
 * a 500), and the data must stay consistent. Each scenario runs several rounds with fresh
 * resources so different interleavings occur.
 */

const ROUNDS = Number(process.env.RACE_ROUNDS ?? 6);
let t: TestApp;
let f: OrgFixture;
const api = () => apiClient(t.app).as(f.owner);
const base = () => `/api/v1/orgs/${f.orgId}`;

beforeAll(async () => {
  t = await createTestApp();
  f = await createOrgFixture(t, 'Delete Races Org');
}, 60_000);

type Res = { statusCode: number; body: string };
/** Outcome counts per scenario (RACE_DEBUG=1 prints them: evidence both orders occur). */
const outcomes = new Map<string, Map<string, number>>();
function expectNo5xx(results: Res[], label: string) {
  for (const r of results) expect(r.statusCode, `${label}: ${r.body}`).toBeLessThan(500);
  const key = results.map((r) => r.statusCode).join('/');
  const m = outcomes.get(label) ?? new Map<string, number>();
  m.set(key, (m.get(key) ?? 0) + 1);
  outcomes.set(label, m);
}
async function createIssue(extra: Record<string, unknown> = {}) {
  const res = await api().post(`${base()}/issues`, {
    teamId: f.teamId,
    title: 'Race target',
    ...extra,
  });
  expect(res.statusCode, res.body).toBe(201);
  return res.json().data as { id: string; version: number };
}

describe('delete vs attach races', () => {
  it('label deleted while an issue update adds it', async () => {
    for (let round = 0; round < ROUNDS; round++) {
      const issue = await createIssue();
      const label = (
        await api().post(`${base()}/labels`, {
          name: `race-${round}-${Date.now()}`,
          color: '#123456',
        })
      ).json().data as { id: string };
      const results = await Promise.all([
        api().patch(`${base()}/issues/${issue.id}`, { labelIds: [label.id] }),
        api().delete(`${base()}/labels/${label.id}`),
      ]);
      expectNo5xx(results, 'label race');
      const rows = await t.ctx.db
        .select()
        .from(schema.issueLabels)
        .where(
          and(eq(schema.issueLabels.issueId, issue.id), eq(schema.issueLabels.labelId, label.id)),
        );
      expect(rows).toEqual([]); // the label is gone, so is any link to it
    }
  });

  it('workflow state deleted (with replacement) while an issue moves into it', async () => {
    const states = (await api().get(`${base()}/teams/${f.teamId}/states`)).json().data as Array<{
      id: string;
      type: string;
      name: string;
    }>;
    const replacement = states.find((s) => s.type === 'started')!;
    for (let round = 0; round < ROUNDS; round++) {
      const created = await api().post(`${base()}/teams/${f.teamId}/states`, {
        name: `Race ${round} ${Date.now() % 100000}`,
        type: 'started',
        color: '#334455',
      });
      expect(created.statusCode, created.body).toBe(201);
      const state = created.json().data as { id: string };
      const issue = await createIssue();
      const results = await Promise.all([
        api().patch(`${base()}/issues/${issue.id}`, { stateId: state.id }),
        api().delete(
          `${base()}/teams/${f.teamId}/states/${state.id}?replacementStateId=${replacement.id}`,
        ),
      ]);
      expectNo5xx(results, 'state race');
      const [row] = await t.ctx.db
        .select({ stateId: schema.issues.stateId })
        .from(schema.issues)
        .where(eq(schema.issues.id, issue.id));
      const [stillThere] = await t.ctx.db
        .select({ id: schema.workflowStates.id })
        .from(schema.workflowStates)
        .where(eq(schema.workflowStates.id, row!.stateId));
      expect(stillThere).toBeTruthy(); // never left in a deleted state
    }
  });

  it('project deleted while an issue is added to it', async () => {
    for (let round = 0; round < ROUNDS; round++) {
      const name = `Race project ${round} ${Date.now()}`;
      const project = (await api().post(`${base()}/projects`, { name, teamIds: [f.teamId] })).json()
        .data as { id: string };
      const issue = await createIssue();
      const results = await Promise.all([
        api().patch(`${base()}/issues/${issue.id}`, { projectId: project.id }),
        api().delete(`${base()}/projects/${project.id}`, { confirmName: name }),
      ]);
      expectNo5xx(results, 'project race');
    }
  });

  it('milestone deleted while an issue is scheduled into it', async () => {
    const name = `Milestone race ${Date.now()}`;
    const project = (await api().post(`${base()}/projects`, { name, teamIds: [f.teamId] })).json()
      .data as { id: string };
    for (let round = 0; round < ROUNDS; round++) {
      const milestone = (
        await api().post(`${base()}/projects/${project.id}/milestones`, { name: `M${round}` })
      ).json().data as { id: string };
      const issue = await createIssue({ projectId: project.id });
      const results = await Promise.all([
        api().patch(`${base()}/issues/${issue.id}`, { milestoneId: milestone.id }),
        api().delete(`${base()}/projects/${project.id}/milestones/${milestone.id}`),
      ]);
      expectNo5xx(results, 'milestone race');
    }
  });

  it('custom field deleted while an issue sets a value for it', async () => {
    for (let round = 0; round < ROUNDS; round++) {
      const field = (
        await api().post(`${base()}/custom-fields`, {
          name: `cf-${round}-${Date.now()}`,
          type: 'text',
        })
      ).json().data as { id: string };
      const issue = await createIssue();
      const results = await Promise.all([
        api().patch(`${base()}/issues/${issue.id}`, { customFields: { [field.id]: 'value' } }),
        api().delete(`${base()}/custom-fields/${field.id}`),
      ]);
      expectNo5xx(results, 'custom field race');
    }
  });

  it('team archived while issues are created in it; parent archived while a sub-issue is attached', async () => {
    for (let round = 0; round < ROUNDS; round++) {
      const team = (
        await api().post(`${base()}/teams`, {
          name: `Race team ${round}`,
          key: `RT${round}${Date.now() % 10}`,
        })
      ).json().data as { id: string };
      const results = await Promise.all([
        api().post(`${base()}/issues`, { teamId: team.id, title: 'late' }),
        api().post(`${base()}/teams/${team.id}/archive`, {}),
        api().post(`${base()}/issues`, { teamId: team.id, title: 'late 2' }),
      ]);
      expectNo5xx(results, 'team archive race');

      const parent = await createIssue();
      const child = await createIssue();
      const pr = await Promise.all([
        api().patch(`${base()}/issues/${child.id}`, { parentId: parent.id }),
        api().post(`${base()}/issues/${parent.id}/archive`, {}),
      ]);
      expectNo5xx(pr, 'parent archive race');
    }
  });

  it('page deleted while it is commented on; channel archived while a message is posted', async () => {
    for (let round = 0; round < ROUNDS; round++) {
      const page = (
        await api().post(`${base()}/spaces/${f.spaceId}/documents`, { title: `Race page ${round}` })
      ).json().data as { id: string };
      const results = await Promise.all([
        api().post(`${base()}/documents/${page.id}/comments`, { body: rich('late comment') }),
        api().delete(`${base()}/documents/${page.id}`),
      ]);
      expectNo5xx(results, 'page race');

      const channel = (
        await api().post(`${base()}/channels`, { name: `race-${round}-${Date.now() % 100000}` })
      ).json().data as { id: string };
      const cr = await Promise.all([
        api().post(`${base()}/channels/${channel.id}/messages`, { body: 'late message' }),
        api().post(`${base()}/channels/${channel.id}/archive`, {}),
      ]);
      expectNo5xx(cr, 'channel race');
    }
  });

  it('leaves the organization consistent', async () => {
    if (process.env.RACE_DEBUG)
      for (const [label, m] of outcomes) console.info(label, JSON.stringify(Object.fromEntries(m)));
    expect(await findIntegrityViolations(t.ctx.db, { orgIds: [f.orgId] })).toEqual([]);
  });
});

describe('regressions found by the race hunt', () => {
  it('an issue cannot be created in a team archived while the request was in flight', async () => {
    const team = (
      await api().post(`${base()}/teams`, { name: 'Archived mid-flight', key: 'AMF' })
    ).json().data as { id: string };
    // Archive inside a transaction that holds the team row lock and has not committed yet: the
    // create passes its early (uncommitted-blind) checks, then waits on the numbering UPDATE.
    const client = await t.ctx.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('UPDATE teams SET archived_at = now() WHERE id = $1', [team.id]);
      const pending = api().post(`${base()}/issues`, { teamId: team.id, title: 'too late' });
      await waitForLockWait(t);
      await client.query('COMMIT');
      const res = await pending;
      expect(res.statusCode, res.body).toBe(422);
      expect(res.json().error.details).toEqual({ reason: 'archived' });
    } finally {
      client.release();
    }
    const [{ n }] = (
      await t.ctx.pool.query<{ n: string }>('SELECT count(*) AS n FROM issues WHERE team_id = $1', [
        team.id,
      ])
    ).rows as [{ n: string }];
    expect(Number(n)).toBe(0);
  });

  it('an archived issue cannot become a parent (create or update)', async () => {
    const parent = await createIssue();
    expect((await api().post(`${base()}/issues/${parent.id}/archive`, {})).statusCode).toBe(200);
    const created = await api().post(`${base()}/issues`, {
      teamId: f.teamId,
      title: 'child',
      parentId: parent.id,
    });
    expect(created.statusCode).toBe(422);
    expect(created.json().error.details).toEqual({ reason: 'archived' });
    const child = await createIssue();
    const updated = await api().patch(`${base()}/issues/${child.id}`, { parentId: parent.id });
    expect(updated.statusCode).toBe(422);
    // Restored, it is a valid parent again.
    expect((await api().post(`${base()}/issues/${parent.id}/restore`, {})).statusCode).toBe(200);
    expect(
      (await api().patch(`${base()}/issues/${child.id}`, { parentId: parent.id })).statusCode,
    ).toBe(200);
  });
});
