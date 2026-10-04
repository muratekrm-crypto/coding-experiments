import { z } from 'zod';
import { commentsContract, pageOf } from '@nexus/shared/contracts';
import { defineRoute, type AnyRoute } from '../../http/route';
import { loadDocumentTarget, loadIssueTarget, loadProjectUpdateTarget } from './access';
import * as comments from './service';

const TAG = ['Comments'];
const {
  addReactionBody,
  commentParams,
  commentReactionsSchema,
  commentSchema,
  commentThreadSchema,
  createCommentBody,
  documentCommentsParams,
  issueCommentsParams,
  listCommentsQuery,
  projectUpdateCommentsParams,
  removeReactionQuery,
  updateCommentBody,
} = commentsContract;

const LIST_DESCRIPTION =
  'Thread roots oldest first (cursor pagination), each with its replies and reaction summaries. ' +
  'Deleted roots that still have replies are returned as tombstones (body null).';
const CREATE_DESCRIPTION =
  'Set parentId to reply to a top-level comment of the same target (threads are one level ' +
  'deep). Mentions of members who cannot read the target are ignored. attachmentIds links ' +
  'your pending uploads. clientId is echoed back (response and realtime) for optimistic UI.';

/** REST routes for the comments module. */
export const commentsRoutes: AnyRoute[] = [
  // ------------------------------------------------------------------------------ issues
  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/issues/:issueId/comments',
    tags: TAG,
    summary: 'List comments on an issue',
    description: LIST_DESCRIPTION,
    auth: 'required',
    org: true,
    params: issueCommentsParams,
    query: listCommentsQuery,
    response: { 200: pageOf(commentThreadSchema) },
    handler: async ({ ctx, org, params, query }) =>
      comments.listComments(ctx, org, await loadIssueTarget(ctx.db, org, params.issueId), query),
  }),
  defineRoute({
    method: 'POST',
    url: '/api/v1/orgs/:orgId/issues/:issueId/comments',
    tags: TAG,
    summary: 'Comment on an issue',
    description: CREATE_DESCRIPTION,
    auth: 'required',
    org: true,
    params: issueCommentsParams,
    body: createCommentBody,
    response: { 201: z.object({ data: commentSchema }) },
    handler: async ({ ctx, org, actor, params, body, reply }) => {
      const data = await comments.createComment(
        ctx,
        org,
        actor,
        (db) => loadIssueTarget(db, org, params.issueId),
        body,
      );
      reply.code(201);
      return { data };
    },
  }),

  // --------------------------------------------------------------------------- documents
  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/documents/:documentId/comments',
    tags: TAG,
    summary: 'List comments on a document',
    description: LIST_DESCRIPTION,
    auth: 'required',
    org: true,
    params: documentCommentsParams,
    query: listCommentsQuery,
    response: { 200: pageOf(commentThreadSchema) },
    handler: async ({ ctx, org, params, query }) =>
      comments.listComments(
        ctx,
        org,
        await loadDocumentTarget(ctx.db, org, params.documentId),
        query,
      ),
  }),
  defineRoute({
    method: 'POST',
    url: '/api/v1/orgs/:orgId/documents/:documentId/comments',
    tags: TAG,
    summary: 'Comment on a document',
    description: CREATE_DESCRIPTION,
    auth: 'required',
    org: true,
    params: documentCommentsParams,
    body: createCommentBody,
    response: { 201: z.object({ data: commentSchema }) },
    handler: async ({ ctx, org, actor, params, body, reply }) => {
      const data = await comments.createComment(
        ctx,
        org,
        actor,
        (db) => loadDocumentTarget(db, org, params.documentId),
        body,
      );
      reply.code(201);
      return { data };
    },
  }),

  // --------------------------------------------------------------------- project updates
  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/project-updates/:updateId/comments',
    tags: TAG,
    summary: 'List comments on a project update',
    description: LIST_DESCRIPTION,
    auth: 'required',
    org: true,
    params: projectUpdateCommentsParams,
    query: listCommentsQuery,
    response: { 200: pageOf(commentThreadSchema) },
    handler: async ({ ctx, org, params, query }) =>
      comments.listComments(
        ctx,
        org,
        await loadProjectUpdateTarget(ctx.db, org, params.updateId),
        query,
      ),
  }),
  defineRoute({
    method: 'POST',
    url: '/api/v1/orgs/:orgId/project-updates/:updateId/comments',
    tags: TAG,
    summary: 'Comment on a project update',
    description: CREATE_DESCRIPTION,
    auth: 'required',
    org: true,
    params: projectUpdateCommentsParams,
    body: createCommentBody,
    response: { 201: z.object({ data: commentSchema }) },
    handler: async ({ ctx, org, actor, params, body, reply }) => {
      const data = await comments.createComment(
        ctx,
        org,
        actor,
        (db) => loadProjectUpdateTarget(db, org, params.updateId),
        body,
      );
      reply.code(201);
      return { data };
    },
  }),

  // ---------------------------------------------------------------------- single comment
  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/comments/:commentId',
    tags: TAG,
    summary: 'Get a comment (a thread root includes its replies)',
    auth: 'required',
    org: true,
    params: commentParams,
    response: { 200: z.object({ data: commentThreadSchema }) },
    handler: async ({ ctx, org, params }) => ({
      data: await comments.getComment(ctx, org, params.commentId),
    }),
  }),
  defineRoute({
    method: 'PATCH',
    url: '/api/v1/orgs/:orgId/comments/:commentId',
    tags: TAG,
    summary: 'Edit your comment',
    auth: 'required',
    org: true,
    params: commentParams,
    body: updateCommentBody,
    response: { 200: z.object({ data: commentSchema }) },
    handler: async ({ ctx, org, actor, params, body }) => ({
      data: await comments.updateComment(ctx, org, actor, params.commentId, body),
    }),
  }),
  defineRoute({
    method: 'DELETE',
    url: '/api/v1/orgs/:orgId/comments/:commentId',
    tags: TAG,
    summary: 'Delete a comment (author or org admin)',
    description: 'Soft delete: the body is cleared and replies stay in the thread.',
    auth: 'required',
    org: true,
    params: commentParams,
    response: { 204: z.null() },
    handler: async ({ ctx, org, actor, params, meta, reply }) => {
      await comments.deleteComment(ctx, org, actor, params.commentId, meta);
      reply.code(204);
    },
  }),

  // --------------------------------------------------------------------------- reactions
  defineRoute({
    method: 'POST',
    url: '/api/v1/orgs/:orgId/comments/:commentId/reactions',
    tags: TAG,
    summary: 'Add a reaction (idempotent)',
    auth: 'required',
    org: true,
    params: commentParams,
    body: addReactionBody,
    response: { 200: z.object({ data: commentReactionsSchema }) },
    handler: async ({ ctx, org, params, body }) => ({
      data: await comments.addReaction(ctx, org, params.commentId, body.emoji),
    }),
  }),
  defineRoute({
    method: 'DELETE',
    url: '/api/v1/orgs/:orgId/comments/:commentId/reactions',
    tags: TAG,
    summary: 'Remove your reaction (idempotent; ?emoji=)',
    auth: 'required',
    org: true,
    params: commentParams,
    query: removeReactionQuery,
    response: { 200: z.object({ data: commentReactionsSchema }) },
    handler: async ({ ctx, org, params, query }) => ({
      data: await comments.removeReaction(ctx, org, params.commentId, query.emoji),
    }),
  }),
];
