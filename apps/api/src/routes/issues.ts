import { services, type CoreDeps } from '@nexus/core';
import {
  activityQuerySchema,
  activitySchema,
  bulkUpdateIssuesSchema,
  bulkUpdateResultSchema,
  commentSchema,
  createCommentSchema,
  createIssueSchema,
  createIssueTemplateSchema,
  createRelationSchema,
  issueDetailSchema,
  issueFilterSchema,
  issueListQuerySchema,
  issueSummarySchema,
  issueTemplateSchema,
  listQueryToFilter,
  moveIssueSchema,
  pageInfoSchema,
  reactionSchema,
  updateCommentSchema,
  updateIssueSchema,
  updateIssueTemplateSchema,
} from '@nexus/shared/schemas';
import { z } from 'zod';
import { orgAnd, orgParam, route, type AnyRoute } from '../http/route.js';

const P = '/api/v1/orgs/:org';
const page = <T extends z.ZodType>(item: T) =>
  z.object({ data: z.array(item), pageInfo: pageInfoSchema });
/** An issue UUID or human identifier (ENG-42). */
const issueRef = z
  .string()
  .regex(
    /^([0-9a-fA-F-]{36}|[A-Za-z][A-Za-z0-9]{1,6}-[1-9][0-9]{0,8})$/,
    'Expected an issue id or identifier',
  );
const issueParams = orgAnd({ issue: issueRef });
const commentParams = orgAnd({ commentId: z.uuid() });

