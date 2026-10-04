import { z } from 'zod';
import {
  dataOf,
  documentsContract as c,
  orgParams,
  pageOf,
  uuidSchema,
} from '@nexus/shared/contracts';
import { defineRoute, type AnyRoute } from '../../http/route';
import { RATE_LIMITS } from '../../lib/rate-limit';
import * as content from './content';
import * as docs from './service';
import * as spaces from './spaces';

const SPACES = ['Spaces'];
const DOCS = ['Documents'];
const VERSIONS = ['Document versions'];
const PERSONAL = ['Documents (personal)'];

const contentLimit = [{ rule: RATE_LIMITS.documentContent, by: 'principal' as const }];
const docFavoriteParams = z.object({ orgId: uuidSchema, documentId: uuidSchema });

/** REST routes for the documents module. */
export const documentsRoutes: AnyRoute[] = [
  // ------------------------------------------------------------------------------ spaces
  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/spaces',
    tags: SPACES,
    summary: 'List spaces the caller can read',
    auth: 'required',
    org: true,
    params: orgParams,
    query: c.listSpacesQuery,
    response: { 200: z.object({ data: z.array(c.spaceSchema) }) },
    handler: async ({ ctx, org, query }) => ({ data: await spaces.listSpaces(ctx, org, query) }),
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/orgs/:orgId/spaces',
    tags: SPACES,
    summary: 'Create a space (members and above; the creator becomes its admin)',
    auth: 'required',
    org: true,
    params: orgParams,
    body: c.createSpaceBody,
    response: { 201: dataOf(c.spaceSchema) },
    handler: async ({ ctx, org, actor, body, reply }) => {
      const data = await spaces.createSpace(ctx, org, actor, body);
      reply.code(201);
      return { data };
    },
  }),

  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/spaces/:spaceId',
    tags: SPACES,
    summary: 'Get a space',
    auth: 'required',
    org: true,
    params: c.spaceParams,
    response: { 200: dataOf(c.spaceSchema) },
    handler: async ({ ctx, org, params }) => ({
      data: await spaces.getSpace(ctx, org, params.spaceId),
    }),
  }),

  defineRoute({
    method: 'PATCH',
    url: '/api/v1/orgs/:orgId/spaces/:spaceId',
    tags: SPACES,
    summary: 'Update a space (space admins, org admins)',
    auth: 'required',
    org: true,
    params: c.spaceParams,
    body: c.updateSpaceBody,
    response: { 200: dataOf(c.spaceSchema) },
    handler: async ({ ctx, org, actor, params, body, meta }) => ({
      data: await spaces.updateSpace(ctx, org, actor, params.spaceId, body, meta),
    }),
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/orgs/:orgId/spaces/:spaceId/archive',
    tags: SPACES,
    summary: 'Archive a space (its pages become read-only)',
    auth: 'required',
    org: true,
    params: c.spaceParams,
    response: { 200: dataOf(c.spaceSchema) },
    handler: async ({ ctx, org, actor, params, meta }) => ({
      data: await spaces.setSpaceArchived(ctx, org, actor, params.spaceId, true, meta),
    }),
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/orgs/:orgId/spaces/:spaceId/unarchive',
    tags: SPACES,
    summary: 'Unarchive a space',
    auth: 'required',
    org: true,
    params: c.spaceParams,
    response: { 200: dataOf(c.spaceSchema) },
    handler: async ({ ctx, org, actor, params, meta }) => ({
      data: await spaces.setSpaceArchived(ctx, org, actor, params.spaceId, false, meta),
    }),
  }),

  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/spaces/:spaceId/members',
    tags: SPACES,
    summary: 'List space members',
    auth: 'required',
    org: true,
    params: c.spaceParams,
    query: c.listSpaceMembersQuery,
    response: { 200: pageOf(c.spaceMemberSchema) },
    handler: async ({ ctx, org, params, query }) =>
      spaces.listSpaceMembers(ctx, org, params.spaceId, query),
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/orgs/:orgId/spaces/:spaceId/members',
    tags: SPACES,
    summary: 'Add a member to a space (space admins, org admins)',
    auth: 'required',
    org: true,
    params: c.spaceParams,
    body: c.addSpaceMemberBody,
    response: { 201: dataOf(c.spaceMemberSchema) },
    handler: async ({ ctx, org, actor, params, body, meta, reply }) => {
      const data = await spaces.addSpaceMember(ctx, org, actor, params.spaceId, body, meta);
      reply.code(201);
      return { data };
    },
  }),

  defineRoute({
    method: 'PATCH',
    url: '/api/v1/orgs/:orgId/spaces/:spaceId/members/:userId',
    tags: SPACES,
    summary: "Change a space member's role",
    auth: 'required',
    org: true,
    params: c.spaceMemberParams,
    body: c.updateSpaceMemberBody,
    response: { 200: dataOf(c.spaceMemberSchema) },
    handler: async ({ ctx, org, actor, params, body }) => ({
      data: await spaces.updateSpaceMember(
        ctx,
        org,
        actor,
        params.spaceId,
        params.userId,
        body.role,
      ),
    }),
  }),

  defineRoute({
    method: 'DELETE',
    url: '/api/v1/orgs/:orgId/spaces/:spaceId/members/:userId',
    tags: SPACES,
    summary: 'Remove a space member (or leave, when userId is yourself)',
    auth: 'required',
    org: true,
    params: c.spaceMemberParams,
    response: { 204: z.null() },
    handler: async ({ ctx, org, actor, params, meta, reply }) => {
      await spaces.removeSpaceMember(ctx, org, actor, params.spaceId, params.userId, meta);
      reply.code(204);
    },
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/orgs/:orgId/spaces/:spaceId/join',
    tags: SPACES,
    summary: 'Join a public space',
    auth: 'required',
    org: true,
    params: c.spaceParams,
    response: { 200: dataOf(c.spaceSchema) },
    handler: async ({ ctx, org, actor, params }) => ({
      data: await spaces.joinSpace(ctx, org, actor, params.spaceId),
    }),
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/orgs/:orgId/spaces/:spaceId/leave',
    tags: SPACES,
    summary: 'Leave a space',
    auth: 'required',
    org: true,
    params: c.spaceParams,
    response: { 204: z.null() },
    handler: async ({ ctx, org, actor, params, meta, reply }) => {
      await spaces.removeSpaceMember(ctx, org, actor, params.spaceId, org.subject.userId, meta);
      reply.code(204);
    },
  }),

  // --------------------------------------------------------------------------- page tree
  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/spaces/:spaceId/documents',
    tags: DOCS,
    summary: 'List the pages under a parent (root pages when parentId is omitted)',
    description: 'Ordered by position; `hasChildren` tells the sidebar whether to show a toggle.',
    auth: 'required',
    org: true,
    params: c.spaceParams,
    query: c.listDocumentsQuery,
    response: { 200: pageOf(c.documentSummarySchema) },
    handler: async ({ ctx, org, params, query }) =>
      docs.listChildren(ctx, org, params.spaceId, query),
  }),

  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/spaces/:spaceId/trash',
    tags: DOCS,
    summary: 'Archived pages of a space (roots of archived subtrees, newest first)',
    auth: 'required',
    org: true,
    params: c.spaceParams,
    query: c.listTrashQuery,
    response: { 200: pageOf(c.documentSummarySchema) },
    handler: async ({ ctx, org, params, query }) => docs.listTrash(ctx, org, params.spaceId, query),
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/orgs/:orgId/spaces/:spaceId/documents',
    tags: DOCS,
    summary: 'Create a page',
    auth: 'required',
    org: true,
    params: c.spaceParams,
    body: c.createDocumentBody,
    response: { 201: dataOf(c.documentDetailSchema) },
    handler: async ({ ctx, org, actor, params, body, reply }) => {
      const data = await docs.createDocument(ctx, org, actor, params.spaceId, body);
      reply.code(201);
      return { data };
    },
  }),

  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/documents/:documentId',
    tags: DOCS,
    summary: 'Get a page: metadata, content and breadcrumbs',
    auth: 'required',
    org: true,
    params: c.documentParams,
    response: { 200: dataOf(c.documentDetailSchema) },
    handler: async ({ ctx, org, params }) => ({
      data: await docs.getDocument(ctx, org, params.documentId),
    }),
  }),

  defineRoute({
    method: 'PATCH',
    url: '/api/v1/orgs/:orgId/documents/:documentId',
    tags: DOCS,
    summary: 'Update page metadata (title, icon, cover, linked project)',
    auth: 'required',
    org: true,
    params: c.documentParams,
    body: c.updateDocumentBody,
    response: { 200: dataOf(c.documentSummarySchema) },
    handler: async ({ ctx, org, actor, params, body }) => ({
      data: await docs.updateDocument(ctx, org, actor, params.documentId, body),
    }),
  }),

  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/projects/:projectId/documents',
    tags: DOCS,
    summary: 'Pages linked to a project (in spaces you can read), most recently updated first',
    auth: 'required',
    org: true,
    params: c.projectDocumentsParams,
    query: c.listProjectDocumentsQuery,
    response: { 200: pageOf(c.documentSummarySchema) },
    handler: async ({ ctx, org, params, query }) =>
      docs.listProjectDocuments(ctx, org, params.projectId, query),
  }),

  defineRoute({
    method: 'DELETE',
    url: '/api/v1/orgs/:orgId/documents/:documentId',
    tags: DOCS,
    summary: 'Delete a page and its descendants permanently',
    auth: 'required',
    org: true,
    params: c.documentParams,
    response: { 204: z.null() },
    handler: async ({ ctx, org, actor, params, meta, reply }) => {
      await docs.deleteDocument(ctx, org, actor, params.documentId, meta);
      reply.code(204);
    },
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/orgs/:orgId/documents/:documentId/move',
    tags: DOCS,
    summary: 'Move a page (new parent, position and/or space)',
    auth: 'required',
    org: true,
    params: c.documentParams,
    body: c.moveDocumentBody,
    response: { 200: dataOf(c.documentSummarySchema) },
    handler: async ({ ctx, org, actor, params, body }) => ({
      data: await docs.moveDocument(ctx, org, actor, params.documentId, body),
    }),
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/orgs/:orgId/documents/:documentId/duplicate',
    tags: DOCS,
    summary: 'Duplicate a page (optionally with up to 200 pages of descendants)',
    auth: 'required',
    org: true,
    params: c.documentParams,
    body: c.duplicateDocumentBody,
    rateLimit: contentLimit,
    response: { 201: dataOf(c.documentSummarySchema) },
    handler: async ({ ctx, org, actor, params, body, reply }) => {
      const data = await docs.duplicateDocument(ctx, org, actor, params.documentId, body);
      reply.code(201);
      return { data };
    },
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/orgs/:orgId/documents/:documentId/archive',
    tags: DOCS,
    summary: 'Archive a page with its subtree',
    auth: 'required',
    org: true,
    params: c.documentParams,
    response: { 200: dataOf(c.documentSummarySchema) },
    handler: async ({ ctx, org, actor, params }) => ({
      data: await docs.archiveDocument(ctx, org, actor, params.documentId),
    }),
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/orgs/:orgId/documents/:documentId/restore',
    tags: DOCS,
    summary: 'Restore an archived page (and the pages archived with it)',
    auth: 'required',
    org: true,
    params: c.documentParams,
    response: { 200: dataOf(c.documentSummarySchema) },
    handler: async ({ ctx, org, actor, params }) => ({
      data: await docs.restoreDocument(ctx, org, actor, params.documentId),
    }),
  }),

  // ----------------------------------------------------------------------------- content
  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/documents/:documentId/content',
    tags: DOCS,
    summary: 'Get page content (rich text JSON) and its revision',
    auth: 'required',
    org: true,
    params: c.documentParams,
    response: { 200: dataOf(c.documentContentSchema) },
    handler: async ({ ctx, org, params }) => ({
      data: await content.getContent(ctx, org, params.documentId),
    }),
  }),

  defineRoute({
    method: 'PUT',
    url: '/api/v1/orgs/:orgId/documents/:documentId/content',
    tags: DOCS,
    summary: 'Replace page content (applied through Yjs; live editors converge)',
    description: 'Pass `baseRevision` for optimistic concurrency (409 when stale).',
    auth: 'required',
    org: true,
    params: c.documentParams,
    body: c.replaceContentBody,
    rateLimit: contentLimit,
    response: { 200: dataOf(c.documentContentSchema) },
    handler: async ({ ctx, org, actor, params, body }) => ({
      data: await content.replaceContent(ctx, org, actor, params.documentId, body),
    }),
  }),

  // ---------------------------------------------------------------------------- versions
  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/documents/:documentId/versions',
    tags: VERSIONS,
    summary: 'List versions (newest first)',
    auth: 'required',
    org: true,
    params: c.documentParams,
    query: c.listVersionsQuery,
    response: { 200: pageOf(c.documentVersionSchema) },
    handler: async ({ ctx, org, params, query }) =>
      content.listVersions(ctx, org, params.documentId, query),
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/orgs/:orgId/documents/:documentId/versions',
    tags: VERSIONS,
    summary: 'Save a named snapshot of the current content',
    auth: 'required',
    org: true,
    params: c.documentParams,
    rateLimit: contentLimit,
    response: { 201: dataOf(c.documentVersionSchema) },
    handler: async ({ ctx, org, actor, params, reply }) => {
      const data = await content.createVersion(ctx, org, actor, params.documentId);
      reply.code(201);
      return { data };
    },
  }),

  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/documents/:documentId/versions/:versionId',
    tags: VERSIONS,
    summary: 'Get a version with its content',
    auth: 'required',
    org: true,
    params: c.versionParams,
    response: { 200: dataOf(c.documentVersionDetailSchema) },
    handler: async ({ ctx, org, params }) => ({
      data: await content.getVersion(ctx, org, params.documentId, params.versionId),
    }),
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/orgs/:orgId/documents/:documentId/versions/:versionId/restore',
    tags: VERSIONS,
    summary: 'Restore a version (recorded as a new "restore" version)',
    auth: 'required',
    org: true,
    params: c.versionParams,
    rateLimit: contentLimit,
    response: { 200: dataOf(c.documentContentSchema) },
    handler: async ({ ctx, org, actor, params }) => ({
      data: await content.restoreVersion(ctx, org, actor, params.documentId, params.versionId),
    }),
  }),

  // -------------------------------------------------------------- favorites & recents
  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/document-favorites',
    tags: PERSONAL,
    summary: "The caller's favorite pages, in their order",
    auth: 'required',
    org: true,
    params: orgParams,
    response: { 200: z.object({ data: z.array(c.favoriteSchema) }) },
    handler: async ({ ctx, org }) => ({ data: await docs.listFavorites(ctx, org) }),
  }),

  defineRoute({
    method: 'PUT',
    url: '/api/v1/orgs/:orgId/document-favorites/:documentId',
    tags: PERSONAL,
    summary: 'Add a page to favorites (idempotent; appended at the end)',
    auth: 'required',
    org: true,
    params: docFavoriteParams,
    response: { 200: dataOf(c.favoriteSchema) },
    handler: async ({ ctx, org, params }) => ({
      data: await docs.addFavorite(ctx, org, params.documentId),
    }),
  }),

  defineRoute({
    method: 'DELETE',
    url: '/api/v1/orgs/:orgId/document-favorites/:documentId',
    tags: PERSONAL,
    summary: 'Remove a page from favorites (idempotent)',
    auth: 'required',
    org: true,
    params: docFavoriteParams,
    response: { 204: z.null() },
    handler: async ({ ctx, org, params, reply }) => {
      await docs.removeFavorite(ctx, org, params.documentId);
      reply.code(204);
    },
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/orgs/:orgId/document-favorites/:documentId/move',
    tags: PERSONAL,
    summary: 'Reorder a favorite (place it after another favorite, or first)',
    auth: 'required',
    org: true,
    params: docFavoriteParams,
    body: c.moveFavoriteBody,
    response: { 200: z.object({ data: z.array(c.favoriteSchema) }) },
    handler: async ({ ctx, org, params, body }) => ({
      data: await docs.moveFavorite(ctx, org, params.documentId, body.afterId),
    }),
  }),

  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/recent-documents',
    tags: PERSONAL,
    summary: 'Pages the caller opened recently (still readable, not archived)',
    auth: 'required',
    org: true,
    params: orgParams,
    query: c.recentDocumentsQuery,
    response: { 200: z.object({ data: z.array(c.recentDocumentSchema) }) },
    handler: async ({ ctx, org, query }) => ({
      data: await docs.listRecent(ctx, org, query.limit),
    }),
  }),
];
