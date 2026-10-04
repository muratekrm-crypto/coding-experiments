import { and, eq } from 'drizzle-orm';
import * as Y from 'yjs';
import { beforeAll, describe, expect, it } from 'vitest';
import { textToDoc } from '@nexus/shared';
import { schema } from '@nexus/db';
import { compactDocuments } from '../../src/modules/documents/maintenance';
import {
  deriveContent,
  loadYDoc,
  toProseMirrorDoc,
  computeReplacement,
} from '../../src/modules/documents/ydoc';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { createPage, orgPath, paragraphs } from './helpers';

let t: TestApp;
let f: OrgFixture;
let other: OrgFixture;
/** Shiftable clock: lets a test jump past the 10-minute autosave interval. */
const clock = { offsetMs: 0, now: () => new Date(Date.now() + clock.offsetMs) };

beforeAll(async () => {
  t = await createTestApp({ overrides: { clock } });
  [f, other] = await Promise.all([createOrgFixture(t, 'Content'), createOrgFixture(t, 'Other')]);
});

const api = () => apiClient(t.app);
const member = () => api().as(f.member);
const contentUrl = (id: string) => `${orgPath(f)}/documents/${id}/content`;

async function docRow(id: string) {
  const [row] = await t.ctx.db
    .select()
    .from(schema.documents)
    .where(eq(schema.documents.id, id))
    .limit(1);
  return row!;
}

describe('REST content', () => {
  it('reads content and revision', async () => {
    const page = await createPage(member(), f, f.spaceId, { content: paragraphs('one') });
    const res = await api().as(f.viewer).get(contentUrl(page.id));
    expect(res.statusCode).toBe(200);
    expect(res.json().data).toMatchObject({
      documentId: page.id,
      content: paragraphs('one'),
      revision: 0,
    });
    expect((await api().as(f.guest).get(contentUrl(page.id))).statusCode).toBe(404);
    expect(
      (
        await api()
          .as(other.owner)
          .get(`${orgPath(other)}/documents/${page.id}/content`)
      ).statusCode,
    ).toBe(404);
  });

  it('replaces content through Yjs with optimistic concurrency', async () => {
    const page = await createPage(member(), f, f.spaceId, { content: paragraphs('v0') });
    const first = await member().put(contentUrl(page.id), {
      content: paragraphs('v1', 'second'),
      baseRevision: 0,
    });
    expect(first.statusCode).toBe(200);
    expect(first.json().data).toMatchObject({ revision: 1, content: paragraphs('v1', 'second') });

    const stale = await member().put(contentUrl(page.id), {
      content: paragraphs('lost update'),
      baseRevision: 0,
    });
    expect(stale.statusCode).toBe(409);
    expect(stale.json().error).toMatchObject({
      code: 'version_conflict',
      details: { currentRevision: 1 },
    });

    const row = await docRow(page.id);
    expect(row.revision).toBe(1);
    expect(row.contentText).toBe('v1\nsecond');
    // The stored Yjs state holds exactly the new content.
    expect(deriveContent(loadYDoc([row.ydocState]))).toEqual(paragraphs('v1', 'second'));

    const unconditional = await member().put(contentUrl(page.id), { content: paragraphs('v2') });
    expect(unconditional.json().data.revision).toBe(2);
  });

  it('serializes concurrent conditional writes (exactly one wins)', async () => {
    const page = await createPage(member(), f, f.spaceId, {});
    const results = await Promise.all(
      ['a', 'b', 'c'].map((text) =>
        member().put(contentUrl(page.id), { content: paragraphs(text), baseRevision: 0 }),
      ),
    );
    expect(results.map((r) => r.statusCode).sort()).toEqual([200, 409, 409]);
  });

  it('validates content and enforces edit permissions', async () => {
    const page = await createPage(member(), f, f.spaceId, {});
    expect(
      (await member().put(contentUrl(page.id), { content: { type: 'nope' } })).statusCode,
    ).toBe(400);
    expect(
      (
        await member().put(contentUrl(page.id), {
          content: { type: 'doc', content: [{ type: 'tableRow' }] },
        })
      ).statusCode,
    ).toBe(400);
    expect(
      (await member().put(contentUrl(page.id), { content: paragraphs('x'), extra: 1 })).statusCode,
    ).toBe(400);
    expect(
      (
        await api()
          .as(f.viewer)
          .put(contentUrl(page.id), { content: paragraphs('x') })
      ).statusCode,
    ).toBe(403);
    await member().post(`${orgPath(f)}/documents/${page.id}/archive`);
    expect((await member().put(contentUrl(page.id), { content: paragraphs('x') })).statusCode).toBe(
      422,
    );
  });

  it('sanitizes unsafe attributes and emits mention events for new mentions only', async () => {
    const page = await createPage(member(), f, f.spaceId, {});
    const mention = (id: string) => ({
      type: 'mention',
      attrs: { id, label: 'Someone', kind: 'user' },
    });
    const res = await member().put(contentUrl(page.id), {
      content: {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: 'click',
                marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }],
              },
              mention(f.viewer.id),
            ],
          },
        ],
      },
    });
    expect(res.statusCode).toBe(200);
    expect(JSON.stringify(res.json().data.content)).not.toContain('javascript');
    await member().put(contentUrl(page.id), {
      content: {
        type: 'doc',
        content: [{ type: 'paragraph', content: [mention(f.viewer.id), mention(f.admin.id)] }],
      },
    });
    const events = await t.ctx.db
      .select({ payload: schema.outboxEvents.payload })
      .from(schema.outboxEvents)
      .where(
        and(
          eq(schema.outboxEvents.aggregateId, page.id),
          eq(schema.outboxEvents.type, 'document.updated'),
        ),
      )
      .orderBy(schema.outboxEvents.createdAt);
    const mentions = events.map(
      (e) => (e.payload as { mentionedUserIds?: string[] }).mentionedUserIds ?? [],
    );
    expect(mentions).toEqual([[f.viewer.id], [f.admin.id]]);
  });
});

