import { and, eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { databasesContract as c } from '@nexus/shared/contracts';
import { schema, uuidv7 } from '@nexus/db';
import { RecordingRealtimePublisher } from '../../src/realtime/publisher';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { makeDatabase, opt, rowOf, type DbHandle } from './helpers';

let t: TestApp;
let f: OrgFixture;
let g: OrgFixture;
let db: DbHandle;
const realtime = new RecordingRealtimePublisher();
const api = () => apiClient(t.app).as(f.member);

beforeAll(async () => {
  t = await createTestApp({ overrides: { realtime } });
  [f, g] = await Promise.all([createOrgFixture(t), createOrgFixture(t, 'Rows Other')]);
  db = await makeDatabase(t, f);
});

async function storedValues(rowId: string): Promise<Record<string, unknown>> {
  const [row] = await t.ctx.db
    .select({ values: schema.databaseRows.values })
    .from(schema.databaseRows)
    .where(eq(schema.databaseRows.id, rowId));
  return row!.values;
}

describe('value validation per type', () => {
  type Case = [prop: string, value: unknown, expected: unknown];
  // [property, input, stored value in the response (undefined = empty cell)]
  const accepted: Case[] = [
    ['Notes', 'line 1\r\nline 2', 'line 1\nline 2'],
    ['Notes', 'x'.repeat(10_000), 'x'.repeat(10_000)],
    ['Notes', '   ', undefined],
    ['Points', 1.5, 1.5],
    ['Points', -0, 0],
    ['Points', 1e300, 1e300],
    ['Due', '2024-02-29', '2024-02-29'],
    ['Done', true, true],
    ['Done', false, false],
    ['Link', ' https://example.com/a?b=1 ', 'https://example.com/a?b=1'],
    ['Link', 'http://localhost:3000', 'http://localhost:3000'],
  ];
  const rejected: Array<[prop: string, value: unknown]> = [
    ['Notes', 'bell\u0007'],
    ['Notes', 'x'.repeat(10_001)],
    ['Notes', 42],
    ['Points', '1'],
    ['Points', true],
    ['Due', '2023-02-29'],
    ['Due', '2024-1-01'],
    ['Due', '2024-01-01T00:00:00Z'],
    ['Done', 'true'],
    ['Done', 1],
    ['Link', 'javascript:alert(1)'],
    ['Link', 'ftp://example.com'],
    ['Link', 'not a url'],
    ['Status', 'Todo'],
    ['Status', [uuidv7()]],
    ['Tags', 'red'],
    ['Owner', 'someone'],
  ];

  it.each(accepted)('%s accepts %j', async (name, input, expected) => {
    const prop = db.props[name]!;
    const row = rowOf(await api().post(`${db.base}/rows`, { values: { [prop.id]: input } }));
    expect(row.values[prop.id]).toEqual(expected);
  });

  it.each(rejected)('%s rejects %j', async (name, input) => {
    const prop = db.props[name]!;
    const res = await api().post(`${db.base}/rows`, { values: { [prop.id]: input } });
    expect(res.statusCode).toBe(400);
  });

  it('select / multi-select accept only option ids of that property', async () => {
    const { Status, Tags } = db.props;
    const ok = rowOf(
      await api().post(`${db.base}/rows`, {
        values: {
          [Status!.id]: opt(Status!, 'Doing'),
          [Tags!.id]: [opt(Tags!, 'red'), opt(Tags!, 'red'), opt(Tags!, 'blue')],
        },
      }),
    );
    expect(ok.values[Status!.id]).toBe(opt(Status!, 'Doing'));
    expect(ok.values[Tags!.id]).toEqual([opt(Tags!, 'red'), opt(Tags!, 'blue')]);
    // An option of another property, of another database, of another tenant: all rejected.
    const sibling = await makeDatabase(t, f);
    const foreign = await makeDatabase(t, g);
    for (const optionId of [
      opt(Tags!, 'red'),
      opt(sibling.props.Status!, 'Todo'),
      opt(foreign.props.Status!, 'Todo'),
    ]) {
      const res = await api().post(`${db.base}/rows`, { values: { [Status!.id]: optionId } });
      expect(res.statusCode).toBe(400);
      expect(res.json().error.details.issues[0].path).toBe(`body.values.${Status!.id}`);
    }
    const empty = rowOf(await api().post(`${db.base}/rows`, { values: { [Tags!.id]: [] } }));
    expect(empty.values[Tags!.id]).toBeUndefined();
  });

  it('person must be a member of the organization', async () => {
    const owner = db.props.Owner!;
    const ok = rowOf(await api().post(`${db.base}/rows`, { values: { [owner.id]: f.guest.id } }));
    expect(ok.values[owner.id]).toBe(f.guest.id);
    for (const userId of [f.outsider.id, g.owner.id, uuidv7()]) {
      const res = await api().post(`${db.base}/rows`, { values: { [owner.id]: userId } });
      expect(res.statusCode).toBe(400);
      expect(res.json().error.details.issues[0].message).toMatch(/member/i);
    }
  });

  it('rejects unknown and cross-tenant property ids', async () => {
    const foreign = await makeDatabase(t, g);
    for (const propertyId of [uuidv7(), foreign.props.Notes!.id]) {
      const res = await api().post(`${db.base}/rows`, { values: { [propertyId]: 'x' } });
      expect(res.statusCode).toBe(400);
    }
    expect(
      (await api().post(`${db.base}/rows`, { values: { 'not-a-uuid': 'x' } })).statusCode,
    ).toBe(400);
    const [count] = await t.ctx.db
      .select({ id: schema.databaseRows.id })
      .from(schema.databaseRows)
      .where(eq(schema.databaseRows.databaseId, foreign.id));
    expect(count).toBeUndefined();
  });

  it('the title property is the row title column', async () => {
    const row = rowOf(
      await api().post(`${db.base}/rows`, { values: { [db.titleId]: ' Via values ' } }),
    );
    expect(row.title).toBe('Via values');
    expect(row.values[db.titleId]).toBeUndefined();
    expect(await storedValues(row.id)).toEqual({});
    expect(
      (await api().post(`${db.base}/rows`, { title: 'a', values: { [db.titleId]: 'b' } }))
        .statusCode,
    ).toBe(400);
    expect((await api().post(`${db.base}/rows`, { title: 'two\nlines' })).statusCode).toBe(400);
    expect((await api().post(`${db.base}/rows`, { title: 'x'.repeat(256) })).statusCode).toBe(400);
  });
});

describe('row lifecycle', () => {
  it('updates merge per cell; null clears; empty patch is rejected', async () => {
    const { Notes, Points, Done } = db.props;
    const row = rowOf(
      await api().post(`${db.base}/rows`, {
        title: 'Merge',
        values: { [Notes!.id]: 'keep', [Points!.id]: 1, [Done!.id]: true },
      }),
    );
    const updated = rowOf(
      await api().patch(`${db.base}/rows/${row.id}`, {
        values: { [Points!.id]: 2, [Done!.id]: false },
      }),
    );
    expect(updated.values).toMatchObject({
      [Notes!.id]: 'keep',
      [Points!.id]: 2,
      [Done!.id]: false,
    });
    expect(await storedValues(row.id)).toEqual({ [Notes!.id]: 'keep', [Points!.id]: 2 });
    const cleared = rowOf(
      await api().patch(`${db.base}/rows/${row.id}`, {
        title: 'Renamed',
        values: { [Notes!.id]: null },
      }),
    );
    expect(cleared.title).toBe('Renamed');
    expect(cleared.values[Notes!.id]).toBeUndefined();
    expect((await api().patch(`${db.base}/rows/${row.id}`, {})).statusCode).toBe(400);
    const got = await api().get(`${db.base}/rows/${row.id}`);
    expect(c.databaseRowSchema.parse(got.json().data).title).toBe('Renamed');

    const [activity] = await t.ctx.db
      .select()
      .from(schema.activities)
      .where(
        and(
          eq(schema.activities.entityId, db.documentId),
          eq(schema.activities.action, 'database.row_updated'),
        ),
      )
      .limit(1);
    expect(activity).toBeDefined();
    const pub = realtime.published.find(
      (p) =>
        p.event.type === 'database.row.updated' &&
        (p.event.data as { row: { id: string } }).row.id === row.id,
    );
    expect(pub?.rooms).toEqual([`doc:${db.documentId}`]);
  });

  it('archives (hidden from queries, read-only) and restores rows idempotently', async () => {
    const row = rowOf(await api().post(`${db.base}/rows`, { title: 'Archive me' }));
    const archived = rowOf(await api().post(`${db.base}/rows/${row.id}/archive`));
    expect(archived.archivedAt).not.toBeNull();
    expect(rowOf(await api().post(`${db.base}/rows/${row.id}/archive`)).archivedAt).toBe(
      archived.archivedAt,
    );
    const active = (await api().get(`${db.base}/rows?limit=100`)).json().data as Array<{
      id: string;
    }>;
    expect(active.some((r) => r.id === row.id)).toBe(false);
    const onlyArchived = (await api().get(`${db.base}/rows?archived=true&limit=100`)).json().data;
    expect(onlyArchived.map((r: { id: string }) => r.id)).toContain(row.id);
    expect((await api().patch(`${db.base}/rows/${row.id}`, { title: 'x' })).statusCode).toBe(422);
    expect(rowOf(await api().post(`${db.base}/rows/${row.id}/restore`)).archivedAt).toBeNull();
    expect((await api().patch(`${db.base}/rows/${row.id}`, { title: 'x' })).statusCode).toBe(200);
  });

  it('deletes rows; foreign and unknown row ids are 404', async () => {
    const row = rowOf(await api().post(`${db.base}/rows`, { title: 'Delete me' }));
    expect((await api().delete(`${db.base}/rows/${row.id}`)).statusCode).toBe(204);
    expect((await api().get(`${db.base}/rows/${row.id}`)).statusCode).toBe(404);
    expect((await api().delete(`${db.base}/rows/${row.id}`)).statusCode).toBe(404);
    const sibling = await makeDatabase(t, f, { properties: [] });
    const siblingRow = rowOf(await api().post(`${sibling.base}/rows`, { title: 'other db' }));
    const foreign = await makeDatabase(t, g, { properties: [] });
    const foreignRow = rowOf(
      await apiClient(t.app).as(g.owner).post(`${foreign.base}/rows`, { title: 'other org' }),
    );
    for (const id of [siblingRow.id, foreignRow.id]) {
      expect((await api().get(`${db.base}/rows/${id}`)).statusCode).toBe(404);
      expect((await api().patch(`${db.base}/rows/${id}`, { title: 'hijack' })).statusCode).toBe(
        404,
      );
      expect((await api().delete(`${db.base}/rows/${id}`)).statusCode).toBe(404);
      expect((await api().post(`${db.base}/rows/${id}/archive`)).statusCode).toBe(404);
    }
    expect(
      rowOf(await apiClient(t.app).as(g.owner).get(`${foreign.base}/rows/${foreignRow.id}`)).title,
    ).toBe('other org');
  });
});

describe('bulk', () => {
  it('creates up to 100 rows in order, all-or-nothing', async () => {
    const target = await makeDatabase(t, f);
    const points = target.props.Points!.id;
    const rows = Array.from({ length: 100 }, (_, i) => ({
      title: `r${i}`,
      values: { [points]: i },
    }));
    const res = await api().post(`${target.base}/rows/bulk`, { rows });
    expect(res.statusCode, res.body).toBe(201);
    const created = c.databaseRowSchema.array().parse(res.json().data);
    expect(created.map((r) => r.title)).toEqual(rows.map((r) => r.title));
    expect(
      (await api().post(`${target.base}/rows/bulk`, { rows: [...rows, { title: 'x' }] }))
        .statusCode,
    ).toBe(400);
    expect((await api().post(`${target.base}/rows/bulk`, { rows: [] })).statusCode).toBe(400);
    const bad = await api().post(`${target.base}/rows/bulk`, {
      rows: [{ title: 'fine' }, { title: 'bad', values: { [points]: 'NaN' } }],
    });
    expect(bad.statusCode).toBe(400);
    expect(bad.json().error.details.issues[0].path).toBe(`body.rows.1.values.${points}`);
    const all = await t.ctx.db
      .select({ id: schema.databaseRows.id })
      .from(schema.databaseRows)
      .where(eq(schema.databaseRows.databaseId, target.id));
    expect(all).toHaveLength(100);
  });

  it('updates many rows atomically; rows of other databases fail the whole batch', async () => {
    const target = await makeDatabase(t, f);
    const { Notes, Points } = target.props;
    const created = c.databaseRowSchema.array().parse(
      (
        await api().post(`${target.base}/rows/bulk`, {
          rows: [
            { title: 'a', values: { [Notes!.id]: 'n1' } },
            { title: 'b', values: { [Notes!.id]: 'n2' } },
          ],
        })
      ).json().data,
    );
    const ok = await api().patch(`${target.base}/rows/bulk`, {
      rows: created.map((r, i) => ({ id: r.id, values: { [Points!.id]: i * 10 } })),
    });
    expect(ok.statusCode, ok.body).toBe(200);
    const updated = c.databaseRowSchema.array().parse(ok.json().data);
    expect(updated.map((r) => [r.values[Notes!.id], r.values[Points!.id]])).toEqual([
      ['n1', 0],
      ['n2', 10],
    ]);
    const other = rowOf(await api().post(`${db.base}/rows`, { title: 'elsewhere' }));
    const mixed = await api().patch(`${target.base}/rows/bulk`, {
      rows: [
        { id: created[0]!.id, title: 'changed' },
        { id: other.id, title: 'changed' },
      ],
    });
    expect(mixed.statusCode).toBe(404);
    expect(rowOf(await api().get(`${target.base}/rows/${created[0]!.id}`)).title).toBe('a');
    const dup = await api().patch(`${target.base}/rows/bulk`, {
      rows: [
        { id: created[0]!.id, title: 'x' },
        { id: created[0]!.id, title: 'y' },
      ],
    });
    expect(dup.statusCode).toBe(400);
  });
});

describe('ordering', () => {
  it('moves rows after another row or to the top', async () => {
    const target = await makeDatabase(t, f, { properties: [] });
    const rows = c.databaseRowSchema.array().parse(
      (
        await api().post(`${target.base}/rows/bulk`, {
          rows: ['a', 'b', 'c', 'd'].map((title) => ({ title })),
        })
      ).json().data,
    );
    const [a, b, c2, d] = rows as [
      (typeof rows)[0],
      (typeof rows)[0],
      (typeof rows)[0],
      (typeof rows)[0],
    ];
    const order = async () =>
      ((await api().get(`${target.base}/rows`)).json().data as Array<{ title: string }>).map(
        (r) => r.title,
      );
    rowOf(await api().post(`${target.base}/rows/${d.id}/move`, { afterId: a.id }));
    expect(await order()).toEqual(['a', 'd', 'b', 'c']);
    rowOf(await api().post(`${target.base}/rows/${c2.id}/move`, { afterId: null }));
    expect(await order()).toEqual(['c', 'a', 'd', 'b']);
    rowOf(await api().post(`${target.base}/rows/${c2.id}/move`, { afterId: b.id }));
    expect(await order()).toEqual(['a', 'd', 'b', 'c']);
    const inserted = rowOf(await api().post(`${target.base}/rows`, { title: 'x', afterId: a.id }));
    expect(inserted.position).toBeGreaterThan(a.position);
    expect(await order()).toEqual(['a', 'x', 'd', 'b', 'c']);
    expect(
      (await api().post(`${target.base}/rows/${a.id}/move`, { afterId: a.id })).statusCode,
    ).toBe(400);
    expect(
      (await api().post(`${target.base}/rows/${a.id}/move`, { afterId: uuidv7() })).statusCode,
    ).toBe(404);
    await api().post(`${target.base}/rows/${b.id}/archive`);
    expect(
      (await api().post(`${target.base}/rows/${a.id}/move`, { afterId: b.id })).statusCode,
    ).toBe(404);
  });

  it('renumbers positions when the gap between neighbours is exhausted or tied', async () => {
    const target = await makeDatabase(t, f, { properties: [] });
    const rows = c.databaseRowSchema.array().parse(
      (
        await api().post(`${target.base}/rows/bulk`, {
          rows: ['a', 'b', 'c'].map((title) => ({ title })),
        })
      ).json().data,
    );
    // Force adjacent doubles (no midpoint exists) and a tie.
    const positions = [1, 1 + Number.EPSILON, 1 + Number.EPSILON];
    for (const [i, row] of rows.entries())
      await t.ctx.db
        .update(schema.databaseRows)
        .set({ position: positions[i]! })
        .where(eq(schema.databaseRows.id, row.id));
    const before = (
      (await api().get(`${target.base}/rows`)).json().data as Array<{ title: string }>
    ).map((r) => r.title);
    const last = before[2]!;
    const lastId = rows.find((r) => r.title === last)!.id;
    rowOf(await api().post(`${target.base}/rows/${lastId}/move`, { afterId: rows[0]!.id }));
    const after = (await api().get(`${target.base}/rows`)).json().data as Array<{
      title: string;
      position: number;
    }>;
    expect(after.map((r) => r.title)).toEqual(['a', last, before[1]!]);
    expect(new Set(after.map((r) => r.position)).size).toBe(3);
  });
});

describe('concurrency', () => {
  it('concurrent edits of different cells of one row are both kept', async () => {
    const { Notes, Points, Done } = db.props;
    const row = rowOf(await api().post(`${db.base}/rows`, { title: 'race' }));
    const results = await Promise.all([
      api().patch(`${db.base}/rows/${row.id}`, { values: { [Notes!.id]: 'from A' } }),
      api().patch(`${db.base}/rows/${row.id}`, { values: { [Points!.id]: 7 } }),
      api().patch(`${db.base}/rows/${row.id}`, { values: { [Done!.id]: true } }),
      api().patch(`${db.base}/rows/${row.id}`, { title: 'renamed' }),
    ]);
    expect(results.map((r) => r.statusCode)).toEqual([200, 200, 200, 200]);
    const final = rowOf(await api().get(`${db.base}/rows/${row.id}`));
    expect(final.title).toBe('renamed');
    expect(final.values).toMatchObject({
      [Notes!.id]: 'from A',
      [Points!.id]: 7,
      [Done!.id]: true,
    });
  });

  it('row writes racing a type change never leave values of the old type behind', async () => {
    const target = await makeDatabase(t, f);
    const points = target.props.Points!;
    const rows = c.databaseRowSchema.array().parse(
      (
        await api().post(`${target.base}/rows/bulk`, {
          rows: Array.from({ length: 10 }, (_, i) => ({ values: { [points.id]: i } })),
        })
      ).json().data,
    );
    const writes = rows.map((r, i) =>
      api().patch(`${target.base}/rows/${r.id}`, { values: { [points.id]: 100 + i } }),
    );
    const change = apiClient(t.app)
      .as(f.owner)
      .patch(`${target.base}/properties/${points.id}`, { type: 'checkbox' });
    const [changeRes, ...writeRes] = await Promise.all([change, ...writes]);
    expect(changeRes.statusCode).toBe(200);
    // Writes ordered after the conversion are validated against the new type (number → 400).
    for (const res of writeRes) expect([200, 400]).toContain(res.statusCode);
    const stored = await t.ctx.db
      .select({ values: schema.databaseRows.values })
      .from(schema.databaseRows)
      .where(eq(schema.databaseRows.databaseId, target.id));
    for (const s of stored) {
      const v = s.values[points.id];
      expect(v === undefined || v === true).toBe(true);
    }
  });
});
