import { QueryClient, type InfiniteData } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import type { RealtimeEvent } from '@nexus/shared/realtime';
import { applyDatabaseEvent, databaseKeys, type RowsPage } from '@/lib/api/databases';
import type { Board, Database, DatabaseProperty, DatabaseRow, DatabaseView } from '../model';

const ORG = 'org';
const DOC = 'doc';
const DB = 'db';
const ME = 'me';
const ts = '2026-01-01T00:00:00.000Z';

function row(id: string, title = id, values: DatabaseRow['values'] = {}): DatabaseRow {
  return {
    id,
    databaseId: DB,
    title,
    values,
    position: 0,
    createdById: null,
    createdAt: ts,
    updatedAt: ts,
    archivedAt: null,
  };
}
const prop = (id: string, position: number): DatabaseProperty => ({
  id,
  databaseId: DB,
  name: id,
  type: 'text',
  isTitle: false,
  config: {},
  position,
  createdAt: ts,
  updatedAt: ts,
});
const view = (id: string, position: number): DatabaseView => ({
  id,
  databaseId: DB,
  name: id,
  type: 'table',
  position,
  createdAt: ts,
  updatedAt: ts,
  config: {
    filters: [],
    filterMatch: 'all',
    sorts: [],
    hiddenPropertyIds: [],
    propertyOrder: [],
    columnWidths: {},
    groupByPropertyId: null,
  },
});

function setup() {
  const qc = new QueryClient();
  const db: Database = {
    id: DB,
    documentId: DOC,
    spaceId: 's',
    parentId: null,
    title: 'Tasks',
    icon: null,
    archivedAt: null,
    canEdit: true,
    properties: [prop('p1', 0), prop('p2', 1)],
    views: [view('v1', 0), view('v2', 1)],
    createdAt: ts,
    updatedAt: ts,
  };
  qc.setQueryData(databaseKeys.byDoc(ORG, DOC), db);
  const rowsKey = databaseKeys.rows(ORG, DB, { viewId: 'v1' });
  qc.setQueryData<InfiniteData<RowsPage, string | null>>(rowsKey, {
    pages: [{ data: [row('r1'), row('r2')], pageInfo: { nextCursor: null, hasMore: false } }],
    pageParams: [null],
  });
  const boardKey = databaseKeys.board(ORG, DB, { viewId: 'v2' });
  qc.setQueryData<Board>(boardKey, {
    groupByPropertyId: 'p1',
    groups: [{ key: null, count: 2, rows: [row('r1'), row('r2')], hasMore: false }],
  });
  const send = (type: string, data: Record<string, unknown>, actorId: string | null = 'other') =>
    applyDatabaseEvent(
      qc,
      ORG,
      DOC,
      DB,
      {
        id: 'e',
        type,
        orgId: ORG,
        actorId,
        data: { databaseId: DB, ...data },
        ts,
      } as RealtimeEvent,
      ME,
    );
  const rows = () => qc.getQueryData<InfiniteData<RowsPage>>(rowsKey)!.pages.flatMap((p) => p.data);
  const board = () => qc.getQueryData<Board>(boardKey)!;
  const database = () => qc.getQueryData<Database>(databaseKeys.byDoc(ORG, DOC))!;
  return { qc, send, rows, board, database, rowsKey, boardKey };
}

describe('database realtime events', () => {
  it('patches rows in tables and boards in place', () => {
    const t = setup();
    t.send('database.row.updated', { row: row('r2', 'Renamed', { p1: 'x' }) });
    expect(t.rows().map((r) => r.title)).toEqual(['r1', 'Renamed']);
    expect(t.board().groups[0]!.rows[1]!.title).toBe('Renamed');
  });

  it('removes deleted and archived rows (with board counts)', () => {
    const t = setup();
    t.send('database.row.deleted', { rowId: 'r1' });
    expect(t.rows().map((r) => r.id)).toEqual(['r2']);
    expect(t.board().groups[0]!.count).toBe(1);
    t.send('database.row.archived', { row: row('r2') });
    expect(t.rows()).toEqual([]);
  });

  it('an archived row marks the archived-rows list stale (it refetches when shown)', () => {
    const t = setup();
    const archivedKey = databaseKeys.archived(ORG, DB);
    t.qc.setQueryData<InfiniteData<RowsPage, string | null>>(archivedKey, {
      pages: [{ data: [], pageInfo: { nextCursor: null, hasMore: false } }],
      pageParams: [null],
    });
    t.send('database.row.archived', { row: row('r2') });
    expect(t.qc.getQueryState(archivedKey)!.isInvalidated).toBe(true);
  });

  it('refetches row queries for others’ creations but not for our own echoes', () => {
    const t = setup();
    t.send('database.row.created', { row: row('r3') }, ME);
    expect(t.qc.getQueryState(t.rowsKey)!.isInvalidated).toBe(false);
    t.send('database.row.created', { row: row('r3') });
    expect(t.qc.getQueryState(t.rowsKey)!.isInvalidated).toBe(true);
    expect(t.qc.getQueryState(t.boardKey)!.isInvalidated).toBe(true);
  });

  it('applies schema changes: properties and views created, updated, reordered, deleted', () => {
    const t = setup();
    t.send('database.property.created', { property: prop('p3', 2) });
    expect(t.database().properties.map((p) => p.id)).toEqual(['p1', 'p2', 'p3']);
    t.send('database.properties.reordered', { propertyIds: ['p3', 'p1', 'p2'] });
    expect(t.database().properties.map((p) => p.id)).toEqual(['p3', 'p1', 'p2']);
    t.send('database.property.updated', {
      property: { ...prop('p1', 1), name: 'Renamed' },
      rowsChanged: 0,
      viewIds: [],
    });
    expect(t.database().properties.find((p) => p.id === 'p1')!.name).toBe('Renamed');
    expect(t.qc.getQueryState(t.rowsKey)!.isInvalidated).toBe(false);
    t.send('database.property.updated', { property: prop('p1', 1), rowsChanged: 3, viewIds: [] });
    expect(t.qc.getQueryState(t.rowsKey)!.isInvalidated).toBe(true);
    t.send('database.property.deleted', { propertyId: 'p2', viewIds: [] });
    expect(t.database().properties.map((p) => p.id)).toEqual(['p3', 'p1']);

    t.send('database.view.created', { view: view('v3', 2) });
    t.send('database.views.reordered', { viewIds: ['v3', 'v2', 'v1'] });
    expect(t.database().views.map((v) => v.id)).toEqual(['v3', 'v2', 'v1']);
    t.send('database.view.deleted', { viewId: 'v2' });
    expect(t.database().views.map((v) => v.id)).toEqual(['v3', 'v1']);
    t.send('database.updated', { title: 'Projects', icon: '📦' });
    expect(t.database()).toMatchObject({ title: 'Projects', icon: '📦' });
  });

  it('ignores events of other databases', () => {
    const t = setup();
    applyDatabaseEvent(
      t.qc,
      ORG,
      DOC,
      DB,
      {
        id: 'e',
        type: 'database.row.deleted',
        orgId: ORG,
        actorId: null,
        data: { databaseId: 'other', rowId: 'r1' },
        ts,
      },
      ME,
    );
    expect(t.rows().map((r) => r.id)).toEqual(['r1', 'r2']);
  });
});
