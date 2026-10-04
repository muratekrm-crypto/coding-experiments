import { beforeAll, describe, expect, it } from 'vitest';
import { schema } from '@nexus/db';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import {
  createIssue,
  createLabel,
  createProject,
  createTeam,
  defaultTeam,
  issuesUrl,
  type TeamFixture,
} from '../issues/helpers';
import { expectError, gql, ok } from './helpers';

let t: TestApp;
let f: OrgFixture;
let team: TeamFixture; // default public team (owner is lead)
let secret: TeamFixture; // private team: only the member belongs to it
let labelA: string;
let labelB: string;
let project: { id: string; milestoneId: string };
const api = () => apiClient(t.app);
const issues = {} as Record<
  'parent' | 'child' | 'other' | 'hidden',
  { id: string; identifier: string }
>;
const doc = (text: string) => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});

beforeAll(async () => {
  t = await createTestApp();
  f = await createOrgFixture(t, 'GQL Queries');
  team = await defaultTeam(t, f);
  secret = await createTeam(t, f.orgId, { visibility: 'private', members: [{ id: f.member.id }] });
  labelA = await createLabel(t, f.orgId, { name: 'alpha-label' });
  labelB = await createLabel(t, f.orgId, { teamId: team.id, name: 'beta-label' });
  project = await createProject(t, f.orgId, { teamIds: [team.id], name: 'Apollo' });
  issues.parent = await createIssue(t, f.orgId, f.owner, {
    teamId: team.id,
    title: 'Parent zebra issue',
    description: doc('the description'),
    priority: 1,
    assigneeId: f.member.id,
    labelIds: [labelA, labelB],
    projectId: project.id,
    milestoneId: project.milestoneId,
    dueDate: '2026-12-24',
  });
  issues.child = await createIssue(t, f.orgId, f.owner, {
    teamId: team.id,
    title: 'Child issue',
    parentId: issues.parent.id,
    priority: 3,
  });
  issues.other = await createIssue(t, f.orgId, f.member, { teamId: team.id, title: 'Unrelated' });
  issues.hidden = await createIssue(t, f.orgId, f.member, {
    teamId: secret.id,
    title: 'Secret plan',
    parentId: issues.parent.id,
  });
  // Relations: parent blocks other; other relates to the hidden issue (must not leak).
  await api()
    .as(f.owner)
    .post(`${issuesUrl(f.orgId)}/${issues.parent.id}/relations`, {
      type: 'blocks',
      relatedIssueId: issues.other.id,
    });
  await api()
    .as(f.member)
    .post(`${issuesUrl(f.orgId)}/${issues.other.id}/relations`, {
      type: 'relates',
      relatedIssueId: issues.hidden.id,
    });
  for (const text of ['first', 'second', 'third'])
    await api()
      .as(f.member)
      .post(`${issuesUrl(f.orgId)}/${issues.parent.id}/comments`, { body: doc(text) });
}, 60_000);

describe('viewer', () => {
  it('returns the user and memberships', async () => {
    const data = ok(
      await gql(
        t,
        f.member,
        `{ viewer { user { id email name } memberships { organizationId slug role } } }`,
      ),
    );
    expect(data.viewer.user).toMatchObject({ id: f.member.id, email: f.member.email });
    expect(data.viewer.memberships).toContainEqual({
      organizationId: f.orgId,
      slug: f.slug,
      role: 'MEMBER',
    });
  });
});

describe('organization', () => {
  it('resolves by id and by slug with the viewer role', async () => {
    const q = `query($id: ID, $slug: String) { organization(id: $id, slug: $slug) { id slug role memberCount } }`;
    const byId = ok(await gql(t, f.viewer, q, { id: f.orgId }));
    const bySlug = ok(await gql(t, f.viewer, q, { slug: f.slug.toUpperCase() }));
    expect(byId.organization).toEqual(bySlug.organization);
    expect(byId.organization).toMatchObject({ id: f.orgId, role: 'VIEWER', memberCount: 5 });
  });

  it('is NOT_FOUND for non-members and unknown ids', async () => {
    for (const vars of [
      { id: f.orgId },
      { id: '00000000-0000-4000-8000-000000000000' },
      { id: 'nope' },
    ]) {
      const res = await gql(t, f.outsider, `query($id: ID) { organization(id: $id) { id } }`, vars);
      expectError(res, 'NOT_FOUND');
      expect(res.data).toEqual({ organization: null });
    }
  });

  it('requires exactly one of id or slug', async () => {
    const res = await gql(t, f.owner, `{ organization { id } }`);
    const err = expectError(res, 'BAD_USER_INPUT');
    expect(err.extensions.issues).toEqual([expect.objectContaining({ path: 'id' })]);
  });
});