describe('versions', () => {
  it('records autosave, manual and restore versions and restores content', async () => {
    const page = await createPage(member(), f, f.spaceId, {
      title: 'Versioned',
      content: paragraphs('draft'),
    });
    await member().put(contentUrl(page.id), { content: paragraphs('first edit') });
    // A second save within 10 minutes does not create another autosave.
    await member().put(contentUrl(page.id), { content: paragraphs('second edit') });

    const manual = await member().post(`${orgPath(f)}/documents/${page.id}/versions`);
    expect(manual.statusCode).toBe(201);
    expect(manual.json().data).toMatchObject({
      version: 2,
      reason: 'manual',
      title: 'Versioned',
      createdBy: { id: f.member.id },
    });
    expect(
      (
        await api()
          .as(f.viewer)
          .post(`${orgPath(f)}/documents/${page.id}/versions`)
      ).statusCode,
    ).toBe(403);

    await member().patch(`${orgPath(f)}/documents/${page.id}`, { title: 'Renamed' });
    await member().put(contentUrl(page.id), { content: paragraphs('third edit') });

    const list = await api()
      .as(f.viewer)
      .get(`${orgPath(f)}/documents/${page.id}/versions`);
    expect(list.statusCode).toBe(200);
    expect(
      list.json().data.map((v: { version: number; reason: string }) => [v.version, v.reason]),
    ).toEqual([
      [2, 'manual'],
      [1, 'autosave'],
    ]);
    const autosave = await api()
      .as(f.viewer)
      .get(`${orgPath(f)}/documents/${page.id}/versions/${list.json().data[1].id}`);
    expect(autosave.json().data.content).toEqual(paragraphs('first edit'));

    const restore = await member().post(
      `${orgPath(f)}/documents/${page.id}/versions/${manual.json().data.id}/restore`,
    );
    expect(restore.statusCode).toBe(200);
    expect(restore.json().data.content).toEqual(paragraphs('second edit'));
    const detail = await member().get(`${orgPath(f)}/documents/${page.id}`);
    expect(detail.json().data).toMatchObject({
      title: 'Versioned',
      content: paragraphs('second edit'),
    });
    const after = await member().get(`${orgPath(f)}/documents/${page.id}/versions?limit=1`);
    expect(after.json().data[0]).toMatchObject({ version: 3, reason: 'restore' });
    const page2 = await member().get(
      `${orgPath(f)}/documents/${page.id}/versions?limit=1&cursor=${encodeURIComponent(after.json().pageInfo.nextCursor)}`,
    );
    expect(page2.json().data[0].version).toBe(2);
    expect(
      (
        await api()
          .as(f.viewer)
          .post(`${orgPath(f)}/documents/${page.id}/versions/${manual.json().data.id}/restore`)
      ).statusCode,
    ).toBe(403);
  });

  it('creates a new autosave once the last version is older than 10 minutes', async () => {
    const page = await createPage(member(), f, f.spaceId, {});
    await member().put(contentUrl(page.id), { content: paragraphs('a') });
    clock.offsetMs = 5 * 60_000;
    await member().put(contentUrl(page.id), { content: paragraphs('b') });
    clock.offsetMs = 11 * 60_000;
    try {
      await member().put(contentUrl(page.id), { content: paragraphs('c') });
    } finally {
      clock.offsetMs = 0;
    }
    const versions = await t.ctx.db
      .select({ reason: schema.documentVersions.reason })
      .from(schema.documentVersions)
      .where(eq(schema.documentVersions.documentId, page.id));
    expect(versions.map((v) => v.reason)).toEqual(['autosave', 'autosave']);
    const [latest] = await t.ctx.db
      .select({ content: schema.documentVersions.content })
      .from(schema.documentVersions)
      .where(
        and(
          eq(schema.documentVersions.documentId, page.id),
          eq(schema.documentVersions.version, 2),
        ),
      );
    expect(latest!.content).toEqual(paragraphs('c'));
  });

  it('hides versions of other tenants and unknown ids', async () => {
    const page = await createPage(member(), f, f.spaceId, {});
    const foreign = await createPage(api().as(other.member), other, other.spaceId, {});
    const v = await api()
      .as(other.member)
      .post(`${orgPath(other)}/documents/${foreign.id}/versions`);
    expect(
      (await member().get(`${orgPath(f)}/documents/${page.id}/versions/${v.json().data.id}`))
        .statusCode,
    ).toBe(404);
    expect(
      (
        await member().post(
          `${orgPath(f)}/documents/${page.id}/versions/${v.json().data.id}/restore`,
        )
      ).statusCode,
    ).toBe(404);
  });
});

