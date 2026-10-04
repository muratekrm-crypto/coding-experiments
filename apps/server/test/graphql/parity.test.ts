import { beforeAll, describe, expect, it } from 'vitest';
import type { OrgRole } from '@nexus/shared';
import { apiClient, createTestApp, type TestApp, type TestUser } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import {
  createIssue,
  createTeam,
  defaultTeam,
  issuesUrl,
  type TeamFixture,
} from '../issues/helpers';
import { gql, type GqlResponse } from './helpers';

/**
 * Authorization parity: for every org role (and an outsider) the GraphQL answer must match the
 * REST answer for the same operation — success, or the same HTTP-equivalent status
 * (`extensions.status`) — because both transports call the same services and policy.
 */

type Who = OrgRole | 'none';
const WHO: Who[] = ['owner', 'admin', 'member', 'guest', 'viewer', 'none'];

let t: TestApp;
let f: OrgFixture;
let publicTeam: TeamFixture;
let privateTeam: TeamFixture; // only the member (and guest) belong to it
const api = () => apiClient(t.app);
const doc = (text: string) => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});

beforeAll(async () => {
  t = await createTestApp();
  f = await createOrgFixture(t, 'GQL Parity');
  publicTeam = await defaultTeam(t, f);
  privateTeam = await createTeam(t, f.orgId, {
    visibility: 'private',
    members: [{ id: f.member.id }, { id: f.guest.id }],
  });
});

/** HTTP-equivalent status of a single-field GraphQL result. */
function statusOf(res: GqlResponse<unknown>, success: number): number {
  if (res.status !== 200) return res.status;
  if (res.errors.length === 0) return success;
  expect(res.errors).toHaveLength(1);
  return res.errors[0]!.extensions.status as number;
}

async function compare(
  user: TestUser,
  rest: () => Promise<{ statusCode: number }>,
  graphql: () => Promise<GqlResponse<unknown>>,
): Promise<{ rest: number; graphql: number }> {
  const r = await rest();
  const g = await graphql();
  const success = r.statusCode >= 200 && r.statusCode < 300 ? r.statusCode : 200;
  return { rest: r.statusCode, graphql: statusOf(g, success) };
}

describe.each(WHO)('%s', (who) => {
  const user = () => f.byRole[who];

  it('reads issues in public and private teams like REST', async () => {
    for (const team of [publicTeam, privateTeam]) {
      const issue = await createIssue(t, f.orgId, f.member, {
        teamId: team.id,
        title: `read ${who}`,
      });
      const result = await compare(
        user(),
        () =>
          api()
            .as(user())
            .get(`${issuesUrl(f.orgId)}/${issue.id}`),
        () =>
          gql(
            t,
            user(),
            `query($org: ID!, $id: ID!) { organization(id: $org) { issue(id: $id) { id } } }`,
            {
              org: f.orgId,
              id: issue.id,
            },
          ),
      );
      expect(result.graphql, `${who} ${team.id === privateTeam.id ? 'private' : 'public'}`).toBe(
        result.rest,
      );
    }
  });

  it('lists the same issues as REST', async () => {
    const rest = await api()
      .as(user())
      .get(`${issuesUrl(f.orgId)}?limit=100`);
    const res = await gql(
      t,
      user(),
      `query($org: ID!) { organization(id: $org) { issues(first: 100) { nodes { id } } } }`,
      { org: f.orgId },
    );
    if (rest.statusCode !== 200) {
      expect(statusOf(res, 200)).toBe(rest.statusCode);
      return;
    }
    expect(res.data.organization.issues.nodes.map((n: { id: string }) => n.id)).toEqual(
      rest.json().data.map((i: { id: string }) => i.id),
    );
  });

  it('updates issues like REST', async () => {
    for (const team of [publicTeam, privateTeam]) {
      const restIssue = await createIssue(t, f.orgId, f.member, { teamId: team.id, title: 'u' });
      const gqlIssue = await createIssue(t, f.orgId, f.member, { teamId: team.id, title: 'u' });
      const result = await compare(
        user(),
        () =>
          api()
            .as(user())
            .patch(`${issuesUrl(f.orgId)}/${restIssue.id}`, { title: 'edited', version: 1 }),
        () =>
          gql(
            t,
            user(),
            `mutation($org: ID!, $id: ID!) { updateIssue(orgId: $org, id: $id, input: { title: "edited", version: 1 }) { id } }`,
            { org: f.orgId, id: gqlIssue.id },
          ),
      );
      expect(result.graphql, `${who} update`).toBe(result.rest);
    }
  });

  it('archives issues like REST', async () => {
    const restIssue = await createIssue(t, f.orgId, f.member, {
      teamId: publicTeam.id,
      title: 'a',
    });
    const gqlIssue = await createIssue(t, f.orgId, f.member, { teamId: publicTeam.id, title: 'a' });
    const result = await compare(
      user(),
      () =>
        api()
          .as(user())
          .post(`${issuesUrl(f.orgId)}/${restIssue.id}/archive`),
      () =>
        gql(
          t,
          user(),
          `mutation($org: ID!, $id: ID!) { archiveIssue(orgId: $org, id: $id) { id } }`,
          {
            org: f.orgId,
            id: gqlIssue.id,
          },
        ),
    );
    expect(result.graphql).toBe(result.rest);
  });

  it('comments like REST (create, then edit/delete someone else’s comment)', async () => {
    for (const team of [publicTeam, privateTeam]) {
      const issue = await createIssue(t, f.orgId, f.member, { teamId: team.id, title: 'c' });
      const created = await compare(
        user(),
        () =>
          api()
            .as(user())
            .post(`${issuesUrl(f.orgId)}/${issue.id}/comments`, { body: doc('rest') }),
        () =>
          gql(
            t,
            user(),
            `mutation($org: ID!, $id: ID!, $body: JSON!) { createComment(orgId: $org, issueId: $id, input: { body: $body }) { id } }`,
            { org: f.orgId, id: issue.id, body: doc('graphql') },
          ),
      );
      expect(created.graphql, `${who} comment`).toBe(created.rest);

      const others = await Promise.all(
        [1, 2].map(
          async () =>
            (
              await api()
                .as(f.member)
                .post(`${issuesUrl(f.orgId)}/${issue.id}/comments`, { body: doc('mine') })
            ).json().data.id as string,
        ),
      );
      const edit = await compare(
        user(),
        () =>
          api()
            .as(user())
            .patch(`/api/v1/orgs/${f.orgId}/comments/${others[0]}`, { body: doc('x') }),
        () =>
          gql(
            t,
            user(),
            `mutation($org: ID!, $id: ID!, $body: JSON!) { updateComment(orgId: $org, id: $id, input: { body: $body }) { id } }`,
            { org: f.orgId, id: others[1], body: doc('x') },
          ),
      );
      expect(edit.graphql, `${who} edit`).toBe(edit.rest);
      const del = await compare(
        user(),
        () => api().as(user()).delete(`/api/v1/orgs/${f.orgId}/comments/${others[0]}`),
        () =>
          gql(
            t,
            user(),
            `mutation($org: ID!, $id: ID!) { deleteComment(orgId: $org, id: $id) { id } }`,
            {
              org: f.orgId,
              id: others[1],
            },
          ),
      );
      // REST answers 204 on success; GraphQL returns the payload.
      expect(del.graphql === 200 ? 204 : del.graphql, `${who} delete`).toBe(del.rest);
    }
  });
});
