import { eq, inArray } from 'drizzle-orm';
import fc from 'fast-check';
import { beforeAll, describe, expect, it } from 'vitest';
import { databasesContract as c } from '@nexus/shared/contracts';
import { schema, uuidv7 } from '@nexus/db';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { makeDatabase, opt, qp, type DbHandle } from './helpers';
import {
  evaluate,
  groupKeys,
  type RefFilter,
  type RefProp,
  type RefRow,
  type RefSort,
  type RefType,
} from './reference';

let t: TestApp;
let f: OrgFixture;
const api = () => apiClient(t.app).as(f.member);

beforeAll(async () => {
  t = await createTestApp();
  f = await createOrgFixture(t);
});

const pageSchema = c.databaseRowSchema.array();

async function queryAll(
  base: string,
  params: string,
  limit: number,
): Promise<{ ids: string[]; pages: number }> {
  const ids: string[] = [];
  let cursor: string | null = null;
  let pages = 0;
  do {
    const res = await api().get(
      `${base}/rows?limit=${limit}${params}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`,
    );
    expect(res.statusCode, res.body).toBe(200);
    const body = res.json();
    ids.push(...pageSchema.parse(body.data).map((r) => r.id));
    cursor = body.pageInfo.nextCursor;
    expect(body.pageInfo.hasMore).toBe(cursor !== null);
    pages += 1;
    if (pages > 200) throw new Error('pagination did not terminate');
  } while (cursor);
  return { ids, pages };
}

