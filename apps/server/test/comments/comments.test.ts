import { randomBytes } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import type { ApiKeyScope } from '@nexus/shared';
import { schema } from '@nexus/db';
import { sha256Hex } from '../../src/lib/crypto';
import { RecordingRealtimePublisher } from '../../src/realtime/publisher';
import { apiClient, createTestApp, type TestApp, type TestUser } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import {
  createDocument,
  createIssue,
  createProject,
  createProjectUpdate,
  createSpace,
  createTeam,
  doc,
  lastEvent,
  mentionDoc,
  type IssueFixture,
} from './support';

let t: TestApp;
let f: OrgFixture;
let other: OrgFixture;
let realtime: RecordingRealtimePublisher;
let issue: IssueFixture;

beforeAll(async () => {
  realtime = new RecordingRealtimePublisher();
  t = await createTestApp({ overrides: { realtime } });
  [f, other] = await Promise.all([createOrgFixture(t), createOrgFixture(t, 'Other Org')]);
  issue = await createIssue(t, f.orgId, f.teamId, { title: 'Crash on save' });
});

const api = () => apiClient(t.app);
const issueUrl = (i: { id: string }, org = f) =>
  `/api/v1/orgs/${org.orgId}/issues/${i.id}/comments`;
const commentUrl = (id: string, org = f) => `/api/v1/orgs/${org.orgId}/comments/${id}`;

async function comment(user: TestUser, url: string, body: Record<string, unknown> = {}) {
  const res = await api()
    .as(user)
    .post(url, { body: doc('hello'), ...body });
  expect(res.statusCode, res.body).toBe(201);
  return res.json().data as { id: string; parentId: string | null; clientId?: string };
}

describe('issue comments', () => {
  it('creates a comment: echo clientId, activity, subscription, event and realtime', async () => {
    const i = await createIssue(t, f.orgId, f.teamId);
    const res = await api()
      .as(f.member)
      .post(issueUrl(i), { body: doc('Looks like a race'), clientId: 'tmp-123' });
    expect(res.statusCode).toBe(201);
    const c = res.json().data;
    expect(c).toMatchObject({
      target: { type: 'issue', id: i.id },
      parentId: null,
      author: { id: f.member.id, name: f.member.name },
      bodyText: 'Looks like a race',
      editedAt: null,
      deletedAt: null,
      reactions: [],
      attachments: [],
      clientId: 'tmp-123',
    });

    const [sub] = await t.ctx.db
      .select()
      .from(schema.issueSubscribers)
      .where(
        and(
          eq(schema.issueSubscribers.issueId, i.id),
          eq(schema.issueSubscribers.userId, f.member.id),
        ),
      );
    expect(sub).toBeDefined();

    const [activity] = await t.ctx.db
      .select()
      .from(schema.activities)
      .where(and(eq(schema.activities.entityId, i.id), eq(schema.activities.action, 'commented')));
    expect(activity).toMatchObject({
      entityType: 'issue',
      teamId: f.teamId,
      actorId: f.member.id,
      changes: { comment: { from: null, to: c.id } },
    });

    const event = await lastEvent(t, 'comment.created', c.id);
    expect(event?.payload).toMatchObject({
      comment: { id: c.id, authorId: f.member.id, parentId: null, excerpt: 'Looks like a race' },
      target: { type: 'issue', id: i.id, identifier: i.identifier, teamId: f.teamId },
    });

    const published = realtime.published.find(
      (p) =>
        p.event.type === 'comment.created' &&
        (p.event.data as { comment: { id: string } }).comment.id === c.id,
    );
    expect(published?.rooms).toEqual([`issue:${i.id}`]);
    expect(published?.event.data).toMatchObject({ clientId: 'tmp-123', target: { id: i.id } });
  });

  it('accepts the human identifier in the URL', async () => {
    const c = await comment(
      f.member,
      `/api/v1/orgs/${f.orgId}/issues/${issue.identifier}/comments`,
    );
    const list = await api()
      .as(f.member)
      .get(`/api/v1/orgs/${f.orgId}/issues/${issue.identifier}/comments`);
    expect(list.json().data.map((x: { id: string }) => x.id)).toContain(c.id);
  });

  it('validates bodies', async () => {
    for (const body of [
      {},
      { body: doc('   ') },
      { body: '<p>html</p>' },
      { body: { type: 'doc', content: [{ type: 'script' }] } },
      { body: doc('x'.repeat(20_001)) },
      { body: doc('ok'), authorId: f.owner.id },
      { body: doc('ok'), clientId: 'has spaces' },
      { body: doc('ok'), parentId: 'not-a-uuid' },
    ]) {
      const res = await api().as(f.member).post(issueUrl(issue), body);
      expect(res.statusCode, JSON.stringify(body).slice(0, 80)).toBe(400);
    }
  });

  it('lists thread roots oldest first with grouped replies and stable cursors', async () => {
    const i = await createIssue(t, f.orgId, f.teamId);
    const roots: string[] = [];
    for (let n = 0; n < 5; n++) roots.push((await comment(f.member, issueUrl(i))).id);
    const r1 = await comment(f.admin, issueUrl(i), { parentId: roots[0] });
    const r2 = await comment(f.owner, issueUrl(i), { parentId: roots[0] });

    const seen: string[] = [];
    let cursor: string | null = null;
    let pages = 0;
    do {
      const query: string = cursor ? `?limit=2&cursor=${encodeURIComponent(cursor)}` : '?limit=2';
      const res = await api()
        .as(f.viewer)
        .get(issueUrl(i) + query);
      expect(res.statusCode).toBe(200);
      const body = res.json();
      seen.push(...body.data.map((c: { id: string }) => c.id));
      if (pages === 0) {
        expect(body.data[0].replies.map((r: { id: string }) => r.id)).toEqual([r1.id, r2.id]);
        expect(body.data[0].replyCount).toBe(2);
      }
      cursor = body.pageInfo.nextCursor;
      pages += 1;
    } while (cursor && pages < 10);
    expect(seen).toEqual(roots);
    expect(pages).toBe(3);
    expect(
      (
        await api()
          .as(f.viewer)
          .get(`${issueUrl(i)}?cursor=garbage`)
      ).statusCode,
    ).toBe(200);
    expect(
      (
        await api()
          .as(f.viewer)
          .get(`${issueUrl(i)}?limit=101`)
      ).statusCode,
    ).toBe(400);
  });

  it('gets a single thread', async () => {
    const root = await comment(f.member, issueUrl(issue));
    const reply = await comment(f.admin, issueUrl(issue), { parentId: root.id });
    const res = await api().as(f.viewer).get(commentUrl(root.id));
    expect(res.statusCode).toBe(200);
    expect(res.json().data.replies.map((r: { id: string }) => r.id)).toEqual([reply.id]);
    const single = await api().as(f.viewer).get(commentUrl(reply.id));
    expect(single.json().data).toMatchObject({ id: reply.id, parentId: root.id, replies: [] });
  });
});

