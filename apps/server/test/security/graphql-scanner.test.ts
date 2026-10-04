import { randomBytes } from 'node:crypto';
import {
  buildClientSchema,
  getIntrospectionQuery,
  getNamedType,
  getNullableType,
  isEnumType,
  isInputObjectType,
  isLeafType,
  isListType,
  isNonNullType,
  isObjectType,
  type GraphQLArgument,
  type GraphQLField,
  type GraphQLInputField,
  type GraphQLInputType,
  type GraphQLObjectType,
  type GraphQLSchema,
  type IntrospectionQuery,
} from 'graphql';
import { beforeAll, describe, expect, it } from 'vitest';
import { schema as db } from '@nexus/db';
import { PNG, upload } from '../attachments/support';
import { apiClient, createTestApp, type TestApp, type TestUser } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { gql } from '../graphql/helpers';
import { rich, seedEveryResource, type Ids } from './seed';

/**
 * Schema-driven GraphQL scanners (the GraphQL counterpart of cross-tenant.test.ts and
 * concealed.test.ts). The schema is introspected, so fields added later are covered without
 * touching this file:
 *
 *  1. Cross-tenant: every argument (or input field) of a root mutation, of an `Organization`
 *     field, or of a field one list level below it that takes an id is probed with ONE id of
 *     another organization at a time, everything else being the caller's own valid ids. The
 *     same probe with only own ids must succeed (so the probe is conclusive) and the foreign
 *     variant must not; no response may contain the victim's marker.
 *  2. Concealed content: a member who is not in a private team / space walks everything
 *     reachable from their organization with a generated query (every field without required
 *     arguments, several levels deep) after public objects were cross-linked to hidden ones
 *     (relations, parents, sub-issues, shared projects and milestones, labels). The hidden
 *     marker must never appear.
 */

let t: TestApp;
let a: OrgFixture;
let b: OrgFixture;
let schema: GraphQLSchema;
let MARK = '';
let victim: Ids = {};
const own: Record<string, string> = {};

const api = () => apiClient(t.app);
const base = (orgId: string) => `/api/v1/orgs/${orgId}`;

async function post(user: TestUser, orgId: string, path: string, body: unknown): Promise<string> {
  const res = await api()
    .as(user)
    .post(`${base(orgId)}${path}`, body);
  if (res.statusCode >= 300) throw new Error(`${path}: ${res.statusCode} ${res.body}`);
  return res.json().data.id as string;
}

beforeAll(async () => {
  t = await createTestApp({ env: { GRAPHQL_MAX_COST: '1000000000', GRAPHQL_MAX_DEPTH: '12' } });
  [a, b] = await Promise.all([
    createOrgFixture(t, 'GQL Scan Attacker'),
    createOrgFixture(t, 'GQL Scan Victim'),
  ]);
  ({ marker: MARK, ids: victim } = await seedEveryResource(t, b));
  victim.userId = b.member.id;
  victim.parentIssueId = victim.issueId;
  victim.attachmentId = (await pendingUpload(b.owner, b.orgId)) ?? undefined;
  // A real notification of the victim organization (ids of others must be ignored).
  const [notification] = await t.ctx.db
    .insert(db.notifications)
    .values({
      organizationId: b.orgId,
      userId: b.owner.id,
      type: 'mention',
      entityType: 'issue',
      entityId: victim.issueId!,
      groupKey: `issue:${victim.issueId}`,
      data: { title: `${MARK} notification` },
    })
    .returning({ id: db.notifications.id });
  victim.notificationId = notification!.id;

  // The attacker's own objects (baseline values that make each probe valid).
  own.teamId = a.teamId;
  own.spaceId = a.spaceId;
  own.userId = a.member.id;
  own.labelId = await post(a.owner, a.orgId, '/labels', { name: 'own', color: '#00ff00' });
  own.projectId = await post(a.owner, a.orgId, '/projects', {
    name: 'own project',
    teamIds: [a.teamId],
  });
  own.milestoneId = await post(a.owner, a.orgId, `/projects/${own.projectId}/milestones`, {
    name: 'own milestone',
  });
  own.documentId = await post(a.owner, a.orgId, `/spaces/${a.spaceId}/documents`, {
    title: 'own doc',
  });
  const states = await api()
    .as(a.owner)
    .get(`${base(a.orgId)}/teams/${a.teamId}/states`);
  own.stateId = states.json().data[0].id;
  own.templateId = await post(a.owner, a.orgId, `/teams/${a.teamId}/templates`, {
    name: 'own template',
    title: 'own',
  });
  const introspection = await gql<IntrospectionQuery>(t, a.owner, getIntrospectionQuery());
  schema = buildClientSchema(introspection.data!);
}, 120_000);

