import { and, desc, eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { databasesContract as c } from '@nexus/shared/contracts';
import { schema } from '@nexus/db';
import { RecordingRealtimePublisher } from '../../src/realtime/publisher';
import {
  apiClient,
  createTestApp,
  registerUser,
  type TestApp,
  type TestUser,
} from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { createPrivateSpace, makeDatabase, type DbHandle } from './helpers';

let t: TestApp;
let f: OrgFixture;
let g: OrgFixture;
const realtime = new RecordingRealtimePublisher();
const api = (u: TestUser) => apiClient(t.app).as(u);

beforeAll(async () => {
  t = await createTestApp({ overrides: { realtime } });
  [f, g] = await Promise.all([createOrgFixture(t), createOrgFixture(t, 'Other Org')]);
});

/** A second regular member who belongs to no space. */
async function extraMember(fixture: OrgFixture): Promise<TestUser> {
  const u = await registerUser(t.app);
  await t.ctx.db
    .insert(schema.memberships)
    .values({ organizationId: fixture.orgId, userId: u.id, role: 'member' });
  return u;
}

describe('create', () => {
  it('creates the hosting document, a title property and a default table view in one go', async () => {
    const res = await api(f.member).post(`/api/v1/orgs/${f.orgId}/databases`, {
      spaceId: f.spaceId,
      title: '  Roadmap  ',
      icon: '🗺️',
      properties: [
        { name: 'Stage', type: 'select', config: { options: [{ name: 'Now' }, { name: 'Next' }] } },
        { name: 'Budget', type: 'number', config: { numberFormat: 'currency', currency: 'EUR' } },
      ],
    });
    expect(res.statusCode, res.body).toBe(201);
    const db = c.databaseSchema.parse(res.json().data);
    expect(db.title).toBe('Roadmap');
    expect(db.canEdit).toBe(true);
    expect(db.properties.map((p) => [p.name, p.type, p.isTitle])).toEqual([
      ['Name', 'text', true],
      ['Stage', 'select', false],
      ['Budget', 'number', false],
    ]);
    expect(db.properties[1]!.config.options!.map((o) => [o.name, o.color])).toEqual([
      ['Now', 'gray'],
      ['Next', 'brown'],
    ]);
    expect(db.properties[2]!.config).toEqual({ numberFormat: 'currency', currency: 'EUR' });
    expect(db.views).toHaveLength(1);
    expect(db.views[0]!.type).toBe('table');

    const [doc] = await t.ctx.db
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, db.documentId));
    expect(doc!.kind).toBe('database');
    expect(doc!.spaceId).toBe(f.spaceId);
    expect(doc!.createdById).toBe(f.member.id);

    const [event] = await t.ctx.db
      .select()
      .from(schema.outboxEvents)
      .where(
        and(
          eq(schema.outboxEvents.aggregateId, db.documentId),
          eq(schema.outboxEvents.type, 'document.created'),
        ),
      );
    expect(event!.payload).toMatchObject({ document: { id: db.documentId, title: 'Roadmap' } });
    const [activity] = await t.ctx.db
      .select()
      .from(schema.activities)
      .where(eq(schema.activities.entityId, db.documentId));
    expect(activity!.action).toBe('database.created');
    expect(
      realtime.published.some(
        (p) => p.rooms.includes(`space:${f.spaceId}`) && p.event.type === 'document.created',
      ),
    ).toBe(true);
  });

  it('nests under a parent page of the same space only', async () => {
    const parent = await makeDatabase(t, f, { properties: [] });
    const child = await api(f.member).post(`/api/v1/orgs/${f.orgId}/databases`, {
      spaceId: f.spaceId,
      parentId: parent.documentId,
      title: 'Child',
    });
    expect(child.statusCode).toBe(201);
    expect(child.json().data.parentId).toBe(parent.documentId);
    const otherSpace = await createPrivateSpace(t, f, [{ userId: f.member.id }]);
    const wrong = await api(f.member).post(`/api/v1/orgs/${f.orgId}/databases`, {
      spaceId: otherSpace,
      parentId: parent.documentId,
      title: 'Misplaced',
    });
    expect(wrong.statusCode).toBe(400);
    const foreignParent = await makeDatabase(t, g, { properties: [] });
    expect(
      (
        await api(f.member).post(`/api/v1/orgs/${f.orgId}/databases`, {
          spaceId: f.spaceId,
          parentId: foreignParent.documentId,
          title: 'Cross tenant',
        })
      ).statusCode,
    ).toBe(404);
  });

  it('validates the payload', async () => {
    const url = `/api/v1/orgs/${f.orgId}/databases`;
    const cases: Array<Record<string, unknown>> = [
      { spaceId: f.spaceId },
      { spaceId: f.spaceId, title: '' },
      { spaceId: 'nope', title: 'x' },
      { spaceId: f.spaceId, title: 'x', extra: true },
      { spaceId: f.spaceId, title: 'x', properties: [{ name: 'A', type: 'formula' }] },
      { spaceId: f.spaceId, title: 'x', properties: [{ name: 'name', type: 'text' }] },
      {
        spaceId: f.spaceId,
        title: 'x',
        properties: [
          { name: 'A', type: 'text' },
          { name: 'a', type: 'number' },
        ],
      },
      {
        spaceId: f.spaceId,
        title: 'x',
        properties: [{ name: 'A', type: 'text', config: { options: [{ name: 'o' }] } }],
      },
      {
        spaceId: f.spaceId,
        title: 'x',
        properties: [
          { name: 'A', type: 'select', config: { options: [{ name: 'o' }, { name: 'O ' }] } },
        ],
      },
      {
        spaceId: f.spaceId,
        title: 'x',
        properties: [{ name: 'A', type: 'number', config: { currency: 'USD' } }],
      },
    ];
    for (const body of cases) {
      const res = await api(f.member).post(url, body);
      expect(res.statusCode, JSON.stringify(body)).toBe(400);
    }
  });

  it('enforces the role boundaries of the space', async () => {
    const url = `/api/v1/orgs/${f.orgId}/databases`;
    const body = { spaceId: f.spaceId, title: 'Roles' };
    for (const role of ['owner', 'admin', 'member'] as const)
      expect((await api(f.byRole[role]).post(url, body)).statusCode, role).toBe(201);
    expect((await api(f.viewer).post(url, body)).statusCode).toBe(403);
    // Guests only see spaces they belong to.
    expect((await api(f.guest).post(url, body)).statusCode).toBe(404);
    expect((await api(f.outsider).post(url, body)).statusCode).toBe(404);
    // A space of another tenant is indistinguishable from a missing one.
    expect((await api(f.owner).post(url, { ...body, spaceId: g.spaceId })).statusCode).toBe(404);
  });
});

