import { expect } from 'vitest';
import { databasesContract as c } from '@nexus/shared/contracts';
import { schema } from '@nexus/db';
import { apiClient, type TestApp, type TestUser } from '../helpers/app';
import type { OrgFixture } from '../helpers/fixtures';

export type Property = c.DatabaseProperty;

export interface DbHandle {
  id: string;
  documentId: string;
  /** `/api/v1/orgs/:orgId/databases/:id` */
  base: string;
  /** Properties by name. */
  props: Record<string, Property>;
  titleId: string;
  viewId: string;
  data: c.Database;
}

/** Every property type, used by most suites. */
export const ALL_TYPES_PROPERTIES = [
  { name: 'Notes', type: 'text' },
  { name: 'Points', type: 'number' },
  {
    name: 'Status',
    type: 'select',
    config: { options: [{ name: 'Todo' }, { name: 'Doing' }, { name: 'Done' }] },
  },
  {
    name: 'Tags',
    type: 'multi_select',
    config: { options: [{ name: 'red' }, { name: 'green' }, { name: 'blue' }] },
  },
  { name: 'Due', type: 'date' },
  { name: 'Done', type: 'checkbox' },
  { name: 'Owner', type: 'person' },
  { name: 'Link', type: 'url' },
] as const;

export function handleOf(orgId: string, data: c.Database): DbHandle {
  const props = Object.fromEntries(data.properties.map((p) => [p.name, p]));
  return {
    id: data.id,
    documentId: data.documentId,
    base: `/api/v1/orgs/${orgId}/databases/${data.id}`,
    props,
    titleId: data.properties.find((p) => p.isTitle)!.id,
    viewId: data.views[0]!.id,
    data,
  };
}

export async function makeDatabase(
  t: TestApp,
  f: OrgFixture,
  options: {
    user?: TestUser;
    spaceId?: string;
    title?: string;
    properties?: ReadonlyArray<Record<string, unknown>>;
  } = {},
): Promise<DbHandle> {
  const res = await apiClient(t.app)
    .as(options.user ?? f.owner)
    .post(`/api/v1/orgs/${f.orgId}/databases`, {
      spaceId: options.spaceId ?? f.spaceId,
      title: options.title ?? 'Tracker',
      properties: options.properties ?? ALL_TYPES_PROPERTIES,
    });
  expect(res.statusCode, res.body).toBe(201);
  return handleOf(f.orgId, c.databaseSchema.parse(res.json().data));
}

/** The id of the option named `name` of property `prop`. */
export function opt(prop: Property, name: string): string {
  const o = prop.config.options?.find((x) => x.name === name);
  if (!o) throw new Error(`no option ${name} on ${prop.name}`);
  return o.id;
}

/** URL-encoded JSON query parameter. */
export const qp = (v: unknown): string => encodeURIComponent(JSON.stringify(v));

/** A private space with explicit members (inserted directly: spaces have their own module). */
export async function createPrivateSpace(
  t: TestApp,
  f: OrgFixture,
  members: ReadonlyArray<{ userId: string; role?: 'admin' | 'member' }>,
): Promise<string> {
  const [space] = await t.ctx.db
    .insert(schema.spaces)
    .values({
      organizationId: f.orgId,
      name: `Private ${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
      visibility: 'private',
      createdById: f.owner.id,
    })
    .returning();
  for (const m of members) {
    await t.ctx.db.insert(schema.spaceMembers).values({
      spaceId: space!.id,
      userId: m.userId,
      organizationId: f.orgId,
      role: m.role ?? 'member',
    });
  }
  return space!.id;
}

/** Validate a single-row response against the contract and return it. */
export function rowOf(res: { statusCode: number; body: string; json: () => any }): c.DatabaseRow {
  expect(res.statusCode, res.body).toBeLessThan(300);
  return c.databaseRowSchema.parse(res.json().data);
}