// ------------------------------------------------------------------------- probe building

/** Kinds of id an argument named `name` refers to, given the field it belongs to. */
function idKind(fieldName: string, argName: string, returnType: string): string | null {
  const n = argName.replace(/s$/, '');
  // Client-generated correlation ids are not references to stored objects.
  if (n === 'orgId' || n === 'clientId') return null;
  if (n === 'issueId') return 'issueId';
  if (n === 'id') {
    if (/comment/i.test(fieldName)) return 'commentId';
    if (/document/i.test(fieldName) || returnType === 'Document') return 'documentId';
    if (/project/i.test(fieldName) || returnType === 'Project') return 'projectId';
    if (/notification/i.test(fieldName)) return 'notificationId';
    return 'issueId';
  }
  if (n === 'parentId') {
    if (/comment/i.test(fieldName)) return 'commentId';
    if (/document/i.test(fieldName)) return 'documentId';
    return 'parentIssueId';
  }
  if (/^(add|remove)?[lL]abelId$/.test(n)) return 'labelId';
  if (n === 'assigneeId' || n === 'creatorId' || n === 'leadId') return 'userId';
  if (n === 'stateId') return 'stateId';
  if (n.endsWith('Id')) return n;
  return null;
}

const isIdLike = (type: GraphQLInputType, name: string) => {
  const named = getNamedType(type);
  return named.name === 'ID' || (named.name === 'String' && /Ids?$/.test(name));
};

/** A sample value for a required non-id argument / input field. */
function sample(type: GraphQLInputType, name: string): unknown {
  const nullable = getNullableType(type) as GraphQLInputType;
  if (isListType(nullable)) return [sample(nullable.ofType as GraphQLInputType, name)];
  const named = getNamedType(type);
  if (isEnumType(named)) return named.getValues()[0]!.value;
  if (isInputObjectType(named)) return requiredFields(named.getFields());
  switch (named.name) {
    case 'String':
      return name === 'query' ? MARK : 'scan';
    case 'Int':
    case 'Float':
      return 1;
    case 'Boolean':
      return false;
    case 'Date':
      return '2030-01-01';
    case 'DateTime':
      return '2030-01-01T00:00:00.000Z';
    case 'JSON':
      return rich('scan');
    default:
      return 'scan';
  }
}

/** Required input fields, plus the ones every create needs in practice (title / name). */
function requiredFields(fields: Record<string, GraphQLInputField>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const field of Object.values(fields))
    if (
      (isNonNullType(field.type) && field.defaultValue === undefined) ||
      field.name === 'title' ||
      field.name === 'name'
    )
      out[field.name] = sample(field.type, field.name);
  return out;
}

interface IdSlot {
  /** Argument name, or `input.<field>` for a field of an input-object argument. */
  path: string;
  kind: string;
  list: boolean;
}

function idSlots(field: GraphQLField<unknown, unknown>): IdSlot[] {
  const slots: IdSlot[] = [];
  const ret = getNamedType(field.type).name;
  const add = (path: string, type: GraphQLInputType, name: string) => {
    if (!isIdLike(type, name)) return;
    const kind = idKind(field.name, name, ret);
    if (kind) slots.push({ path, kind, list: isListType(getNullableType(type)) });
  };
  for (const arg of field.args) {
    const named = getNamedType(arg.type);
    if (isInputObjectType(named))
      for (const f of Object.values(named.getFields()))
        add(`${arg.name}.${f.name}`, f.type, f.name);
    else add(arg.name, arg.type, arg.name);
  }
  return slots;
}

