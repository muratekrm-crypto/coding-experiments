import { and, eq } from 'drizzle-orm';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { formatRoom } from '@nexus/shared/realtime';
import { schema } from '@nexus/db';
import { RecordingRealtimePublisher } from '../../src/realtime/publisher';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import {
  activitiesOf,
  createIssue,
  createLabel,
  createTeam,
  defaultTeam,
  issuesUrl,
  outboxEvents,
  type TeamFixture,
} from '../issues/helpers';
import { errorCodes, expectError, gql, ok } from './helpers';

const realtime = new RecordingRealtimePublisher();
let t: TestApp;
let f: OrgFixture;
let team: TeamFixture;
let archivedTeam: TeamFixture;
const api = () => apiClient(t.app);
const doc = (text: string) => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});

beforeAll(async () => {
  t = await createTestApp({ overrides: { realtime } });
  f = await createOrgFixture(t, 'GQL Mutations');
  team = await defaultTeam(t, f);
  archivedTeam = await createTeam(t, f.orgId, { archived: true });
});
beforeEach(() => {
  realtime.published.length = 0;
});

const CREATE = `mutation($org: ID!, $input: CreateIssueInput!, $key: String) {
  createIssue(orgId: $org, input: $input, idempotencyKey: $key) {
    replayed issue { id identifier title priority version state { name } labels { id } assignee { id } description }
  } }`;
const UPDATE = `mutation($org: ID!, $id: ID!, $input: UpdateIssueInput!) {
  updateIssue(orgId: $org, id: $id, input: $input) { id title priority version labels { id } } }`;

describe('createIssue', () => {
  it('creates through the issues service: events, activity, realtime and REST-visible result', async () => {
    const label = await createLabel(t, f.orgId);
    const data = ok(
      await gql(t, f.member, CREATE, {
        org: f.orgId,
        input: {
          teamId: team.id,
          title: '  Created via GraphQL  ',
          priority: 2,
          labelIds: [label],
          assigneeId: f.member.id,
          description: doc('hello'),
        },
      }),
    ).createIssue;
    expect(data).toMatchObject({
      replayed: false,
      issue: {
        title: 'Created via GraphQL',
        priority: 2,
        version: 1,
        state: { name: 'Backlog' },
        labels: [{ id: label }],
        assignee: { id: f.member.id },
        description: doc('hello'),
      },
    });
    const id = data.issue.id;
    const rest = await api()
      .as(f.member)
      .get(`${issuesUrl(f.orgId)}/${id}`);
    expect(rest.json().data).toMatchObject({
      identifier: data.issue.identifier,
      title: 'Created via GraphQL',
    });
    expect((await outboxEvents(t, id)).map((e) => e.type)).toEqual(['issue.created']);
    expect((await activitiesOf(t, id)).map((a) => a.action)).toEqual(['created']);
    expect(realtime.published.map((p) => p.event.type)).toContain('issue.created');
    expect(realtime.published.find((p) => p.event.type === 'issue.created')!.rooms).toContain(
      formatRoom('team', team.id),
    );
  });

  it('rejects invalid input with the REST rules and GraphQL field paths', async () => {
    const cases: Array<[Record<string, unknown>, string]> = [
      [{ teamId: team.id, title: '' }, 'input.title'],
      [{ teamId: team.id, title: 'x', priority: 7 }, 'input.priority'],
      [
        { teamId: team.id, title: 'x', description: { type: 'doc', content: 'nope' } },
        'input.description',
      ],
      [
        { teamId: team.id, title: 'x', startDate: '2026-02-02', dueDate: '2026-01-01' },
        'input.startDate',
      ],
      [{ teamId: 'not-a-uuid', title: 'x' }, 'input.teamId'],
    ];
    for (const [input, path] of cases) {
      const res = await gql(t, f.member, CREATE, { org: f.orgId, input });
      const err = expectError(res, 'BAD_USER_INPUT');
      expect(err.path).toEqual(['createIssue']);
      expect((err.extensions.issues as Array<{ path: string }>).map((i) => i.path)).toContain(path);
      expect(res.data).toBeNull();
    }
    // Service-level validation (label of another team) keeps its field path too.
    const other = await createTeam(t, f.orgId);
    const foreignLabel = await createLabel(t, f.orgId, { teamId: other.id });
    const res = await gql(t, f.member, CREATE, {
      org: f.orgId,
      input: { teamId: team.id, title: 'x', labelIds: [foreignLabel] },
    });
    const err = expectError(res, 'BAD_USER_INPUT');
    expect(JSON.stringify(err.extensions.issues)).toContain('input.labelIds');
  });

  it('rejects unknown input fields and wrong scalar types before execution (400)', async () => {
    const res = await gql(t, f.member, CREATE, {
      org: f.orgId,
      input: { teamId: team.id, title: 'x', organizationId: f.orgId },
    });
    expectError(res, 'BAD_USER_INPUT', 400);
    const date = await gql(t, f.member, CREATE, {
      org: f.orgId,
      input: { teamId: team.id, title: 'x', dueDate: '31/12/2026' },
    });
    expectError(date, 'BAD_USER_INPUT', 400);
  });

  it('honours idempotency keys like the REST header', async () => {
    const vars = { org: f.orgId, input: { teamId: team.id, title: 'Once' }, key: 'gql-idem-1' };
    const first = ok(await gql(t, f.member, CREATE, vars)).createIssue;
    const second = ok(await gql(t, f.member, CREATE, vars)).createIssue;
    expect(second).toMatchObject({ replayed: true, issue: { id: first.issue.id } });
    const changed = await gql(t, f.member, CREATE, {
      ...vars,
      input: { teamId: team.id, title: 'Twice' },
    });
    expect(errorCodes(changed)).toEqual(['BAD_USER_INPUT']);
    const badKey = await gql(t, f.member, CREATE, { ...vars, key: 'bad key with spaces' });
    expect(JSON.stringify(expectError(badKey, 'BAD_USER_INPUT').extensions.issues)).toContain(
      'idempotencyKey',
    );
  });

  it('applies the issue policy (viewer 403, archived team 422)', async () => {
    const viewer = await gql(t, f.viewer, CREATE, {
      org: f.orgId,
      input: { teamId: team.id, title: 'x' },
    });
    expect(expectError(viewer, 'FORBIDDEN').extensions.status).toBe(403);
    const archived = await gql(t, f.member, CREATE, {
      org: f.orgId,
      input: { teamId: archivedTeam.id, title: 'x' },
    });
    const err = expectError(archived, 'BAD_USER_INPUT');
    expect(err.extensions).toMatchObject({ status: 422, restCode: 'unprocessable' });
  });
});