export function issueRoutes(deps: CoreDeps): AnyRoute[] {
  return [
    route({
      method: 'GET',
      path: `${P}/issues`,
      operationId: 'listIssues',
      summary: 'List issues with filters, sorting and keyset pagination',
      tags: ['Issues'],
      auth: 'org',
      params: orgParam,
      query: issueListQuerySchema,
      response: page(issueSummarySchema),
      handler: async ({ org, query }) =>
        services.issueQueries.listIssues(deps, org, {
          filter: listQueryToFilter(query),
          sort: query.sort,
          dir: query.dir,
          limit: query.limit,
          cursor: query.cursor,
        }),
    }),
    route({
      method: 'POST',
      path: `${P}/issues/query`,
      operationId: 'queryIssues',
      summary: 'List issues with a structured filter (saved views)',
      tags: ['Issues'],
      auth: 'org',
      params: orgParam,
      body: z.strictObject({
        filter: issueFilterSchema.default({}),
        sort: issueListQuerySchema.shape.sort,
        dir: issueListQuerySchema.shape.dir,
        limit: issueListQuerySchema.shape.limit,
        cursor: z.string().max(1024).optional(),
      }),
      response: page(issueSummarySchema),
      handler: async ({ org, body }) => services.issueQueries.listIssues(deps, org, body),
    }),
    route({
      method: 'GET',
      path: `${P}/issues/counts`,
      operationId: 'countIssuesByState',
      summary: 'Issue counts per workflow state for a filter (board headers)',
      tags: ['Issues'],
      auth: 'org',
      params: orgParam,
      query: issueListQuerySchema,
      response: z.record(z.string(), z.number().int()),
      handler: async ({ org, query }) =>
        services.issueQueries.countIssuesByState(deps, org, listQueryToFilter(query)),
    }),
    route({
      method: 'POST',
      path: `${P}/issues`,
      operationId: 'createIssue',
      summary: 'Create an issue (idempotent with clientMutationId)',
      tags: ['Issues'],
      auth: 'org',
      params: orgParam,
      body: createIssueSchema,
      response: issueDetailSchema,
      status: 201,
      handler: async ({ org, body }) => services.issues.createIssue(deps, org, body),
    }),
    route({
      method: 'POST',
      path: `${P}/issues/bulk`,
      operationId: 'bulkUpdateIssues',
      summary: 'Apply the same change to many issues (per-issue results)',
      tags: ['Issues'],
      auth: 'org',
      params: orgParam,
      body: bulkUpdateIssuesSchema,
      response: bulkUpdateResultSchema,
      handler: async ({ org, body }) =>
        services.issues.bulkUpdateIssues(deps, org, body.issueIds, body.changes),
    }),
    route({
      method: 'GET',
      path: `${P}/issues/:issue`,
      operationId: 'getIssue',
      summary: 'Issue by id or identifier',
      tags: ['Issues'],
      auth: 'org',
      params: issueParams,
      query: z.object({
        includeDeleted: z
          .enum(['true', 'false'])
          .transform((v) => v === 'true')
          .optional(),
      }),
      response: issueDetailSchema,
      handler: async ({ org, params, query }) =>
        services.issueQueries.getIssueDetail(deps, org, params.issue, {
          includeDeleted: query.includeDeleted ?? false,
        }),
    }),
    route({
      method: 'PATCH',
      path: `${P}/issues/:issue`,
      operationId: 'updateIssue',
      summary: 'Update an issue (send expectedVersion for optimistic concurrency)',
      tags: ['Issues'],
      auth: 'org',
      params: issueParams,
      body: updateIssueSchema,
      response: issueDetailSchema,
      handler: async ({ org, params, body }) =>
        services.issues.updateIssue(deps, org, params.issue, body),
    }),
    route({
      method: 'DELETE',
      path: `${P}/issues/:issue`,
      operationId: 'deleteIssue',
      summary: 'Move an issue to the trash',
      tags: ['Issues'],
      auth: 'org',
      params: issueParams,
      handler: async ({ org, params }) => services.issues.deleteIssue(deps, org, params.issue),
    }),
    route({
      method: 'POST',
      path: `${P}/issues/:issue/restore`,
      operationId: 'restoreIssue',
      summary: 'Restore an issue from the trash',
      tags: ['Issues'],
      auth: 'org',
      params: orgAnd({ issue: z.uuid() }),
      response: issueDetailSchema,
      handler: async ({ org, params }) => services.issues.restoreIssue(deps, org, params.issue),
    }),
    route({
      method: 'POST',
      path: `${P}/issues/:issue/archive`,
      operationId: 'archiveIssue',
      summary: 'Archive or unarchive an issue',
      tags: ['Issues'],
      auth: 'org',
      params: issueParams,
      body: z.strictObject({ archived: z.boolean() }),
      response: issueDetailSchema,
      handler: async ({ org, params, body }) =>
        services.issues.setIssueArchived(deps, org, params.issue, body.archived),
    }),
    route({
      method: 'POST',
      path: `${P}/issues/:issue/duplicate`,
      operationId: 'duplicateIssue',
      summary: 'Duplicate an issue',
      tags: ['Issues'],
      auth: 'org',
      params: issueParams,
      response: issueDetailSchema,
      status: 201,
      handler: async ({ org, params }) => services.issues.duplicateIssue(deps, org, params.issue),
    }),
    route({
      method: 'POST',
      path: `${P}/issues/:issue/move`,
      operationId: 'moveIssue',
      summary: 'Move an issue to another team (old identifier keeps working)',
      tags: ['Issues'],
      auth: 'org',
      params: issueParams,
      body: moveIssueSchema,
      response: issueDetailSchema,
      handler: async ({ org, params, body }) =>
        services.issues.moveIssue(deps, org, params.issue, body),
    }),
    route({
      method: 'POST',
      path: `${P}/issues/:issue/relations`,
      operationId: 'createIssueRelation',
      summary: 'Link issues (blocks / relates / duplicate); blocking cycles are rejected',
      tags: ['Issues'],
      auth: 'org',
      params: issueParams,
      body: createRelationSchema,
      response: issueDetailSchema,
      status: 201,
      handler: async ({ org, params, body }) =>
        services.issueRelations.createRelation(deps, org, params.issue, body),
    }),
    route({
      method: 'DELETE',
      path: `${P}/issue-relations/:relationId`,
      operationId: 'deleteIssueRelation',
      summary: 'Remove an issue link',
      tags: ['Issues'],
      auth: 'org',
      params: orgAnd({ relationId: z.uuid() }),
      handler: async ({ org, params }) =>
        services.issueRelations.deleteRelation(deps, org, params.relationId),
    }),
    route({
      method: 'PUT',
      path: `${P}/issues/:issue/watching`,
      operationId: 'setIssueWatching',
      summary: 'Subscribe to or unsubscribe from an issue',
      tags: ['Issues'],
      auth: 'org',
      params: issueParams,
      body: z.strictObject({ watching: z.boolean() }),
      response: z.object({ watching: z.boolean() }),
      handler: async ({ org, params, body }) =>
        services.issueRelations.setWatching(deps, org, params.issue, body.watching),
    }),
    route({
      method: 'GET',
      path: `${P}/issues/:issue/activity`,
      operationId: 'listIssueActivity',
      summary: 'Issue history',
      tags: ['Issues'],
      auth: 'org',
      params: issueParams,
      query: activityQuerySchema,
      response: page(activitySchema),
      handler: async ({ org, params, query }) =>
        services.issueRelations.issueActivity(deps, org, params.issue, query),
    }),
    // ---------------------------------------------------------------- comments
    route({
      method: 'GET',
      path: `${P}/issues/:issue/comments`,
      operationId: 'listIssueComments',
      summary: 'Comments on an issue',
      tags: ['Comments'],
      auth: 'org',
      params: issueParams,
      response: z.array(commentSchema),
      handler: async ({ org, params }) => {
        const issue = await services.issueQueries.getIssueDetail(deps, org, params.issue);
        return services.comments.listComments(deps, org, { issueId: issue.id });
      },
    }),
    route({
      method: 'POST',
      path: `${P}/issues/:issue/comments`,
      operationId: 'createIssueComment',
      summary: 'Comment on an issue (mentions notify people)',
      tags: ['Comments'],
      auth: 'org',
      params: issueParams,
      body: createCommentSchema,
      response: commentSchema,
      status: 201,
      handler: async ({ org, params, body }) => {
        const issue = await services.issueQueries.getIssueDetail(deps, org, params.issue);
        return services.comments.createComment(deps, org, { issueId: issue.id }, body);
      },
    }),
    route({
      method: 'GET',
      path: `${P}/documents/:documentId/comments`,
      operationId: 'listDocumentComments',
      summary: 'Comments on a document',
      tags: ['Comments'],
      auth: 'org',
      params: orgAnd({ documentId: z.uuid() }),
      response: z.array(commentSchema),
      handler: async ({ org, params }) =>
        services.comments.listComments(deps, org, { documentId: params.documentId }),
    }),
    route({
      method: 'POST',
      path: `${P}/documents/:documentId/comments`,
      operationId: 'createDocumentComment',
      summary: 'Comment on a document',
      tags: ['Comments'],
      auth: 'org',
      params: orgAnd({ documentId: z.uuid() }),
      body: createCommentSchema,
      response: commentSchema,
      status: 201,
      handler: async ({ org, params, body }) =>
        services.comments.createComment(deps, org, { documentId: params.documentId }, body),
    }),
    route({
      method: 'GET',
      path: `${P}/project-updates/:updateId/comments`,
      operationId: 'listProjectUpdateComments',
      summary: 'Comments on a project update',
      tags: ['Comments'],
      auth: 'org',
      params: orgAnd({ updateId: z.uuid() }),
      response: z.array(commentSchema),
      handler: async ({ org, params }) =>
        services.comments.listComments(deps, org, { projectUpdateId: params.updateId }),
    }),
    route({
      method: 'POST',
      path: `${P}/project-updates/:updateId/comments`,
      operationId: 'createProjectUpdateComment',
      summary: 'Comment on a project update',
      tags: ['Comments'],
      auth: 'org',
      params: orgAnd({ updateId: z.uuid() }),
      body: createCommentSchema,
      response: commentSchema,
      status: 201,
      handler: async ({ org, params, body }) =>
        services.comments.createComment(deps, org, { projectUpdateId: params.updateId }, body),
    }),
    route({
      method: 'PATCH',
      path: `${P}/comments/:commentId`,
      operationId: 'updateComment',
      summary: 'Edit your comment',
      tags: ['Comments'],
      auth: 'org',
      params: commentParams,
      body: updateCommentSchema,
      response: commentSchema,
      handler: async ({ org, params, body }) =>
        services.comments.updateComment(deps, org, params.commentId, body.body),
    }),
    route({
      method: 'DELETE',
      path: `${P}/comments/:commentId`,
      operationId: 'deleteComment',
      summary: 'Delete a comment (author or moderators)',
      tags: ['Comments'],
      auth: 'org',
      params: commentParams,
      handler: async ({ org, params }) =>
        services.comments.deleteComment(deps, org, params.commentId),
    }),
    route({
      method: 'PUT',
      path: `${P}/comments/:commentId/reactions`,
      operationId: 'addCommentReaction',
      summary: 'React to a comment (idempotent)',
      tags: ['Comments'],
      auth: 'org',
      params: commentParams,
      body: reactionSchema,
      response: commentSchema,
      handler: async ({ org, params, body }) =>
        services.comments.setCommentReaction(deps, org, params.commentId, body.emoji, true),
    }),
    route({
      method: 'DELETE',
      path: `${P}/comments/:commentId/reactions`,
      operationId: 'removeCommentReaction',
      summary: 'Remove your reaction',
      tags: ['Comments'],
      auth: 'org',
      params: commentParams,
      query: reactionSchema,
      response: commentSchema,
      handler: async ({ org, params, query }) =>
        services.comments.setCommentReaction(deps, org, params.commentId, query.emoji, false),
    }),
    // ---------------------------------------------------------------- templates
    route({
      method: 'GET',
      path: `${P}/issue-templates`,
      operationId: 'listIssueTemplates',
      summary: 'Issue templates (organization-wide and per team)',
      tags: ['Issues'],
      auth: 'org',
      params: orgParam,
      query: z.object({ teamId: z.uuid().optional() }),
      response: z.array(issueTemplateSchema),
      handler: async ({ org, query }) =>
        services.issueRelations.listIssueTemplates(deps, org, query.teamId),
    }),
    route({
      method: 'POST',
      path: `${P}/issue-templates`,
      operationId: 'createIssueTemplate',
      summary: 'Create an issue template',
      tags: ['Issues'],
      auth: 'org',
      params: orgParam,
      body: createIssueTemplateSchema,
      response: issueTemplateSchema,
      status: 201,
      handler: async ({ org, body }) =>
        services.issueRelations.createIssueTemplate(deps, org, body),
    }),
    route({
      method: 'PATCH',
      path: `${P}/issue-templates/:templateId`,
      operationId: 'updateIssueTemplate',
      summary: 'Update an issue template',
      tags: ['Issues'],
      auth: 'org',
      params: orgAnd({ templateId: z.uuid() }),
      body: updateIssueTemplateSchema,
      response: issueTemplateSchema,
      handler: async ({ org, params, body }) =>
        services.issueRelations.updateIssueTemplate(deps, org, params.templateId, body),
    }),
    route({
      method: 'DELETE',
      path: `${P}/issue-templates/:templateId`,
      operationId: 'deleteIssueTemplate',
      summary: 'Delete an issue template',
      tags: ['Issues'],
      auth: 'org',
      params: orgAnd({ templateId: z.uuid() }),
      handler: async ({ org, params }) =>
        services.issueRelations.deleteIssueTemplate(deps, org, params.templateId),
    }),
  ];
}
