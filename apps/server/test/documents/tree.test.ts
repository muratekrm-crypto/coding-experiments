import { and, eq, inArray } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { schema, uuidv7 } from '@nexus/db';
import { RecordingRealtimePublisher } from '../../src/realtime/publisher';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { createPage, createSpace, orgPath, paragraphs } from './helpers';

let t: TestApp;
let f: OrgFixture;
let other: OrgFixture;
const realtime = new RecordingRealtimePublisher();

beforeAll(async () => {
  t = await createTestApp({ overrides: { realtime } });
  [f, other] = await Promise.all([createOrgFixture(t, 'Tree'), createOrgFixture(t, 'Other')]);
});

const api = () => apiClient(t.app);
const member = () => api().as(f.member);
let seq = 0;
const freshSpace = async () => (await createSpace(member(), f, { name: `Tree space ${++seq}` })).id;

async function children(spaceId: string, parentId?: string, user = f.member) {
  const q = parentId ? `?parentId=${parentId}` : '';
  const res = await api()
    .as(user)
    .get(`${orgPath(f)}/spaces/${spaceId}/documents${q}`);
  expect(res.statusCode).toBe(200);
  return res.json().data as Array<{
    id: string;
    title: string;
    hasChildren: boolean;
    parentId: string | null;
  }>;
}

const titles = async (spaceId: string, parentId?: string) =>
  (await children(spaceId, parentId)).map((d) => d.title);