describe('thread rules', () => {
  it('replies must reference a live root of the same target', async () => {
    const i = await createIssue(t, f.orgId, f.teamId);
    const elsewhere = await createIssue(t, f.orgId, f.teamId);
    const root = await comment(f.member, issueUrl(i));
    const reply = await comment(f.member, issueUrl(i), { parentId: root.id });
    expect(reply.parentId).toBe(root.id);

    const nested = await api()
      .as(f.member)
      .post(issueUrl(i), { body: doc('nested'), parentId: reply.id });
    expect(nested.statusCode).toBe(400);

    const otherTarget = await api()
      .as(f.member)
      .post(issueUrl(elsewhere), { body: doc('x'), parentId: root.id });
    expect(otherTarget.statusCode).toBe(404);

    const otherIssue = await createIssue(t, other.orgId, other.teamId);
    const foreign = await comment(other.member, issueUrl(otherIssue, other));
    const crossTenant = await api()
      .as(f.member)
      .post(issueUrl(i), { body: doc('x'), parentId: foreign.id });
    expect(crossTenant.statusCode).toBe(404);

    const doomed = await comment(f.member, issueUrl(i));
    expect((await api().as(f.member).delete(commentUrl(doomed.id))).statusCode).toBe(204);
    const toDeleted = await api()
      .as(f.member)
      .post(issueUrl(i), { body: doc('x'), parentId: doomed.id });
    expect(toDeleted.statusCode).toBe(404);
  });
});

