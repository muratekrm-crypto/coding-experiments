import { describe, expect, it } from 'vitest';
import { Client, QueryCounter, setupApi } from './support.js';

const counter = new QueryCounter();
const env = await setupApi({ metrics: counter });
const strict = await setupApi({
  config: {
    GRAPHQL_INTROSPECTION: 'false',
    GRAPHQL_MAX_DEPTH: '6',
    GRAPHQL_MAX_COST: '2000',
    GRAPHQL_MAX_ALIASES: '5',
  },
});

async function gql(client: Client, query: string, variables: Record<string, unknown> = {}) {
  const res = await client.post('/graphql', { query, variables });
  return {
    status: res.statusCode,
    body: res.json() as {
      data?: Record<string, unknown>;
      errors?: { message: string; extensions?: Record<string, unknown> }[];
    },
  };
}

async function seed(client: Client, orgSlug: string, n: number) {
  const team = (await client.get(`/api/v1/orgs/${orgSlug}/teams`)).json()[0];
  const project = (
    await client.post(`/api/v1/orgs/${orgSlug}/projects`, {
      name: 'Apollo',
      status: 'IN_PROGRESS',
      teamIds: [team.id],
      memberIds: [],
    })
  ).json();
  const parent = (
    await client.post(`/api/v1/orgs/${orgSlug}/issues`, {
      teamId: team.id,
      title: 'Parent',
      projectId: project.id,
    })
  ).json();
  for (let i = 0; i < n; i++) {
    const res = await client.post(`/api/v1/orgs/${orgSlug}/issues`, {
      teamId: team.id,
      title: `Child ${i}`,
      projectId: project.id,
      parentId: parent.id,
    });
    expect(res.statusCode).toBe(201);
  }
  return { team, project, parent };
}

describe('GraphQL', () => {
  it('requires authentication and CSRF for cookie sessions', async () => {
    const anon = new Client(env.app);
    expect((await anon.post('/graphql', { query: '{ viewer { id } }' })).statusCode).toBe(401);
    const user = new Client(env.app);
    await user.register();
    const csrf = user.csrf;
    user.csrf = null;
    expect((await user.post('/graphql', { query: '{ viewer { id } }' })).statusCode).toBe(403);
    user.csrf = csrf;
    const ok = await gql(user, '{ viewer { id name organizations { slug role } } }');
    expect(ok.status).toBe(200);
    expect((ok.body.data?.viewer as { organizations: unknown[] }).organizations).toHaveLength(1);
  });

  it('resolves nested data with batched loaders (query count independent of result size)', async () => {
    const query = `query($org: String!) { organization(slug: $org) { issues(first: 50) { nodes { identifier team { key } project { name } parent { title } state { name } assignee { name } } } } }`;
    async function measure(children: number): Promise<{
      used: number;
      nodes: {
        team: { key: string };
        project: { name: string };
        parent: { title: string } | null;
      }[];
    }> {
      const user = new Client(env.app);
      const { orgSlug } = await user.register();
      await seed(user, orgSlug, children);
      await gql(user, query, { org: orgSlug }); // warm per-process caches
      const before = counter.queries;
      const res = await gql(user, query, { org: orgSlug });
      const nodes = (res.body.data?.organization as { issues: { nodes: never[] } }).issues.nodes;
      return { used: counter.queries - before, nodes };
    }
    const small = await measure(2);
    const large = await measure(14);
    expect(large.nodes).toHaveLength(15);
    expect(large.nodes.every((n) => n.team.key === 'GEN' && n.project.name === 'Apollo')).toBe(
      true,
    );
    expect(large.nodes.filter((n) => n.parent?.title === 'Parent')).toHaveLength(14);
    // Batching: 7x more issues (each resolving team, project and parent) costs no extra queries.
    expect(large.used).toBe(small.used);
  });

  it('validates mutation input with the same rules as REST', async () => {
    const user = new Client(env.app);
    const { orgSlug } = await user.register();
    const bad = await gql(
      user,
      `mutation($org: String!) { createIssue(org: $org, input: { title: "" }) { id } }`,
      { org: orgSlug },
    );
    expect(bad.body.errors?.[0]?.extensions?.code).toBe('VALIDATION_FAILED');
    const team = (await user.get(`/api/v1/orgs/${orgSlug}/teams`)).json()[0];
    const good = await gql(
      user,
      `mutation($org: String!, $input: JSON!) { createIssue(org: $org, input: $input) { identifier title priority } }`,
      { org: orgSlug, input: { teamId: team.id, title: 'From GraphQL', priority: 2 } },
    );
    expect(good.body.data?.createIssue).toMatchObject({ title: 'From GraphQL', priority: 2 });
  });

  it('hides organizations and private data from non-members', async () => {
    const owner = new Client(env.app);
    const { orgSlug } = await owner.register();
    const stranger = new Client(env.app);
    await stranger.register();
    const res = await gql(stranger, `query($org: String!) { organization(slug: $org) { id } }`, {
      org: orgSlug,
    });
    expect(res.body.data?.organization).toBeNull();
    const mutation = await gql(
      stranger,
      `mutation($org: String!) { markNotificationsRead(org: $org, all: true) }`,
      { org: orgSlug },
    );
    expect(mutation.body.errors?.[0]?.extensions?.code).toBe('NOT_FOUND');
  });

  it('enforces depth, alias and cost limits and can disable introspection', async () => {
    const user = new Client(strict.app);
    const { orgSlug } = await user.register();
    const deep = await gql(
      user,
      `query($org: String!) { organization(slug: $org) { issues { nodes { parent { parent { parent { parent { title } } } } } } } }`,
      { org: orgSlug },
    );
    expect(deep.body.errors?.[0]?.extensions?.code).toBe('QUERY_TOO_COMPLEX');
    const aliases = await gql(
      user,
      `{ a: viewer { id } b: viewer { id } c: viewer { id } d: viewer { id } e: viewer { id } f: viewer { id } }`,
    );
    expect(aliases.body.errors?.[0]?.message).toMatch(/aliases/);
    const costly = await gql(
      user,
      `query($org: String!) { organization(slug: $org) { issues(first: 100) { nodes { comments { author { name } } children { title } } } } }`,
      { org: orgSlug },
    );
    expect(costly.body.errors?.[0]?.message).toMatch(/expensive/);
    const introspection = await gql(user, '{ __schema { types { name } } }');
    expect(introspection.body.errors?.[0]?.message).toMatch(/introspection/i);
    // Masked errors: no internals leak.
    expect(JSON.stringify(costly.body)).not.toMatch(/prisma|stack/i);
  });

  it('rejects oversized documents at parse time', async () => {
    const user = new Client(env.app);
    await user.register();
    const huge = `{ viewer { ${'id '.repeat(6000)} } }`;
    const res = await gql(user, huge);
    expect(res.body.errors?.[0]?.message).toMatch(/token/i);
  });
});
