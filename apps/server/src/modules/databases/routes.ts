import { z } from 'zod';
import { databasesContract as c, orgParams, pageOf } from '@nexus/shared/contracts';
import { defineRoute, type AnyRoute } from '../../http/route';
import { loadDatabase, loadDatabaseByDocument } from './access';
import * as dbs from './service';
import * as rows from './rows';
import { board, queryRows } from './query';

const TAG = ['Databases'];
const BASE = '/api/v1/orgs/:orgId/databases/:databaseId';

const one = <T extends z.ZodType>(schema: T) => z.object({ data: schema });
const list = <T extends z.ZodType>(schema: T) => z.object({ data: z.array(schema) });

/**
 * REST routes for Notion/Airtable-style databases. Every database is hosted by a document of
 * kind 'database': reading requires read access to that document, every change requires
 * update access (viewers and non-members of private spaces are read-only / 404).
 */
export const databasesRoutes: AnyRoute[] = [
  // ------------------------------------------------------------------------- databases
  defineRoute({
    method: 'POST',
    url: '/api/v1/orgs/:orgId/databases',
    tags: TAG,
    summary: 'Create a database (hosting document + title property + default table view)',
    auth: 'required',
    org: true,
    params: orgParams,
    body: c.createDatabaseBody,
    response: { 201: one(c.databaseSchema) },
    handler: async ({ ctx, org, actor, body, reply }) => {
      const data = await dbs.createDatabase(ctx, org, actor, body);
      reply.code(201);
      return { data };
    },
  }),

  defineRoute({
    method: 'GET',
    url: BASE,
    tags: TAG,
    summary: 'Get a database with its properties and views',
    auth: 'required',
    org: true,
    params: c.databaseParams,
    response: { 200: one(c.databaseSchema) },
    handler: async ({ ctx, org, params }) => ({
      data: await dbs.getDatabase(ctx, org, await loadDatabase(ctx.db, org, params.databaseId)),
    }),
  }),

  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/documents/:documentId/database',
    tags: TAG,
    summary: 'Get the database hosted by a document of kind "database"',
    auth: 'required',
    org: true,
    params: c.databaseByDocumentParams,
    response: { 200: one(c.databaseSchema) },
    handler: async ({ ctx, org, params }) => ({
      data: await dbs.getDatabase(
        ctx,
        org,
        await loadDatabaseByDocument(ctx.db, org, params.documentId),
      ),
    }),
  }),

  defineRoute({
    method: 'PATCH',
    url: BASE,
    tags: TAG,
    summary: 'Rename the database or change its icon (updates the hosting document)',
    auth: 'required',
    org: true,
    params: c.databaseParams,
    body: c.updateDatabaseBody,
    response: { 200: one(c.databaseSchema) },
    handler: async ({ ctx, org, actor, params, body }) => ({
      data: await dbs.updateDatabase(
        ctx,
        org,
        actor,
        await loadDatabase(ctx.db, org, params.databaseId),
        body,
      ),
    }),
  }),

  // ------------------------------------------------------------------------ properties
  defineRoute({
    method: 'POST',
    url: `${BASE}/properties`,
    tags: TAG,
    summary: 'Add a property (column)',
    auth: 'required',
    org: true,
    params: c.databaseParams,
    body: c.createPropertyBody,
    response: { 201: one(c.databasePropertySchema) },
    handler: async ({ ctx, org, actor, params, body, reply }) => {
      const access = await loadDatabase(ctx.db, org, params.databaseId);
      const data = await dbs.createProperty(ctx, org, actor, access, body);
      reply.code(201);
      return { data };
    },
  }),

  defineRoute({
    method: 'PUT',
    url: `${BASE}/properties/order`,
    tags: TAG,
    summary: 'Reorder properties (the full list of property ids, in the new order)',
    auth: 'required',
    org: true,
    params: c.databaseParams,
    body: c.reorderBody,
    response: { 200: list(c.databasePropertySchema) },
    handler: async ({ ctx, org, actor, params, body }) => ({
      data: await dbs.reorderProperties(
        ctx,
        org,
        actor,
        await loadDatabase(ctx.db, org, params.databaseId),
        body.ids,
      ),
    }),
  }),

  defineRoute({
    method: 'PATCH',
    url: `${BASE}/properties/:propertyId`,
    tags: TAG,
    summary: 'Rename a property, change its options/format, or change its type',
    description:
      'Changing the type converts every existing value deterministically (text ↔ number/date/url parsing, select ↔ multi-select, names → options, …); values that cannot be converted are cleared. Removing select options clears / prunes the cells that referenced them. Views are sanitized accordingly.',
    auth: 'required',
    org: true,
    params: c.propertyParams,
    body: c.updatePropertyBody,
    response: { 200: one(c.databasePropertySchema) },
    handler: async ({ ctx, org, actor, params, body }) => ({
      data: await dbs.updateProperty(
        ctx,
        org,
        actor,
        await loadDatabase(ctx.db, org, params.databaseId),
        params.propertyId,
        body,
      ),
    }),
  }),

  defineRoute({
    method: 'DELETE',
    url: `${BASE}/properties/:propertyId`,
    tags: TAG,
    summary: 'Delete a property and its values (the title property cannot be deleted)',
    auth: 'required',
    org: true,
    params: c.propertyParams,
    response: { 204: z.null() },
    handler: async ({ ctx, org, actor, params, reply }) => {
      await dbs.deleteProperty(
        ctx,
        org,
        actor,
        await loadDatabase(ctx.db, org, params.databaseId),
        params.propertyId,
      );
      reply.code(204);
    },
  }),

  // ----------------------------------------------------------------------------- views
  defineRoute({
    method: 'GET',
    url: `${BASE}/views`,
    tags: TAG,
    summary: 'List views',
    auth: 'required',
    org: true,
    params: c.databaseParams,
    response: { 200: list(c.databaseViewSchema) },
    handler: async ({ ctx, org, params }) => ({
      data: await dbs.listViews(ctx, org, await loadDatabase(ctx.db, org, params.databaseId)),
    }),
  }),

  defineRoute({
    method: 'POST',
    url: `${BASE}/views`,
    tags: TAG,
    summary: 'Create a table or board view',
    auth: 'required',
    org: true,
    params: c.databaseParams,
    body: c.createViewBody,
    response: { 201: one(c.databaseViewSchema) },
    handler: async ({ ctx, org, actor, params, body, reply }) => {
      const access = await loadDatabase(ctx.db, org, params.databaseId);
      const data = await dbs.createView(ctx, org, actor, access, body);
      reply.code(201);
      return { data };
    },
  }),

  defineRoute({
    method: 'PUT',
    url: `${BASE}/views/order`,
    tags: TAG,
    summary: 'Reorder views (the full list of view ids, in the new order)',
    auth: 'required',
    org: true,
    params: c.databaseParams,
    body: c.reorderBody,
    response: { 200: list(c.databaseViewSchema) },
    handler: async ({ ctx, org, actor, params, body }) => ({
      data: await dbs.reorderViews(
        ctx,
        org,
        actor,
        await loadDatabase(ctx.db, org, params.databaseId),
        body.ids,
      ),
    }),
  }),

  defineRoute({
    method: 'PATCH',
    url: `${BASE}/views/:viewId`,
    tags: TAG,
    summary: 'Update a view (name, type, configuration)',
    auth: 'required',
    org: true,
    params: c.viewParams,
    body: c.updateViewBody,
    response: { 200: one(c.databaseViewSchema) },
    handler: async ({ ctx, org, actor, params, body }) => ({
      data: await dbs.updateView(
        ctx,
        org,
        actor,
        await loadDatabase(ctx.db, org, params.databaseId),
        params.viewId,
        body,
      ),
    }),
  }),

  defineRoute({
    method: 'DELETE',
    url: `${BASE}/views/:viewId`,
    tags: TAG,
    summary: 'Delete a view (a database keeps at least one)',
    auth: 'required',
    org: true,
    params: c.viewParams,
    response: { 204: z.null() },
    handler: async ({ ctx, org, actor, params, reply }) => {
      await dbs.deleteView(
        ctx,
        org,
        actor,
        await loadDatabase(ctx.db, org, params.databaseId),
        params.viewId,
      );
      reply.code(204);
    },
  }),

  // ------------------------------------------------------------------------------ rows
  defineRoute({
    method: 'GET',
    url: `${BASE}/rows`,
    tags: TAG,
    summary: 'Query rows (view and/or inline filters & sorts; keyset pagination)',
    description:
      "Inline `filters` / `sorts` are JSON arrays and replace the view's when present. Text comparisons are case-insensitive; empty values sort last; ties are broken by manual position, then id.",
    auth: 'required',
    org: true,
    params: c.databaseParams,
    query: c.queryRowsQuery,
    response: { 200: pageOf(c.databaseRowSchema) },
    handler: async ({ ctx, org, params, query }) =>
      queryRows(ctx, org, await loadDatabase(ctx.db, org, params.databaseId), query),
  }),

  defineRoute({
    method: 'GET',
    url: `${BASE}/board`,
    tags: TAG,
    summary: 'Board: rows grouped by a select / multi-select / checkbox / person property',
    auth: 'required',
    org: true,
    params: c.databaseParams,
    query: c.boardQuery,
    response: { 200: one(c.boardSchema) },
    handler: async ({ ctx, org, params, query }) => ({
      data: await board(ctx, org, await loadDatabase(ctx.db, org, params.databaseId), query),
    }),
  }),

  defineRoute({
    method: 'POST',
    url: `${BASE}/rows`,
    tags: TAG,
    summary: 'Create a row',
    auth: 'required',
    org: true,
    params: c.databaseParams,
    body: c.createRowBody,
    response: { 201: one(c.databaseRowSchema) },
    handler: async ({ ctx, org, actor, params, body, reply }) => {
      const access = await loadDatabase(ctx.db, org, params.databaseId);
      const data = await rows.createRow(ctx, org, actor, access, body);
      reply.code(201);
      return { data };
    },
  }),

  defineRoute({
    method: 'POST',
    url: `${BASE}/rows/bulk`,
    tags: TAG,
    summary: 'Create up to 100 rows (all-or-nothing)',
    auth: 'required',
    org: true,
    params: c.databaseParams,
    body: c.bulkCreateRowsBody,
    response: { 201: list(c.databaseRowSchema) },
    handler: async ({ ctx, org, actor, params, body, reply }) => {
      const access = await loadDatabase(ctx.db, org, params.databaseId);
      const data = await rows.bulkCreateRows(ctx, org, actor, access, body.rows);
      reply.code(201);
      return { data };
    },
  }),

  defineRoute({
    method: 'PATCH',
    url: `${BASE}/rows/bulk`,
    tags: TAG,
    summary: 'Update up to 100 rows (all-or-nothing; values are merged per cell)',
    auth: 'required',
    org: true,
    params: c.databaseParams,
    body: c.bulkUpdateRowsBody,
    response: { 200: list(c.databaseRowSchema) },
    handler: async ({ ctx, org, actor, params, body }) => ({
      data: await rows.bulkUpdateRows(
        ctx,
        org,
        actor,
        await loadDatabase(ctx.db, org, params.databaseId),
        body.rows,
      ),
    }),
  }),

  defineRoute({
    method: 'GET',
    url: `${BASE}/rows/:rowId`,
    tags: TAG,
    summary: 'Get a row',
    auth: 'required',
    org: true,
    params: c.rowParams,
    response: { 200: one(c.databaseRowSchema) },
    handler: async ({ ctx, org, params }) => ({
      data: await rows.getRow(
        ctx,
        org,
        await loadDatabase(ctx.db, org, params.databaseId),
        params.rowId,
      ),
    }),
  }),

  defineRoute({
    method: 'PATCH',
    url: `${BASE}/rows/:rowId`,
    tags: TAG,
    summary: 'Update a row (title and/or individual cells; null clears a cell)',
    auth: 'required',
    org: true,
    params: c.rowParams,
    body: c.updateRowBody,
    response: { 200: one(c.databaseRowSchema) },
    handler: async ({ ctx, org, actor, params, body }) => ({
      data: await rows.updateRow(
        ctx,
        org,
        actor,
        await loadDatabase(ctx.db, org, params.databaseId),
        params.rowId,
        body,
      ),
    }),
  }),

  defineRoute({
    method: 'DELETE',
    url: `${BASE}/rows/:rowId`,
    tags: TAG,
    summary: 'Delete a row permanently',
    auth: 'required',
    org: true,
    params: c.rowParams,
    response: { 204: z.null() },
    handler: async ({ ctx, org, actor, params, reply }) => {
      await rows.deleteRow(
        ctx,
        org,
        actor,
        await loadDatabase(ctx.db, org, params.databaseId),
        params.rowId,
      );
      reply.code(204);
    },
  }),

  defineRoute({
    method: 'POST',
    url: `${BASE}/rows/:rowId/archive`,
    tags: TAG,
    summary: 'Archive a row (hidden from queries unless archived=true)',
    auth: 'required',
    org: true,
    params: c.rowParams,
    response: { 200: one(c.databaseRowSchema) },
    handler: async ({ ctx, org, actor, params }) => ({
      data: await rows.setRowArchived(
        ctx,
        org,
        actor,
        await loadDatabase(ctx.db, org, params.databaseId),
        params.rowId,
        true,
      ),
    }),
  }),

  defineRoute({
    method: 'POST',
    url: `${BASE}/rows/:rowId/restore`,
    tags: TAG,
    summary: 'Restore an archived row',
    auth: 'required',
    org: true,
    params: c.rowParams,
    response: { 200: one(c.databaseRowSchema) },
    handler: async ({ ctx, org, actor, params }) => ({
      data: await rows.setRowArchived(
        ctx,
        org,
        actor,
        await loadDatabase(ctx.db, org, params.databaseId),
        params.rowId,
        false,
      ),
    }),
  }),

  defineRoute({
    method: 'POST',
    url: `${BASE}/rows/:rowId/move`,
    tags: TAG,
    summary: 'Move a row after another row (afterId null = to the top)',
    auth: 'required',
    org: true,
    params: c.rowParams,
    body: c.moveRowBody,
    response: { 200: one(c.databaseRowSchema) },
    handler: async ({ ctx, org, actor, params, body }) => ({
      data: await rows.moveRow(
        ctx,
        org,
        actor,
        await loadDatabase(ctx.db, org, params.databaseId),
        params.rowId,
        body.afterId,
      ),
    }),
  }),
];