/** Argument values: required ones sampled, id slots from `ids` (own or victim). */
function argValues(
  field: GraphQLField<unknown, unknown>,
  slots: IdSlot[],
  pick: (slot: IdSlot) => string | undefined,
  orgId: string,
): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  for (const arg of field.args as readonly GraphQLArgument[]) {
    if (arg.name === 'orgId') values.orgId = orgId;
    else if (isNonNullType(arg.type) && arg.defaultValue === undefined)
      values[arg.name] = sample(arg.type, arg.name);
  }
  for (const slot of slots) {
    const value = pick(slot);
    if (value === undefined) continue;
    const [head, tail] = slot.path.split('.') as [string, string | undefined];
    const v = slot.list ? [value] : value;
    if (tail === undefined) values[head] = v;
    else values[head] = { ...((values[head] as object | undefined) ?? {}), [tail]: v };
  }
  return values;
}

/** Selection: scalar fields plus `id`-bearing children (enough to see a marker). */
function leafSelection(type: GraphQLObjectType, depth = 0): string {
  const parts: string[] = [];
  for (const f of Object.values(type.getFields())) {
    if (f.args.some((x) => isNonNullType(x.type) && x.defaultValue === undefined)) continue;
    const named = getNamedType(f.type);
    if (isLeafType(named)) parts.push(f.name);
    else if (isObjectType(named) && depth < 1) {
      const sub = leafSelection(named, depth + 1);
      if (sub) parts.push(`${f.name} { ${sub} }`);
    }
  }
  return parts.join(' ');
}

/** All arguments travel as JSON variables (no literal escaping, enums by value). */
function variableDefs(field: GraphQLField<unknown, unknown>, values: Record<string, unknown>) {
  const defs = field.args
    .filter((arg) => arg.name in values)
    .map((arg) => `$${arg.name}: ${String(arg.type)}`);
  const uses = field.args
    .filter((arg) => arg.name in values)
    .map((arg) => `${arg.name}: $${arg.name}`);
  return {
    defs: defs.length ? `(${defs.join(', ')})` : '',
    uses: uses.length ? `(${uses.join(', ')})` : '',
  };
}

interface Probe {
  label: string;
  /** Builds the operation for a set of argument values; `path` locates the probed field. */
  build: (values: Record<string, unknown>) => { query: string; variables: Record<string, unknown> };
  path: string[];
  field: GraphQLField<unknown, unknown>;
  slots: IdSlot[];
  single: boolean;
  mutation: boolean;
}

function probesFor(): Probe[] {
  const probes: Probe[] = [];
  const mutation = schema.getMutationType()!;
  for (const field of Object.values(mutation.getFields())) {
    const ret = getNamedType(field.type) as GraphQLObjectType;
    probes.push({
      label: `Mutation.${field.name}`,
      field,
      slots: idSlots(field),
      single: true,
      mutation: true,
      path: [field.name],
      build: (values) => {
        const { defs, uses } = variableDefs(field, values);
        return {
          query: `mutation${defs} { ${field.name}${uses} { ${leafSelection(ret)} } }`,
          variables: values,
        };
      },
    });
  }
  const org = schema.getType('Organization') as GraphQLObjectType;
  for (const field of Object.values(org.getFields())) {
    const slots = idSlots(field);
    const named = getNamedType(field.type);
    if (slots.length > 0 && isObjectType(named)) {
      probes.push({
        label: `Organization.${field.name}`,
        field,
        slots,
        single: !isListType(getNullableType(field.type)) && !named.name.endsWith('Connection'),
        mutation: false,
        path: ['organization', field.name],
        build: (values) => {
          const { defs, uses } = variableDefs(field, values);
          return {
            query: `query($org: ID!${defs ? `, ${defs.slice(1, -1)}` : ''}) { organization(id: $org) { ${field.name}${uses} { ${leafSelection(named)} } } }`,
            variables: { org: a.orgId, ...values },
          };
        },
      });
    }
    // One level below: list fields of the organization whose items take id arguments.
    if (field.args.some((x) => isNonNullType(x.type) && x.defaultValue === undefined)) continue;
    const item = named.name.endsWith('Connection')
      ? (getNamedType((named as GraphQLObjectType).getFields().nodes!.type) as GraphQLObjectType)
      : named;
    if (
      !isObjectType(item) ||
      (!isListType(getNullableType(field.type)) && !named.name.endsWith('Connection'))
    )
      continue;
    for (const child of Object.values(item.getFields())) {
      const childSlots = idSlots(child);
      const childType = getNamedType(child.type);
      if (childSlots.length === 0 || !isObjectType(childType)) continue;
      const wrap = named.name.endsWith('Connection')
        ? (inner: string) => `${field.name} { nodes { ${inner} } }`
        : (inner: string) => `${field.name} { ${inner} }`;
      probes.push({
        label: `${item.name}.${child.name} (via Organization.${field.name})`,
        field: child,
        slots: childSlots,
        single: false,
        mutation: false,
        path: [],
        build: (values) => {
          const { defs, uses } = variableDefs(child, values);
          return {
            query: `query($org: ID!${defs ? `, ${defs.slice(1, -1)}` : ''}) { organization(id: $org) { ${wrap(`id ${child.name}${uses} { ${leafSelection(childType)} }`)} } }`,
            variables: { org: a.orgId, ...values },
          };
        },
      });
    }
  }
  return probes;
}

