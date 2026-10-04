import { z } from 'zod';
import { apiKeysContract as c, dataOf, orgParams, pageOf } from '@nexus/shared/contracts';
import { defineRoute, type AnyRoute } from '../../http/route';
import * as apiKeys from './service';

const TAG = ['API keys'];

/** REST routes for the api-keys module. */
export const apiKeysRoutes: AnyRoute[] = [
  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/api-keys',
    tags: TAG,
    summary: 'List API keys (your own; admins see every key of the organization)',
    description: 'Secrets are never returned; keys are identified by their public prefix.',
    auth: 'required',
    org: true,
    params: orgParams,
    query: c.listApiKeysQuery,
    response: { 200: pageOf(c.apiKeySchema) },
    handler: async ({ ctx, org, query }) => apiKeys.listApiKeys(ctx, org, query),
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/orgs/:orgId/api-keys',
    tags: TAG,
    summary: 'Create an API key (owner, admin or member)',
    description:
      'Returns the full key (`nxk_<prefix>_<secret>`) exactly once. The key acts as its creator, limited to its scopes. Keys are created from a signed-in session only: an API key cannot mint keys (a leaked key could otherwise leave credentials behind that outlive its revocation).',
    auth: 'required',
    org: true,
    allowApiKey: false,
    params: orgParams,
    body: c.createApiKeyBody,
    response: { 201: dataOf(c.createdApiKeySchema) },
    handler: async ({ ctx, org, actor, body, meta, reply }) => {
      const data = await apiKeys.createApiKey(ctx, org, actor, body, meta);
      reply.code(201);
      return { data };
    },
  }),

  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/api-keys/:keyId',
    tags: TAG,
    summary: 'Get an API key (its owner or an admin)',
    auth: 'required',
    org: true,
    params: c.apiKeyParams,
    response: { 200: dataOf(c.apiKeySchema) },
    handler: async ({ ctx, org, params }) => ({
      data: await apiKeys.getApiKey(ctx, org, params.keyId),
    }),
  }),

  defineRoute({
    method: 'PATCH',
    url: '/api/v1/orgs/:orgId/api-keys/:keyId',
    tags: TAG,
    summary: 'Rename an API key (its owner)',
    auth: 'required',
    org: true,
    params: c.apiKeyParams,
    body: c.updateApiKeyBody,
    response: { 200: dataOf(c.apiKeySchema) },
    handler: async ({ ctx, org, params, body }) => ({
      data: await apiKeys.renameApiKey(ctx, org, params.keyId, body.name),
    }),
  }),

  defineRoute({
    method: 'DELETE',
    url: '/api/v1/orgs/:orgId/api-keys/:keyId',
    tags: TAG,
    summary: 'Revoke an API key (its owner or an admin)',
    description: 'Takes effect immediately. Revoked keys stay listed with `revokedAt` set.',
    auth: 'required',
    org: true,
    params: c.apiKeyParams,
    response: { 204: z.null() },
    handler: async ({ ctx, org, actor, params, meta, reply }) => {
      await apiKeys.revokeApiKey(ctx, org, actor, params.keyId, meta);
      reply.code(204);
    },
  }),
];
