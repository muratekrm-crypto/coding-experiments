import { beforeAll, describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { createIssue, createLabel, createProject, defaultTeam } from '../issues/helpers';
import { gql } from './helpers';

let t: TestApp;
let f: OrgFixture;

beforeAll(async () => {
  t = await createTestApp();
  f = await createOrgFixture(t, 'GQL Smoke');
});

describe('smoke', () => {
  it('runs a nested query', async () => {
    const team = await defaultTeam(t, f);
    const label = await createLabel(t, f.orgId);
    const project = await createProject(t, f.orgId, { teamIds: [team.id] });
    const issue = await createIssue(t, f.orgId, f.owner, {
      teamId: team.id,
      title: 'Smoke',
      labelIds: [label],
      projectId: project.id,
      assigneeId: f.member.id,
    });
    const res = await gql(
      t,
      f.owner,
      `query($org: ID!) { viewer { user { id email } memberships { slug role } }
        organization(id: $org) { id name slug role memberCount
          teams { key name myRole memberCount issueCounts { backlog } states { name type } labels { name } }
          issues(first: 5) { edges { cursor node { id identifier url title state { name } team { key } assignee { name } labels { name } project { name progress { total } } comments { nodes { id } } commentCount subIssueCounts { total } } } pageInfo { hasNextPage endCursor } }
          issue(identifier: "${issue.identifier}") { id title relations { id } parent { id } children { nodes { id } } }
        } }`,
      { org: f.orgId },
    );
    console.log(JSON.stringify(res, null, 2).slice(0, 4000));
    expect(res.status).toBe(200);
  });
});
