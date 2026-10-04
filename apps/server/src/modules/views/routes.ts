import { z } from 'zod';
import { orgParams, viewsContract as c } from '@nexus/shared/contracts';
import { defineRoute, type AnyRoute } from '../../http/route';
import * as views from './service';

const TAG = ['Saved views'];

/** REST routes for the views module (saved issue views). */
export const viewsRoutes: AnyRoute[] = [
  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/views',
    tags: TAG,
    summary: 'List my saved views and views shared with me (optionally for one team / project)',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: orgParams,
    query: c.listViewsQuery,
    response: { 200: c.savedViewPage },
    handler: async ({ ctx, org, query }) => views.listViews(ctx, org, query),
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/orgs/:orgId/views',
    tags: TAG,
    summary: 'Save an issue view (guests cannot save views)',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: orgParams,
    body: c.createViewBody,
    response: { 201: c.savedViewResponse },
    handler: async ({ ctx, org, actor, body, reply }) => {
      const data = await views.createView(ctx, org, actor, body);
      reply.code(201);
      return { data };
    },
  }),

  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/views/:viewId',
    tags: TAG,
    summary: 'Get a saved view',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: c.viewParams,
    response: { 200: c.savedViewResponse },
    handler: async ({ ctx, org, params }) => ({
      data: await views.getView(ctx, org, params.viewId),
    }),
  }),

  defineRoute({
    method: 'PATCH',
    url: '/api/v1/orgs/:orgId/views/:viewId',
    tags: TAG,
    summary: 'Update a saved view (owner; admins may edit shared views)',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: c.viewParams,
    body: c.updateViewBody,
    response: { 200: c.savedViewResponse },
    handler: async ({ ctx, org, actor, params, body }) => ({
      data: await views.updateView(ctx, org, actor, params.viewId, body),
    }),
  }),

  defineRoute({
    method: 'DELETE',
    url: '/api/v1/orgs/:orgId/views/:viewId',
    tags: TAG,
    summary: 'Delete a saved view (owner; admins may delete shared views)',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: c.viewParams,
    response: { 204: z.null() },
    handler: async ({ ctx, org, actor, params, reply }) => {
      await views.deleteView(ctx, org, actor, params.viewId);
      reply.code(204);
    },
  }),
];
