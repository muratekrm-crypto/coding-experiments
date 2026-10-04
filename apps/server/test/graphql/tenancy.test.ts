import { beforeAll, describe, expect, it } from 'vitest';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import {
  createIssue,
  createLabel,
  createProject,
  defaultTeam,
  issuesUrl,
  type TeamFixture,
} from '../issues/helpers';
import { expectError, gql, ok } from './helpers';

/**
 * Tenant isolation: ids from organization B used inside organization A behave exactly like
 * unknown ids (NOT_FOUND, null with an error) — for reads and writes — and data of B never
 * appears in A's lists.
 */

let t: TestApp;
let a: OrgFixture;
let b: OrgFixture;
let teamA: TeamFixture;
const foreign: Record<string, string> = {};
const doc = (text: string) => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});

beforeAll(async () => {
  t = await createTestApp();
  [a, b] = await Promise.all([
    createOrgFixture(t, 'GQL Tenant A'),
    createOrgFixture(t, 'GQL Tenant B'),
  ]);
  teamA = await defaultTeam(t, a);
  const teamB = await defaultTeam(t, b);
  const api = apiClient(t.app);
  const issue = await createIssue(t, b.orgId, b.owner, {
    teamId: teamB.id,
    title: 'B secret issue',
  });
  foreign.issue = issue.id;
  foreign.identifier = issue.identifier;
  foreign.project = (await createProject(t, b.orgId, { teamIds: [teamB.id] })).id;
  foreign.label = await createLabel(t, b.orgId);
  foreign.team = teamB.id;
  const comment = await api
    .as(b.owner)
    .post(`${issuesUrl(b.orgId)}/${issue.id}/comments`, { body: doc('B comment') });
  foreign.comment = comment.json().data.id;
  const document = await api
    .as(b.owner)
    .post(`/api/v1/orgs/${b.orgId}/spaces/${b.spaceId}/documents`, { title: 'B doc' });
  foreign.document = document.json().data.id;
  foreign.space = b.spaceId;
}, 60_000);

const inA = (field: string) => `query($org: ID!, $id: ID!) { organization(id: $org) { ${field} } }`;

describe('cross-tenant ids', () => {
  it('reads of B objects inside A are NOT_FOUND', async () => {
    const cases: Array<[string, string]> = [
      ['issue(id: $id) { id }', foreign.issue!],
      ['project(id: $id) { id }', foreign.project!],
      ['document(id: $id) { id }', foreign.document!],
      ['documents(spaceId: $id) { nodes { id } }', foreign.space!],
    ];
    for (const [field, id] of cases) {
      const res = await gql(t, a.owner, inA(field), { org: a.orgId, id });
      const err = expectError(res, 'NOT_FOUND');
      // Nullable fields become null; non-null connections null their parent (GraphQL rules).
      expect([
        { organization: null },
        { organization: { [field.split('(')[0]!]: null } },
      ]).toContainEqual(res.data);
      expect(err.extensions.status).toBe(404);
    }
    // Identifiers are resolved inside the org only (B's team key does not exist in A).
    const byIdentifier = await gql(
      t,
      a.owner,
      `query($org: ID!, $ident: String!) { organization(id: $org) { issue(identifier: $ident) { id } } }`,
      { org: a.orgId, ident: foreign.identifier },
    );
    expectError(byIdentifier, 'NOT_FOUND');
  });

  it('B ids in filters never surface B data', async () => {
    const res = ok(
      await gql(
        t,
        a.owner,
        `query($org: ID!, $p: String, $l: [ID!]) { organization(id: $org) {
          byProject: issues(filter: { projectId: $p }) { nodes { id } }
          byLabel: issues(filter: { labelIds: $l }) { nodes { id } }
          labels { id } } }`,
        { org: a.orgId, p: foreign.project, l: [foreign.label] },
      ),
    );
    expect(res.organization.byProject.nodes).toEqual([]);
    expect(res.organization.byLabel.nodes).toEqual([]);
    expect(res.organization.labels.map((l: { id: string }) => l.id)).not.toContain(foreign.label);
    const teamFilter = await gql(
      t,
      a.owner,
      `query($org: ID!, $team: ID) { organization(id: $org) { issues(filter: { teamId: $team }) { nodes { id } } } }`,
      { org: a.orgId, team: foreign.team },
    );
    expectError(teamFilter, 'NOT_FOUND');
  });

  it('writes against B objects inside A are NOT_FOUND and change nothing', async () => {
    const mutations: Array<[string, Record<string, unknown>]> = [
      [
        'mutation($org: ID!, $id: ID!) { updateIssue(orgId: $org, id: $id, input: { title: "pwned" }) { id } }',
        { id: foreign.issue },
      ],
      [
        'mutation($org: ID!, $id: ID!) { archiveIssue(orgId: $org, id: $id) { id } }',
        { id: foreign.issue },
      ],
      [
        'mutation($org: ID!, $id: ID!) { createComment(orgId: $org, issueId: $id, input: { body: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "x" }] }] } }) { id } }',
        { id: foreign.issue },
      ],
      [
        'mutation($org: ID!, $id: ID!) { updateComment(orgId: $org, id: $id, input: { body: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "x" }] }] } }) { id } }',
        { id: foreign.comment },
      ],
      [
        'mutation($org: ID!, $id: ID!) { deleteComment(orgId: $org, id: $id) { id } }',
        { id: foreign.comment },
      ],
    ];
    for (const [query, vars] of mutations) {
      const res = await gql(t, a.owner, query, { org: a.orgId, ...vars });
      expectError(res, 'NOT_FOUND');
    }
    const issue = await apiClient(t.app)
      .as(b.owner)
      .get(`${issuesUrl(b.orgId)}/${foreign.issue}`);
    expect(issue.json().data).toMatchObject({ title: 'B secret issue', archivedAt: null });
    const comments = await apiClient(t.app)
      .as(b.owner)
      .get(`${issuesUrl(b.orgId)}/${foreign.issue}/comments`);
    expect(comments.json().data.map((c: { bodyText: string }) => c.bodyText)).toEqual([
      'B comment',
    ]);
  });

  it('B references in A inputs are rejected like REST (no cross-tenant links)', async () => {
    const create = `mutation($org: ID!, $input: CreateIssueInput!) { createIssue(orgId: $org, input: $input) { issue { id } } }`;
    const inputs = [
      { teamId: teamA.id, title: 'x', assigneeId: b.owner.id },
      { teamId: teamA.id, title: 'x', labelIds: [foreign.label] },
      { teamId: teamA.id, title: 'x', projectId: foreign.project },
      { teamId: teamA.id, title: 'x', parentId: foreign.issue },
      { teamId: foreign.team, title: 'x' },
    ];
    for (const input of inputs) {
      const rest = await apiClient(t.app).as(a.owner).post(issuesUrl(a.orgId), input);
      const res = await gql(t, a.owner, create, { org: a.orgId, input });
      expect(res.errors).toHaveLength(1);
      expect(res.errors[0]!.extensions.status).toBe(rest.statusCode);
      expect(rest.statusCode).toBeGreaterThanOrEqual(400);
    }
  });

  it('members of A cannot address organization B at all', async () => {
    const res = await gql(t, a.member, inA('issue(id: $id) { id }'), {
      org: b.orgId,
      id: foreign.issue,
    });
    expectError(res, 'NOT_FOUND');
    const mutation = await gql(
      t,
      a.member,
      'mutation($org: ID!, $id: ID!) { archiveIssue(orgId: $org, id: $id) { id } }',
      { org: b.orgId, id: foreign.issue },
    );
    expectError(mutation, 'NOT_FOUND');
  });
});