describe('teams, states and labels', () => {
  const q = `query($org: ID!) { organization(id: $org) { teams { id key myRole memberCount
    issueCounts { backlog started } states { name type isDefault } labels { name team { key } } url } } }`;

  it('lists readable teams only, with counts, ordered states and applicable labels', async () => {
    const asMember = ok(await gql(t, f.member, q, { org: f.orgId }));
    const keys = asMember.organization.teams.map((x: { key: string }) => x.key);
    expect(keys).toEqual(expect.arrayContaining([team.key, secret.key]));
    const def = asMember.organization.teams.find((x: { key: string }) => x.key === team.key);
    expect(def).toMatchObject({ myRole: null, issueCounts: { backlog: 3 } });
    expect(def.states.map((s: { type: string }) => s.type)).toEqual([
      'BACKLOG',
      'UNSTARTED',
      'STARTED',
      'STARTED',
      'COMPLETED',
      'CANCELED',
    ]);
    expect(def.labels.map((l: { name: string }) => l.name)).toEqual(['alpha-label', 'beta-label']);
    expect(def.labels[1].team).toEqual({ key: team.key });
    expect(def.url).toBe(`/${f.slug}/team/${team.key}`);
    const mine = asMember.organization.teams.find((x: { key: string }) => x.key === secret.key);
    expect(mine.myRole).toBe('MEMBER');

    const asViewer = ok(await gql(t, f.viewer, q, { org: f.orgId }));
    expect(asViewer.organization.teams.map((x: { key: string }) => x.key)).not.toContain(
      secret.key,
    );
  });

  it('team(key) is case-insensitive and conceals private teams', async () => {
    const q2 = `query($org: ID!, $key: String!) { organization(id: $org) { team(key: $key) { id } } }`;
    const found = ok(await gql(t, f.member, q2, { org: f.orgId, key: secret.key.toLowerCase() }));
    expect(found.organization.team).toEqual({ id: secret.id });
    expectError(await gql(t, f.viewer, q2, { org: f.orgId, key: secret.key }), 'NOT_FOUND');
    expectError(await gql(t, f.viewer, q2, { org: f.orgId, key: 'ZZZZZ' }), 'NOT_FOUND');
  });

  it('organization labels mirror the REST label list', async () => {
    const data = ok(
      await gql(t, f.member, `query($org: ID!) { organization(id: $org) { labels { id name } } }`, {
        org: f.orgId,
      }),
    );
    const rest = (await api().as(f.member).get(`/api/v1/orgs/${f.orgId}/labels`)).json();
    expect(data.organization.labels.map((l: { id: string }) => l.id)).toEqual(
      rest.data.map((l: { id: string }) => l.id),
    );
  });
});