describe('authorization', () => {
  it('role boundaries on a public team issue', async () => {
    const i = await createIssue(t, f.orgId, f.teamId);
    for (const role of ['owner', 'admin', 'member'] as const)
      expect(
        (
          await api()
            .as(f.byRole[role])
            .post(issueUrl(i), { body: doc(role) })
        ).statusCode,
      ).toBe(201);

    // Viewers read but cannot comment.
    expect((await api().as(f.viewer).get(issueUrl(i))).statusCode).toBe(200);
    expect(
      (
        await api()
          .as(f.viewer)
          .post(issueUrl(i), { body: doc('no') })
      ).statusCode,
    ).toBe(403);
    // Guests outside the team and outsiders cannot even see the issue.
    expect((await api().as(f.guest).get(issueUrl(i))).statusCode).toBe(404);
    expect(
      (
        await api()
          .as(f.guest)
          .post(issueUrl(i), { body: doc('no') })
      ).statusCode,
    ).toBe(404);
    expect((await api().as(f.outsider).get(issueUrl(i))).statusCode).toBe(404);
  });

  it('guests may comment only on issues of their teams', async () => {
    const team = await createTeam(t, f.orgId, {
      visibility: 'private',
      members: [{ userId: f.guest.id }],
    });
    const own = await createIssue(t, f.orgId, team.id);
    expect(
      (
        await api()
          .as(f.guest)
          .post(issueUrl(own), { body: doc('hi') })
      ).statusCode,
    ).toBe(201);
    expect((await api().as(f.guest).get(issueUrl(own))).statusCode).toBe(200);
    // Members outside the private team do not see it.
    expect((await api().as(f.member).get(issueUrl(own))).statusCode).toBe(404);
  });

  it('archived issues and archived teams are read-only', async () => {
    const archivedIssue = await createIssue(t, f.orgId, f.teamId, { archived: true });
    expect((await api().as(f.member).get(issueUrl(archivedIssue))).statusCode).toBe(200);
    expect(
      (
        await api()
          .as(f.member)
          .post(issueUrl(archivedIssue), { body: doc('x') })
      ).statusCode,
    ).toBe(422);
    // Existing comments: no edits or reactions once archived, but authors may still delete.
    const live = await createIssue(t, f.orgId, f.teamId);
    const c = await comment(f.member, issueUrl(live));
    await t.ctx.db
      .update(schema.issues)
      .set({ archivedAt: new Date() })
      .where(eq(schema.issues.id, live.id));
    expect(
      (
        await api()
          .as(f.member)
          .patch(commentUrl(c.id), { body: doc('edit') })
      ).statusCode,
    ).toBe(422);
    expect(
      (
        await api()
          .as(f.member)
          .post(`${commentUrl(c.id)}/reactions`, { emoji: '👍' })
      ).statusCode,
    ).toBe(422);
    expect((await api().as(f.member).delete(commentUrl(c.id))).statusCode).toBe(204);

    const team = await createTeam(t, f.orgId, { archived: true });
    const inArchivedTeam = await createIssue(t, f.orgId, team.id);
    expect(
      (
        await api()
          .as(f.member)
          .post(issueUrl(inArchivedTeam), { body: doc('x') })
      ).statusCode,
    ).toBe(422);
  });

  it('cross-tenant ids are 404 everywhere', async () => {
    const foreignIssue = await createIssue(t, other.orgId, other.teamId);
    const foreign = await comment(other.owner, issueUrl(foreignIssue, other));
    // Another org's issue / comment through my org.
    expect((await api().as(f.owner).get(issueUrl(foreignIssue))).statusCode).toBe(404);
    expect(
      (
        await api()
          .as(f.owner)
          .post(issueUrl(foreignIssue), { body: doc('x') })
      ).statusCode,
    ).toBe(404);
    for (const res of [
      await api().as(f.owner).get(commentUrl(foreign.id)),
      await api()
        .as(f.owner)
        .patch(commentUrl(foreign.id), { body: doc('pwned') }),
      await api().as(f.owner).delete(commentUrl(foreign.id)),
      await api()
        .as(f.owner)
        .post(`${commentUrl(foreign.id)}/reactions`, { emoji: '👍' }),
    ])
      expect(res.statusCode).toBe(404);
    // Their org's URLs as a non-member.
    expect((await api().as(f.owner).get(commentUrl(foreign.id, other))).statusCode).toBe(404);
    const [row] = await t.ctx.db
      .select()
      .from(schema.comments)
      .where(eq(schema.comments.id, foreign.id));
    expect(row?.deletedAt).toBeNull();
    expect(row?.bodyText).toBe('hello');
  });
});

