import {
  GraphQLBoolean,
  GraphQLID,
  GraphQLList,
  GraphQLObjectType,
  GraphQLSchema,
  GraphQLString,
} from 'graphql';
import { and, eq, isNull } from 'drizzle-orm';
import type { NotificationType } from '@nexus/shared';
import { commentsContract, issuesContract, notificationsContract } from '@nexus/shared/contracts';
import { schema as db } from '@nexus/db';
import type { IssueRow } from '../../authz/resources';
import { getUser, listMemberships, toUserDto } from '../../auth/service';
import { ForbiddenError, NotFoundError, ValidationError } from '../../lib/errors';
import { loadIssueTarget } from '../../modules/comments/access';
import * as comments from '../../modules/comments/service';
import { parseIdempotencyKey } from '../../modules/issues/idempotency';
import * as issues from '../../modules/issues/service';
import { applyChange, markAllRead } from '../../modules/notifications/service';
import type { GqlContext, OrgScope } from '../context';
import { exactlyOne, parseArgs, under, withArgPaths } from '../validation';
import { fieldsOf, nn, type ObjectType } from './builders';
import { NotificationTypeEnum } from './enums';
import {
  CreateCommentInputType,
  CreateIssueInputType,
  UpdateCommentInputType,
  UpdateIssueInputType,
} from './inputs';
import {
  CommentType,
  IssueType,
  OrganizationType,
  ViewerType,
  type OrganizationSource,
  type ViewerSource,
} from './types';

/** Root operations. Every mutation goes through the same service function as its REST route. */

type Root = Record<string, never>;

// ------------------------------------------------------------------------------------ query

const QueryType = new GraphQLObjectType<Root, GqlContext>({
  name: 'Query',
  fields: () => {
    const f = fieldsOf<Root>();
    return {
      viewer: f.object(
        ViewerType,
        async (_r, _a, c): Promise<ViewerSource> => {
          const [user, memberships] = await Promise.all([
            getUser(c.app.db, c.principal.userId),
            listMemberships(c.app.db, c.principal.userId),
          ]);
          const key = c.principal.apiKey;
          return {
            user: toUserDto(user),
            memberships: key
              ? memberships.filter((m) => m.organizationId === key.organizationId)
              : memberships,
          };
        },
        { description: 'The authenticated user and their organizations.' },
      ),
      organization: f.nullableObject(
        OrganizationType,
        async (
          _r,
          args: { id?: string | null; slug?: string | null },
          c,
        ): Promise<OrganizationSource> => {
          const ref = exactlyOne(args, ['id', 'slug']);
          if (ref.key === 'id') return { scope: await c.orgScope(ref.value) };
          const [row] = await c.app.db
            .select({ id: db.organizations.id })
            .from(db.organizations)
            .where(
              and(
                eq(db.organizations.slug, ref.value.trim().toLowerCase()),
                isNull(db.organizations.deletedAt),
              ),
            )
            .limit(1);
          if (!row) throw new NotFoundError('Organization');
          return { scope: await c.orgScope(row.id) };
        },
        {
          args: { id: { type: GraphQLID }, slug: { type: GraphQLString } },
          description:
            'An organization the viewer belongs to, by id or slug (exactly one). Non-members and API keys of other organizations get NOT_FOUND.',
        },
      ),
    };
  },
});

// --------------------------------------------------------------------------------- payloads

interface CreateIssuePayload {
  issue: IssueRow;
  replayed: boolean;
}

const CreateIssuePayloadType: ObjectType<CreateIssuePayload> = new GraphQLObjectType<
  CreateIssuePayload,
  GqlContext
>({
  name: 'CreateIssuePayload',
  fields: () => {
    const f = fieldsOf<CreateIssuePayload>();
    return {
      issue: f.object(IssueType, (p) => p.issue),
      replayed: f.boolean((p) => p.replayed, {
        description: 'True when an earlier request with the same idempotencyKey created the issue.',
      }),
    };
  },
});

interface DeletePayload {
  id: string;
}

const DeleteCommentPayloadType: ObjectType<DeletePayload> = new GraphQLObjectType<
  DeletePayload,
  GqlContext
>({
  name: 'DeleteCommentPayload',
  fields: () => ({ id: fieldsOf<DeletePayload>().id((p) => p.id) }),
});

interface CountPayload {
  updated: number;
}

const MarkNotificationsReadPayloadType: ObjectType<CountPayload> = new GraphQLObjectType<
  CountPayload,
  GqlContext
>({
  name: 'MarkNotificationsReadPayload',
  fields: () => ({
    updated: fieldsOf<CountPayload>().int((p) => p.updated, {
      description: 'Notifications that changed (ids that are not yours are ignored).',
    }),
  }),
});

// --------------------------------------------------------------------------------- mutation

const orgIdArg = { orgId: { type: nn(GraphQLID) } };

/** Reload an issue after a mutation (fresh loaders) — the caller can read what it just wrote. */
async function reloadIssue(scope: OrgScope, id: string): Promise<IssueRow> {
  scope.reset();
  const row = await scope.loaders.issue.load(id);
  if (!row) throw new NotFoundError('Issue');
  return row;
}

