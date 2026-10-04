import { beforeAll, describe, expect, it } from 'vitest';
import { dashboardsContract } from '@nexus/shared/contracts';
import type { PublishInput, RealtimePublisher } from '../../src/realtime/publisher';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { seedLabel, seedProject, seedTeam } from '../search/seed';

class RecordingPublisher implements RealtimePublisher {
  readonly events: Array<{ rooms: readonly string[]; event: PublishInput }> = [];
  async publish(rooms: readonly string[], event: PublishInput): Promise<void> {
    this.events.push({ rooms, event });
  }
  async control(): Promise<void> {}
}

let t: TestApp;
let f: OrgFixture;
let g: OrgFixture;
let realtime: RecordingPublisher;
let privateTeam: string;
let privateProject: string;
let publicProject: string;
let otherOrgProject: string;
let otherOrgLabel: string;

beforeAll(async () => {
  realtime = new RecordingPublisher();
  t = await createTestApp({ overrides: { realtime } });
  [f, g] = await Promise.all([createOrgFixture(t, 'Dash'), createOrgFixture(t, 'Dash Other')]);
  privateTeam = (
    await seedTeam(t, f.orgId, {
      name: 'Hidden',
      key: 'HID',
      visibility: 'private',
      members: [{ userId: f.owner.id }],
    })
  ).id;
  privateProject = await seedProject(t, {
    orgId: f.orgId,
    name: 'Hidden P',
    teamIds: [privateTeam],
  });
  publicProject = await seedProject(t, { orgId: f.orgId, name: 'Open P', teamIds: [f.teamId] });
  otherOrgProject = await seedProject(t, { orgId: g.orgId, name: 'Elsewhere' });
  otherOrgLabel = await seedLabel(t, { orgId: g.orgId, name: 'bug' });
});

const api = () => apiClient(t.app);
const base = () => `/api/v1/orgs/${f.orgId}/dashboards`;
const layout = { x: 0, y: 0, w: 6, h: 4 };

function parse(body: unknown) {
  return dashboardsContract.dashboardSchema.parse((body as { data: unknown }).data);
}

async function create(
  user: { accessToken: string },
  body: Record<string, unknown> = {},
): Promise<dashboardsContract.Dashboard> {
  const res = await api()
    .as(user)
    .post(base(), { name: 'My board', ...body });
  expect(res.statusCode, res.body).toBe(201);
  return parse(res.json());
}

