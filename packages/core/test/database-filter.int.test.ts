import fc from 'fast-check';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  FILTER_OPS_BY_TYPE,
  rowMatchesView,
  sortRows,
  validateFilter,
  type DatabaseFilter,
  type DatabasePropertyLike,
  type DatabaseSort,
} from '@nexus/shared';
import type { OrgContext } from '../src/context.js';
import { asJson } from '../src/presenters.js';
import * as databases from '../src/services/databases.js';
import { addMember, createOrg, setupCore } from './support/harness.js';

/*
 * Differential test: the SQL compiler (filter-sql.ts) must select and order exactly the
 * rows the reference implementation in @nexus/shared selects, for arbitrary data —
 * including values of the wrong type, missing keys, empty strings/arrays, mixed case and
 * non-ASCII letters whose case mapping is easy to get wrong.
 */

const { deps } = setupCore();

let ctx: OrgContext;
let databaseId: string;
let props: (DatabasePropertyLike & { name: string })[] = [];
let personIds: string[] = [];
const OPTION_IDS = ['todo', 'doing', 'done', 'Done', 'x1'];

beforeAll(async () => {
  const org = await createOrg(deps);
  ctx = org.ownerCtx;
  personIds = [org.owner.id, (await addMember(deps, org, 'MEMBER')).user.id];
  const db = await databases.createDatabase(deps, ctx, {
    spaceId: org.spaceId,
    title: 'Differential',
  });
  databaseId = db.id;
  const status = db.properties.find((p) => p.type === 'SELECT');
  await databases.updateProperty(deps, ctx, status!.id, {
    config: { options: OPTION_IDS.map((id) => ({ id, name: id, color: 'gray' })) },
  });
  const tags = db.properties.find((p) => p.type === 'MULTI_SELECT');
  await databases.updateProperty(deps, ctx, tags!.id, {
    config: { options: OPTION_IDS.map((id) => ({ id, name: id, color: 'blue' })) },
  });
  for (const [name, type] of [
    ['Amount', 'NUMBER'],
    ['Due', 'DATE'],
    ['Done?', 'CHECKBOX'],
    ['Owner', 'PERSON'],
    ['Link', 'URL'],
  ] as const) {
    await databases.createProperty(deps, ctx, databaseId, { name, type, config: {} });
  }
  const full = await databases.getDatabase(deps, ctx, databaseId);
  props = full.properties.map((p) => ({ id: p.id, name: p.name, type: p.type, config: p.config }));
});

// A small, case-tricky alphabet and short strings make equal/contains/prefix matches
// (and therefore disagreements) frequent. 'İ' and 'Σ' have context-sensitive or
// one-to-many lowercase mappings in JavaScript.
const alphabet = ['a', 'A', 'i', 'I', 'İ', 'ı', 'Σ', 'σ', 'é', 'É', ' '];
const text = fc.array(fc.constantFrom(...alphabet), { maxLength: 3 }).map((cs) => cs.join(''));
const day = fc.date({
  min: new Date('2023-01-01T00:00:00Z'),
  max: new Date('2026-12-31T00:00:00Z'),
  noInvalidDate: true,
});
const dateString = fc.oneof(
  day.map((d) => d.toISOString()),
  day.map((d) => d.toISOString().slice(0, 10)),
);

/** Edge and wrong-typed JSON values. `undefined` = missing key. */
const anyValue = (): fc.Arbitrary<unknown> =>
  fc.oneof(
    { weight: 3, arbitrary: fc.constant(undefined) },
    { weight: 2, arbitrary: fc.constant(null) },
    { weight: 2, arbitrary: fc.constant('') },
    { weight: 2, arbitrary: fc.constant([]) },
    { weight: 1, arbitrary: text },
    { weight: 1, arbitrary: fc.integer({ min: -5, max: 5 }) },
    {
      weight: 1,
      arbitrary: fc.double({ min: -10, max: 10, noNaN: true, noDefaultInfinity: true }),
    },
    { weight: 1, arbitrary: fc.boolean() },
    { weight: 1, arbitrary: fc.constantFrom(...OPTION_IDS) },
    {
      weight: 1,
      arbitrary: fc.array(fc.constantFrom(...OPTION_IDS, ...personIds, 'a', 'İ'), { maxLength: 3 }),
    },
    { weight: 1, arbitrary: dateString },
  );