describe('filter and sort semantics (examples)', () => {
  let db: DbHandle;
  const ids: Record<string, string> = {};

  beforeAll(async () => {
    db = await makeDatabase(t, f);
    const p = db.props;
    const res = await api().post(`${db.base}/rows/bulk`, {
      rows: [
        {
          title: 'Alpha',
          values: {
            [p.Notes!.id]: 'Hello World',
            [p.Points!.id]: 10,
            [p.Status!.id]: opt(p.Status!, 'Done'),
            [p.Tags!.id]: [opt(p.Tags!, 'red'), opt(p.Tags!, 'blue')],
            [p.Due!.id]: '2024-03-01',
            [p.Done!.id]: true,
            [p.Owner!.id]: f.owner.id,
          },
        },
        {
          title: 'beta',
          values: {
            [p.Notes!.id]: 'hello there',
            [p.Points!.id]: -2.5,
            [p.Status!.id]: opt(p.Status!, 'Todo'),
            [p.Tags!.id]: [opt(p.Tags!, 'green')],
            [p.Due!.id]: '2023-12-31',
            [p.Owner!.id]: f.admin.id,
          },
        },
        { title: 'Gamma', values: { [p.Points!.id]: 10 } },
        { title: '' },
      ],
    });
    expect(res.statusCode, res.body).toBe(201);
    const rows = res.json().data as Array<{ id: string; title: string }>;
    for (const r of rows) ids[r.title || 'empty'] = r.id;
  });

  const run = async (filters: unknown[], extra = '') =>
    (await queryAll(db.base, `&filters=${qp(filters)}${extra}`, 50)).ids;

  it('text operators are case-insensitive and negative operators include empty cells', async () => {
    const notes = db.props.Notes!.id;
    expect(new Set(await run([{ propertyId: notes, op: 'contains', value: 'HELLO' }]))).toEqual(
      new Set([ids.Alpha, ids.beta]),
    );
    expect(await run([{ propertyId: notes, op: 'eq', value: 'hello world' }])).toEqual([ids.Alpha]);
    expect(new Set(await run([{ propertyId: notes, op: 'neq', value: 'hello world' }]))).toEqual(
      new Set([ids.beta, ids.Gamma, ids.empty]),
    );
    expect(await run([{ propertyId: notes, op: 'ends_with', value: 'THERE' }])).toEqual([ids.beta]);
    expect(await run([{ propertyId: db.titleId, op: 'is_empty' }])).toEqual([ids.empty]);
    expect(await run([{ propertyId: db.titleId, op: 'starts_with', value: 'b' }])).toEqual([
      ids.beta,
    ]);
  });

  it('number, date, checkbox, select, multi-select and person operators', async () => {
    const p = db.props;
    expect(new Set(await run([{ propertyId: p.Points!.id, op: 'gte', value: 10 }]))).toEqual(
      new Set([ids.Alpha, ids.Gamma]),
    );
    expect(await run([{ propertyId: p.Points!.id, op: 'lt', value: 0 }])).toEqual([ids.beta]);
    expect(await run([{ propertyId: p.Due!.id, op: 'before', value: '2024-01-01' }])).toEqual([
      ids.beta,
    ]);
    expect(await run([{ propertyId: p.Done!.id, op: 'eq', value: true }])).toEqual([ids.Alpha]);
    expect((await run([{ propertyId: p.Done!.id, op: 'eq', value: false }])).length).toBe(3);
    expect(
      await run([{ propertyId: p.Status!.id, op: 'in', value: [opt(p.Status!, 'Todo')] }]),
    ).toEqual([ids.beta]);
    expect(
      await run([
        {
          propertyId: p.Tags!.id,
          op: 'contains_all',
          value: [opt(p.Tags!, 'red'), opt(p.Tags!, 'blue')],
        },
      ]),
    ).toEqual([ids.Alpha]);
    expect(
      new Set(
        await run([
          {
            propertyId: p.Tags!.id,
            op: 'contains_any',
            value: [opt(p.Tags!, 'green'), opt(p.Tags!, 'blue')],
          },
        ]),
      ),
    ).toEqual(new Set([ids.Alpha, ids.beta]));
    expect(await run([{ propertyId: p.Owner!.id, op: 'eq', value: f.admin.id }])).toEqual([
      ids.beta,
    ]);
  });

  it('combines filters with all / any', async () => {
    const p = db.props;
    const filters = [
      { propertyId: p.Points!.id, op: 'eq', value: 10 },
      { propertyId: p.Done!.id, op: 'eq', value: true },
    ];
    expect(await run(filters)).toEqual([ids.Alpha]);
    expect(new Set(await run(filters, '&filterMatch=any'))).toEqual(
      new Set([ids.Alpha, ids.Gamma]),
    );
  });

  it('sorts with empties last in both directions and ties broken by position', async () => {
    const p = db.props;
    const asc = await queryAll(
      db.base,
      `&sorts=${qp([{ propertyId: p.Points!.id, direction: 'asc' }])}`,
      2,
    );
    expect(asc.ids).toEqual([ids.beta, ids.Alpha, ids.Gamma, ids.empty]);
    const desc = await queryAll(
      db.base,
      `&sorts=${qp([{ propertyId: p.Points!.id, direction: 'desc' }])}`,
      1,
    );
    expect(desc.ids).toEqual([ids.Alpha, ids.Gamma, ids.beta, ids.empty]);
    expect(desc.pages).toBe(4);
    const byStatus = await queryAll(
      db.base,
      `&sorts=${qp([{ propertyId: p.Status!.id, direction: 'asc' }])}`,
      3,
    );
    // Option order (Todo, Doing, Done), not alphabetical, then empties.
    expect(byStatus.ids.slice(0, 2)).toEqual([ids.beta, ids.Alpha]);
    const byOwner = await queryAll(
      db.base,
      `&sorts=${qp([{ propertyId: p.Owner!.id, direction: 'asc' }])}`,
      3,
    );
    // "Admin User" < "Owner User"
    expect(byOwner.ids.slice(0, 2)).toEqual([ids.beta, ids.Alpha]);
  });

  it('rejects invalid inline filters, sorts and cursors', async () => {
    const p = db.props;
    const bad = [
      `&filters=${qp([{ propertyId: p.Points!.id, op: 'contains', value: 'x' }])}`,
      `&filters=${qp([{ propertyId: p.Points!.id, op: 'gt', value: 'ten' }])}`,
      `&filters=${qp([{ propertyId: p.Status!.id, op: 'eq', value: uuidv7() }])}`,
      `&filters=${qp([{ propertyId: uuidv7(), op: 'is_empty' }])}`,
      `&filters=${qp([{ propertyId: p.Due!.id, op: 'eq', value: '2024-02-30' }])}`,
      `&filters=not-json`,
      `&sorts=${qp([
        { propertyId: p.Points!.id, direction: 'asc' },
        { propertyId: p.Points!.id, direction: 'desc' },
      ])}`,
      `&cursor=garbage!!`,
    ];
    for (const params of bad) {
      const res = await api().get(`${db.base}/rows?limit=5${params}`);
      expect(res.statusCode, params).toBe(400);
    }
    // A cursor minted for another ordering is rejected instead of silently mis-paginating.
    const first = await api().get(
      `${db.base}/rows?limit=1&sorts=${qp([{ propertyId: p.Points!.id, direction: 'asc' }])}`,
    );
    const cursor = first.json().pageInfo.nextCursor as string;
    const other = await api().get(
      `${db.base}/rows?limit=1&cursor=${cursor}&sorts=${qp([{ propertyId: p.Points!.id, direction: 'desc' }])}`,
    );
    expect(other.statusCode).toBe(400);
  });

  it("uses a view's saved filters and sorts; inline parameters override them", async () => {
    const p = db.props;
    const view = await api().post(`${db.base}/views`, {
      name: 'Big points',
      config: {
        filters: [{ propertyId: p.Points!.id, op: 'gte', value: 0 }],
        sorts: [{ propertyId: db.titleId, direction: 'desc' }],
      },
    });
    expect(view.statusCode, view.body).toBe(201);
    const viewId = view.json().data.id;
    expect((await queryAll(db.base, `&viewId=${viewId}`, 10)).ids).toEqual([ids.Gamma, ids.Alpha]);
    expect(
      (await queryAll(db.base, `&viewId=${viewId}&filters=${qp([])}`, 10)).ids.slice(0, 3),
    ).toEqual([ids.Gamma, ids.beta, ids.Alpha]);
    const other = await makeDatabase(t, f, { properties: [] });
    expect((await api().get(`${db.base}/rows?viewId=${other.viewId}`)).statusCode).toBe(404);
  });
});

