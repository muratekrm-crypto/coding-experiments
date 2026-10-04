import type { FastifyRequest } from 'fastify';
import { z } from 'zod';
import {
  dataOf,
  integrationsContract as c,
  orgParams,
  pageOf,
  paginationQuery,
} from '@nexus/shared/contracts';
import { defineRoute, type AnyRoute } from '../../http/route';
import { RATE_LIMITS } from '../../lib/rate-limit';
import { handleGithubWebhook, handleInboundEmail } from './inbound';
import * as integrations from './service';

const TAG = ['Integrations'];
const INBOUND = ['Integrations (inbound)'];

function header(req: FastifyRequest, name: string): string | undefined {
  const value = req.headers[name];
  return typeof value === 'string' ? value : undefined;
}

const byIntegration = (provider: string) => ({
  rule: RATE_LIMITS.integrationInbound,
  key: (args: { params: unknown }) =>
    `${provider}:${(args.params as { integrationId: string }).integrationId}`,
});

/** REST routes for the integrations module. Management requires the org admin role. */
export const integrationsRoutes: AnyRoute[] = [
  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/integrations',
    tags: TAG,
    summary: 'List integrations (admin)',
    auth: 'required',
    org: true,
    params: orgParams,
    query: c.listIntegrationsQuery,
    response: { 200: pageOf(c.integrationSchema) },
    handler: async ({ ctx, org, query }) => integrations.listIntegrations(ctx, org, query),
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/orgs/:orgId/integrations',
    tags: TAG,
    summary: 'Create a GitHub, Slack, email or webhook integration (admin)',
    description:
      'Credentials are write-only. A server-generated secret (GitHub/webhook signing secret when none is supplied, the email inbound token) is returned once as `secret`.',
    auth: 'required',
    org: true,
    params: orgParams,
    body: c.createIntegrationBody,
    response: { 201: dataOf(c.integrationWithSecretSchema) },
    handler: async ({ ctx, org, actor, body, meta, reply }) => {
      const data = await integrations.createIntegration(ctx, org, actor, body, meta);
      reply.code(201);
      return { data };
    },
  }),

  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/integrations/:integrationId',
    tags: TAG,
    summary: 'Get an integration (admin)',
    auth: 'required',
    org: true,
    params: c.integrationParams,
    response: { 200: dataOf(c.integrationSchema) },
    handler: async ({ ctx, org, params }) => ({
      data: await integrations.getIntegration(ctx, org, params.integrationId),
    }),
  }),

  defineRoute({
    method: 'PATCH',
    url: '/api/v1/orgs/:orgId/integrations/:integrationId',
    tags: TAG,
    summary: 'Update an integration (admin)',
    auth: 'required',
    org: true,
    params: c.integrationParams,
    body: c.updateIntegrationBody,
    response: { 200: dataOf(c.integrationSchema) },
    handler: async ({ ctx, org, actor, params, body, meta }) => ({
      data: await integrations.updateIntegration(ctx, org, actor, params.integrationId, body, meta),
    }),
  }),

  defineRoute({
    method: 'DELETE',
    url: '/api/v1/orgs/:orgId/integrations/:integrationId',
    tags: TAG,
    summary: 'Delete an integration (admin)',
    auth: 'required',
    org: true,
    params: c.integrationParams,
    response: { 204: z.null() },
    handler: async ({ ctx, org, actor, params, meta, reply }) => {
      await integrations.deleteIntegration(ctx, org, actor, params.integrationId, meta);
      reply.code(204);
    },
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/orgs/:orgId/integrations/:integrationId/rotate-secret',
    tags: TAG,
    summary: 'Generate a new signing secret / inbound token (admin)',
    description: 'Returned once. Not available for Slack (update `webhookUrl` instead).',
    auth: 'required',
    org: true,
    params: c.integrationParams,
    response: { 200: dataOf(c.integrationWithSecretSchema) },
    handler: async ({ ctx, org, actor, params, meta }) => ({
      data: await integrations.rotateIntegrationSecret(ctx, org, actor, params.integrationId, meta),
    }),
  }),

  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/integrations/:integrationId/events',
    tags: TAG,
    summary: 'Recent inbound / outbound events of an integration (admin)',
    auth: 'required',
    org: true,
    params: c.integrationParams,
    query: paginationQuery,
    response: { 200: pageOf(c.integrationEventSchema) },
    handler: async ({ ctx, org, params, query }) =>
      integrations.listIntegrationEvents(ctx, org, params.integrationId, query),
  }),

  // ---------------------------------------------------------------------------- inbound
  defineRoute({
    method: 'POST',
    url: '/api/v1/integrations/github/:integrationId/webhook',
    tags: INBOUND,
    summary: 'GitHub webhook receiver (pull_request, push)',
    description:
      'Configure in GitHub with content type `application/json` and the integration secret. Authenticated by `X-Hub-Signature-256`; deliveries are deduplicated by `X-GitHub-Delivery`.',
    auth: 'none',
    rawBody: true,
    params: c.inboundParams,
    body: c.githubWebhookBody,
    rateLimit: [byIntegration('github')],
    response: { 200: c.githubWebhookResponse },
    handler: async ({ ctx, req, params, body }) => ({
      data: await handleGithubWebhook(ctx, {
        integrationId: params.integrationId,
        rawBody: req.rawBody,
        body,
        signature: header(req, 'x-hub-signature-256'),
        event: header(req, 'x-github-event'),
        deliveryId: header(req, 'x-github-delivery'),
      }),
    }),
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/integrations/email/:integrationId/inbound',
    tags: INBOUND,
    summary: 'Inbound email → issue (email provider webhook)',
    description:
      'Authenticated with `Authorization: Bearer <integration token>`. The sender must be a member allowed to create issues in the configured team. `messageId` makes retries idempotent (200 with `duplicate: true`).',
    auth: 'none',
    params: c.inboundParams,
    body: c.inboundEmailBody,
    rateLimit: [byIntegration('email')],
    response: { 201: c.inboundEmailResponse, 200: c.inboundEmailResponse },
    handler: async ({ ctx, req, params, body, reply }) => {
      const data = await handleInboundEmail(ctx, {
        integrationId: params.integrationId,
        authorization: header(req, 'authorization'),
        email: body,
      });
      reply.code(data.duplicate ? 200 : 201);
      return { data };
    },
  }),
];