describe('issues', () => {
  const list = `query($org: ID!, $first: Int, $after: String, $filter: IssueFilter, $orderBy: IssueOrder) {
    organization(id: $org) { issues(first: $first, after: $after, filter: $filter, orderBy: $orderBy) {
      edges { cursor node { id identifier } } nodes { id } pageInfo { hasNextPage hasPreviousPage startCursor endCursor } } } }`;

  it('matches the REST list for the same filters and ordering', async () => {
    const data = ok(
      await gql(t, f.member, list, {
        org: f.orgId,
        filter: { teamId: team.id, priorities: [1, 3], labelIds: [labelA] },
        orderBy: { field: 'NUMBER', direction: 'ASC' },
      }),
    );
    const rest = (
      await api()
        .as(f.member)
        .get(
          `${issuesUrl(f.orgId)}?teamId=${team.id}&priorities=1,3&labelIds=${labelA}&sort=number&order=asc`,
        )
    ).json();
    expect(data.organization.issues.nodes.map((n: { id: string }) => n.id)).toEqual(
      rest.data.map((i: { id: string }) => i.id),
    );
    expect(data.organization.issues.nodes).toEqual([{ id: issues.parent.id }]);
  });

  it('supports "me" / "none" filters and hides private teams from non-members', async () => {
    const mine = ok(await gql(t, f.member, list, { org: f.orgId, filter: { assigneeId: 'me' } }));
    expect(mine.organization.issues.nodes).toEqual([{ id: issues.parent.id }]);
    const asViewer = ok(await gql(t, f.viewer, list, { org: f.orgId, first: 100 }));
    const ids = asViewer.organization.issues.nodes.map((n: { id: string }) => n.id);
    expect(ids).toContain(issues.other.id);
    expect(ids).not.toContain(issues.hidden.id);
  });

  it('paginates with keyset cursors (edge cursors resume after their node)', async () => {
    const vars = {
      org: f.orgId,
      filter: { teamId: team.id },
      orderBy: { field: 'NUMBER', direction: 'ASC' },
    };
    const page1 = ok(await gql(t, f.member, list, { ...vars, first: 2 })).organization.issues;
    expect(page1.edges).toHaveLength(2);
    expect(page1.pageInfo).toMatchObject({
      hasNextPage: true,
      hasPreviousPage: false,
      startCursor: page1.edges[0].cursor,
      endCursor: page1.edges[1].cursor,
    });
    const page2 = ok(
      await gql(t, f.member, list, { ...vars, first: 2, after: page1.pageInfo.endCursor }),
    ).organization.issues;
    expect(page2.pageInfo).toMatchObject({ hasNextPage: false, hasPreviousPage: true });
    const fromFirstEdge = ok(
      await gql(t, f.member, list, { ...vars, first: 1, after: page1.edges[0].cursor }),
    ).organization.issues;
    expect(fromFirstEdge.nodes).toEqual([{ id: page1.edges[1].node.id }]);
    const all = [...page1.edges, ...page2.edges].map(
      (e: { node: { identifier: string } }) => e.node.identifier,
    );
    expect(all).toEqual([
      issues.parent.identifier,
      issues.child.identifier,
      issues.other.identifier,
    ]);
  });

  it('validates arguments with the REST contract and reports GraphQL paths', async () => {
    const cases: Array<[Record<string, unknown>, string]> = [
      [{ first: 101 }, 'first'],
      [{ first: 0 }, 'first'],
      [{ filter: { assigneeId: 'somebody' } }, 'filter.assigneeId'],
      [{ filter: { priorities: [9] } }, 'filter.priorities.0'],
      [{ after: 'not-a-cursor' }, 'after'],
    ];
    for (const [vars, path] of cases) {
      const res = await gql(t, f.member, list, { org: f.orgId, ...vars });
      const err = expectError(res, 'BAD_USER_INPUT');
      expect(err.path).toEqual(['organization', 'issues']);
      expect((err.extensions.issues as Array<{ path: string }>).map((i) => i.path)).toContain(path);
    }
  });

  it('resolves a full issue by identifier or id', async () => {
    const q = `query($org: ID!, $id: ID, $identifier: String) { organization(id: $org) {
      issue(id: $id, identifier: $identifier) {
        id identifier url title description priority dueDate version
        state { name type team { key } } team { key } assignee { id name } creator { id }
        labels { name } project { name url teams { key } milestones { name } progress { total } }
        milestone { id name project { id } }
        parent { id } children { nodes { identifier } } subIssueCounts { total completed }
        relations { type issue { identifier } }
        commentCount comments(first: 2) { edges { cursor node { bodyText author { id } } } pageInfo { hasNextPage endCursor } }
      } } }`;
    const byIdentifier = ok(
      await gql(t, f.owner, q, {
        org: f.orgId,
        identifier: issues.parent.identifier.toLowerCase(),
      }),
    ).organization.issue;
    const byId = ok(await gql(t, f.owner, q, { org: f.orgId, id: issues.parent.id })).organization
      .issue;
    expect(byId).toEqual(byIdentifier);
    expect(byId).toMatchObject({
      identifier: issues.parent.identifier,
      url: `/${f.slug}/issue/${issues.parent.identifier}`,
      description: doc('the description'),
      priority: 1,
      dueDate: '2026-12-24',
      state: { name: 'Backlog', type: 'BACKLOG', team: { key: team.key } },
      assignee: { id: f.member.id, name: 'Member User' },
      creator: { id: f.owner.id },
      labels: [{ name: 'alpha-label' }, { name: 'beta-label' }],
      project: { name: 'Apollo', teams: [{ key: team.key }], milestones: [{ name: 'M1' }] },
      milestone: { id: project.milestoneId, project: { id: project.id } },
      parent: null,
      relations: [{ type: 'BLOCKS', issue: { identifier: issues.other.identifier } }],
      commentCount: 3,
    });
    // The owner (admin-level) sees the private team's sub-issue as well.
    expect(byId.children.nodes).toHaveLength(2);
    expect(byId.subIssueCounts).toEqual({ total: 2, completed: 0 });
    expect(byId.comments.edges.map((e: { node: { bodyText: string } }) => e.node.bodyText)).toEqual(
      ['first', 'second'],
    );
    const next = ok(
      await gql(
        t,
        f.owner,
        `query($org: ID!, $id: ID!, $after: String) { organization(id: $org) { issue(id: $id) {
          comments(first: 2, after: $after) { nodes { bodyText } pageInfo { hasNextPage } } } } }`,
        { org: f.orgId, id: issues.parent.id, after: byId.comments.pageInfo.endCursor },
      ),
    ).organization.issue.comments;
    expect(next).toEqual({ nodes: [{ bodyText: 'third' }], pageInfo: { hasNextPage: false } });

    // Cross references into a team the viewer cannot read are filtered (as in REST).
    const asViewer = await gql(
      t,
      f.viewer,
      `query($org: ID!, $id: ID!, $hidden: ID!) { organization(id: $org) {
        issue(id: $id) { children { nodes { id } } subIssueCounts { total } }
        other: issue(id: $hidden) { id } } }`,
      { org: f.orgId, id: issues.parent.id, hidden: issues.hidden.id },
    );
    expect(asViewer.status).toBe(200);
    expect(asViewer.data.organization.issue).toEqual({
      children: { nodes: [{ id: issues.child.id }] },
      subIssueCounts: { total: 1 },
    });
    expect(asViewer.data.organization.other).toBeNull();
    expect(asViewer.errors.map((e) => [e.extensions.code, e.path])).toEqual([
      ['NOT_FOUND', ['organization', 'other']],
    ]);
  });

  it('hides relations and parents in private teams from non-members', async () => {
    const q = `query($org: ID!, $id: ID!) { organization(id: $org) { issue(id: $id) { relations { issue { id } } } } }`;
    const asViewer = ok(await gql(t, f.viewer, q, { org: f.orgId, id: issues.other.id }));
    expect(asViewer.organization.issue.relations).toEqual([{ issue: { id: issues.parent.id } }]);
    const asMember = ok(await gql(t, f.member, q, { org: f.orgId, id: issues.other.id }));
    expect(asMember.organization.issue.relations).toHaveLength(2);
  });

  it('requires exactly one of id or identifier', async () => {
    const res = await gql(
      t,
      f.owner,
      `query($org: ID!) { organization(id: $org) { issue(id: "${issues.parent.id}", identifier: "X-1") { id } } }`,
      { org: f.orgId },
    );
    expectError(res, 'BAD_USER_INPUT');
  });
});