describe('read & authorization via the hosting document', () => {
  let pub: DbHandle;
  let priv: DbHandle;
  let loner: TestUser;

  beforeAll(async () => {
    pub = await makeDatabase(t, f);
    const spaceId = await createPrivateSpace(t, f, [
      { userId: f.member.id },
      { userId: f.guest.id },
      { userId: f.viewer.id },
    ]);
    priv = await makeDatabase(t, f, { user: f.member, spaceId });
    loner = await extraMember(f);
  });

  it('gets a database by id and by its document', async () => {
    const byId = await api(f.viewer).get(pub.base);
    expect(byId.statusCode).toBe(200);
    expect(c.databaseSchema.parse(byId.json().data).canEdit).toBe(false);
    const byDoc = await api(f.member).get(
      `/api/v1/orgs/${f.orgId}/documents/${pub.documentId}/database`,
    );
    expect(byDoc.statusCode).toBe(200);
    expect(byDoc.json().data.id).toBe(pub.id);
    expect(byDoc.json().data.canEdit).toBe(true);
    // A plain page is not a database.
    const [page] = await t.ctx.db
      .insert(schema.documents)
      .values({ organizationId: f.orgId, spaceId: f.spaceId, title: 'Page', kind: 'page' })
      .returning();
    expect(
      (await api(f.member).get(`/api/v1/orgs/${f.orgId}/documents/${page!.id}/database`))
        .statusCode,
    ).toBe(404);
  });

  it('public space: viewers read but cannot write; guests and outsiders get 404', async () => {
    const rowsUrl = `${pub.base}/rows`;
    expect((await api(f.viewer).get(rowsUrl)).statusCode).toBe(200);
    expect((await api(f.viewer).post(rowsUrl, { title: 'x' })).statusCode).toBe(403);
    expect(
      (await api(f.viewer).post(`${pub.base}/properties`, { name: 'P', type: 'text' })).statusCode,
    ).toBe(403);
    expect((await api(f.viewer).post(`${pub.base}/views`, { name: 'V' })).statusCode).toBe(403);
    expect((await api(f.viewer).patch(pub.base, { title: 'Renamed' })).statusCode).toBe(403);
    for (const u of [f.guest, f.outsider]) {
      expect((await api(u).get(pub.base)).statusCode).toBe(404);
      expect((await api(u).get(rowsUrl)).statusCode).toBe(404);
      expect((await api(u).post(rowsUrl, { title: 'x' })).statusCode).toBe(404);
    }
    expect((await api(f.member).post(rowsUrl, { title: 'x' })).statusCode).toBe(201);
  });

  it('private space: non-members get 404, space guests may edit, admins see everything', async () => {
    const rowsUrl = `${priv.base}/rows`;
    expect((await api(loner).get(priv.base)).statusCode).toBe(404);
    expect(
      (await api(loner).get(`${priv.base}/board?groupByPropertyId=${priv.props.Status!.id}`))
        .statusCode,
    ).toBe(404);
    expect((await api(loner).post(rowsUrl, { title: 'x' })).statusCode).toBe(404);
    expect(
      (await api(loner).get(`/api/v1/orgs/${f.orgId}/documents/${priv.documentId}/database`))
        .statusCode,
    ).toBe(404);
    expect((await api(f.guest).post(rowsUrl, { title: 'from guest' })).statusCode).toBe(201);
    expect((await api(f.viewer).get(rowsUrl)).statusCode).toBe(200);
    expect((await api(f.viewer).post(rowsUrl, { title: 'x' })).statusCode).toBe(403);
    expect((await api(f.admin).get(rowsUrl)).statusCode).toBe(200);
  });

  it('cross-tenant ids are 404 in both directions', async () => {
    const other = await makeDatabase(t, g);
    expect(
      (await api(f.owner).get(`/api/v1/orgs/${f.orgId}/databases/${other.id}`)).statusCode,
    ).toBe(404);
    expect((await api(g.owner).get(`/api/v1/orgs/${g.orgId}/databases/${pub.id}`)).statusCode).toBe(
      404,
    );
    expect(
      (await api(g.owner).post(`/api/v1/orgs/${g.orgId}/databases/${pub.id}/rows`, { title: 'x' }))
        .statusCode,
    ).toBe(404);
    expect((await api(f.owner).get(other.base)).statusCode).toBe(404);
    expect(
      (await api(g.owner).get(`/api/v1/orgs/${g.orgId}/documents/${pub.documentId}/database`))
        .statusCode,
    ).toBe(404);
  });
});