describe('page tree', () => {
  it('creates pages in order with hasChildren and placement by afterId', async () => {
    const space = await freshSpace();
    const a = await createPage(member(), f, space, { title: 'A' });
    const b = await createPage(member(), f, space, { title: 'B' });
    await createPage(member(), f, space, { title: 'A1', parentId: a.id });
    await createPage(member(), f, space, { title: 'First', afterId: null });
    await createPage(member(), f, space, { title: 'Between', afterId: a.id });
    expect(await titles(space)).toEqual(['First', 'A', 'Between', 'B']);
    const roots = await children(space);
    expect(roots.find((d) => d.id === a.id)!.hasChildren).toBe(true);
    expect(roots.find((d) => d.id === b.id)!.hasChildren).toBe(false);
    expect(await titles(space, a.id)).toEqual(['A1']);
    expect(
      realtime.published.some(
        (p) => p.rooms.includes(`space:${space}`) && p.event.type === 'document.tree_changed',
      ),
    ).toBe(true);
  });

  it('paginates children with stable keyset cursors', async () => {
    const space = await freshSpace();
    for (let i = 0; i < 5; i++) await createPage(member(), f, space, { title: `P${i}` });
    const p1 = await member().get(`${orgPath(f)}/spaces/${space}/documents?limit=2`);
    const cursor = encodeURIComponent(p1.json().pageInfo.nextCursor);
    const p2 = await member().get(
      `${orgPath(f)}/spaces/${space}/documents?limit=10&cursor=${cursor}`,
    );
    expect([...p1.json().data, ...p2.json().data].map((d: { title: string }) => d.title)).toEqual([
      'P0',
      'P1',
      'P2',
      'P3',
      'P4',
    ]);
    expect(p2.json().pageInfo.hasMore).toBe(false);
  });

  it('returns detail with content, breadcrumbs and permission hints', async () => {
    const space = await freshSpace();
    const a = await createPage(member(), f, space, { title: 'Root', icon: '📄' });
    const b = await createPage(member(), f, space, { title: 'Mid', parentId: a.id });
    const c = await createPage(member(), f, space, {
      title: 'Leaf',
      parentId: b.id,
      cover: { type: 'color', value: '#112233' },
      content: paragraphs('hello world'),
    });
    const res = await api()
      .as(f.viewer)
      .get(`${orgPath(f)}/documents/${c.id}`);
    expect(res.statusCode).toBe(200);
    const data = res.json().data;
    expect(data.breadcrumbs).toEqual([
      { id: a.id, title: 'Root', icon: '📄' },
      { id: b.id, title: 'Mid', icon: null },
    ]);
    expect(data.content).toEqual(paragraphs('hello world'));
    expect(data.cover).toEqual({ type: 'color', value: '#112233' });
    expect(data.permissions).toEqual({ canEdit: false, canDelete: false });
    const asMember = await member().get(`${orgPath(f)}/documents/${c.id}`);
    expect(asMember.json().data.permissions).toEqual({ canEdit: true, canDelete: true });
  });

  it('validates input', async () => {
    const space = await freshSpace();
    const url = `${orgPath(f)}/spaces/${space}/documents`;
    const bad = [
      { title: 'x'.repeat(256) },
      { cover: { type: 'color', value: 'red' } },
      { cover: { type: 'image', value: 'javascript:alert(1)' } },
      { cover: { type: 'gradient', value: 'linear-gradient(red, blue)' } },
      { content: { type: 'doc', content: [{ type: 'listItem', content: [] }] } },
      { content: { type: 'script' } },
      { spaceId: other.spaceId },
    ];
    for (const body of bad) {
      expect((await member().post(url, body)).statusCode, JSON.stringify(body)).toBe(400);
    }
    expect(
      (await member().post(url, { parentId: '0190f0a0-0000-7000-8000-000000000000' })).statusCode,
    ).toBe(404);
    expect((await member().post(url, { afterId: f.spaceId })).statusCode).toBe(422);
  });

  it('enforces role boundaries for reading and creating pages', async () => {
    const space = await freshSpace();
    const page = await createPage(member(), f, space, { title: 'Shared' });
    const url = `${orgPath(f)}/spaces/${space}/documents`;
    expect((await api().as(f.viewer).post(url, { title: 'v' })).statusCode).toBe(403);
    expect((await api().as(f.guest).post(url, { title: 'g' })).statusCode).toBe(404);
    expect((await api().as(f.outsider).post(url, { title: 'o' })).statusCode).toBe(404);
    expect(
      (
        await api()
          .as(f.viewer)
          .get(`${orgPath(f)}/documents/${page.id}`)
      ).statusCode,
    ).toBe(200);
    expect(
      (
        await api()
          .as(f.guest)
          .get(`${orgPath(f)}/documents/${page.id}`)
      ).statusCode,
    ).toBe(404);
    expect(
      (
        await api()
          .as(f.viewer)
          .patch(`${orgPath(f)}/documents/${page.id}`, { title: 'no' })
      ).statusCode,
    ).toBe(403);
  });

  it('treats ids from other organizations as not found', async () => {
    const foreign = await createPage(api().as(other.member), other, other.spaceId, { title: 'X' });
    const local = await createPage(member(), f, f.spaceId, { title: 'Local' });
    expect((await member().get(`${orgPath(f)}/documents/${foreign.id}`)).statusCode).toBe(404);
    expect(
      (
        await api()
          .as(f.owner)
          .get(`${orgPath(f)}/documents/${foreign.id}`)
      ).statusCode,
    ).toBe(404);
    expect(
      (await member().post(`${orgPath(f)}/spaces/${f.spaceId}/documents`, { parentId: foreign.id }))
        .statusCode,
    ).toBe(404);
    expect(
      (await member().post(`${orgPath(f)}/documents/${local.id}/move`, { parentId: foreign.id }))
        .statusCode,
    ).toBe(404);
    expect(
      (await member().post(`${orgPath(f)}/documents/${local.id}/move`, { spaceId: other.spaceId }))
        .statusCode,
    ).toBe(404);
    expect((await member().put(`${orgPath(f)}/document-favorites/${foreign.id}`)).statusCode).toBe(
      404,
    );
  });
});