const at = (data: unknown, path: string[]): unknown =>
  path.reduce<unknown>(
    (v, k) => (v && typeof v === 'object' ? (v as Record<string, unknown>)[k] : undefined),
    data,
  );

async function pendingUpload(user: TestUser, orgId: string): Promise<string | null> {
  const res = await upload(t, user, orgId, { filename: 'scan.png', data: PNG });
  return res.statusCode === 201 ? (res.json().data.id as string) : null;
}

/** Fresh own objects for each baseline, so destructive baselines never interfere. */
async function ownIds(): Promise<Record<string, string>> {
  const issueId = await post(a.owner, a.orgId, '/issues', { teamId: a.teamId, title: 'own' });
  const commentId = await post(a.owner, a.orgId, `/issues/${issueId}/comments`, {
    body: rich('own'),
  });
  const attachmentId = (await pendingUpload(a.owner, a.orgId))!;
  const parentIssueId = await post(a.owner, a.orgId, '/issues', { teamId: a.teamId, title: 'p' });
  return {
    ...own,
    issueId,
    commentId,
    attachmentId,
    parentIssueId,
    notificationId: crypto.randomUUID(),
  };
}

/** Slots that only make sense together with another own id. */
const COMPANIONS: Record<string, string[]> = { milestoneId: ['projectId'] };

/** Operations that accept any id but only ever touch the caller's own rows. */
const SELF_SCOPED: Record<string, (data: unknown) => boolean> = {
  'Mutation.markNotificationsRead ids': (data) =>
    (data as { markNotificationsRead?: { updated?: number } }).markNotificationsRead?.updated === 0,
  // Removing a label the issue does not carry is a no-op (nothing foreign is written or read).
  'Mutation.updateIssue input.removeLabelIds': (data) =>
    !(data as { updateIssue?: { labels?: Array<{ id: string }> } }).updateIssue?.labels?.some(
      (l) => l.id === victim.labelId,
    ),
};