describe('mentions', () => {
  it('keeps only org members who can read the target', async () => {
    const i = await createIssue(t, f.orgId, f.teamId);
    const res = await api()
      .as(f.member)
      .post(issueUrl(i), {
        body: mentionDoc('cc', [
          { id: f.admin.id, name: 'Admin' },
          { id: f.viewer.id, name: 'Viewer' },
          { id: f.guest.id, name: 'Guest (not in team)' },
          { id: f.outsider.id, name: 'Outsider' },
          { id: other.owner.id, name: 'Other org' },
          { id: f.member.id, name: 'Myself' },
          { id: '0190a2b4-1c2d-7e3f-8a4b-5c6d7e8f9a0b', name: 'Nobody' },
        ]),
      });
    expect(res.statusCode).toBe(201);
    const event = await lastEvent(t, 'comment.created', res.json().data.id);
    expect(event?.payload).toMatchObject({
      comment: { mentionedUserIds: [f.admin.id, f.viewer.id] },
    });
  });

  it('edits report only newly mentioned readers', async () => {
    const i = await createIssue(t, f.orgId, f.teamId);
    const c = await comment(f.member, issueUrl(i), {
      body: mentionDoc('hey', [{ id: f.admin.id, name: 'Admin' }]),
    });
    const res = await api()
      .as(f.member)
      .patch(commentUrl(c.id), {
        body: mentionDoc('hey', [
          { id: f.admin.id, name: 'Admin' },
          { id: f.owner.id, name: 'Owner' },
          { id: f.guest.id, name: 'Guest' },
        ]),
      });
    expect(res.statusCode).toBe(200);
    const event = await lastEvent(t, 'comment.updated', c.id);
    expect(event?.payload).toMatchObject({
      comment: { mentionedUserIds: [f.admin.id, f.owner.id], newlyMentionedUserIds: [f.owner.id] },
    });
  });
});

