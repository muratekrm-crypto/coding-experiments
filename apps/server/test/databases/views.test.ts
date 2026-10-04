import { beforeAll, describe, expect, it } from 'vitest';
import { databasesContract as c } from '@nexus/shared/contracts';
import { uuidv7 } from '@nexus/db';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { makeDatabase, opt, type DbHandle } from './helpers';

let t: TestApp;
let f: OrgFixture;
let g: OrgFixture;
let db: DbHandle;
const api = () => apiClient(t.app).as(f.member);

beforeAll(async () => {
  t = await createTestApp();
  [f, g] = await Promise.all([createOrgFixture(t), createOrgFixture(t, 'Views Other')]);
  db = await makeDatabase(t, f);
});

const viewOf = (res: { statusCode: number; body: string; json: () => any }): c.DatabaseView => {
  expect(res.statusCode, res.body).toBeLessThan(300);
  return c.databaseViewSchema.parse(res.json().data);
};

describe('view CRUD', () => {
  it('creates a fully configured table view and normalizes its config', async () => {
    const { Status, Points, Tags, Owner } = db.props;
    const view = viewOf(
      await api().post(`${db.base}/views`, {
        name: 'Sprint',
        config: {
          filters: [
            {
              propertyId: Status!.id,
              op: 'in',
              value: [opt(Status!, 'Todo'), opt(Status!, 'Todo')],
            },
            { propertyId: Points!.id, op: 'gt', value: 2 },
            { propertyId: Tags!.id, op: 'is_empty', value: null },
            { propertyId: Owner!.id, op: 'eq', value: f.member.id.toUpperCase() },
          ],
          filterMatch: 'any',
          sorts: [{ propertyId: Points!.id }],
          hiddenPropertyIds: [Tags!.id],
          propertyOrder: [Points!.id, db.titleId],
          columnWidths: { [db.titleId]: 320 },
          groupByPropertyId: Status!.id,
        },
      }),
    );
    expect(view.type).toBe('table');
    expect(view.config).toEqual({
      filters: [
        { propertyId: Status!.id, op: 'in', value: [opt(Status!, 'Todo')] },
        { propertyId: Points!.id, op: 'gt', value: 2 },
        { propertyId: Tags!.id, op: 'is_empty' },
        { propertyId: Owner!.id, op: 'eq', value: f.member.id },
      ],
      filterMatch: 'any',
      sorts: [{ propertyId: Points!.id, direction: 'asc' }],
      hiddenPropertyIds: [Tags!.id],
      propertyOrder: [Points!.id, db.titleId],
      columnWidths: { [db.titleId]: 320 },
      groupByPropertyId: Status!.id,
    });
  });

  it('board views default to the first groupable property and require one', async () => {
    const board = viewOf(await api().post(`${db.base}/views`, { name: 'Board', type: 'board' }));
    expect(board.config.groupByPropertyId).toBe(db.props.Status!.id);
    const plain = await makeDatabase(t, f, { properties: [{ name: 'Text', type: 'text' }] });
    expect(
      (await api().post(`${plain.base}/views`, { name: 'Board', type: 'board' })).statusCode,
    ).toBe(400);
    expect(
      (
        await api().post(`${db.base}/views`, {
          name: 'Board',
          type: 'board',
          config: { groupByPropertyId: null },
        })
      ).statusCode,
    ).toBe(400);
    const table = viewOf(await api().post(`${db.base}/views`, { name: 'T' }));
    const converted = viewOf(await api().patch(`${db.base}/views/${table.id}`, { type: 'board' }));
    expect(converted.config.groupByPropertyId).toBe(db.props.Status!.id);
  });

  it('rejects configs that do not match the properties', async () => {
    const { Status, Points, Tags, Due, Done, Notes, Owner } = db.props;
    const foreign = await makeDatabase(t, g);
    const bad: Array<Record<string, unknown>> = [
      { filters: [{ propertyId: uuidv7(), op: 'is_empty' }] },
      { filters: [{ propertyId: foreign.props.Points!.id, op: 'is_empty' }] },
      { filters: [{ propertyId: Points!.id, op: 'contains', value: 'x' }] },
      { filters: [{ propertyId: Points!.id, op: 'gt', value: '2' }] },
      { filters: [{ propertyId: Points!.id, op: 'gt' }] },
      { filters: [{ propertyId: Notes!.id, op: 'is_empty', value: 'x' }] },
      { filters: [{ propertyId: Notes!.id, op: 'eq', value: '   ' }] },
      { filters: [{ propertyId: Due!.id, op: 'before', value: '2024-13-01' }] },
      { filters: [{ propertyId: Done!.id, op: 'eq', value: 'yes' }] },
      { filters: [{ propertyId: Done!.id, op: 'is_empty' }] },
      { filters: [{ propertyId: Status!.id, op: 'eq', value: opt(Tags!, 'red') }] },
      {
        filters: [{ propertyId: Status!.id, op: 'eq', value: opt(foreign.props.Status!, 'Todo') }],
      },
      { filters: [{ propertyId: Status!.id, op: 'in', value: [] }] },
      { filters: [{ propertyId: Status!.id, op: 'contains_all', value: [opt(Status!, 'Todo')] }] },
      { filters: [{ propertyId: Tags!.id, op: 'eq', value: opt(Tags!, 'red') }] },
      { filters: [{ propertyId: Owner!.id, op: 'eq', value: 'me' }] },
      { filters: [{ propertyId: Owner!.id, op: 'in', value: ['not-a-uuid'] }] },
      { filters: [{ propertyId: Status!.id, op: 'like', value: 'x' }] },
      { sorts: [{ propertyId: uuidv7(), direction: 'asc' }] },
      { sorts: [{ propertyId: Points!.id, direction: 'up' }] },
      {
        sorts: [
          { propertyId: Points!.id, direction: 'asc' },
          { propertyId: Points!.id, direction: 'desc' },
        ],
      },
      { hiddenPropertyIds: [uuidv7()] },
      { propertyOrder: [Points!.id, Points!.id] },
      { columnWidths: { [Points!.id]: 10 } },
      { columnWidths: { [uuidv7()]: 100 } },
      { groupByPropertyId: Points!.id },
      { groupByPropertyId: db.titleId },
      { groupByPropertyId: foreign.props.Status!.id },
      { unknownKey: true },
    ];
    for (const config of bad) {
      const res = await api().post(`${db.base}/views`, { name: 'Bad', config });
      expect(res.statusCode, JSON.stringify(config)).toBe(400);
    }
    const invalid = await api().post(`${db.base}/views`, {
      name: 'Bad',
      config: { filters: [{ propertyId: Points!.id, op: 'contains', value: 'x' }] },
    });
    expect(invalid.json().error.details.issues[0].path).toBe('body.config.filters.0');
  });

  it('patches merge top-level config keys', async () => {
    const { Points, Status } = db.props;
    const view = viewOf(
      await api().post(`${db.base}/views`, {
        name: 'Merge',
        config: { filters: [{ propertyId: Points!.id, op: 'is_not_empty' }] },
      }),
    );
    const patched = viewOf(
      await api().patch(`${db.base}/views/${view.id}`, {
        name: 'Merged',
        config: { sorts: [{ propertyId: Status!.id, direction: 'desc' }] },
      }),
    );
    expect(patched.name).toBe('Merged');
    expect(patched.config.filters).toEqual([{ propertyId: Points!.id, op: 'is_not_empty' }]);
    expect(patched.config.sorts).toEqual([{ propertyId: Status!.id, direction: 'desc' }]);
    expect((await api().patch(`${db.base}/views/${view.id}`, {})).statusCode).toBe(400);
  });

  it('reorders and deletes views but always keeps one', async () => {
    const target = await makeDatabase(t, f, { properties: [] });
    const second = viewOf(await api().post(`${target.base}/views`, { name: 'Second' }));
    const order = await api().put(`${target.base}/views/order`, {
      ids: [second.id, target.viewId],
    });
    expect(order.statusCode, order.body).toBe(200);
    expect(order.json().data.map((v: c.DatabaseView) => v.id)).toEqual([second.id, target.viewId]);
    expect((await api().put(`${target.base}/views/order`, { ids: [second.id] })).statusCode).toBe(
      400,
    );
    expect((await api().delete(`${target.base}/views/${target.viewId}`)).statusCode).toBe(204);
    expect((await api().delete(`${target.base}/views/${second.id}`)).statusCode).toBe(422);
    expect((await api().get(`${target.base}/views`)).json().data).toHaveLength(1);
  });

  it('concurrent deletes cannot remove the last view', async () => {
    const target = await makeDatabase(t, f, { properties: [] });
    const second = viewOf(await api().post(`${target.base}/views`, { name: 'Second' }));
    const results = await Promise.all([
      api().delete(`${target.base}/views/${target.viewId}`),
      api().delete(`${target.base}/views/${second.id}`),
    ]);
    expect(results.map((r) => r.statusCode).sort()).toEqual([204, 422]);
    expect((await api().get(`${target.base}/views`)).json().data).toHaveLength(1);
  });

  it('view ids of other databases / tenants are 404; viewers cannot edit views', async () => {
    const sibling = await makeDatabase(t, f, { properties: [] });
    const foreign = await makeDatabase(t, g, { properties: [] });
    for (const id of [sibling.viewId, foreign.viewId]) {
      expect((await api().patch(`${db.base}/views/${id}`, { name: 'x' })).statusCode).toBe(404);
      expect((await api().delete(`${db.base}/views/${id}`)).statusCode).toBe(404);
    }
    const viewer = apiClient(t.app).as(f.viewer);
    expect((await viewer.get(`${db.base}/views`)).statusCode).toBe(200);
    expect((await viewer.patch(`${db.base}/views/${db.viewId}`, { name: 'x' })).statusCode).toBe(
      403,
    );
    expect((await viewer.delete(`${db.base}/views/${db.viewId}`)).statusCode).toBe(403);
    expect((await apiClient(t.app).as(f.guest).get(`${db.base}/views`)).statusCode).toBe(404);
  });
});
