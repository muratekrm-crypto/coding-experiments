import { z } from 'zod';
import { orgParams, searchContract } from '@nexus/shared/contracts';
import { defineRoute, type AnyRoute } from '../../http/route';
import { RATE_LIMITS } from '../../lib/rate-limit';
import * as search from './service';

const TAG = ['Search'];

/** REST routes for the search module. */
export const searchRoutes: AnyRoute[] = [
  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/search',
    tags: TAG,
    summary: 'Search issues, projects, documents, teams, people, channels and messages',
    description:
      'Results are restricted to what the caller can read. Supports websearch syntax ("phrase", -exclude, or) with prefix matching on the last word; an exact issue identifier (ENG-42) ranks first. `snippet` and `meta.titleHtml` are HTML with <mark> highlights only (everything else escaped).',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: orgParams,
    query: searchContract.searchQuery,
    rateLimit: [{ rule: RATE_LIMITS.search, by: 'principal' }],
    response: { 200: searchContract.searchResponse },
    handler: async ({ ctx, org, query }) => ({ data: await search.globalSearch(ctx, org, query) }),
  }),

  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/search/recent',
    tags: TAG,
    summary: 'List my recent searches in this organization (newest first, at most 10)',
    auth: 'required',
    org: true,
    allowApiKey: false,
    params: orgParams,
    response: { 200: searchContract.recentSearchListResponse },
    handler: async ({ ctx, org }) => ({ data: await search.listRecentSearches(ctx, org) }),
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/orgs/:orgId/search/recent',
    tags: TAG,
    summary: 'Remember a search (deduplicated case-insensitively; keeps the 10 newest)',
    auth: 'required',
    org: true,
    allowApiKey: false,
    params: orgParams,
    body: searchContract.recentSearchBody,
    response: { 201: z.object({ data: searchContract.recentSearchSchema }) },
    handler: async ({ ctx, org, body, reply }) => {
      const data = await search.addRecentSearch(ctx, org, body.query);
      reply.code(201);
      return { data };
    },
  }),

  defineRoute({
    method: 'DELETE',
    url: '/api/v1/orgs/:orgId/search/recent',
    tags: TAG,
    summary: 'Clear my recent searches in this organization',
    auth: 'required',
    org: true,
    allowApiKey: false,
    params: orgParams,
    response: { 204: z.null() },
    handler: async ({ ctx, org, reply }) => {
      await search.clearRecentSearches(ctx, org);
      reply.code(204);
    },
  }),
];