describe('edit and delete', () => {
  it('only the author edits; editedAt is set; no-op edits change nothing', async () => {
    const c = await comment(f.member, issueUrl(issue));
    for (const user of [f.admin, f.owner, f.viewer])
      expect(
        (
          await api()
            .as(user)
            .patch(commentUrl(c.id), { body: doc('hijack') })
        ).statusCode,
      ).toBe(403);
    expect(
      (
        await api()
          .as(f.guest)
          .patch(commentUrl(c.id), { body: doc('x') })
      ).statusCode,
    ).toBe(404);

    const same = await api()
      .as(f.member)
      .patch(commentUrl(c.id), { body: doc('hello') });
    expect(same.json().data.editedAt).toBeNull();
    const res = await api()
      .as(f.member)
      .patch(commentUrl(c.id), { body: doc('edited'), clientId: 'edit-1' });
    expect(res.statusCode).toBe(200);
    expect(res.json().data).toMatchObject({ bodyText: 'edited', clientId: 'edit-1' });
    expect(res.json().data.editedAt).not.toBeNull();
    expect(
      (
        await api()
          .as(f.member)
          .patch(commentUrl(c.id), { body: doc('   ') })
      ).statusCode,
    ).toBe(400);
  });

  it('author or org admin deletes; tombstones keep threads; moderation is audited', async () => {
    const root = await comment(f.member, issueUrl(issue));
    const reply = await comment(f.admin, issueUrl(issue), { parentId: root.id });
    const lone = await comment(f.member, issueUrl(issue));

    expect((await api().as(f.viewer).delete(commentUrl(root.id))).statusCode).toBe(403);
    expect((await api().as(f.admin).delete(commentUrl(lone.id))).statusCode).toBe(204);
    const audit = await t.ctx.db
      .select()
      .from(schema.auditLogs)
      .where(
        and(eq(schema.auditLogs.targetId, lone.id), eq(schema.auditLogs.action, 'comment.deleted')),
      );
    expect(audit).toHaveLength(1);
    expect(audit[0]?.actorUserId).toBe(f.admin.id);

    // A member cannot delete someone else's comment; the author can.
    expect((await api().as(f.member).delete(commentUrl(reply.id))).statusCode).toBe(403);
    expect((await api().as(f.member).delete(commentUrl(root.id))).statusCode).toBe(204);
    expect((await api().as(f.member).delete(commentUrl(root.id))).statusCode).toBe(404);
    expect(
      (
        await api()
          .as(f.member)
          .patch(commentUrl(root.id), { body: doc('back') })
      ).statusCode,
    ).toBe(404);

    const thread = await api().as(f.member).get(commentUrl(root.id));
    expect(thread.statusCode).toBe(200);
    expect(thread.json().data).toMatchObject({ body: null, bodyText: '', author: null });
    expect(thread.json().data.deletedAt).not.toBeNull();
    expect(thread.json().data.replies.map((r: { id: string }) => r.id)).toEqual([reply.id]);

    const list = await api()
      .as(f.member)
      .get(issueUrl(issue) + '?limit=100');
    const ids = list.json().data.map((c: { id: string }) => c.id);
    expect(ids).toContain(root.id);
    expect(ids).not.toContain(lone.id);

    // Deleting the last reply makes the tombstoned root disappear.
    expect((await api().as(f.admin).delete(commentUrl(reply.id))).statusCode).toBe(204);
    expect((await api().as(f.member).get(commentUrl(root.id))).statusCode).toBe(404);
    const [row] = await t.ctx.db
      .select()
      .from(schema.comments)
      .where(eq(schema.comments.id, root.id));
    expect(row).toMatchObject({ bodyText: '', body: { type: 'doc', content: [] } });
    expect(await lastEvent(t, 'comment.deleted', root.id)).toBeDefined();
  });

  it('concurrent deletes: exactly one succeeds', async () => {
    const c = await comment(f.member, issueUrl(issue));
    const results = await Promise.all([
      api().as(f.member).delete(commentUrl(c.id)),
      api().as(f.admin).delete(commentUrl(c.id)),
      api().as(f.owner).delete(commentUrl(c.id)),
    ]);
    expect(results.map((r) => r.statusCode).sort()).toEqual([204, 404, 404]);
  });

  it('a reply racing its root deletion never lands on a deleted root', async () => {
    for (let n = 0; n < 3; n++) {
      const root = await comment(f.member, issueUrl(issue));
      const [del, rep] = await Promise.all([
        api().as(f.member).delete(commentUrl(root.id)),
        api()
          .as(f.admin)
          .post(issueUrl(issue), { body: doc('reply'), parentId: root.id }),
      ]);
      expect(del.statusCode).toBe(204);
      expect([201, 404]).toContain(rep.statusCode);
      if (rep.statusCode === 201) {
        // The reply committed first: the thread survives as a tombstone with its reply.
        const thread = await api().as(f.member).get(commentUrl(root.id));
        expect(thread.json().data.replies).toHaveLength(1);
      }
    }
  });
});

