import { z } from 'zod';
import { dashboardsContract as c, orgParams } from '@nexus/shared/contracts';
import { defineRoute, type AnyRoute } from '../../http/route';
import * as analytics from './analytics';
import * as dashboards from './service';

const TAG = ['Dashboards'];
const ANALYTICS = ['Analytics'];

/** REST routes for the dashboards module (dashboards CRUD + analytics). */
export const dashboardsRoutes: AnyRoute[] = [
  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/dashboards',
    tags: TAG,
    summary: 'List my dashboards and dashboards shared with the organization',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: orgParams,
    query: c.listDashboardsQuery,
    response: { 200: c.dashboardPage },
    handler: async ({ ctx, org, query }) => dashboards.listDashboards(ctx, org, query),
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/orgs/:orgId/dashboards',
    tags: TAG,
    summary: 'Create a dashboard (guests cannot create dashboards)',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: orgParams,
    body: c.createDashboardBody,
    response: { 201: c.dashboardResponse },
    handler: async ({ ctx, org, actor, body, reply }) => {
      const data = await dashboards.createDashboard(ctx, org, actor, body);
      reply.code(201);
      return { data };
    },
  }),

  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/dashboards/:dashboardId',
    tags: TAG,
    summary: 'Get a dashboard (owner, or any non-guest member when shared)',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: c.dashboardParams,
    response: { 200: c.dashboardResponse },
    handler: async ({ ctx, org, params }) => ({
      data: await dashboards.getDashboard(ctx, org, params.dashboardId),
    }),
  }),

  defineRoute({
    method: 'PATCH',
    url: '/api/v1/orgs/:orgId/dashboards/:dashboardId',
    tags: TAG,
    summary: 'Update a dashboard (owner; admins may edit shared dashboards)',
    description:
      'Send `expectedUpdatedAt` (the updatedAt you loaded) to get 409 version_conflict instead of overwriting a concurrent edit. `widgets` replaces the whole list.',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: c.dashboardParams,
    body: c.updateDashboardBody,
    response: { 200: c.dashboardResponse },
    handler: async ({ ctx, org, actor, params, body }) => ({
      data: await dashboards.updateDashboard(ctx, org, actor, params.dashboardId, body),
    }),
  }),

  defineRoute({
    method: 'DELETE',
    url: '/api/v1/orgs/:orgId/dashboards/:dashboardId',
    tags: TAG,
    summary: 'Delete a dashboard (owner; admins may delete shared dashboards)',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: c.dashboardParams,
    response: { 204: z.null() },
    handler: async ({ ctx, org, actor, params, reply }) => {
      await dashboards.deleteDashboard(ctx, org, actor, params.dashboardId);
      reply.code(204);
    },
  }),

  // ------------------------------------------------------------------------------ analytics
  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/analytics/issues',
    tags: ANALYTICS,
    summary:
      'Issue counts grouped by state, state type, assignee, priority, team, label or project',
    description: 'Non-archived issues in teams the caller can read.',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: orgParams,
    query: c.issueAnalyticsQuery,
    response: { 200: c.issueAnalyticsResponse },
    handler: async ({ ctx, org, query }) => ({
      data: await analytics.issueCounts(ctx, org, query),
    }),
  }),

  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/analytics/throughput',
    tags: ANALYTICS,
    summary: 'Issues created vs completed per ISO week (UTC)',
    description:
      'Covers the current week and the `weeks - 1` weeks before it; weeks without activity are returned with zero counts. Archived issues are included (they were created / completed).',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: orgParams,
    query: c.throughputQuery,
    response: { 200: c.throughputResponse },
    handler: async ({ ctx, org, query }) => ({
      data: await analytics.throughput(ctx, org, query),
    }),
  }),

  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/analytics/overview',
    tags: ANALYTICS,
    summary:
      "Open, due this week, overdue (in the caller's timezone) and recently completed issues",
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: orgParams,
    query: c.overviewQuery,
    response: { 200: c.overviewResponse },
    handler: async ({ ctx, org, query }) => ({
      data: await analytics.overview(ctx, org, query),
    }),
  }),
];