describe('metadata', () => {
  it('updates title/icon/cover, emits events and records a rename', async () => {
    const page = await createPage(member(), f, f.spaceId, { title: 'Old' });
    const res = await member().patch(`${orgPath(f)}/documents/${page.id}`, {
      title: 'New',
      icon: '🚀',
      cover: { type: 'gradient', value: 'sunset' },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().data).toMatchObject({
      title: 'New',
      icon: '🚀',
      cover: { type: 'gradient' },
    });
    const events = await t.ctx.db
      .select()
      .from(schema.outboxEvents)
      .where(
        and(
          eq(schema.outboxEvents.aggregateId, page.id),
          eq(schema.outboxEvents.type, 'document.updated'),
        ),
      );
    expect(events).toHaveLength(1);
    expect((events[0]!.payload as { changedFields: string[] }).changedFields.sort()).toEqual(
      ['cover', 'icon', 'title'].sort(),
    );
    const activity = await t.ctx.db
      .select()
      .from(schema.activities)
      .where(and(eq(schema.activities.entityId, page.id), eq(schema.activities.action, 'renamed')));
    expect(activity).toHaveLength(1);
    expect(
      realtime.published.some(
        (p) => p.rooms.includes(`doc:${page.id}`) && p.event.type === 'document.updated',
      ),
    ).toBe(true);
  });
});

describe('move', () => {
  it('reorders, reparents and rejects cycles', async () => {
    const space = await freshSpace();
    const a = await createPage(member(), f, space, { title: 'A' });
    const b = await createPage(member(), f, space, { title: 'B' });
    const a1 = await createPage(member(), f, space, { title: 'A1', parentId: a.id });
    const a1x = await createPage(member(), f, space, { title: 'A1x', parentId: a1.id });
    const move = (id: string, body: Record<string, unknown>) =>
      member().post(`${orgPath(f)}/documents/${id}/move`, body);

    expect((await move(b.id, { afterId: null })).statusCode).toBe(200);
    expect(await titles(space)).toEqual(['B', 'A']);

    expect((await move(a.id, { parentId: a.id })).statusCode).toBe(422);
    const cycle = await move(a.id, { parentId: a1x.id });
    expect(cycle.statusCode).toBe(422);
    expect(cycle.json().error.details).toMatchObject({ reason: 'cycle' });

    const moved = await move(a1.id, { parentId: b.id });
    expect(moved.statusCode).toBe(200);
    expect(moved.json().data.parentId).toBe(b.id);
    expect(await titles(space, b.id)).toEqual(['A1']);
    expect(await titles(space, a1.id)).toEqual(['A1x']);
    expect((await move(a1.id, { parentId: null, afterId: b.id })).statusCode).toBe(200);
    expect(await titles(space)).toEqual(['B', 'A1', 'A']);
    expect((await move(a.id, { afterId: a1x.id })).statusCode).toBe(422);

    const activity = await t.ctx.db
      .select()
      .from(schema.activities)
      .where(and(eq(schema.activities.entityId, a1.id), eq(schema.activities.action, 'moved')));
    expect(activity.length).toBeGreaterThanOrEqual(2);
  });

  it('never creates a cycle under concurrent opposite moves', async () => {
    const space = await freshSpace();
    const x = await createPage(member(), f, space, { title: 'X' });
    const y = await createPage(member(), f, space, { title: 'Y' });
    const [r1, r2] = await Promise.all([
      member().post(`${orgPath(f)}/documents/${x.id}/move`, { parentId: y.id }),
      member().post(`${orgPath(f)}/documents/${y.id}/move`, { parentId: x.id }),
    ]);
    expect([r1.statusCode, r2.statusCode].sort()).toEqual([200, 422]);
    const rows = await t.ctx.db
      .select({ id: schema.documents.id, parentId: schema.documents.parentId })
      .from(schema.documents)
      .where(inArray(schema.documents.id, [x.id, y.id]));
    expect(rows.filter((r) => r.parentId === null)).toHaveLength(1);
  });

  it('keeps distinct sibling positions under concurrent creates', async () => {
    const space = await freshSpace();
    const pages = await Promise.all(
      Array.from({ length: 8 }, (_, i) => createPage(member(), f, space, { title: `C${i}` })),
    );
    expect(new Set(pages.map((p) => p.position)).size).toBe(8);
  });

  it('moves a subtree across spaces only when the target space allows creating', async () => {
    const source = await freshSpace();
    const root = await createPage(member(), f, source, { title: 'Root' });
    const child = await createPage(member(), f, source, { title: 'Child', parentId: root.id });
    const privateSpace = await createSpace(api().as(f.admin), f, {
      name: `Admins only ${++seq}`,
      visibility: 'private',
    });
    expect(
      (await member().post(`${orgPath(f)}/documents/${root.id}/move`, { spaceId: privateSpace.id }))
        .statusCode,
    ).toBe(404);
    const target = await freshSpace();
    const res = await member().post(`${orgPath(f)}/documents/${root.id}/move`, { spaceId: target });
    expect(res.statusCode).toBe(200);
    expect(res.json().data).toMatchObject({ spaceId: target, parentId: null });
    const [childRow] = await t.ctx.db
      .select({ spaceId: schema.documents.spaceId, parentId: schema.documents.parentId })
      .from(schema.documents)
      .where(eq(schema.documents.id, child.id));
    expect(childRow).toEqual({ spaceId: target, parentId: root.id });
    expect(await titles(source)).toEqual([]);
  });
});

describe('duplicate', () => {
  it('duplicates a page alone or with its live descendants', async () => {
    const space = await freshSpace();
    const root = await createPage(member(), f, space, {
      title: 'Spec',
      content: paragraphs('body text'),
    });
    const kid = await createPage(member(), f, space, { title: 'Kid', parentId: root.id });
    await createPage(member(), f, space, { title: 'Grandkid', parentId: kid.id });
    const trashed = await createPage(member(), f, space, { title: 'Trashed', parentId: root.id });
    await member().post(`${orgPath(f)}/documents/${trashed.id}/archive`);
    await createPage(member(), f, space, { title: 'After' });

    const single = await member().post(`${orgPath(f)}/documents/${root.id}/duplicate`, {});
    expect(single.statusCode).toBe(201);
    expect(single.json().data).toMatchObject({ title: 'Spec (copy)', hasChildren: false });
    expect(await titles(space)).toEqual(['Spec', 'Spec (copy)', 'After']);
    const copyDetail = await member().get(`${orgPath(f)}/documents/${single.json().data.id}`);
    expect(copyDetail.json().data.content).toEqual(paragraphs('body text'));

    const deep = await member().post(`${orgPath(f)}/documents/${root.id}/duplicate`, {
      includeDescendants: true,
      title: 'Deep copy',
    });
    expect(deep.statusCode).toBe(201);
    const deepId = deep.json().data.id;
    expect(await titles(space, deepId)).toEqual(['Kid']);
    const kidCopy = (await children(space, deepId))[0]!;
    expect(kidCopy.id).not.toBe(kid.id);
    expect(await titles(space, kidCopy.id)).toEqual(['Grandkid']);
    expect(
      (
        await api()
          .as(f.viewer)
          .post(`${orgPath(f)}/documents/${root.id}/duplicate`, {})
      ).statusCode,
    ).toBe(403);
  });

  it('refuses subtrees larger than 200 pages', async () => {
    const space = await freshSpace();
    const root = await createPage(member(), f, space, { title: 'Big' });
    await t.ctx.db.insert(schema.documents).values(
      Array.from({ length: 200 }, (_, i) => ({
        id: uuidv7(),
        organizationId: f.orgId,
        spaceId: space,
        parentId: root.id,
        title: `n${i}`,
        position: i,
      })),
    );
    const res = await member().post(`${orgPath(f)}/documents/${root.id}/duplicate`, {
      includeDescendants: true,
    });
    expect(res.statusCode).toBe(422);
    expect(
      (await member().post(`${orgPath(f)}/documents/${root.id}/duplicate`, {})).statusCode,
    ).toBe(201);
  });
});

describe('archive, restore and delete', () => {
  it('archives a subtree and restores only what was archived with it', async () => {
    const space = await freshSpace();
    const a = await createPage(member(), f, space, { title: 'A' });
    const a1 = await createPage(member(), f, space, { title: 'A1', parentId: a.id });
    const a1x = await createPage(member(), f, space, { title: 'A1x', parentId: a1.id });
    const a2 = await createPage(member(), f, space, { title: 'A2', parentId: a.id });
    // A2 is trashed on its own first.
    expect((await member().post(`${orgPath(f)}/documents/${a2.id}/archive`)).statusCode).toBe(200);
    const archived = await member().post(`${orgPath(f)}/documents/${a.id}/archive`);
    expect(archived.statusCode).toBe(200);
    expect(archived.json().data.archivedAt).not.toBeNull();
    expect((await member().post(`${orgPath(f)}/documents/${a.id}/archive`)).statusCode).toBe(422);
    expect(await titles(space)).toEqual([]);

    const trash = await member().get(`${orgPath(f)}/spaces/${space}/trash`);
    expect(trash.json().data.map((d: { title: string }) => d.title)).toEqual(['A']);
    expect(
      (await member().patch(`${orgPath(f)}/documents/${a1x.id}`, { title: 'edit' })).statusCode,
    ).toBe(422);

    expect((await member().post(`${orgPath(f)}/documents/${a.id}/restore`)).statusCode).toBe(200);
    expect(await titles(space)).toEqual(['A']);
    expect(await titles(space, a.id)).toEqual(['A1']);
    expect(await titles(space, a1.id)).toEqual(['A1x']);
    const [a2Row] = await t.ctx.db
      .select({ archivedAt: schema.documents.archivedAt })
      .from(schema.documents)
      .where(eq(schema.documents.id, a2.id));
    expect(a2Row!.archivedAt).not.toBeNull();
    expect((await member().post(`${orgPath(f)}/documents/${a.id}/restore`)).statusCode).toBe(422);

    const actions = (
      await t.ctx.db
        .select({ action: schema.activities.action })
        .from(schema.activities)
        .where(eq(schema.activities.entityId, a.id))
    ).map((r) => r.action);
    expect(actions).toEqual(expect.arrayContaining(['created', 'archived', 'restored']));
  });

  it('restores a page to the root when its parent is still archived', async () => {
    const space = await freshSpace();
    const parent = await createPage(member(), f, space, { title: 'Parent' });
    const child = await createPage(member(), f, space, { title: 'Child', parentId: parent.id });
    await member().post(`${orgPath(f)}/documents/${parent.id}/archive`);
    const res = await member().post(`${orgPath(f)}/documents/${child.id}/restore`);
    expect(res.statusCode).toBe(200);
    expect(res.json().data.parentId).toBeNull();
    expect(await titles(space)).toEqual(['Child']);
  });

  it('hard-deletes a subtree per the delete policy and audits it', async () => {
    const space = await freshSpace();
    const page = await createPage(member(), f, space, { title: 'Doomed' });
    const kid = await createPage(member(), f, space, { title: 'Kid', parentId: page.id });
    await api()
      .as(f.admin)
      .post(`${orgPath(f)}/spaces/${space}/join`);
    const byAdminPage = await createPage(api().as(f.admin), f, space, { title: 'Admin page' });
    // A plain member (not space admin) may not delete someone else's page.
    await member()
      .patch(`${orgPath(f)}/spaces/${space}/members/${f.member.id}`, { role: 'member' })
      .catch(() => undefined);
    const otherMember = f.viewer;
    expect(
      (
        await api()
          .as(otherMember)
          .delete(`${orgPath(f)}/documents/${page.id}`)
      ).statusCode,
    ).toBe(403);
    expect((await member().delete(`${orgPath(f)}/documents/${page.id}`)).statusCode).toBe(204);
    expect((await member().get(`${orgPath(f)}/documents/${kid.id}`)).statusCode).toBe(404);
    expect((await member().delete(`${orgPath(f)}/documents/${page.id}`)).statusCode).toBe(404);
    expect(
      (
        await api()
          .as(f.owner)
          .delete(`${orgPath(f)}/documents/${byAdminPage.id}`)
      ).statusCode,
    ).toBe(204);
    const audit = await t.ctx.db
      .select()
      .from(schema.auditLogs)
      .where(
        and(
          eq(schema.auditLogs.targetId, page.id),
          eq(schema.auditLogs.action, 'document.deleted'),
        ),
      );
    expect(audit).toHaveLength(1);
    const deletedEvents = await t.ctx.db
      .select()
      .from(schema.outboxEvents)
      .where(
        and(
          inArray(schema.outboxEvents.aggregateId, [page.id, kid.id]),
          eq(schema.outboxEvents.type, 'document.deleted'),
        ),
      );
    expect(deletedEvents).toHaveLength(2);
  });

  it('only the creator, space admins and org admins delete a page', async () => {
    const space = (await createSpace(api().as(f.admin), f, { name: `Owned ${++seq}` })).id;
    await member().post(`${orgPath(f)}/spaces/${space}/join`);
    const adminPage = await createPage(api().as(f.admin), f, space, { title: 'By admin' });
    const memberPage = await createPage(member(), f, space, { title: 'By member' });
    expect((await member().delete(`${orgPath(f)}/documents/${adminPage.id}`)).statusCode).toBe(403);
    expect((await member().delete(`${orgPath(f)}/documents/${memberPage.id}`)).statusCode).toBe(
      204,
    );
  });
});

describe('favorites and recents', () => {
  it('adds, lists, reorders and removes favorites (per user)', async () => {
    const space = await freshSpace();
    const [p1, p2, p3] = await Promise.all(
      ['F1', 'F2', 'F3'].map((title) => createPage(member(), f, space, { title })),
    );
    for (const p of [p1!, p2!, p3!]) {
      const res = await member().put(`${orgPath(f)}/document-favorites/${p.id}`);
      expect(res.statusCode).toBe(200);
    }
    expect((await member().put(`${orgPath(f)}/document-favorites/${p1!.id}`)).statusCode).toBe(200);
    const list = async (user = f.member) =>
      (
        await api()
          .as(user)
          .get(`${orgPath(f)}/document-favorites`)
      )
        .json()
        .data.map((x: { document: { title: string } }) => x.document.title);
    expect(await list()).toEqual(['F1', 'F2', 'F3']);
    expect(await list(f.viewer)).toEqual([]);

    const moved = await member().post(`${orgPath(f)}/document-favorites/${p3!.id}/move`, {
      afterId: null,
    });
    expect(moved.statusCode).toBe(200);
    expect(moved.json().data.map((x: { document: { title: string } }) => x.document.title)).toEqual(
      ['F3', 'F1', 'F2'],
    );
    await member().post(`${orgPath(f)}/document-favorites/${p3!.id}/move`, { afterId: p1!.id });
    expect(await list()).toEqual(['F1', 'F3', 'F2']);
    expect(
      (
        await member().post(`${orgPath(f)}/document-favorites/${p3!.id}/move`, {
          afterId: f.spaceId,
        })
      ).statusCode,
    ).toBe(404);

    const detail = await member().get(`${orgPath(f)}/documents/${p1!.id}`);
    expect(detail.json().data.isFavorite).toBe(true);

    await member().post(`${orgPath(f)}/documents/${p2!.id}/archive`);
    expect(await list()).toEqual(['F1', 'F3']);
    expect((await member().delete(`${orgPath(f)}/document-favorites/${p1!.id}`)).statusCode).toBe(
      204,
    );
    expect((await member().delete(`${orgPath(f)}/document-favorites/${p1!.id}`)).statusCode).toBe(
      204,
    );
    expect(await list()).toEqual(['F3']);
    expect(
      realtime.published.some(
        (p) =>
          p.rooms.includes(`user:${f.member.id}`) && p.event.type === 'document.favorites_changed',
      ),
    ).toBe(true);
  });

  it('lists recently opened pages, most recent first, filtered by access', async () => {
    const g = await createOrgFixture(t, 'Recents');
    const priv = await createSpace(api().as(g.member), g, { name: 'Mine', visibility: 'private' });
    const a = await createPage(api().as(g.member), g, g.spaceId, { title: 'Ra' });
    const b = await createPage(api().as(g.member), g, g.spaceId, { title: 'Rb' });
    const hidden = await createPage(api().as(g.member), g, priv.id, { title: 'Hidden' });
    for (const id of [a.id, b.id, a.id]) {
      await api()
        .as(g.viewer)
        .get(`${orgPath(g)}/documents/${id}`);
      await new Promise((r) => setTimeout(r, 5));
    }
    await api()
      .as(g.member)
      .get(`${orgPath(g)}/documents/${hidden.id}`);
    const res = await api()
      .as(g.viewer)
      .get(`${orgPath(g)}/recent-documents?limit=10`);
    expect(res.statusCode).toBe(200);
    expect(res.json().data.map((d: { title: string }) => d.title)).toEqual(['Ra', 'Rb']);
    const mine = await api()
      .as(g.member)
      .get(`${orgPath(g)}/recent-documents`);
    expect(mine.json().data.map((d: { title: string }) => d.title)).toEqual(['Hidden']);
    // Losing access hides the entry.
    await api()
      .as(g.member)
      .post(`${orgPath(g)}/documents/${b.id}/archive`);
    const after = await api()
      .as(g.viewer)
      .get(`${orgPath(g)}/recent-documents`);
    expect(after.json().data.map((d: { title: string }) => d.title)).toEqual(['Ra']);
    expect(
      (
        await api()
          .as(g.viewer)
          .get(`${orgPath(g)}/recent-documents?limit=500`)
      ).statusCode,
    ).toBe(400);
  });
});