describe('compactDocuments', () => {
  async function appendIncrement(docId: string, text: string, ageSeconds: number) {
    const row = await docRow(docId);
    const updates = await t.ctx.db
      .select({ update: schema.documentUpdates.update })
      .from(schema.documentUpdates)
      .where(eq(schema.documentUpdates.documentId, docId));
    const { update } = computeReplacement(
      [row.ydocState, ...updates.map((u) => u.update)],
      toProseMirrorDoc(textToDoc(text), 'strict'),
    );
    await t.ctx.db.insert(schema.documentUpdates).values({
      documentId: docId,
      organizationId: f.orgId,
      update,
      userId: f.member.id,
      createdAt: new Date(Date.now() - ageSeconds * 1000),
    });
  }

  it('folds idle increments into the snapshot, idempotently', async () => {
    const idle = await createPage(member(), f, f.spaceId, { content: paragraphs('start') });
    const active = await createPage(member(), f, f.spaceId, { content: paragraphs('busy') });
    await appendIncrement(idle.id, 'start\n\nmore', 120);
    await appendIncrement(idle.id, 'start\n\nmore\n\nend', 60);
    await appendIncrement(active.id, 'typing', 1);

    // Readers see pending increments before compaction.
    const before = await member().get(contentUrl(idle.id));
    expect(before.json().data.content).toEqual(paragraphs('start', 'more', 'end'));

    const first = await compactDocuments(t.ctx);
    expect(first.affected).toBeGreaterThanOrEqual(1);
    const row = await docRow(idle.id);
    expect(row.revision).toBe(1);
    expect(row.updatedById).toBe(f.member.id);
    expect(row.content).toEqual(paragraphs('start', 'more', 'end'));
    expect(deriveContent(loadYDoc([row.ydocState]))).toEqual(paragraphs('start', 'more', 'end'));
    const remaining = await t.ctx.db
      .select()
      .from(schema.documentUpdates)
      .where(eq(schema.documentUpdates.documentId, idle.id));
    expect(remaining).toHaveLength(0);

    // The active document is left to its live session.
    const activeRow = await docRow(active.id);
    expect(activeRow.revision).toBe(0);

    await compactDocuments(t.ctx);
    expect((await docRow(idle.id)).revision).toBe(1);
  });

  it('is safe when two workers compact concurrently', async () => {
    const page = await createPage(member(), f, f.spaceId, { content: paragraphs('x') });
    await appendIncrement(page.id, 'x\n\ny', 90);
    await Promise.all([compactDocuments(t.ctx), compactDocuments(t.ctx)]);
    const row = await docRow(page.id);
    expect(row.revision).toBe(1);
    expect(row.content).toEqual(paragraphs('x', 'y'));
  });
});

describe('lazy Yjs initialization', () => {
  it('builds Yjs state from legacy content exactly once on first write', async () => {
    const page = await createPage(member(), f, f.spaceId, {});
    // Simulate a pre-Yjs row (seeded / imported): content JSON only.
    await t.ctx.db
      .update(schema.documents)
      .set({ ydocState: null, content: paragraphs('legacy') })
      .where(eq(schema.documents.id, page.id));
    const res = await member().put(contentUrl(page.id), {
      content: paragraphs('legacy', 'appended'),
    });
    expect(res.statusCode).toBe(200);
    const row = await docRow(page.id);
    const state = loadYDoc([row.ydocState]);
    expect(deriveContent(state)).toEqual(paragraphs('legacy', 'appended'));
    expect(Y.encodeStateVector(state).byteLength).toBeGreaterThan(0);
  });
});