describe('updateIssue / archiveIssue', () => {
  it('updates with optimistic concurrency (VERSION_CONFLICT on a stale version)', async () => {
    const issue = await createIssue(t, f.orgId, f.member, { teamId: team.id, title: 'Before' });
    const updated = ok(
      await gql(t, f.member, UPDATE, {
        org: f.orgId,
        id: issue.identifier,
        input: { version: 1, title: 'After', priority: 4 },
      }),
    ).updateIssue;
    expect(updated).toMatchObject({ id: issue.id, title: 'After', priority: 4, version: 2 });
    expect((await outboxEvents(t, issue.id)).map((e) => e.type)).toEqual([
      'issue.created',
      'issue.updated',
    ]);

    const stale = await gql(t, f.member, UPDATE, {
      org: f.orgId,
      id: issue.id,
      input: { version: 1, title: 'Lost update' },
    });
    const err = expectError(stale, 'VERSION_CONFLICT');
    expect(err.extensions).toMatchObject({ status: 409, currentVersion: 2 });
    expect(stale.data).toBeNull();
    const rest = (
      await api()
        .as(f.member)
        .get(`${issuesUrl(f.orgId)}/${issue.id}`)
    ).json().data;
    expect(rest.title).toBe('After');
  });

  it('serializes concurrent versioned updates: exactly one wins', async () => {
    const issue = await createIssue(t, f.orgId, f.member, { teamId: team.id, title: 'Race' });
    const results = await Promise.all(
      ['A', 'B', 'C'].map((title) =>
        gql(t, f.member, UPDATE, { org: f.orgId, id: issue.id, input: { version: 1, title } }),
      ),
    );
    const codes = results.map((r) => errorCodes(r)[0] ?? 'OK').sort();
    expect(codes).toEqual(['OK', 'VERSION_CONFLICT', 'VERSION_CONFLICT']);
  });

  it('validates the update body like REST', async () => {
    const issue = await createIssue(t, f.orgId, f.member, { teamId: team.id, title: 'Validate' });
    const nothing = await gql(t, f.member, UPDATE, {
      org: f.orgId,
      id: issue.id,
      input: { version: 1 },
    });
    expectError(nothing, 'BAD_USER_INPUT');
    const both = await gql(t, f.member, UPDATE, {
      org: f.orgId,
      id: issue.id,
      input: { labelIds: [], addLabelIds: [] },
    });
    expect(JSON.stringify(expectError(both, 'BAD_USER_INPUT').extensions.issues)).toContain(
      'input.labelIds',
    );
    expectError(
      await gql(t, f.member, UPDATE, { org: f.orgId, id: 'NOPE-999', input: { title: 'x' } }),
      'NOT_FOUND',
    );
  });

  it('archives through the service (idempotent, archived issues leave the default list)', async () => {
    const issue = await createIssue(t, f.orgId, f.member, { teamId: team.id, title: 'Archive me' });
    const q = `mutation($org: ID!, $id: ID!) { archiveIssue(orgId: $org, id: $id) { id archivedAt version } }`;
    const first = ok(await gql(t, f.member, q, { org: f.orgId, id: issue.id })).archiveIssue;
    expect(first.archivedAt).not.toBeNull();
    const again = ok(await gql(t, f.member, q, { org: f.orgId, id: issue.id })).archiveIssue;
    expect(again).toEqual(first);
    expect((await outboxEvents(t, issue.id)).map((e) => e.type)).toEqual([
      'issue.created',
      'issue.archived',
    ]);
    expectError(await gql(t, f.viewer, q, { org: f.orgId, id: issue.id }), 'FORBIDDEN');
  });

  it('runs several mutations in order with fresh data for each', async () => {
    const issue = await createIssue(t, f.orgId, f.member, { teamId: team.id, title: 'Multi' });
    const res = ok(
      await gql(
        t,
        f.member,
        `mutation($org: ID!, $id: ID!) {
          a: updateIssue(orgId: $org, id: $id, input: { title: "One" }) { title version }
          b: updateIssue(orgId: $org, id: $id, input: { title: "Two" }) { title version }
        }`,
        { org: f.orgId, id: issue.id },
      ),
    );
    expect(res).toEqual({ a: { title: 'One', version: 2 }, b: { title: 'Two', version: 3 } });
  });
});