describe('reactions', () => {
  const reactions = (id: string) => `${commentUrl(id)}/reactions`;

  it('adds and removes idempotently with per-viewer summaries', async () => {
    const c = await comment(f.member, issueUrl(issue));
    const first = await api().as(f.member).post(reactions(c.id), { emoji: '👍' });
    expect(first.statusCode).toBe(200);
    const again = await api().as(f.member).post(reactions(c.id), { emoji: '👍' });
    expect(again.json().data.reactions).toEqual([{ emoji: '👍', count: 1, reactedByMe: true }]);
    await api().as(f.admin).post(reactions(c.id), { emoji: '👍' });
    await api().as(f.admin).post(reactions(c.id), { emoji: '🎉' });

    const thread = await api().as(f.member).get(commentUrl(c.id));
    expect(thread.json().data.reactions).toEqual([
      { emoji: '👍', count: 2, reactedByMe: true },
      { emoji: '🎉', count: 1, reactedByMe: false },
    ]);

    const removed = await api()
      .as(f.member)
      .delete(`${reactions(c.id)}?emoji=${encodeURIComponent('👍')}`);
    expect(removed.json().data.reactions).toEqual([
      { emoji: '👍', count: 1, reactedByMe: false },
      { emoji: '🎉', count: 1, reactedByMe: false },
    ]);
    const twice = await api()
      .as(f.member)
      .delete(`${reactions(c.id)}?emoji=${encodeURIComponent('👍')}`);
    expect(twice.statusCode).toBe(200);
    expect(
      realtime.published.filter(
        (p) =>
          p.event.type === 'comment.reaction_removed' &&
          (p.event.data as { commentId: string }).commentId === c.id,
      ),
    ).toHaveLength(1);
  });

  it('concurrent identical reactions store one row', async () => {
    const c = await comment(f.member, issueUrl(issue));
    const results = await Promise.all(
      Array.from({ length: 6 }, () => api().as(f.owner).post(reactions(c.id), { emoji: '🚀' })),
    );
    expect(results.every((r) => r.statusCode === 200)).toBe(true);
    const rows = await t.ctx.db
      .select()
      .from(schema.commentReactions)
      .where(eq(schema.commentReactions.commentId, c.id));
    expect(rows).toHaveLength(1);
  });

  it('validates emojis and permissions', async () => {
    const c = await comment(f.member, issueUrl(issue));
    for (const emoji of ['', 'a b', '\n', 'x'.repeat(33), '\u202Ex'])
      expect((await api().as(f.member).post(reactions(c.id), { emoji })).statusCode).toBe(400);
    expect(
      (await api().as(f.member).post(reactions(c.id), { emoji: '👍', extra: 1 })).statusCode,
    ).toBe(400);
    expect((await api().as(f.member).delete(reactions(c.id))).statusCode).toBe(400);
    expect((await api().as(f.viewer).post(reactions(c.id), { emoji: '👍' })).statusCode).toBe(403);
    expect((await api().as(f.guest).post(reactions(c.id), { emoji: '👍' })).statusCode).toBe(404);
    expect((await api().as(f.outsider).post(reactions(c.id), { emoji: '👍' })).statusCode).toBe(
      404,
    );
  });

  it('bounds the number of distinct emojis on a comment', async () => {
    const c = await comment(f.member, issueUrl(issue));
    await t.ctx.db.insert(schema.commentReactions).values(
      Array.from({ length: 50 }, (_, n) => ({
        commentId: c.id,
        userId: f.admin.id,
        organizationId: f.orgId,
        emoji: `:e${n}:`,
      })),
    );
    expect((await api().as(f.member).post(reactions(c.id), { emoji: ':new:' })).statusCode).toBe(
      422,
    );
    expect((await api().as(f.member).post(reactions(c.id), { emoji: ':e7:' })).statusCode).toBe(
      200,
    );
  });

  it('reactions on deleted comments are gone', async () => {
    const c = await comment(f.member, issueUrl(issue));
    await api().as(f.admin).post(reactions(c.id), { emoji: '👀' });
    await api().as(f.member).delete(commentUrl(c.id));
    expect((await api().as(f.admin).post(reactions(c.id), { emoji: '👀' })).statusCode).toBe(404);
    const rows = await t.ctx.db
      .select()
      .from(schema.commentReactions)
      .where(eq(schema.commentReactions.commentId, c.id));
    expect(rows).toHaveLength(0);
  });
});

describe('document comments', () => {
  it('follow space permissions and publish to the doc room', async () => {
    const d = await createDocument(t, f.orgId, f.spaceId, { title: 'RFC' });
    const url = `/api/v1/orgs/${f.orgId}/documents/${d.id}/comments`;
    const c = await comment(f.member, url);
    const event = await lastEvent(t, 'comment.created', c.id);
    expect(event?.payload).toMatchObject({ target: { type: 'document', id: d.id, title: 'RFC' } });
    expect(
      realtime.published.find(
        (p) =>
          p.event.type === 'comment.created' &&
          (p.event.data as { comment: { id: string } }).comment.id === c.id,
      )?.rooms,
    ).toEqual([`doc:${d.id}`]);
    const [sub] = await t.ctx.db
      .select()
      .from(schema.issueSubscribers)
      .where(eq(schema.issueSubscribers.userId, f.member.id));
    expect(sub === undefined || sub.issueId !== d.id).toBe(true);

    expect((await api().as(f.viewer).get(url)).statusCode).toBe(200);
    expect(
      (
        await api()
          .as(f.viewer)
          .post(url, { body: doc('x') })
      ).statusCode,
    ).toBe(403);
    expect((await api().as(f.guest).get(url)).statusCode).toBe(404);

    const space = await createSpace(t, f.orgId, {
      visibility: 'private',
      members: [{ userId: f.guest.id }],
    });
    const privateDoc = await createDocument(t, f.orgId, space.id);
    const privateUrl = `/api/v1/orgs/${f.orgId}/documents/${privateDoc.id}/comments`;
    expect(
      (
        await api()
          .as(f.guest)
          .post(privateUrl, { body: doc('guest') })
      ).statusCode,
    ).toBe(201);
    expect((await api().as(f.member).get(privateUrl)).statusCode).toBe(404);
    expect((await api().as(f.admin).get(privateUrl)).statusCode).toBe(200);

    const archived = await createDocument(t, f.orgId, f.spaceId, { archived: true });
    expect(
      (
        await api()
          .as(f.member)
          .post(`/api/v1/orgs/${f.orgId}/documents/${archived.id}/comments`, { body: doc('x') })
      ).statusCode,
    ).toBe(422);
  });
});

