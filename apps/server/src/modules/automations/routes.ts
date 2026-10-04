import { z } from 'zod';
import { automationsContract as c, dataOf, orgParams, pageOf } from '@nexus/shared/contracts';
import { defineRoute, type AnyRoute } from '../../http/route';
import { RATE_LIMITS } from '../../lib/rate-limit';
import * as automations from './service';

const TAG = ['Automations'];
const BASE = '/api/v1/orgs/:orgId/automations';
const ONE = `${BASE}/:automationId`;

/**
 * REST routes for the automations module. Reading: owners, admins and members (team-scoped
 * rules follow the team's visibility). Managing: owners/admins; team leads for their team's
 * rules. API keys: `read` scope to read, `admin` scope to manage.
 */
export const automationsRoutes: AnyRoute[] = [
  defineRoute({
    method: 'GET',
    url: BASE,
    tags: TAG,
    summary: 'List automations, newest first',
    auth: 'required',
    org: true,
    params: orgParams,
    query: c.listAutomationsQuery,
    response: { 200: pageOf(c.automationSchema) },
    handler: async ({ ctx, org, query }) => automations.listAutomations(ctx, org, query),
  }),

  defineRoute({
    method: 'POST',
    url: BASE,
    tags: TAG,
    summary: 'Create an automation',
    description:
      'Rule ids (states, labels, projects, users, teams) are checked against the organization and the team scope; problems are reported as 400 with field paths (e.g. `body.rule.actions.0.stateId`).',
    auth: 'required',
    org: true,
    params: orgParams,
    body: c.createAutomationBody,
    response: { 201: dataOf(c.automationSchema) },
    handler: async ({ ctx, org, actor, body, meta, reply }) => {
      const data = await automations.createAutomation(ctx, org, actor, body, meta);
      reply.code(201);
      return { data };
    },
  }),

  defineRoute({
    method: 'GET',
    url: ONE,
    tags: TAG,
    summary: 'Get an automation',
    auth: 'required',
    org: true,
    params: c.automationParams,
    response: { 200: dataOf(c.automationSchema) },
    handler: async ({ ctx, org, params }) => ({
      data: await automations.getAutomation(ctx, org, params.automationId),
    }),
  }),

  defineRoute({
    method: 'PATCH',
    url: ONE,
    tags: TAG,
    summary: 'Update an automation (name, description, rule, enabled)',
    description:
      'Send `version` for optimistic concurrency (409 `version_conflict` with the current automation). Enabling resets the consecutive failure count.',
    auth: 'required',
    org: true,
    params: c.automationParams,
    body: c.updateAutomationBody,
    response: { 200: dataOf(c.automationSchema) },
    handler: async ({ ctx, org, actor, params, body, meta }) => ({
      data: await automations.updateAutomation(ctx, org, actor, params.automationId, body, meta),
    }),
  }),

  defineRoute({
    method: 'DELETE',
    url: ONE,
    tags: TAG,
    summary: 'Delete an automation and its run history',
    auth: 'required',
    org: true,
    params: c.automationParams,
    response: { 204: z.null() },
    handler: async ({ ctx, org, actor, params, meta, reply }) => {
      await automations.deleteAutomation(ctx, org, actor, params.automationId, meta);
      reply.code(204);
    },
  }),

  defineRoute({
    method: 'POST',
    url: `${ONE}/enable`,
    tags: TAG,
    summary: 'Enable an automation (resets its consecutive failure count)',
    auth: 'required',
    org: true,
    params: c.automationParams,
    response: { 200: dataOf(c.automationSchema) },
    handler: async ({ ctx, org, actor, params, meta }) => ({
      data: await automations.updateAutomation(
        ctx,
        org,
        actor,
        params.automationId,
        { enabled: true },
        meta,
      ),
    }),
  }),

  defineRoute({
    method: 'POST',
    url: `${ONE}/disable`,
    tags: TAG,
    summary: 'Disable an automation',
    auth: 'required',
    org: true,
    params: c.automationParams,
    response: { 200: dataOf(c.automationSchema) },
    handler: async ({ ctx, org, actor, params, meta }) => ({
      data: await automations.updateAutomation(
        ctx,
        org,
        actor,
        params.automationId,
        { enabled: false },
        meta,
      ),
    }),
  }),

  defineRoute({
    method: 'GET',
    url: `${ONE}/runs`,
    tags: TAG,
    summary: 'List runs of an automation, newest first',
    auth: 'required',
    org: true,
    params: c.automationParams,
    query: c.listAutomationRunsQuery,
    response: { 200: pageOf(c.automationRunSchema) },
    handler: async ({ ctx, org, params, query }) =>
      automations.listRuns(ctx, org, params.automationId, query),
  }),

  defineRoute({
    method: 'POST',
    url: `${ONE}/test`,
    tags: TAG,
    summary: 'Dry-run an automation against an issue (no side effects)',
    description:
      'Evaluates the rule against the issue as if the trigger event had just happened (`previous` supplies the before-values of an `issue.updated` simulation) and simulates every action in a rolled-back transaction.',
    auth: 'required',
    org: true,
    params: c.automationParams,
    body: c.testAutomationBody,
    rateLimit: [{ rule: RATE_LIMITS.automationTest, by: 'org' }],
    response: { 200: dataOf(c.automationTestResultSchema) },
    handler: async ({ ctx, org, params, body }) => ({
      data: await automations.testAutomation(ctx, org, params.automationId, body),
    }),
  }),
];