/** Mostly well-typed values per property, sometimes anything. */
function valueFor(p: DatabasePropertyLike): fc.Arbitrary<unknown> {
  const typed: fc.Arbitrary<unknown> = (() => {
    switch (p.type) {
      case 'TEXT':
      case 'URL':
        return text;
      case 'NUMBER':
        return fc.oneof(
          fc.integer({ min: -5, max: 5 }),
          fc.double({ min: -10, max: 10, noNaN: true, noDefaultInfinity: true }),
        );
      case 'SELECT':
        return fc.constantFrom(...OPTION_IDS);
      case 'MULTI_SELECT':
        return fc.uniqueArray(fc.constantFrom(...OPTION_IDS), { maxLength: 3 });
      case 'PERSON':
        return fc.uniqueArray(fc.constantFrom(...personIds), { maxLength: 2 });
      case 'DATE':
        return dateString;
      case 'CHECKBOX':
        return fc.boolean();
    }
  })();
  return fc.oneof({ weight: 2, arbitrary: typed }, { weight: 1, arbitrary: anyValue() });
}

function filterFor(p: DatabasePropertyLike): fc.Arbitrary<DatabaseFilter> {
  const valueArb: fc.Arbitrary<DatabaseFilter['value']> = (() => {
    switch (p.type) {
      case 'NUMBER':
        return fc.oneof(
          fc.integer({ min: -5, max: 5 }),
          fc.double({ min: -10, max: 10, noNaN: true, noDefaultInfinity: true }),
        );
      case 'CHECKBOX':
        return fc.boolean();
      case 'SELECT':
        return fc.oneof(
          fc.constantFrom(...OPTION_IDS),
          fc.uniqueArray(fc.constantFrom(...OPTION_IDS), { maxLength: 3 }),
        );
      case 'DATE':
        return dateString;
      case 'PERSON':
        return fc.constantFrom(...personIds, ...personIds.map((id) => id.toUpperCase()));
      case 'MULTI_SELECT':
        return fc.constantFrom(...OPTION_IDS);
      default:
        return text;
    }
  })();
  return fc
    .record({ op: fc.constantFrom(...FILTER_OPS_BY_TYPE[p.type]), value: valueArb })
    .map((f) => ({ propertyId: p.id, op: f.op as DatabaseFilter['op'], value: f.value }))
    .filter((f) => validateFilter(f, p).ok);
}

describe('database view filters: SQL compiler ≡ reference semantics', () => {
  it('selects and orders the same rows for random data, filters and sorts', async () => {
    const byId = new Map(props.map((p) => [p.id, p]));
    const rowArb = fc.record(
      Object.fromEntries(props.map((p) => [p.id, valueFor(p)])) as Record<
        string,
        fc.Arbitrary<unknown>
      >,
    );
    const scenario = fc.record({
      rows: fc.array(rowArb, { minLength: 8, maxLength: 30 }),
      filters: fc.array(fc.constantFrom(...props).chain(filterFor), { minLength: 1, maxLength: 3 }),
      conjunction: fc.constantFrom('and' as const, 'or' as const),
      sorts: fc.uniqueArray(
        fc.record({
          propertyId: fc.constantFrom(...props.map((p) => p.id)),
          direction: fc.constantFrom('asc' as const, 'desc' as const),
        }),
        { maxLength: 2, selector: (s) => s.propertyId },
      ),
    });

    await fc.assert(
      fc.asyncProperty(scenario, async ({ rows, filters, conjunction, sorts }) => {
        await deps.db.databaseRow.deleteMany({ where: { databaseId } });
        await deps.db.databaseRow.createMany({
          data: rows.map((values, i) => ({
            organizationId: ctx.orgId,
            databaseId,
            // Duplicate positions on purpose: ties must fall back to id ordering.
            position: `a${Math.floor(i / 3)}`,
            values: asJson(
              Object.fromEntries(Object.entries(values).filter(([, v]) => v !== undefined)),
            ),
          })),
        });
        // Reference semantics run on the values as stored (JSON round-trip).
        const stored = await deps.db.databaseRow.findMany({
          where: { databaseId },
          select: { id: true, position: true, values: true },
        });
        const reference = sortRows(
          stored
            .map((r) => ({
              id: r.id,
              position: r.position,
              values: (r.values ?? {}) as Record<string, unknown>,
            }))
            .filter((r) => rowMatchesView(r, { conjunction, filters }, byId)),
          sorts as DatabaseSort[],
          byId,
        ).map((r) => r.id);
        const sql = await databases.listRows(deps, ctx, databaseId, {
          filters,
          sorts,
          conjunction,
          limit: 200,
        });
        expect(sql.data.map((r) => r.id)).toEqual(reference);
        expect(sql.total).toBe(reference.length);
      }),
      { numRuns: 250 },
    );
  });
});