describe('board', () => {
  it('groups rows with exact counts; multi-select rows appear in every option group', async () => {
    const db = await makeDatabase(t, f);
    const p = db.props;
    const tags = p.Tags!;
    const res = await api().post(`${db.base}/rows/bulk`, {
      rows: [
        { title: 'a', values: { [tags.id]: [opt(tags, 'red'), opt(tags, 'green')] } },
        { title: 'b', values: { [tags.id]: [opt(tags, 'red')], [p.Done!.id]: true } },
        { title: 'c' },
        {
          title: 'd',
          values: { [p.Owner!.id]: f.member.id, [p.Status!.id]: opt(p.Status!, 'Done') },
        },
      ],
    });
    expect(res.statusCode).toBe(201);
    const board = await api().get(`${db.base}/board?groupByPropertyId=${tags.id}&limitPerGroup=1`);
    expect(board.statusCode, board.body).toBe(200);
    const data = c.boardSchema.parse(board.json().data);
    const byKey = new Map(data.groups.map((g) => [g.key, g]));
    expect(data.groups.map((g) => g.key)).toEqual([null, ...tags.config.options!.map((o) => o.id)]);
    expect(byKey.get(opt(tags, 'red'))!.count).toBe(2);
    expect(byKey.get(opt(tags, 'red'))!.rows.map((r) => r.title)).toEqual(['a']);
    expect(byKey.get(opt(tags, 'red'))!.hasMore).toBe(true);
    expect(byKey.get(opt(tags, 'green'))!.count).toBe(1);
    expect(byKey.get(opt(tags, 'blue'))!.count).toBe(0);
    expect(byKey.get(null)!.count).toBe(2);

    const checkbox = c.boardSchema.parse(
      (await api().get(`${db.base}/board?groupByPropertyId=${p.Done!.id}`)).json().data,
    );
    expect(checkbox.groups.map((g) => [g.key, g.count])).toEqual([
      [false, 3],
      [true, 1],
    ]);
    const people = c.boardSchema.parse(
      (await api().get(`${db.base}/board?groupByPropertyId=${p.Owner!.id}`)).json().data,
    );
    expect(people.groups.map((g) => [g.key, g.count])).toEqual([
      [null, 3],
      [f.member.id, 1],
    ]);

    // Page through one group with the rows endpoint.
    const group = await queryAll(
      db.base,
      `&groupByPropertyId=${tags.id}&groupKey=${opt(tags, 'red')}`,
      1,
    );
    expect(group.ids).toHaveLength(2);
    const empty = await queryAll(db.base, `&groupByPropertyId=${tags.id}&groupKey=null`, 5);
    expect(empty.ids).toHaveLength(2);
    expect(
      (await api().get(`${db.base}/rows?groupByPropertyId=${tags.id}&groupKey=${uuidv7()}`))
        .statusCode,
    ).toBe(400);
  });

  it('requires a groupable property', async () => {
    const db = await makeDatabase(t, f);
    expect((await api().get(`${db.base}/board`)).statusCode).toBe(422);
    expect(
      (await api().get(`${db.base}/board?groupByPropertyId=${db.props.Points!.id}`)).statusCode,
    ).toBe(400);
    const view = await api().post(`${db.base}/views`, { name: 'Board', type: 'board' });
    const viaView = await api().get(`${db.base}/board?viewId=${view.json().data.id}`);
    expect(viaView.statusCode).toBe(200);
    expect(viaView.json().data.groupByPropertyId).toBe(db.props.Status!.id);
  });
});

