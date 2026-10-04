import { beforeAll, describe, expect, it } from 'vitest';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import {
  createIssue,
  createLabel,
  createProject,
  createTeam,
  type TeamFixture,
} from '../issues/helpers';
import { gql, ok } from './helpers';

/**
 * DataLoader regression guard: resolving a page of issues with their assignee, creator, state,
 * labels, project, team, parent, sub-issue counts, relations and first comments must cost the
 * same number of SQL statements for 5 issues as for 50.
 */

let t: TestApp;
let f: OrgFixture;
let small: TeamFixture;
let large: TeamFixture;

/** Count statements sent through the pool (every non-transactional drizzle query). */
function sqlCounter(app: TestApp) {
  const pool = app.ctx.pool;
  const original = pool.query.bind(pool) as (...args: unknown[]) => unknown;
  let count = 0;
  (pool as unknown as { query: (...args: unknown[]) => unknown }).query = (...args: unknown[]) => {
    count += 1;
    return original(...args);
  };
  return {
    reset: () => (count = 0),
    get count() {
      return count;
    },
    restore: () => {
      (pool as unknown as { query: unknown }).query = original;
    },
  };
}

async function seedTeam(team: TeamFixture, n: number, labels: string[], projectId: string) {
  const assignees = [f.owner.id, f.admin.id, f.member.id];
  let parent: string | undefined;
  for (let i = 0; i < n; i++) {
    const issue = await createIssue(t, f.orgId, f.owner, {
      teamId: team.id,
      title: `Issue ${i}`,
      assigneeId: assignees[i % assignees.length],
      labelIds: [labels[i % labels.length]!, labels[(i + 1) % labels.length]!],
      projectId,
      ...(parent ? { parentId: parent } : {}),
    });
    if (i % 5 === 0) {
      parent = issue.id;
      await apiClient(t.app)
        .as(f.member)
        .post(`/api/v1/orgs/${f.orgId}/issues/${issue.id}/comments`, {
          body: {
            type: 'doc',
            content: [{ type: 'paragraph', content: [{ type: 'text', text: 'hi' }] }],
          },
        });
    }
    if (i % 7 === 1 && parent)
      await apiClient(t.app)
        .as(f.owner)
        .post(`/api/v1/orgs/${f.orgId}/issues/${issue.id}/relations`, {
          type: 'blocks',
          relatedIssueId: parent,
        });
  }
}

beforeAll(async () => {
  t = await createTestApp();
  f = await createOrgFixture(t, 'GQL N+1');
  small = await createTeam(t, f.orgId, { members: [{ id: f.member.id }] });
  large = await createTeam(t, f.orgId, { members: [{ id: f.member.id }] });
  const labels = await Promise.all([1, 2, 3].map(() => createLabel(t, f.orgId)));
  const project = await createProject(t, f.orgId, { teamIds: [small.id, large.id] });
  await seedTeam(small, 5, labels, project.id);
  await seedTeam(large, 50, labels, project.id);
}, 120_000);

const QUERY = `
  query Issues($org: ID!, $team: ID!) {
    organization(id: $org) {
      issues(first: 50, filter: { teamId: $team }, orderBy: { field: NUMBER, direction: ASC }) {
        edges {
          cursor
          node {
            identifier
            url
            title
            assignee { id name }
            creator { id }
            state { id name type }
            labels { id name team { key } }
            project { id name progress { total } }
            team { id key memberCount myRole }
            milestone { id }
            parent { identifier }
            subIssueCounts { total completed }
            relations { type issue { identifier } }
            commentCount
            comments(first: 2) { nodes { id author { name } replies { id } } }
          }
        }
        pageInfo { hasNextPage endCursor }
      }
    }
  }
`;

describe('N+1 freedom', () => {
  it('uses a constant number of SQL statements for 5 vs 50 issues', async () => {
    const counter = sqlCounter(t);
    try {
      // Warm-up (first-use costs such as prepared type parsers are not part of the comparison).
      ok(await gql(t, f.member, QUERY, { org: f.orgId, team: small.id }));

      counter.reset();
      const five = ok(await gql(t, f.member, QUERY, { org: f.orgId, team: small.id }));
      const fiveQueries = counter.count;

      counter.reset();
      const fifty = ok(await gql(t, f.member, QUERY, { org: f.orgId, team: large.id }));
      const fiftyQueries = counter.count;

      expect(five.organization.issues.edges).toHaveLength(5);
      expect(fifty.organization.issues.edges).toHaveLength(50);
      // Every relation was resolved (the data is really there, not empty lists).
      const node = fifty.organization.issues.edges[1].node;
      expect(node.assignee).not.toBeNull();
      expect(node.labels).toHaveLength(2);
      expect(node.project).not.toBeNull();
      expect(node.parent).not.toBeNull();
      expect(node.relations.length).toBeGreaterThan(0);
      expect(fifty.organization.issues.edges[0].node.comments.nodes).toHaveLength(1);

      expect(fiftyQueries).toBe(fiveQueries);
      // One statement per loader batch, independent of N.
      expect(fiftyQueries).toBeLessThanOrEqual(25);
    } finally {
      counter.restore();
    }
  });

  it('batches nested connections across parents (every team’s first issues)', async () => {
    const counter = sqlCounter(t);
    try {
      const query = `query($org: ID!) { organization(id: $org) { teams {
        key issues(first: 3) { nodes { identifier assignee { name } labels { name } } }
        states { name } labels { name } issueCounts { backlog } } } }`;
      ok(await gql(t, f.member, query, { org: f.orgId }));
      counter.reset();
      const data = ok(await gql(t, f.member, query, { org: f.orgId }));
      const withIssues = data.organization.teams.filter(
        (team: { issues: { nodes: unknown[] } }) => team.issues.nodes.length > 0,
      );
      expect(withIssues.length).toBeGreaterThanOrEqual(2);
      // Teams × (issues + states + labels + counts) would be ≥ 12 statements with N+1.
      expect(counter.count).toBeLessThanOrEqual(14);
    } finally {
      counter.restore();
    }
  });
});