describe('GraphQL cross-tenant scanner', () => {
  it('no argument of any operation accepts another organization’s ids', async () => {
    const findings: string[] = [];
    let conclusive = 0;
    let probesRun = 0;
    const probes = probesFor();
    expect(probes.length).toBeGreaterThanOrEqual(10);
    for (const probe of probes) {
      for (const target of probe.slots) {
        const victimId = victim[target.kind];
        if (!victimId) {
          findings.push(`${probe.label} ${target.path}: no victim id of kind ${target.kind}`);
          continue;
        }
        probesRun++;
        const mine = await ownIds();
        // Baseline: own ids for the probed slot, the required slots and the probed slot's
        // companions (a milestone needs its project); every other optional slot stays unset.
        const needed = (s: IdSlot) =>
          isNonNullType(argOrFieldType(probe.field, s.path)) ||
          (COMPANIONS[target.kind] ?? []).includes(s.kind);
        const baselineValues = argValues(
          probe.field,
          probe.slots,
          (s) => (s === target || needed(s) ? mine[s.kind] : undefined),
          a.orgId,
        );
        const foreignValues = argValues(
          probe.field,
          probe.slots,
          (s) => (s === target ? victimId : needed(s) ? mine[s.kind] : undefined),
          a.orgId,
        );
        const baselineOp = probe.build(baselineValues);
        const baseline = await gql(t, a.owner, baselineOp.query, baselineOp.variables);
        const foreignOp = probe.build(foreignValues);
        const res = await gql(t, a.owner, foreignOp.query, foreignOp.variables);
        const where = `${probe.label} ${target.path}`;
        if (res.raw.includes(MARK)) findings.push(`${where} leaked the victim marker`);
        expect(res.status, `${where}: ${res.raw}`).toBeLessThan(500);
        if (!probe.single) continue; // lists may legitimately answer empty
        const baselineOk = baseline.errors.length === 0 && at(baseline.data, probe.path) != null;
        const foreignOk = res.errors.length === 0 && at(res.data, probe.path) != null;
        if (baselineOk) conclusive++;
        const selfScoped = SELF_SCOPED[where];
        if (selfScoped) {
          if (!selfScoped(res.data)) findings.push(`${where} changed another tenant's rows`);
        } else if (foreignOk) findings.push(`${where} accepted a foreign ${target.kind}`);
      }
    }
    expect(findings.join('\n')).toBe('');
    expect(probesRun).toBeGreaterThanOrEqual(20);
    // Most single-object probes must be conclusive (their own-id twin succeeds).
    expect(conclusive).toBeGreaterThanOrEqual(25);
  }, 300_000);

  it('another organization is unreachable by id or slug, and every mutation refuses it', async () => {
    const byId = await gql(t, a.owner, 'query($id: ID!) { organization(id: $id) { id name } }', {
      id: b.orgId,
    });
    const bySlug = await gql(
      t,
      a.owner,
      'query($slug: String!) { organization(slug: $slug) { id name } }',
      { slug: b.slug },
    );
    for (const res of [byId, bySlug]) {
      expect(res.data).toEqual({ organization: null });
      expect(res.errors.map((e) => e.extensions.code)).toEqual(['NOT_FOUND']);
    }
    const mutation = schema.getMutationType()!;
    for (const field of Object.values(mutation.getFields())) {
      const slots = idSlots(field);
      const values = argValues(field, slots, (s) => victim[s.kind], b.orgId);
      const ret = getNamedType(field.type) as GraphQLObjectType;
      const { defs, uses } = variableDefs(field, values);
      const res = await gql(
        t,
        a.owner,
        `mutation${defs} { ${field.name}${uses} { ${leafSelection(ret)} } }`,
        values,
      );
      expect(res.data?.[field.name as never] ?? null, field.name).toBeNull();
      expect(res.raw.includes(MARK), field.name).toBe(false);
      expect(
        res.errors.map((e) => e.extensions.code),
        `${field.name}: ${res.raw}`,
      ).toContain('NOT_FOUND');
    }
  });
});

function argOrFieldType(field: GraphQLField<unknown, unknown>, path: string): GraphQLInputType {
  const [head, tail] = path.split('.') as [string, string | undefined];
  const arg = field.args.find((x) => x.name === head)!;
  if (tail === undefined) return arg.type;
  return (
    getNamedType(arg.type) as unknown as { getFields(): Record<string, GraphQLInputField> }
  ).getFields()[tail]!.type;
}

// ------------------------------------------------------------------- concealed-content walk

/** Every field without required arguments, `depth` levels deep (connections: first 50). */
function walkSelection(type: GraphQLObjectType, depth: number): string {
  const parts: string[] = [];
  for (const f of Object.values(type.getFields())) {
    if (f.args.some((x) => isNonNullType(x.type) && x.defaultValue === undefined)) continue;
    const named = getNamedType(f.type);
    // Single-object lookups (`issue(id:)`, `team(key:)`) need an argument to mean anything.
    const lookup =
      f.args.length > 0 &&
      isObjectType(named) &&
      !isListType(getNullableType(f.type)) &&
      !named.name.endsWith('Connection');
    if (lookup) continue;
    const args = f.args.some((x) => x.name === 'first') ? '(first: 50)' : '';
    if (isLeafType(named)) parts.push(f.name);
    else if (isObjectType(named) && depth > 0) {
      const sub = walkSelection(named, depth - 1);
      if (sub) parts.push(`${f.name}${args} { ${sub} }`);
    }
  }
  return parts.join(' ');
}