describe('projects', () => {
  it('lists projects with filters and ordering, and resolves one project', async () => {
    const q = `query($org: ID!, $filter: ProjectFilter) { organization(id: $org) {
      projects(first: 10, filter: $filter, orderBy: NAME) { nodes { id name status url issues(first: 5) { nodes { id } } } }
      project(id: "${project.id}") { name lead { id } progress { total completed percent } } } }`;
    const data = ok(
      await gql(t, f.member, q, { org: f.orgId, filter: { status: ['PLANNED'], q: 'apol' } }),
    );
    expect(data.organization.projects.nodes).toEqual([
      {
        id: project.id,
        name: 'Apollo',
        status: 'PLANNED',
        url: `/${f.slug}/projects/${project.id}`,
        issues: { nodes: [{ id: issues.parent.id }] },
      },
    ]);
    expect(data.organization.project).toMatchObject({
      name: 'Apollo',
      lead: null,
      progress: { total: 1 },
    });
    const none = ok(await gql(t, f.member, q, { org: f.orgId, filter: { status: ['COMPLETED'] } }));
    expect(none.organization.projects.nodes).toEqual([]);
  });
});

describe('members', () => {
  it('lists members with cursors and hides emails from viewers', async () => {
    const q = `query($org: ID!, $after: String) { organization(id: $org) { members(first: 3, after: $after) {
      edges { cursor node { user { id name } email role joinedAt } } pageInfo { hasNextPage endCursor } } } }`;
    const page1 = ok(await gql(t, f.viewer, q, { org: f.orgId })).organization.members;
    expect(page1.edges).toHaveLength(3);
    expect(page1.pageInfo.hasNextPage).toBe(true);
    const page2 = ok(await gql(t, f.viewer, q, { org: f.orgId, after: page1.pageInfo.endCursor }))
      .organization.members;
    const all = [...page1.edges, ...page2.edges].map(
      (e: { node: { user: { id: string } } }) => e.node,
    );
    expect(all).toHaveLength(5);
    for (const m of all as Array<{ user: { id: string }; email: string | null }>) {
      if (m.user.id === f.viewer.id) expect(m.email).toBe(f.viewer.email);
      else expect(m.email).toBeNull();
    }
    const asAdmin = ok(await gql(t, f.admin, q, { org: f.orgId })).organization.members;
    expect(
      asAdmin.edges.every((e: { node: { email: string | null } }) => e.node.email !== null),
    ).toBe(true);
  });
});