describe('dashboards CRUD', () => {
  it('creates a dashboard with every widget type, assigning ids and defaults', async () => {
    const dash = await create(f.member, {
      description: 'Weekly review',
      widgets: [
        {
          type: 'issue_count',
          layout,
          config: { groupBy: 'priority', filters: { teamId: f.teamId } },
        },
        { id: 'tp', type: 'throughput', title: 'Velocity', layout: { x: 6, y: 0, w: 6, h: 4 } },
        { type: 'project_progress', layout, config: { projectIds: [publicProject] } },
        { type: 'my_issues', layout },
        { type: 'recent_activity', layout, config: { limit: 5 } },
      ],
    });
    expect(dash.isOwner).toBe(true);
    expect(dash.shared).toBe(false);
    expect(dash.owner?.id).toBe(f.member.id);
    expect(dash.widgets).toHaveLength(5);
    expect(new Set(dash.widgets.map((w) => w.id)).size).toBe(5);
    const tp = dash.widgets.find((w) => w.id === 'tp')!;
    expect(tp).toMatchObject({ type: 'throughput', title: 'Velocity', config: { weeks: 12 } });
    const count = dash.widgets.find((w) => w.type === 'issue_count')!;
    expect(count.config).toMatchObject({ groupBy: 'priority', display: 'number' });
    const mine = dash.widgets.find((w) => w.type === 'my_issues')!;
    expect(mine.config).toEqual({ stateTypes: ['backlog', 'unstarted', 'started'], limit: 10 });
    const reread = await api().as(f.member).get(`${base()}/${dash.id}`);
    expect(parse(reread.json()).widgets).toEqual(dash.widgets);
  });

  it.each([
    ['unknown widget type', { widgets: [{ type: 'pie_chart', layout, config: {} }] }],
    [
      'widget outside the grid',
      { widgets: [{ type: 'my_issues', layout: { x: 8, y: 0, w: 6, h: 2 } }] },
    ],
    [
      'unknown config key',
      { widgets: [{ type: 'throughput', layout, config: { weeks: 4, x: 1 } }] },
    ],
    ['too many weeks', { widgets: [{ type: 'throughput', layout, config: { weeks: 53 } }] }],
    [
      'empty project list',
      { widgets: [{ type: 'project_progress', layout, config: { projectIds: [] } }] },
    ],
    ['bad groupBy', { widgets: [{ type: 'issue_count', layout, config: { groupBy: 'mood' } }] }],
    [
      'duplicate widget ids',
      {
        widgets: [
          { id: 'a', type: 'my_issues', layout },
          { id: 'a', type: 'my_issues', layout },
        ],
      },
    ],
    [
      'too many widgets',
      { widgets: Array.from({ length: 31 }, () => ({ type: 'my_issues', layout })) },
    ],
    ['blank name', { name: '   ' }],
    ['mass assignment', { ownerId: '00000000-0000-4000-8000-000000000000' }],
  ])('rejects %s with 400', async (_label, body) => {
    const res = await api()
      .as(f.member)
      .post(base(), { name: 'x', ...body });
    expect(res.statusCode, res.body).toBe(400);
  });

  it('rejects widget references the caller cannot read or that belong to another org (404)', async () => {
    const cases = [
      { type: 'throughput', layout, config: { teamId: privateTeam } },
      { type: 'project_progress', layout, config: { projectIds: [privateProject] } },
      { type: 'project_progress', layout, config: { projectIds: [otherOrgProject] } },
      { type: 'issue_count', layout, config: { filters: { labelIds: [otherOrgLabel] } } },
      { type: 'issue_count', layout, config: { filters: { assigneeId: f.outsider.id } } },
    ];
    for (const widget of cases) {
      const res = await api()
        .as(f.member)
        .post(base(), { name: 'refs', widgets: [widget] });
      expect(res.statusCode, JSON.stringify(widget)).toBe(404);
    }
    // The owner can read the private team, so the same widget is fine for them.
    await create(f.owner, { widgets: [cases[0]] });
  });

  it('guests cannot create dashboards; viewers can', async () => {
    expect((await api().as(f.guest).post(base(), { name: 'g' })).statusCode).toBe(403);
    await create(f.viewer, { name: 'Viewer board' });
  });

  it('private dashboards are invisible to everyone else, including admins', async () => {
    const dash = await create(f.member, { name: 'Private one' });
    for (const user of [f.admin, f.owner, f.viewer, f.guest]) {
      expect((await api().as(user).get(`${base()}/${dash.id}`)).statusCode).toBe(404);
      expect((await api().as(user).patch(`${base()}/${dash.id}`, { name: 'x' })).statusCode).toBe(
        404,
      );
      expect((await api().as(user).delete(`${base()}/${dash.id}`)).statusCode).toBe(404);
    }
  });

  it('shared dashboards: readable by non-guests, editable by the owner and admins only', async () => {
    const dash = await create(f.member, { name: 'Team board', shared: true });
    const asViewer = await api().as(f.viewer).get(`${base()}/${dash.id}`);
    expect(asViewer.statusCode).toBe(200);
    expect(parse(asViewer.json()).isOwner).toBe(false);
    expect((await api().as(f.guest).get(`${base()}/${dash.id}`)).statusCode).toBe(404);
    expect((await api().as(f.viewer).patch(`${base()}/${dash.id}`, { name: 'x' })).statusCode).toBe(
      403,
    );
    expect((await api().as(f.viewer).delete(`${base()}/${dash.id}`)).statusCode).toBe(403);

    const renamed = await api().as(f.admin).patch(`${base()}/${dash.id}`, { name: 'Moderated' });
    expect(renamed.statusCode).toBe(200);
    expect(parse(renamed.json()).name).toBe('Moderated');
    expect((await api().as(f.admin).delete(`${base()}/${dash.id}`)).statusCode).toBe(204);
    expect((await api().as(f.member).get(`${base()}/${dash.id}`)).statusCode).toBe(404);
  });

  it('lists mine and shared dashboards with keyset pagination', async () => {
    const h = await createOrgFixture(t, 'Dash List');
    const url = `/api/v1/orgs/${h.orgId}/dashboards`;
    for (const name of ['Charlie', 'alpha', 'Bravo'])
      expect((await api().as(h.member).post(url, { name })).statusCode).toBe(201);
    expect(
      (await api().as(h.admin).post(url, { name: 'Shared ops', shared: true })).statusCode,
    ).toBe(201);
    expect((await api().as(h.admin).post(url, { name: 'Admin private' })).statusCode).toBe(201);

    const names: string[] = [];
    let cursor: string | null = null;
    do {
      const res = await api()
        .as(h.member)
        .get(`${url}?limit=2${cursor ? `&cursor=${cursor}` : ''}`);
      const page = dashboardsContract.dashboardPage.parse(res.json());
      names.push(...page.data.map((d) => d.name));
      cursor = page.pageInfo.nextCursor;
    } while (cursor);
    expect(names).toEqual(['alpha', 'Bravo', 'Charlie', 'Shared ops']);

    const mine = await api().as(h.member).get(`${url}?scope=mine`);
    expect(mine.json().data.map((d: { name: string }) => d.name)).toEqual([
      'alpha',
      'Bravo',
      'Charlie',
    ]);
    const shared = await api().as(h.member).get(`${url}?scope=shared`);
    expect(shared.json().data.map((d: { name: string }) => d.name)).toEqual(['Shared ops']);
    const guest = await api().as(h.guest).get(url);
    expect(guest.json().data).toEqual([]);
    expect((await api().as(h.outsider).get(url)).statusCode).toBe(404);
  });

  it('cross-tenant dashboard ids are 404 even for the owner of the other org', async () => {
    const other = await create(f.owner, { name: 'f board', shared: true });
    const res = await api().as(g.owner).get(`/api/v1/orgs/${g.orgId}/dashboards/${other.id}`);
    expect(res.statusCode).toBe(404);
    const patch = await api()
      .as(g.owner)
      .patch(`/api/v1/orgs/${g.orgId}/dashboards/${other.id}`, { name: 'hijack' });
    expect(patch.statusCode).toBe(404);
  });

  it('updates keep widget ids and validate the body', async () => {
    const dash = await create(f.member, {
      widgets: [
        { id: 'keep', type: 'my_issues', layout },
        { type: 'throughput', layout },
      ],
    });
    const moved = dash.widgets.map((w) => ({ ...w, layout: { ...w.layout, y: w.layout.y + 2 } }));
    const res = await api().as(f.member).patch(`${base()}/${dash.id}`, { widgets: moved });
    expect(res.statusCode, res.body).toBe(200);
    const updated = parse(res.json());
    expect(updated.widgets.map((w) => w.id)).toEqual(dash.widgets.map((w) => w.id));
    expect(updated.widgets.every((w) => w.layout.y === 2)).toBe(true);
    expect((await api().as(f.member).patch(`${base()}/${dash.id}`, {})).statusCode).toBe(400);
    expect(
      (await api().as(f.member).patch(`${base()}/${dash.id}`, { name: 'x', bogus: true }))
        .statusCode,
    ).toBe(400);
  });

  it('optimistic concurrency: stale expectedUpdatedAt → 409, concurrent saves → one winner', async () => {
    const dash = await create(f.member, { name: 'Contended' });
    const first = await api()
      .as(f.member)
      .patch(`${base()}/${dash.id}`, { name: 'v2', expectedUpdatedAt: dash.updatedAt });
    expect(first.statusCode).toBe(200);
    const stale = await api()
      .as(f.member)
      .patch(`${base()}/${dash.id}`, { name: 'v3', expectedUpdatedAt: dash.updatedAt });
    expect(stale.statusCode).toBe(409);
    expect(stale.json().error.code).toBe('version_conflict');
    expect(stale.json().error.details.current.name).toBe('v2');

    const fresh = parse(first.json());
    const racers = await Promise.all(
      ['a', 'b', 'c'].map((name) =>
        api()
          .as(f.member)
          .patch(`${base()}/${dash.id}`, { name, expectedUpdatedAt: fresh.updatedAt }),
      ),
    );
    expect(racers.map((r) => r.statusCode).sort()).toEqual([200, 409, 409]);
  });

  it('publishes changes to the owner’s user room only', async () => {
    realtime.events.length = 0;
    const dash = await create(f.member, { name: 'Realtime', shared: true });
    await api().as(f.admin).patch(`${base()}/${dash.id}`, { name: 'Realtime 2' });
    expect(realtime.events.map((e) => [e.rooms, e.event.type])).toEqual([
      [[`user:${f.member.id}`], 'dashboard.created'],
      [[`user:${f.member.id}`], 'dashboard.updated'],
    ]);
  });
});
