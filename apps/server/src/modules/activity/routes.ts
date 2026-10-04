import { activityContract, orgParams, pageOf } from '@nexus/shared/contracts';
import { defineRoute, type AnyRoute } from '../../http/route';
import { listEntityActivity, listRecentActivity } from './service';

const TAG = ['Activity'];
const { activitySchema, entityActivityQuery, recentActivityQuery } = activityContract;

/** REST routes for the activity module. */
export const activityRoutes: AnyRoute[] = [
  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/activity',
    tags: TAG,
    summary: 'History of an issue, project or document (newest first)',
    description:
      'The project feed also includes activity of its issues, milestones and documents that the caller can read.',
    auth: 'required',
    org: true,
    params: orgParams,
    query: entityActivityQuery,
    response: { 200: pageOf(activitySchema) },
    handler: async ({ ctx, org, query }) => listEntityActivity(ctx, org, query),
  }),
  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/activity/recent',
    tags: TAG,
    summary: 'Recent activity across the organization (only what you can read)',
    auth: 'required',
    org: true,
    params: orgParams,
    query: recentActivityQuery,
    response: { 200: pageOf(activitySchema) },
    handler: async ({ ctx, org, query }) => listRecentActivity(ctx, org, query),
  }),
];