describe('update & archived host', () => {
  it('renames the hosting document and emits document.updated', async () => {
    const db = await makeDatabase(t, f, { properties: [] });
    const res = await api(f.member).patch(db.base, { title: 'Renamed', icon: '📊' });
    expect(res.statusCode, res.body).toBe(200);
    expect(res.json().data.title).toBe('Renamed');
    const [doc] = await t.ctx.db
      .select({ title: schema.documents.title })
      .from(schema.documents)
      .where(eq(schema.documents.id, db.documentId));
    expect(doc!.title).toBe('Renamed');
    const [event] = await t.ctx.db
      .select()
      .from(schema.outboxEvents)
      .where(
        and(
          eq(schema.outboxEvents.aggregateId, db.documentId),
          eq(schema.outboxEvents.type, 'document.updated'),
        ),
      )
      .orderBy(desc(schema.outboxEvents.createdAt));
    expect(event!.payload).toMatchObject({ changedFields: ['title', 'icon'] });
    expect((await api(f.member).patch(db.base, {})).statusCode).toBe(400);
  });

  it('an archived hosting document is read-only', async () => {
    const db = await makeDatabase(t, f);
    await t.ctx.db
      .update(schema.documents)
      .set({ archivedAt: new Date() })
      .where(eq(schema.documents.id, db.documentId));
    expect((await api(f.member).get(db.base)).json().data.canEdit).toBe(false);
    expect((await api(f.member).get(`${db.base}/rows`)).statusCode).toBe(200);
    expect((await api(f.member).post(`${db.base}/rows`, { title: 'x' })).statusCode).toBe(422);
    expect(
      (await api(f.owner).post(`${db.base}/properties`, { name: 'Q', type: 'text' })).statusCode,
    ).toBe(422);
  });
});