describe('documents', () => {
  it('lists spaces, one tree level, and a document with content', async () => {
    const created = await api()
      .as(f.member)
      .post(`/api/v1/orgs/${f.orgId}/spaces/${f.spaceId}/documents`, { title: 'Handbook' });
    expect(created.statusCode, created.body).toBe(201);
    const docId = created.json().data.id;
    const child = await api()
      .as(f.member)
      .post(`/api/v1/orgs/${f.orgId}/spaces/${f.spaceId}/documents`, {
        title: 'Chapter',
        parentId: docId,
      });
    expect(child.statusCode, child.body).toBe(201);

    const q = `query($org: ID!, $space: ID!, $parent: ID, $doc: ID!) { organization(id: $org) {
      spaces { id name url }
      documents(spaceId: $space, parentId: $parent) { nodes { id title hasChildren url } }
      document(id: $doc) { id title content breadcrumbs { id } viewerCanEdit } } }`;
    const root = ok(await gql(t, f.member, q, { org: f.orgId, space: f.spaceId, doc: docId }));
    expect(root.organization.spaces.map((s: { id: string }) => s.id)).toContain(f.spaceId);
    expect(root.organization.documents.nodes).toContainEqual({
      id: docId,
      title: 'Handbook',
      hasChildren: true,
      url: `/${f.slug}/docs/${docId}`,
    });
    expect(root.organization.document).toMatchObject({
      id: docId,
      title: 'Handbook',
      breadcrumbs: [],
      viewerCanEdit: true,
    });
    expect(root.organization.document.content).toMatchObject({ type: 'doc' });
    const level2 = ok(
      await gql(t, f.member, q, { org: f.orgId, space: f.spaceId, parent: docId, doc: docId }),
    );
    expect(level2.organization.documents.nodes.map((n: { title: string }) => n.title)).toEqual([
      'Chapter',
    ]);
  });
});

describe('notifications and search', () => {
  it('lists the viewer’s notifications with counts', async () => {
    await t.ctx.db.insert(schema.notifications).values(
      [1, 2].map((i) => ({
        organizationId: f.orgId,
        userId: f.member.id,
        type: 'mention' as const,
        actorId: f.owner.id,
        entityType: 'issue',
        entityId: issues.parent.id,
        groupKey: `issue:${issues.parent.id}`,
        data: { title: `Mention ${i}`, url: `/issue/${issues.parent.identifier}` },
      })),
    );
    const q = `query($org: ID!) { organization(id: $org) { unreadNotificationCount
      notifications(first: 1) { nodes { type title url actor { id } readAt } pageInfo { hasNextPage } }
      grouped: notifications(grouped: true) { nodes { groupCount groupUnreadCount } } } }`;
    const data = ok(await gql(t, f.member, q, { org: f.orgId })).organization;
    expect(data.unreadNotificationCount).toBe(2);
    expect(data.notifications.nodes).toEqual([
      {
        type: 'MENTION',
        title: 'Mention 2',
        url: `/${f.slug}/issue/${issues.parent.identifier}`,
        actor: { id: f.owner.id },
        readAt: null,
      },
    ]);
    expect(data.notifications.pageInfo.hasNextPage).toBe(true);
    expect(data.grouped.nodes).toEqual([{ groupCount: 2, groupUnreadCount: 2 }]);
    const others = ok(await gql(t, f.viewer, q, { org: f.orgId })).organization;
    expect(others.notifications.nodes).toEqual([]);
  });

  it('searches only what the viewer can read', async () => {
    const q = `query($org: ID!, $q: String!) { organization(id: $org) { search(query: $q, types: [ISSUE]) { type id title url } } }`;
    const hit = ok(await gql(t, f.viewer, q, { org: f.orgId, q: 'zebra' })).organization.search;
    expect(hit).toEqual([
      {
        type: 'ISSUE',
        id: issues.parent.id,
        title: 'Parent zebra issue',
        url: `/${f.slug}/issue/${issues.parent.identifier}`,
      },
    ]);
    expect(
      ok(await gql(t, f.viewer, q, { org: f.orgId, q: 'secret plan' })).organization.search,
    ).toEqual([]);
    expect(
      ok(await gql(t, f.member, q, { org: f.orgId, q: 'secret plan' })).organization.search,
    ).toHaveLength(1);
    expectError(await gql(t, f.viewer, q, { org: f.orgId, q: '   ' }), 'BAD_USER_INPUT');
  });
});