const MutationType = new GraphQLObjectType<Root, GqlContext>({
  name: 'Mutation',
  fields: () => {
    const f = fieldsOf<Root>();
    return {
      createIssue: f.object(
        CreateIssuePayloadType,
        async (_r, args: { orgId: string; input: unknown; idempotencyKey?: string | null }, c) => {
          const scope = await c.orgScope(args.orgId);
          const body = parseArgs(issuesContract.createIssueBody, args.input, under('input'));
          const key = await withArgPaths(
            () => 'idempotencyKey',
            async () =>
              args.idempotencyKey == null ? null : parseIdempotencyKey(args.idempotencyKey),
          );
          const result = await withArgPaths(under('input'), () =>
            issues.createIssue(c.app, scope.org, c.principal, c.actor, body, key),
          );
          return { issue: await reloadIssue(scope, result.issue.id), replayed: result.replayed };
        },
        {
          args: {
            ...orgIdArg,
            input: { type: nn(CreateIssueInputType) },
            idempotencyKey: {
              type: GraphQLString,
              description:
                'Like the REST Idempotency-Key header: retries return the original issue.',
            },
          },
        },
      ),
      updateIssue: f.object(
        IssueType,
        async (_r, args: { orgId: string; id: string; input: unknown }, c) => {
          const scope = await c.orgScope(args.orgId);
          const ref = parseArgs(issuesContract.issueRefSchema, args.id, () => 'id');
          const body = parseArgs(issuesContract.updateIssueBody, args.input, under('input'));
          const issue = await withArgPaths(under('input'), () =>
            issues.updateIssue(c.app, scope.org, c.actor, ref, body),
          );
          return reloadIssue(scope, issue.id);
        },
        {
          args: {
            ...orgIdArg,
            id: { type: nn(GraphQLID), description: 'Issue id or identifier.' },
            input: { type: nn(UpdateIssueInputType) },
          },
          description:
            'Partial update. With input.version, a stale write fails with VERSION_CONFLICT.',
        },
      ),
      archiveIssue: f.object(
        IssueType,
        async (_r, args: { orgId: string; id: string }, c) => {
          const scope = await c.orgScope(args.orgId);
          const ref = parseArgs(issuesContract.issueRefSchema, args.id, () => 'id');
          const issue = await issues.setArchived(c.app, scope.org, c.actor, ref, true);
          return reloadIssue(scope, issue.id);
        },
        {
          args: {
            ...orgIdArg,
            id: { type: nn(GraphQLID), description: 'Issue id or identifier.' },
          },
        },
      ),
      createComment: f.object(
        CommentType,
        async (_r, args: { orgId: string; issueId: string; input: unknown }, c) => {
          const scope = await c.orgScope(args.orgId);
          const ref = parseArgs(issuesContract.issueRefSchema, args.issueId, () => 'issueId');
          const body = parseArgs(commentsContract.createCommentBody, args.input, under('input'));
          const comment = await withArgPaths(under('input'), () =>
            comments.createComment(
              c.app,
              scope.org,
              c.actor,
              (tx) => loadIssueTarget(tx, scope.org, ref),
              body,
            ),
          );
          scope.reset();
          return comment;
        },
        {
          args: {
            ...orgIdArg,
            issueId: { type: nn(GraphQLID), description: 'Issue id or identifier.' },
            input: { type: nn(CreateCommentInputType) },
          },
        },
      ),
      updateComment: f.object(
        CommentType,
        async (_r, args: { orgId: string; id: string; input: unknown }, c) => {
          const scope = await c.orgScope(args.orgId);
          const body = parseArgs(commentsContract.updateCommentBody, args.input, under('input'));
          const comment = await withArgPaths(under('input'), () =>
            comments.updateComment(c.app, scope.org, c.actor, args.id, body),
          );
          scope.reset();
          return comment;
        },
        {
          args: {
            ...orgIdArg,
            id: { type: nn(GraphQLID) },
            input: { type: nn(UpdateCommentInputType) },
          },
        },
      ),
      deleteComment: f.object(
        DeleteCommentPayloadType,
        async (_r, args: { orgId: string; id: string }, c) => {
          const scope = await c.orgScope(args.orgId);
          await comments.deleteComment(c.app, scope.org, c.actor, args.id, c.meta);
          scope.reset();
          return { id: args.id };
        },
        {
          args: { ...orgIdArg, id: { type: nn(GraphQLID) } },
          description:
            'Soft delete (author, or org owner/admin): the body is cleared, replies stay.',
        },
      ),
      markNotificationsRead: f.object(
        MarkNotificationsReadPayloadType,
        async (
          _r,
          args: {
            orgId: string;
            ids?: string[] | null;
            all?: boolean | null;
            types?: NotificationType[] | null;
          },
          c,
        ) => {
          // Same rule as the REST inbox write routes (allowApiKey: false).
          if (c.principal.apiKey)
            throw new ForbiddenError('This operation does not accept API keys');
          const scope = await c.orgScope(args.orgId);
          const byIds = args.ids !== undefined && args.ids !== null;
          if (byIds === (args.all === true))
            throw new ValidationError('Provide either ids or all: true', [
              { path: 'ids', message: 'Provide either ids or all: true' },
            ]);
          if (byIds) {
            const body = parseArgs(
              notificationsContract.notificationIdsBody,
              { ids: args.ids },
              (p) => p.join('.'),
            );
            return { updated: await applyChange(c.app, scope.org, body.ids, { read: true }) };
          }
          const body = parseArgs(
            notificationsContract.markAllReadBody,
            args.types ? { types: args.types } : {},
            (p) => p.join('.'),
          );
          return { updated: await markAllRead(c.app, scope.org, body?.types) };
        },
        {
          args: {
            ...orgIdArg,
            ids: {
              type: new GraphQLList(nn(GraphQLID)),
              description: 'Mark these notifications read.',
            },
            all: { type: GraphQLBoolean, description: 'Mark every inbox notification read.' },
            types: {
              type: new GraphQLList(nn(NotificationTypeEnum)),
              description: 'With all: only these types.',
            },
          },
          description:
            'Mark your notifications read (by ids, or all of them). Not available to API keys.',
        },
      ),
    };
  },
});

/** The executable schema (built once per process). */
export function buildGraphqlSchema(): GraphQLSchema {
  return new GraphQLSchema({ query: QueryType, mutation: MutationType });
}
