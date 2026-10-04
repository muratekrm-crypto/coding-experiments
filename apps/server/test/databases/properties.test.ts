import { eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { LIMITS } from '@nexus/shared';
import { databasesContract as c } from '@nexus/shared/contracts';
import { schema, uuidv7 } from '@nexus/db';
import { RecordingRealtimePublisher } from '../../src/realtime/publisher';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { makeDatabase, opt, rowOf, type DbHandle, type Property } from './helpers';

let t: TestApp;
let f: OrgFixture;
let g: OrgFixture;
const realtime = new RecordingRealtimePublisher();
const api = () => apiClient(t.app).as(f.member);

beforeAll(async () => {
  t = await createTestApp({ overrides: { realtime } });
  [f, g] = await Promise.all([createOrgFixture(t), createOrgFixture(t, 'Props Other')]);
});

const propertyOf = (res: { statusCode: number; body: string; json: () => any }): Property => {
  expect(res.statusCode, res.body).toBeLessThan(300);
  return c.databasePropertySchema.parse(res.json().data);
};

/** Create rows with `values` for property `propId`; returns their ids in creation order. */
async function seed(db: DbHandle, propId: string, values: unknown[]): Promise<string[]> {
  const res = await api().post(`${db.base}/rows/bulk`, {
    rows: values.map((v, i) => ({
      title: `r${i}`,
      values: v === undefined ? {} : { [propId]: v },
    })),
  });
  expect(res.statusCode, res.body).toBe(201);
  return (res.json().data as Array<{ id: string }>).map((r) => r.id);
}

async function cells(db: DbHandle, propId: string, ids: string[]): Promise<unknown[]> {
  const out: unknown[] = [];
  for (const id of ids) out.push(rowOf(await api().get(`${db.base}/rows/${id}`)).values[propId]);
  return out;
}

async function retype(
  db: DbHandle,
  propId: string,
  body: Record<string, unknown>,
): Promise<Property> {
  return propertyOf(await api().patch(`${db.base}/properties/${propId}`, body));
}

describe('property CRUD', () => {
  it('creates, renames and reorders properties', async () => {
    const db = await makeDatabase(t, f, { properties: [] });
    const p = propertyOf(
      await api().post(`${db.base}/properties`, {
        name: 'Priority',
        type: 'select',
        config: { options: [{ name: 'High', color: 'red' }, { name: 'Low' }] },
      }),
    );
    expect(p.config.options!.map((o) => [o.name, o.color])).toEqual([
      ['High', 'red'],
      ['Low', 'brown'],
    ]);
    expect(realtime.published.some((x) => x.event.type === 'database.property.created')).toBe(true);
    const renamed = await retype(db, p.id, { name: 'Urgency' });
    expect(renamed.name).toBe('Urgency');
    const order = await api().put(`${db.base}/properties/order`, { ids: [p.id, db.titleId] });
    expect(order.statusCode, order.body).toBe(200);
    expect(order.json().data.map((x: Property) => x.id)).toEqual([p.id, db.titleId]);
    expect((await api().get(db.base)).json().data.properties[0].id).toBe(p.id);
    for (const ids of [[p.id], [p.id, db.titleId, uuidv7()], [p.id, uuidv7()], [p.id, p.id]]) {
      expect((await api().put(`${db.base}/properties/order`, { ids })).statusCode).toBe(400);
    }
  });

  it('enforces unique names (case-insensitive, 409) and type-specific config', async () => {
    const db = await makeDatabase(t, f);
    expect(
      (await api().post(`${db.base}/properties`, { name: 'notes', type: 'text' })).statusCode,
    ).toBe(409);
    expect(
      (await api().post(`${db.base}/properties`, { name: 'NAME', type: 'text' })).statusCode,
    ).toBe(409);
    expect(
      (await api().patch(`${db.base}/properties/${db.props.Points!.id}`, { name: 'Notes' }))
        .statusCode,
    ).toBe(409);
    const bad: Array<Record<string, unknown>> = [
      { name: 'X', type: 'text', config: { options: [{ name: 'a' }] } },
      { name: 'X', type: 'select', config: { numberFormat: 'percent' } },
      { name: 'X', type: 'select', config: { options: [{ name: 'a' }, { name: 'A' }] } },
      { name: 'X', type: 'select', config: { options: [{ id: uuidv7(), name: 'a' }] } },
      { name: 'X', type: 'select', config: { options: [{ name: 'a', color: 'neon' }] } },
      { name: 'X', type: 'number', config: { numberFormat: 'number', currency: 'USD' } },
      { name: '', type: 'text' },
      { name: 'X', type: 'rollup' },
    ];
    for (const body of bad)
      expect(
        (await api().post(`${db.base}/properties`, body)).statusCode,
        JSON.stringify(body),
      ).toBe(400);
  });

  it('caps the number of properties', async () => {
    const properties = Array.from({ length: LIMITS.databasePropertiesMax - 1 }, (_, i) => ({
      name: `P${i}`,
      type: 'text',
    }));
    const db = await makeDatabase(t, f, { properties });
    expect(db.data.properties).toHaveLength(LIMITS.databasePropertiesMax);
    expect(
      (await api().post(`${db.base}/properties`, { name: 'One more', type: 'text' })).statusCode,
    ).toBe(422);
  });

  it('two concurrent creates with the same name: exactly one wins', async () => {
    const db = await makeDatabase(t, f, { properties: [] });
    const results = await Promise.all(
      [0, 1, 2].map(() => api().post(`${db.base}/properties`, { name: 'Dup', type: 'number' })),
    );
    expect(results.map((r) => r.statusCode).sort()).toEqual([201, 409, 409]);
  });

  it('protects the title property', async () => {
    const db = await makeDatabase(t, f, { properties: [] });
    expect((await api().delete(`${db.base}/properties/${db.titleId}`)).statusCode).toBe(422);
    expect(
      (await api().patch(`${db.base}/properties/${db.titleId}`, { type: 'number' })).statusCode,
    ).toBe(422);
    expect((await retype(db, db.titleId, { name: 'Task' })).isTitle).toBe(true);
  });

  it('deleting a property removes its values from every row and from views', async () => {
    const db = await makeDatabase(t, f);
    const { Status, Notes } = db.props;
    const ids = await seed(db, Status!.id, [opt(Status!, 'Todo'), undefined]);
    await api().patch(`${db.base}/rows/${ids[0]}`, { values: { [Notes!.id]: 'kept' } });
    const view = await api().post(`${db.base}/views`, {
      name: 'Board',
      type: 'board',
      config: {
        groupByPropertyId: Status!.id,
        filters: [
          { propertyId: Status!.id, op: 'is_not_empty' },
          { propertyId: Notes!.id, op: 'is_not_empty' },
        ],
        sorts: [{ propertyId: Status!.id, direction: 'asc' }],
        hiddenPropertyIds: [Status!.id],
        columnWidths: { [Status!.id]: 200, [Notes!.id]: 300 },
        propertyOrder: [Status!.id, Notes!.id],
      },
    });
    expect(view.statusCode, view.body).toBe(201);
    expect((await api().delete(`${db.base}/properties/${Status!.id}`)).statusCode).toBe(204);
    const [row] = await t.ctx.db
      .select({ values: schema.databaseRows.values })
      .from(schema.databaseRows)
      .where(eq(schema.databaseRows.id, ids[0]!));
    expect(row!.values).toEqual({ [Notes!.id]: 'kept' });
    const views = (await api().get(`${db.base}/views`)).json().data as c.DatabaseView[];
    const board = views.find((v) => v.id === view.json().data.id)!;
    expect(board.config).toMatchObject({
      groupByPropertyId: null,
      filters: [{ propertyId: Notes!.id, op: 'is_not_empty' }],
      sorts: [],
      hiddenPropertyIds: [],
      columnWidths: { [Notes!.id]: 300 },
      propertyOrder: [Notes!.id],
    });
    expect((await api().delete(`${db.base}/properties/${Status!.id}`)).statusCode).toBe(404);
  });

  it('property ids of other databases or tenants are 404 in paths', async () => {
    const db = await makeDatabase(t, f);
    const sibling = await makeDatabase(t, f);
    const foreign = await makeDatabase(t, g);
    for (const id of [sibling.props.Notes!.id, foreign.props.Notes!.id]) {
      expect((await api().patch(`${db.base}/properties/${id}`, { name: 'x' })).statusCode).toBe(
        404,
      );
      expect((await api().delete(`${db.base}/properties/${id}`)).statusCode).toBe(404);
    }
    expect((await api().get(foreign.base)).statusCode).toBe(404);
  });
});

describe('select options', () => {
  it('renaming keeps cells; removing an option clears select cells and prunes multi-select cells', async () => {
    const db = await makeDatabase(t, f);
    const { Status, Tags } = db.props;
    const row = rowOf(
      await api().post(`${db.base}/rows`, {
        values: {
          [Status!.id]: opt(Status!, 'Doing'),
          [Tags!.id]: [opt(Tags!, 'red'), opt(Tags!, 'green')],
        },
      }),
    );
    const kept = Status!.config.options!.filter((o) => o.name !== 'Doing');
    const status = await retype(db, Status!.id, {
      config: {
        options: [
          ...kept.map((o) => ({ id: o.id, name: o.name === 'Todo' ? 'Backlog' : o.name })),
          { name: 'Blocked' },
        ],
      },
    });
    expect(status.config.options!.map((o) => o.name)).toEqual(['Backlog', 'Done', 'Blocked']);
    expect(status.config.options![0]!.id).toBe(opt(Status!, 'Todo'));
    const tags = await retype(db, Tags!.id, {
      config: {
        options: Tags!.config
          .options!.filter((o) => o.name !== 'red')
          .map((o) => ({ id: o.id, name: o.name })),
      },
    });
    expect(tags.config.options).toHaveLength(2);
    const after = rowOf(await api().get(`${db.base}/rows/${row.id}`));
    expect(after.values[Status!.id]).toBeUndefined();
    expect(after.values[Tags!.id]).toEqual([opt(Tags!, 'green')]);
  });

  it('rejects option ids that do not belong to the property (incl. other tenants)', async () => {
    const db = await makeDatabase(t, f);
    const foreign = await makeDatabase(t, g);
    for (const id of [opt(db.props.Tags!, 'red'), opt(foreign.props.Status!, 'Todo')]) {
      const res = await api().patch(`${db.base}/properties/${db.props.Status!.id}`, {
        config: { options: [{ id, name: 'Stolen' }] },
      });
      expect(res.statusCode).toBe(400);
    }
    const unchanged = (await api().get(db.base))
      .json()
      .data.properties.find((p: Property) => p.id === db.props.Status!.id);
    expect(unchanged.config.options).toHaveLength(3);
  });

  it('view filters follow option removal', async () => {
    const db = await makeDatabase(t, f);
    const { Status } = db.props;
    const view = await api().post(`${db.base}/views`, {
      name: 'Open',
      config: {
        filters: [
          {
            propertyId: Status!.id,
            op: 'in',
            value: [opt(Status!, 'Todo'), opt(Status!, 'Doing')],
          },
          { propertyId: Status!.id, op: 'neq', value: opt(Status!, 'Doing') },
        ],
      },
    });
    await retype(db, Status!.id, {
      config: {
        options: Status!.config
          .options!.filter((o) => o.name !== 'Doing')
          .map((o) => ({ id: o.id, name: o.name })),
      },
    });
    const updated = ((await api().get(`${db.base}/views`)).json().data as c.DatabaseView[]).find(
      (v) => v.id === view.json().data.id,
    )!;
    expect(updated.config.filters).toEqual([
      { propertyId: Status!.id, op: 'in', value: [opt(Status!, 'Todo')] },
    ]);
  });
});

describe('type conversion rules', () => {
  it('number → text → number round-trips; unparsable text clears', async () => {
    const db = await makeDatabase(t, f);
    const id = db.props.Points!.id;
    const ids = await seed(db, id, [3.5, -2, 1e21, 0.1, undefined]);
    await retype(db, id, { type: 'text' });
    expect(await cells(db, id, ids)).toEqual(['3.5', '-2', '1e+21', '0.1', undefined]);
    await api().patch(`${db.base}/rows/${ids[4]}`, { values: { [id]: '1,000' } });
    const extra = await seed(db, id, [' 42 ', 'abc', '1e3', '-.5']);
    const converted = await retype(db, id, { type: 'number' });
    expect(converted.type).toBe('number');
    expect(await cells(db, id, [...ids, ...extra])).toEqual([
      3.5,
      -2,
      1e21,
      0.1,
      undefined,
      42,
      undefined,
      1000,
      -0.5,
    ]);
    expect(
      realtime.published.some(
        (x) =>
          x.event.type === 'database.property.updated' &&
          (x.event.data as { rowsChanged: number }).rowsChanged > 0,
      ),
    ).toBe(true);
  });

  it('text → select creates options in order of first appearance (case-insensitive)', async () => {
    const db = await makeDatabase(t, f);
    const id = db.props.Notes!.id;
    const ids = await seed(db, id, [
      'Open',
      'closed',
      'open',
      undefined,
      '  Closed  ',
      'multi\nline',
    ]);
    const prop = await retype(db, id, { type: 'select' });
    expect(prop.config.options!.map((o) => o.name)).toEqual(['Open', 'closed', 'multi line']);
    const [open, closed, multi] = prop.config.options!.map((o) => o.id);
    expect(await cells(db, id, ids)).toEqual([open, closed, open, undefined, closed, multi]);
    // An explicit option list is used first; values match it by name.
    const db2 = await makeDatabase(t, f);
    const id2 = db2.props.Notes!.id;
    const ids2 = await seed(db2, id2, ['b', 'a']);
    const prop2 = await retype(db2, id2, { type: 'select', config: { options: [{ name: 'A' }] } });
    expect(prop2.config.options!.map((o) => o.name)).toEqual(['A', 'b']);
    expect(await cells(db2, id2, ids2)).toEqual([
      prop2.config.options![1]!.id,
      prop2.config.options![0]!.id,
    ]);
  });

  it('select ↔ multi-select keep options; multi → select keeps the first option', async () => {
    const db = await makeDatabase(t, f);
    const { Status, Tags } = db.props;
    const ids = await seed(db, Status!.id, [opt(Status!, 'Done'), undefined]);
    const multi = await retype(db, Status!.id, { type: 'multi_select' });
    expect(multi.config.options).toEqual(Status!.config.options);
    expect(await cells(db, Status!.id, ids)).toEqual([[opt(Status!, 'Done')], undefined]);
    const tagRows = await seed(db, Tags!.id, [[opt(Tags!, 'blue'), opt(Tags!, 'red')], []]);
    const single = await retype(db, Tags!.id, { type: 'select' });
    expect(single.config.options).toEqual(Tags!.config.options);
    expect(await cells(db, Tags!.id, tagRows)).toEqual([opt(Tags!, 'blue'), undefined]);
  });

  it('multi-select ↔ text joins and splits option names', async () => {
    const db = await makeDatabase(t, f);
    const { Tags } = db.props;
    const ids = await seed(db, Tags!.id, [[opt(Tags!, 'green'), opt(Tags!, 'red')]]);
    await retype(db, Tags!.id, { type: 'text' });
    expect(await cells(db, Tags!.id, ids)).toEqual(['green, red']);
    const more = await seed(db, Tags!.id, ['red,  yellow , ,RED']);
    const back = await retype(db, Tags!.id, { type: 'multi_select' });
    expect(back.config.options!.map((o) => o.name)).toEqual(['green', 'red', 'yellow']);
    const [green, red, yellow] = back.config.options!.map((o) => o.id);
    expect(await cells(db, Tags!.id, [...ids, ...more])).toEqual([
      [green, red],
      [red, yellow],
    ]);
  });

  it('checkbox, number and text conversions', async () => {
    const db = await makeDatabase(t, f);
    const { Done, Points, Notes } = db.props;
    const checks = await seed(db, Done!.id, [true, false]);
    await retype(db, Done!.id, { type: 'text' });
    expect(await cells(db, Done!.id, checks)).toEqual(['true', undefined]);
    const words = await seed(db, Done!.id, ['Yes', 'x', 'no', 'TRUE ']);
    await retype(db, Done!.id, { type: 'checkbox' });
    expect(await cells(db, Done!.id, [...checks, ...words])).toEqual([
      true,
      false,
      true,
      true,
      false,
      true,
    ]);
    await retype(db, Done!.id, { type: 'number' });
    expect(await cells(db, Done!.id, checks)).toEqual([1, undefined]);
    const nums = await seed(db, Points!.id, [0, 2.5, -1]);
    await retype(db, Points!.id, { type: 'checkbox' });
    expect(await cells(db, Points!.id, nums)).toEqual([false, true, true]);
    const texts = await seed(db, Notes!.id, [
      '2024-02-29',
      'tomorrow',
      'https://ok.example',
      'nope',
    ]);
    await retype(db, Notes!.id, { type: 'date' });
    expect(await cells(db, Notes!.id, texts)).toEqual([
      '2024-02-29',
      undefined,
      undefined,
      undefined,
    ]);
    await retype(db, Notes!.id, { type: 'text' });
    expect(await cells(db, Notes!.id, texts)).toEqual([
      '2024-02-29',
      undefined,
      undefined,
      undefined,
    ]);
  });

  it('url and person conversions', async () => {
    const db = await makeDatabase(t, f);
    const { Notes, Owner, Link } = db.props;
    const texts = await seed(db, Notes!.id, [
      'https://a.example/x',
      'see https://b',
      'mailto:x@y.z',
    ]);
    await retype(db, Notes!.id, { type: 'url' });
    expect(await cells(db, Notes!.id, texts)).toEqual([
      'https://a.example/x',
      undefined,
      undefined,
    ]);
    const links = await seed(db, Link!.id, ['http://l.example']);
    await retype(db, Link!.id, { type: 'text' });
    expect(await cells(db, Link!.id, links)).toEqual(['http://l.example']);
    const people = await seed(db, Owner!.id, [f.admin.id, undefined]);
    await retype(db, Owner!.id, { type: 'text' });
    expect(await cells(db, Owner!.id, people)).toEqual(['Admin User', undefined]);
    await retype(db, Owner!.id, { type: 'person' });
    expect(await cells(db, Owner!.id, people)).toEqual([undefined, undefined]);
  });

  it('drops view filters on a retyped property and ungroupable group-bys', async () => {
    const db = await makeDatabase(t, f);
    const { Status, Notes } = db.props;
    const view = await api().post(`${db.base}/views`, {
      name: 'Board',
      type: 'board',
      config: {
        groupByPropertyId: Status!.id,
        filters: [
          { propertyId: Status!.id, op: 'eq', value: opt(Status!, 'Todo') },
          { propertyId: Notes!.id, op: 'contains', value: 'x' },
        ],
        sorts: [{ propertyId: Status!.id, direction: 'desc' }],
      },
    });
    await retype(db, Status!.id, { type: 'text' });
    const updated = ((await api().get(`${db.base}/views`)).json().data as c.DatabaseView[]).find(
      (v) => v.id === view.json().data.id,
    )!;
    expect(updated.config.groupByPropertyId).toBeNull();
    expect(updated.config.filters).toEqual([{ propertyId: Notes!.id, op: 'contains', value: 'x' }]);
    expect(updated.config.sorts).toEqual([{ propertyId: Status!.id, direction: 'desc' }]);
  });

  it('viewers cannot change properties', async () => {
    const db = await makeDatabase(t, f);
    const viewer = apiClient(t.app).as(f.viewer);
    expect(
      (await viewer.patch(`${db.base}/properties/${db.props.Notes!.id}`, { type: 'number' }))
        .statusCode,
    ).toBe(403);
    expect((await viewer.delete(`${db.base}/properties/${db.props.Notes!.id}`)).statusCode).toBe(
      403,
    );
    expect(
      (await viewer.put(`${db.base}/properties/order`, { ids: [db.titleId] })).statusCode,
    ).toBe(403);
  });
});

describe('number format', () => {
  it('updates the currency of a currency-formatted number property (regression)', async () => {
    const db = await makeDatabase(t, f, {
      properties: [
        { name: 'Cost', type: 'number', config: { numberFormat: 'currency', currency: 'EUR' } },
      ],
    });
    const cost = db.props.Cost!;
    expect((await retype(db, cost.id, { config: { currency: 'USD' } })).config).toEqual({
      numberFormat: 'currency',
      currency: 'USD',
    });
    // Switching to a plain format drops the currency.
    expect((await retype(db, cost.id, { config: { numberFormat: 'percent' } })).config).toEqual({
      numberFormat: 'percent',
    });
    const res = await api().patch(`${db.base}/properties/${cost.id}`, {
      config: { currency: 'USD' },
    });
    expect(res.statusCode).toBe(400);
  });
});