describe('project update comments', () => {
  it('follow project permissions; deleted updates are gone', async () => {
    const privateTeam = await createTeam(t, f.orgId, { visibility: 'private' });
    const project = await createProject(t, f.orgId, {
      teamIds: [f.teamId],
      memberIds: [f.guest.id],
    });
    const hidden = await createProject(t, f.orgId, { teamIds: [privateTeam.id] });
    const update = await createProjectUpdate(t, f.orgId, project.id, { authorId: f.owner.id });
    const url = `/api/v1/orgs/${f.orgId}/project-updates/${update.id}/comments`;

    const c = await comment(f.member, url);
    const event = await lastEvent(t, 'comment.created', c.id);
    expect(event?.payload).toMatchObject({
      target: { type: 'project_update', id: update.id, projectId: project.id },
    });
    const [activity] = await t.ctx.db
      .select()
      .from(schema.activities)
      .where(
        and(eq(schema.activities.entityId, project.id), eq(schema.activities.action, 'commented')),
      );
    expect(activity).toMatchObject({ entityType: 'project', projectId: project.id });

    expect(
      (
        await api()
          .as(f.guest)
          .post(url, { body: doc('guest member') })
      ).statusCode,
    ).toBe(201);
    expect(
      (
        await api()
          .as(f.viewer)
          .post(url, { body: doc('no') })
      ).statusCode,
    ).toBe(403);

    const hiddenUpdate = await createProjectUpdate(t, f.orgId, hidden.id);
    const hiddenUrl = `/api/v1/orgs/${f.orgId}/project-updates/${hiddenUpdate.id}/comments`;
    expect((await api().as(f.member).get(hiddenUrl)).statusCode).toBe(404);
    expect((await api().as(f.admin).get(hiddenUrl)).statusCode).toBe(200);

    const gone = await createProjectUpdate(t, f.orgId, project.id, { deleted: true });
    expect(
      (await api().as(f.member).get(`/api/v1/orgs/${f.orgId}/project-updates/${gone.id}/comments`))
        .statusCode,
    ).toBe(404);
  });
});

describe('API keys', () => {
  async function apiKey(user: TestUser, scopes: ApiKeyScope[]): Promise<{ accessToken: string }> {
    const prefix = randomBytes(6).toString('hex');
    const raw = `nxk_${prefix}_${randomBytes(24).toString('hex')}`;
    await t.ctx.db.insert(schema.apiKeys).values({
      organizationId: f.orgId,
      createdById: user.id,
      name: 'test key',
      prefix,
      keyHash: sha256Hex(raw),
      scopes,
    });
    return { accessToken: raw };
  }

  it('enforce scopes on top of the creator role and attribute writes to the key', async () => {
    const i = await createIssue(t, f.orgId, f.teamId);
    const readOnly = await apiKey(f.member, ['read']);
    expect((await api().as(readOnly).get(issueUrl(i))).statusCode).toBe(200);
    expect(
      (
        await api()
          .as(readOnly)
          .post(issueUrl(i), { body: doc('x') })
      ).statusCode,
    ).toBe(403);

    const writer = await apiKey(f.member, ['issues:write']);
    const res = await api()
      .as(writer)
      .post(issueUrl(i), { body: doc('from CI') });
    expect(res.statusCode).toBe(201);
    expect(res.json().data.author).toMatchObject({ id: f.member.id });
    const event = await lastEvent(t, 'comment.created', res.json().data.id);
    expect(event?.actor).toEqual({ type: 'api_key', id: f.member.id });

    // A viewer's key cannot exceed the viewer role, whatever its scopes.
    const viewerKey = await apiKey(f.viewer, ['admin']);
    expect(
      (
        await api()
          .as(viewerKey)
          .post(issueUrl(i), { body: doc('x') })
      ).statusCode,
    ).toBe(403);
  });
});