// ------------------------------------------------------------------------- property test

describe('property: SQL query results equal the in-memory reference', () => {
  it('for random rows, filters, sorts and page sizes (and board counts)', async () => {
    const db = await makeDatabase(t, f, { title: 'Property test' });
    const p = db.props;
    const refProps = new Map<string, RefProp>(
      db.data.properties.map((x) => [
        x.id,
        {
          id: x.id,
          type: x.type as RefType,
          isTitle: x.isTitle,
          optionIds: (x.config.options ?? []).map((o) => o.id),
        },
      ]),
    );
    const userIds = [f.owner.id, f.admin.id, f.member.id];
    const users = await t.ctx.db
      .select({ id: schema.users.id, name: schema.users.name })
      .from(schema.users)
      .where(inArray(schema.users.id, userIds));
    const userNames = new Map(users.map((u) => [u.id, u.name]));
    const statusIds = refProps.get(p.Status!.id)!.optionIds;
    const tagIds = refProps.get(p.Tags!.id)!.optionIds;
    const dates = ['2023-12-31', '2024-01-01', '2024-02-29', '2024-03-01'];
    const links = ['http://a.com', 'https://B.com/x', 'http://ab.org'];

    const text = fc.string({ unit: fc.constantFrom('a', 'b', 'A', 'B', ' '), maxLength: 3 });
    const needle = fc.string({
      unit: fc.constantFrom('a', 'b', 'A', '-', '.'),
      minLength: 1,
      maxLength: 2,
    });
    const num = fc.oneof(
      fc.integer({ min: -3, max: 3 }),
      fc.double({ min: -5, max: 5, noNaN: true, noDefaultInfinity: true }),
    );
    const maybe = <T>(a: fc.Arbitrary<T>) => fc.option(a, { nil: undefined });

    const rowArb = fc.record({
      title: text,
      position: fc.constantFrom(0, 1, 2),
      notes: maybe(text),
      points: maybe(num),
      status: maybe(fc.constantFrom(...statusIds)),
      tags: maybe(fc.subarray(tagIds)),
      due: maybe(fc.constantFrom(...dates)),
      done: maybe(fc.boolean()),
      owner: maybe(fc.constantFrom(...userIds)),
      link: maybe(fc.constantFrom(...links)),
    });

    const valueless = new Set(['is_empty', 'is_not_empty']);
    const filter = (
      ids: string[],
      ops: string[],
      value: fc.Arbitrary<unknown>,
    ): fc.Arbitrary<RefFilter> =>
      fc
        .record({ propertyId: fc.constantFrom(...ids), op: fc.constantFrom(...ops), value })
        .map((x) => (valueless.has(x.op) ? { propertyId: x.propertyId, op: x.op } : x));
    const textOps = c.FILTER_OPS_BY_TYPE.text as unknown as string[];
    const filterArb = fc.oneof(
      filter([db.titleId, p.Notes!.id, p.Link!.id], textOps, needle),
      filter(
        [p.Points!.id],
        ['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'is_empty', 'is_not_empty'],
        num,
      ),
      filter(
        [p.Due!.id],
        ['eq', 'neq', 'before', 'after', 'on_or_before', 'on_or_after', 'is_empty', 'is_not_empty'],
        fc.constantFrom(...dates, '2024-01-15'),
      ),
      filter([p.Done!.id], ['eq', 'neq'], fc.boolean()),
      filter(
        [p.Status!.id],
        ['eq', 'neq', 'is_empty', 'is_not_empty'],
        fc.constantFrom(...statusIds),
      ),
      filter([p.Status!.id], ['in', 'not_in'], fc.subarray(statusIds, { minLength: 1 })),
      filter(
        [p.Tags!.id],
        ['contains', 'not_contains', 'is_empty', 'is_not_empty'],
        fc.constantFrom(...tagIds),
      ),
      filter([p.Tags!.id], ['contains_any', 'contains_all'], fc.subarray(tagIds, { minLength: 1 })),
      filter(
        [p.Owner!.id],
        ['eq', 'neq', 'is_empty', 'is_not_empty'],
        fc.constantFrom(...userIds, '00000000-0000-4000-8000-000000000000'),
      ),
      filter([p.Owner!.id], ['in', 'not_in'], fc.subarray(userIds, { minLength: 1 })),
    );
    const sortArb = fc.uniqueArray(
      fc.record({
        propertyId: fc.constantFrom(...refProps.keys()),
        direction: fc.constantFrom('asc' as const, 'desc' as const),
      }),
      { selector: (s) => s.propertyId, maxLength: 3 },
    );
    const groupable = [p.Status!.id, p.Tags!.id, p.Done!.id, p.Owner!.id];

    await fc.assert(
      fc.asyncProperty(
        fc.array(rowArb, { maxLength: 18 }),
        fc.array(filterArb, { maxLength: 3 }),
        fc.constantFrom('all' as const, 'any' as const),
        sortArb,
        fc.integer({ min: 1, max: 7 }),
        fc.constantFrom(...groupable),
        async (rowSpecs, filters, match, sorts: RefSort[], limit, groupBy) => {
          await t.ctx.db
            .delete(schema.databaseRows)
            .where(eq(schema.databaseRows.databaseId, db.id));
          const rows: RefRow[] = rowSpecs.map((s) => {
            const values: Record<string, unknown> = {};
            if (s.notes !== undefined) values[p.Notes!.id] = s.notes;
            if (s.points !== undefined) values[p.Points!.id] = s.points;
            if (s.status !== undefined) values[p.Status!.id] = s.status;
            if (s.tags !== undefined) values[p.Tags!.id] = s.tags;
            if (s.due !== undefined) values[p.Due!.id] = s.due;
            if (s.done !== undefined) values[p.Done!.id] = s.done;
            if (s.owner !== undefined) values[p.Owner!.id] = s.owner;
            if (s.link !== undefined) values[p.Link!.id] = s.link;
            return { id: uuidv7(), title: s.title, values, position: s.position };
          });
          if (rows.length > 0)
            await t.ctx.db.insert(schema.databaseRows).values(
              rows.map((r) => ({
                id: r.id,
                organizationId: f.orgId,
                databaseId: db.id,
                title: r.title,
                values: r.values,
                position: r.position,
              })),
            );
          const expected = evaluate(rows, refProps, filters, match, sorts, userNames).map(
            (r) => r.id,
          );
          const params = `&filters=${qp(filters)}&filterMatch=${match}&sorts=${qp(sorts)}`;
          const actual = await queryAll(db.base, params, limit);
          expect(actual.ids).toEqual(expected);

          // Board: exact counts per group + first rows in query order.
          const res = await api().get(
            `${db.base}/board?groupByPropertyId=${groupBy}&limitPerGroup=3${params}`,
          );
          expect(res.statusCode, res.body).toBe(200);
          const board = c.boardSchema.parse(res.json().data);
          const prop = refProps.get(groupBy)!;
          const matching = evaluate(rows, refProps, filters, match, sorts, userNames);
          for (const g of board.groups) {
            const members = matching.filter((r) => groupKeys(r, prop).includes(g.key));
            expect(g.count).toBe(members.length);
            expect(g.rows.map((r) => r.id)).toEqual(members.slice(0, 3).map((r) => r.id));
          }
          const counted = board.groups.reduce((n, g) => n + g.count, 0);
          const expectedTotal = matching.reduce((n, r) => n + groupKeys(r, prop).length, 0);
          expect(counted).toBe(expectedTotal);
        },
      ),
      { numRuns: 150 },
    );
  }, 180_000);
});