describe('comments', () => {
  const CREATE_COMMENT = `mutation($org: ID!, $issue: ID!, $input: CreateCommentInput!) {
    createComment(orgId: $org, issueId: $issue, input: $input) { id parentId bodyText body author { id } replies { id } } }`;

  it('creates, replies, edits and deletes through the comments service', async () => {
    const issue = await createIssue(t, f.orgId, f.owner, { teamId: team.id, title: 'Discuss' });
    const root = ok(
      await gql(t, f.member, CREATE_COMMENT, {
        org: f.orgId,
        issue: issue.identifier,
        input: { body: doc('root comment'), clientId: 'c-1' },
      }),
    ).createComment;
    expect(root).toMatchObject({
      parentId: null,
      bodyText: 'root comment',
      author: { id: f.member.id },
    });
    const reply = ok(
      await gql(t, f.owner, CREATE_COMMENT, {
        org: f.orgId,
        issue: issue.id,
        input: { body: doc('a reply'), parentId: root.id },
      }),
    ).createComment;
    expect(reply.parentId).toBe(root.id);
    expect(realtime.published.filter((p) => p.event.type === 'comment.created')).toHaveLength(2);

    const edit = `mutation($org: ID!, $id: ID!, $input: UpdateCommentInput!) { updateComment(orgId: $org, id: $id, input: $input) { id bodyText editedAt } }`;
    const edited = ok(
      await gql(t, f.member, edit, { org: f.orgId, id: root.id, input: { body: doc('edited') } }),
    ).updateComment;
    expect(edited).toMatchObject({ id: root.id, bodyText: 'edited' });
    expect(edited.editedAt).not.toBeNull();
    // Only the author edits.
    const notMine = await gql(t, f.owner, edit, {
      org: f.orgId,
      id: root.id,
      input: { body: doc('x') },
    });
    expectError(notMine, 'FORBIDDEN');
    const empty = await gql(t, f.member, edit, {
      org: f.orgId,
      id: root.id,
      input: { body: doc('   ') },
    });
    expect(JSON.stringify(expectError(empty, 'BAD_USER_INPUT').extensions.issues)).toContain(
      'input.body',
    );

    const del = `mutation($org: ID!, $id: ID!) { deleteComment(orgId: $org, id: $id) { id } }`;
    expectError(await gql(t, f.viewer, del, { org: f.orgId, id: root.id }), 'FORBIDDEN');
    expect(ok(await gql(t, f.member, del, { org: f.orgId, id: root.id })).deleteComment).toEqual({
      id: root.id,
    });
    expectError(await gql(t, f.member, del, { org: f.orgId, id: root.id }), 'NOT_FOUND');

    // The deleted root stays as a tombstone because it has a live reply (same as REST).
    const thread = ok(
      await gql(
        t,
        f.member,
        `query($org: ID!, $id: ID!) { organization(id: $org) { issue(id: $id) { commentCount
          comments { nodes { id body deletedAt author { id } replies { bodyText } } } } } }`,
        { org: f.orgId, id: issue.id },
      ),
    ).organization.issue;
    expect(thread.commentCount).toBe(1);
    expect(thread.comments.nodes).toEqual([
      {
        id: root.id,
        body: null,
        deletedAt: expect.any(String),
        author: null,
        replies: [{ bodyText: 'a reply' }],
      },
    ]);
    const rest = (
      await api()
        .as(f.member)
        .get(`${issuesUrl(f.orgId)}/${issue.id}/comments`)
    ).json();
    expect(rest.data.map((c: { id: string }) => c.id)).toEqual([root.id]);
  });

  it('applies the comment policy (viewers cannot comment, archived issues are read-only)', async () => {
    const issue = await createIssue(t, f.orgId, f.owner, { teamId: team.id, title: 'Policy' });
    const viewer = await gql(t, f.viewer, CREATE_COMMENT, {
      org: f.orgId,
      issue: issue.id,
      input: { body: doc('x') },
    });
    expectError(viewer, 'FORBIDDEN');
    await api()
      .as(f.owner)
      .post(`${issuesUrl(f.orgId)}/${issue.id}/archive`);
    const archived = await gql(t, f.member, CREATE_COMMENT, {
      org: f.orgId,
      issue: issue.id,
      input: { body: doc('x') },
    });
    expect(expectError(archived, 'BAD_USER_INPUT').extensions).toMatchObject({
      status: 422,
      reason: 'archived',
    });
  });
});

