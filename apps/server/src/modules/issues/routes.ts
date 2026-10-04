import { z } from 'zod';
import { issuesContract as c, orgParams } from '@nexus/shared/contracts';
import { defineRoute, type AnyRoute } from '../../http/route';
import { moveIssue } from './board';
import { bulkUpdate } from './bulk';
import { parseIdempotencyKey } from './idempotency';
import { calendarIssues, countIssues, listIssues } from './queries';
import { addRelation, listWatchers, removeRelation, setWatching } from './relations';
import * as issues from './service';

const TAG = ['Issues'];
const ISSUES = '/api/v1/orgs/:orgId/issues';
const ONE = `${ISSUES}/:issueId`;

/** REST routes for the issues module. `:issueId` accepts a uuid or an identifier (ENG-42). */
export const issuesRoutes: AnyRoute[] = [
  defineRoute({
    method: 'GET',
    url: ISSUES,
    tags: TAG,
    summary: 'List issues in readable teams (filters, sorting, keyset pagination)',
    description:
      '"My issues" is `assigneeId=me`. Cursors are only valid for the sort/order they were issued for.',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: orgParams,
    query: c.listIssuesQuery,
    response: { 200: c.issuePage },
    handler: async ({ ctx, org, query }) => listIssues(ctx, org, query),
  }),

  defineRoute({
    method: 'GET',
    url: `${ISSUES}/counts`,
    tags: TAG,
    summary: 'Issue counts grouped by state, assignee, priority, project or label',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: orgParams,
    query: c.issueCountsQuery,
    response: { 200: c.issueCountsResponse },
    handler: async ({ ctx, org, query }) => countIssues(ctx, org, query),
  }),

  defineRoute({
    method: 'POST',
    url: ISSUES,
    tags: TAG,
    summary: 'Create an issue',
    description:
      'Send an `Idempotency-Key` header to make retries safe: a duplicate submission (same principal, key and payload) returns the originally created issue.',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: orgParams,
    body: c.createIssueBody,
    response: { 201: c.issueResponse },
    handler: async ({ ctx, org, principal, actor, body, req, reply }) => {
      const key = parseIdempotencyKey(req.headers['idempotency-key']);
      const result = await issues.createIssue(ctx, org, principal, actor, body, key);
      if (result.replayed) reply.header('Idempotent-Replayed', 'true');
      reply.code(201);
      return { data: result.issue };
    },
  }),

  defineRoute({
    method: 'POST',
    url: `${ISSUES}/bulk`,
    tags: TAG,
    summary: 'Update up to 100 issues at once (each issue authorized individually)',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: orgParams,
    body: c.bulkUpdateBody,
    response: { 200: c.bulkUpdateResponse },
    handler: async ({ ctx, org, actor, body }) => bulkUpdate(ctx, org, actor, body),
  }),

  defineRoute({
    method: 'GET',
    url: ONE,
    tags: TAG,
    summary: 'Get an issue by id or identifier',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: c.issueParams,
    response: { 200: c.issueResponse },
    handler: async ({ ctx, org, params }) => ({
      data: await issues.getIssue(ctx, org, params.issueId),
    }),
  }),

  defineRoute({
    method: 'PATCH',
    url: ONE,
    tags: TAG,
    summary: 'Update an issue (optimistic concurrency via `version`)',
    description:
      'With `version`, a stale write fails with 409 `version_conflict` and the current issue in `error.details.current`. Without it, fields are last-write-wins. Changing `teamId` moves the issue to another team.',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: c.issueParams,
    body: c.updateIssueBody,
    response: { 200: c.issueResponse },
    handler: async ({ ctx, org, actor, params, body }) => ({
      data: await issues.updateIssue(ctx, org, actor, params.issueId, body),
    }),
  }),

  defineRoute({
    method: 'DELETE',
    url: ONE,
    tags: TAG,
    summary: 'Delete an issue permanently',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: c.issueParams,
    response: { 204: z.null() },
    handler: async ({ ctx, org, actor, params, meta, reply }) => {
      await issues.deleteIssue(ctx, org, actor, params.issueId, meta);
      reply.code(204);
    },
  }),

  defineRoute({
    method: 'POST',
    url: `${ONE}/move`,
    tags: TAG,
    summary: 'Move an issue on the board (column and position)',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: c.issueParams,
    body: c.moveIssueBody,
    response: { 200: c.issueResponse },
    handler: async ({ ctx, org, actor, params, body }) => ({
      data: await moveIssue(ctx, org, actor, params.issueId, body),
    }),
  }),

  defineRoute({
    method: 'POST',
    url: `${ONE}/duplicate`,
    tags: TAG,
    summary: 'Duplicate an issue in the same team',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: c.issueParams,
    body: c.duplicateIssueBody,
    response: { 201: c.issueResponse },
    handler: async ({ ctx, org, principal, actor, params, body, reply }) => {
      const data = await issues.duplicateIssue(ctx, org, principal, actor, params.issueId, body);
      reply.code(201);
      return { data };
    },
  }),

  defineRoute({
    method: 'POST',
    url: `${ONE}/archive`,
    tags: TAG,
    summary: 'Archive an issue',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: c.issueParams,
    response: { 200: c.issueResponse },
    handler: async ({ ctx, org, actor, params }) => ({
      data: await issues.setArchived(ctx, org, actor, params.issueId, true),
    }),
  }),

  defineRoute({
    method: 'POST',
    url: `${ONE}/restore`,
    tags: TAG,
    summary: 'Restore an archived issue',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: c.issueParams,
    response: { 200: c.issueResponse },
    handler: async ({ ctx, org, actor, params }) => ({
      data: await issues.setArchived(ctx, org, actor, params.issueId, false),
    }),
  }),

  // -------------------------------------------------------------------------- relations
  defineRoute({
    method: 'POST',
    url: `${ONE}/relations`,
    tags: TAG,
    summary: 'Relate two issues (blocks, blocked_by, relates, duplicates, duplicated_by)',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: c.issueParams,
    body: c.addRelationBody,
    response: { 201: c.relationResponse },
    handler: async ({ ctx, org, actor, params, body, reply }) => {
      const data = await addRelation(ctx, org, actor, params.issueId, body);
      reply.code(201);
      return { data };
    },
  }),

  defineRoute({
    method: 'DELETE',
    url: `${ONE}/relations/:relationId`,
    tags: TAG,
    summary: 'Remove a relation',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: c.relationParams,
    response: { 204: z.null() },
    handler: async ({ ctx, org, actor, params, reply }) => {
      await removeRelation(ctx, org, actor, params.issueId, params.relationId);
      reply.code(204);
    },
  }),

  // --------------------------------------------------------------------------- watchers
  defineRoute({
    method: 'GET',
    url: `${ONE}/watchers`,
    tags: TAG,
    summary: 'List the users watching an issue',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: c.issueParams,
    response: { 200: c.watchersResponse },
    handler: async ({ ctx, org, params }) => ({
      data: await listWatchers(ctx, org, params.issueId),
    }),
  }),

  defineRoute({
    method: 'PUT',
    url: `${ONE}/watchers/me`,
    tags: TAG,
    summary: 'Watch an issue',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: c.issueParams,
    response: { 200: c.watchStateResponse },
    handler: async ({ ctx, org, params }) => ({
      data: await setWatching(ctx, org, params.issueId, true),
    }),
  }),

  defineRoute({
    method: 'DELETE',
    url: `${ONE}/watchers/me`,
    tags: TAG,
    summary: 'Stop watching an issue',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: c.issueParams,
    response: { 200: c.watchStateResponse },
    handler: async ({ ctx, org, params }) => ({
      data: await setWatching(ctx, org, params.issueId, false),
    }),
  }),

  // --------------------------------------------------------------------------- calendar
  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/calendar/issues',
    tags: TAG,
    summary: 'Issues due within a calendar date range (readable teams only)',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: orgParams,
    query: c.calendarQuery,
    response: { 200: c.calendarResponse },
    handler: async ({ ctx, org, query }) => calendarIssues(ctx, org, query),
  }),
];