describe('GraphQL concealed-content walk', () => {
  let HIDDEN = '';

  beforeAll(async () => {
    HIDDEN = `XGQLHIDE${randomBytes(6).toString('hex')}`;
    const owner = b.owner;
    const privateTeam = await post(owner, b.orgId, '/teams', {
      name: 'Hidden team',
      key: `G${randomBytes(2).toString('hex').toUpperCase()}`,
      visibility: 'private',
    });
    const privateSpace = await post(owner, b.orgId, '/spaces', {
      name: 'Hidden space',
      visibility: 'private',
    });
    await post(owner, b.orgId, `/spaces/${privateSpace}/documents`, { title: `${HIDDEN} doc` });
    // A project visible through the public team that also contains hidden-team work.
    const project = await post(owner, b.orgId, '/projects', {
      name: 'Shared project',
      teamIds: [b.teamId, privateTeam],
    });
    const milestone = await post(owner, b.orgId, `/projects/${project}/milestones`, {
      name: 'Shared milestone',
    });
    const label = await post(owner, b.orgId, '/labels', { name: 'shared', color: '#123456' });
    const hiddenTeamLabel = await post(owner, b.orgId, '/labels', {
      name: `${HIDDEN}`.slice(0, 30),
      color: '#654321',
      teamId: privateTeam,
    });
    const hidden = await post(owner, b.orgId, '/issues', {
      teamId: privateTeam,
      title: `${HIDDEN} parent`,
      projectId: project,
      milestoneId: milestone,
      labelIds: [label, hiddenTeamLabel],
      description: rich(`${HIDDEN} description`),
    });
    await post(owner, b.orgId, `/issues/${hidden}/comments`, { body: rich(`${HIDDEN} comment`) });
    // Public issue whose parent, child and relation are hidden.
    const visible = await post(owner, b.orgId, '/issues', {
      teamId: b.teamId,
      title: 'Visible issue',
      parentId: hidden,
      projectId: project,
      milestoneId: milestone,
      labelIds: [label],
    });
    await post(owner, b.orgId, '/issues', {
      teamId: privateTeam,
      title: `${HIDDEN} child`,
      parentId: visible,
      projectId: project,
    });
    await post(owner, b.orgId, `/issues/${visible}/relations`, {
      type: 'blocks',
      relatedIssueId: hidden,
    });
    await post(owner, b.orgId, `/issues/${visible}/comments`, {
      body: rich(`mentions ${HIDDEN.slice(0, 4)}`),
    });
    // A project (and milestone) only the private team can read, holding a public issue.
    const hiddenProject = await post(owner, b.orgId, '/projects', {
      name: `${HIDDEN} project`,
      teamIds: [privateTeam],
    });
    const hiddenMilestone = await post(owner, b.orgId, `/projects/${hiddenProject}/milestones`, {
      name: `${HIDDEN} milestone`,
    });
    await post(owner, b.orgId, '/issues', {
      teamId: b.teamId,
      title: 'Visible issue in a hidden project',
      projectId: hiddenProject,
      milestoneId: hiddenMilestone,
    });
  }, 60_000);

  it.each(['member', 'viewer', 'guest'] as const)(
    'a %s walking the whole graph never meets hidden content',
    async (role) => {
      const org = schema.getType('Organization') as GraphQLObjectType;
      const query = `query($org: ID!) { organization(id: $org) { ${walkSelection(org, 4)}
        search(query: "${HIDDEN}") { id type title snippet } } }`;
      const res = await gql(t, b[role], query, { org: b.orgId });
      expect(res.status, res.raw.slice(0, 500)).toBe(200);
      expect(res.errors, JSON.stringify(res.errors).slice(0, 500)).toEqual([]);
      expect(res.raw.includes(HIDDEN)).toBe(false);
      // Control: the walk does reach the cross-linked objects for the owner.
      const control = await gql(t, b.owner, query, { org: b.orgId });
      expect(control.raw.includes(HIDDEN)).toBe(true);
    },
    120_000,
  );
});