describe('markNotificationsRead', () => {
  const MARK = `mutation($org: ID!, $ids: [ID!], $all: Boolean, $types: [NotificationType!]) {
    markNotificationsRead(orgId: $org, ids: $ids, all: $all, types: $types) { updated } }`;

  async function notify(userId: string, type: 'mention' | 'assignment') {
    const [row] = await t.ctx.db
      .insert(schema.notifications)
      .values({
        organizationId: f.orgId,
        userId,
        type,
        entityType: 'issue',
        entityId: f.teamId,
        groupKey: `x:${Math.random()}`,
        data: { title: 't', url: '/inbox' },
      })
      .returning({ id: schema.notifications.id });
    return row!.id;
  }

  it('marks by ids (only your own) and all (optionally by type)', async () => {
    const mine = await notify(f.guest.id, 'mention');
    const theirs = await notify(f.member.id, 'mention');
    const byIds = ok(await gql(t, f.guest, MARK, { org: f.orgId, ids: [mine, theirs] }));
    expect(byIds.markNotificationsRead.updated).toBe(1);
    const [theirRow] = await t.ctx.db
      .select({ readAt: schema.notifications.readAt })
      .from(schema.notifications)
      .where(eq(schema.notifications.id, theirs));
    expect(theirRow!.readAt).toBeNull();
    expect(realtime.published.at(-1)!.rooms).toEqual([formatRoom('user', f.guest.id)]);

    await notify(f.guest.id, 'mention');
    await notify(f.guest.id, 'assignment');
    const typed = ok(
      await gql(t, f.guest, MARK, { org: f.orgId, all: true, types: ['ASSIGNMENT'] }),
    );
    expect(typed.markNotificationsRead.updated).toBe(1);
    const all = ok(await gql(t, f.guest, MARK, { org: f.orgId, all: true }));
    expect(all.markNotificationsRead.updated).toBe(1);
    const unread = await t.ctx.db
      .select()
      .from(schema.notifications)
      .where(
        and(
          eq(schema.notifications.userId, f.guest.id),
          eq(schema.notifications.organizationId, f.orgId),
        ),
      );
    expect(unread.every((n) => n.readAt !== null)).toBe(true);
  });

  it('requires exactly one mode and valid ids', async () => {
    expectError(await gql(t, f.guest, MARK, { org: f.orgId }), 'BAD_USER_INPUT');
    expectError(
      await gql(t, f.guest, MARK, { org: f.orgId, ids: [], all: true }),
      'BAD_USER_INPUT',
    );
    const bad = await gql(t, f.guest, MARK, { org: f.orgId, ids: ['nope'] });
    expect(JSON.stringify(expectError(bad, 'BAD_USER_INPUT').extensions.issues)).toContain('ids.0');
  });
});
