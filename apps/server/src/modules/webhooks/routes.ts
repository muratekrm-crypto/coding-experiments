import { z } from 'zod';
import { dataOf, orgParams, pageOf, webhooksContract as c } from '@nexus/shared/contracts';
import { defineRoute, type AnyRoute } from '../../http/route';
import { RATE_LIMITS } from '../../lib/rate-limit';
import * as webhooks from './service';

const TAG = ['Webhooks'];

/** REST routes for the webhooks module. All endpoints require the org admin role (API keys: 'admin' scope). */
export const webhooksRoutes: AnyRoute[] = [
  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/webhooks',
    tags: TAG,
    summary: 'List webhook endpoints (admin)',
    auth: 'required',
    org: true,
    params: orgParams,
    query: c.listWebhooksQuery,
    response: { 200: pageOf(c.webhookEndpointSchema) },
    handler: async ({ ctx, org, query }) => webhooks.listEndpoints(ctx, org, query),
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/orgs/:orgId/webhooks',
    tags: TAG,
    summary: 'Create a webhook endpoint (admin)',
    description:
      'The signing secret (`whsec_…`) is returned only in this response. URLs are validated against SSRF rules (https only, no private or internal hosts).',
    auth: 'required',
    org: true,
    params: orgParams,
    body: c.createWebhookBody,
    response: { 201: dataOf(c.webhookEndpointWithSecretSchema) },
    handler: async ({ ctx, org, actor, body, meta, reply }) => {
      const data = await webhooks.createEndpoint(ctx, org, actor, body, meta);
      reply.code(201);
      return { data };
    },
  }),

  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/webhooks/:webhookId',
    tags: TAG,
    summary: 'Get a webhook endpoint (admin)',
    auth: 'required',
    org: true,
    params: c.webhookParams,
    response: { 200: dataOf(c.webhookEndpointSchema) },
    handler: async ({ ctx, org, params }) => ({
      data: await webhooks.getEndpoint(ctx, org, params.webhookId),
    }),
  }),

  defineRoute({
    method: 'PATCH',
    url: '/api/v1/orgs/:orgId/webhooks/:webhookId',
    tags: TAG,
    summary: 'Update a webhook endpoint (admin)',
    description: 'Re-enabling a disabled endpoint resets its consecutive failure counter.',
    auth: 'required',
    org: true,
    params: c.webhookParams,
    body: c.updateWebhookBody,
    response: { 200: dataOf(c.webhookEndpointSchema) },
    handler: async ({ ctx, org, actor, params, body, meta }) => ({
      data: await webhooks.updateEndpoint(ctx, org, actor, params.webhookId, body, meta),
    }),
  }),

  defineRoute({
    method: 'DELETE',
    url: '/api/v1/orgs/:orgId/webhooks/:webhookId',
    tags: TAG,
    summary: 'Delete a webhook endpoint and its delivery history (admin)',
    auth: 'required',
    org: true,
    params: c.webhookParams,
    response: { 204: z.null() },
    handler: async ({ ctx, org, actor, params, meta, reply }) => {
      await webhooks.deleteEndpoint(ctx, org, actor, params.webhookId, meta);
      reply.code(204);
    },
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/orgs/:orgId/webhooks/:webhookId/rotate-secret',
    tags: TAG,
    summary: 'Rotate the signing secret (admin)',
    description:
      'The new secret is returned only in this response and is used for every delivery from now on.',
    auth: 'required',
    org: true,
    params: c.webhookParams,
    response: { 200: dataOf(c.webhookEndpointWithSecretSchema) },
    handler: async ({ ctx, org, actor, params, meta }) => ({
      data: await webhooks.rotateEndpointSecret(ctx, org, actor, params.webhookId, meta),
    }),
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/orgs/:orgId/webhooks/:webhookId/test',
    tags: TAG,
    summary: "Send a test 'ping' event and return the delivery result (admin)",
    auth: 'required',
    org: true,
    params: c.webhookParams,
    rateLimit: [{ rule: RATE_LIMITS.webhookTest, by: 'org' }],
    response: { 200: dataOf(c.webhookDeliveryDetailSchema) },
    handler: async ({ ctx, org, actor, params }) => ({
      data: await webhooks.sendTestPing(ctx, org, actor, params.webhookId),
    }),
  }),

  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/webhooks/:webhookId/deliveries',
    tags: TAG,
    summary: 'List deliveries of an endpoint, newest first (admin)',
    auth: 'required',
    org: true,
    params: c.webhookParams,
    query: c.listWebhookDeliveriesQuery,
    response: { 200: pageOf(c.webhookDeliverySchema) },
    handler: async ({ ctx, org, params, query }) =>
      webhooks.listDeliveries(ctx, org, params.webhookId, query),
  }),

  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/webhooks/:webhookId/deliveries/:deliveryId',
    tags: TAG,
    summary: 'Get a delivery with its payload and attempts (admin)',
    auth: 'required',
    org: true,
    params: c.webhookDeliveryParams,
    response: { 200: dataOf(c.webhookDeliveryDetailSchema) },
    handler: async ({ ctx, org, params }) => ({
      data: await webhooks.getDeliveryDetail(ctx, org, params.webhookId, params.deliveryId),
    }),
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/orgs/:orgId/webhooks/:webhookId/deliveries/:deliveryId/retry',
    tags: TAG,
    summary: 'Redeliver now, including dead-lettered deliveries (admin)',
    auth: 'required',
    org: true,
    params: c.webhookDeliveryParams,
    rateLimit: [{ rule: RATE_LIMITS.webhookTest, by: 'org' }],
    response: { 200: dataOf(c.webhookDeliveryDetailSchema) },
    handler: async ({ ctx, org, params }) => ({
      data: await webhooks.retryDelivery(ctx, org, params.webhookId, params.deliveryId),
    }),
  }),
];
