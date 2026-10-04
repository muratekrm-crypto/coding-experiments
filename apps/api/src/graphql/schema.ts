import {
  createCommentSchema,
  createIssueSchema,
  createProjectSchema,
  issueFilterSchema,
  sendMessageSchema,
  updateCommentSchema,
  updateIssueSchema,
  updateProjectSchema,
  type IssueDetail,
  type IssueSummary,
  type ProjectDto,
  type TeamDto,
} from '@nexus/shared/schemas';
import { services, ValidationError, type CoreDeps, type OrgContext } from '@nexus/core';
import { createSchema } from 'graphql-yoga';
import { GraphQLScalarType, Kind } from 'graphql';
import type { ZodType } from 'zod';
import type { GraphQLContext } from './context.js';

/*
 * GraphQL schema. Resolvers delegate to the same domain services as REST, and mutation
 * inputs are validated with the same shared zod schemas, so both APIs enforce identical
 * rules. Objects carry their organization context (a non-enumerable symbol) so nested
 * resolvers authorize against the right organization even when one query spans several.
 */

const typeDefs = /* GraphQL */ `
  scalar DateTime
  scalar JSON

  enum OrgRole {
    OWNER
    ADMIN
    MEMBER
    GUEST
    VIEWER
  }
  enum WorkflowStateType {
    BACKLOG
    UNSTARTED
    STARTED
    COMPLETED
    CANCELED
  }
  enum Visibility {
    PUBLIC
    PRIVATE
  }
  enum SortDirection {
    asc
    desc
  }
  enum IssueSort {
    manual
    createdAt
    updatedAt
    priority
    dueDate
    title
    number
  }
  enum ProjectStatus {
    BACKLOG
    PLANNED
    IN_PROGRESS
    PAUSED
    COMPLETED
    CANCELED
  }

  type PageInfo {
    hasNextPage: Boolean!
    endCursor: String
  }

  type Query {
    "The signed-in user."
    viewer: Viewer!
    "An organization the viewer belongs to, by slug or id."
    organization(slug: String!): Organization
  }

  type Viewer {
    id: ID!
    name: String!
    email: String!
    avatarUrl: String
    timezone: String!
    locale: String!
    organizations: [OrganizationMembership!]!
  }

  type OrganizationMembership {
    id: ID!
    name: String!
    slug: String!
    icon: String
    role: OrgRole!
  }

  type Organization {
    id: ID!
    name: String!
    slug: String!
    icon: String
    viewerRole: OrgRole!
    memberCount: Int!
    teams(includeArchived: Boolean = false): [Team!]!
    team(key: String!): Team
    members(search: String, first: Int = 50, after: String): MemberConnection!
    issues(
      filter: JSON
      sort: IssueSort = updatedAt
      direction: SortDirection = desc
      first: Int = 50
      after: String
    ): IssueConnection!
    "An issue by id or identifier (ENG-42)."
    issue(id: String!): Issue
    projects(first: Int = 50, after: String, includeArchived: Boolean = false): ProjectConnection!
    project(id: ID!): Project
    channels: [Channel!]!
    notifications(first: Int = 50, after: String, unread: Boolean): NotificationConnection!
    search(query: String!, first: Int = 20): [SearchHit!]!
  }

  type User {
    id: ID!
    name: String!
    avatarUrl: String
  }

  type Member {
    userId: ID!
    name: String!
    email: String
    avatarUrl: String
    role: OrgRole!
    joinedAt: DateTime!
    timezone: String
  }
  type MemberConnection {
    nodes: [Member!]!
    pageInfo: PageInfo!
  }

  type Team {
    id: ID!
    key: String!
    name: String!
    description: String
    icon: String
    color: String!
    visibility: Visibility!
    archivedAt: DateTime
    memberCount: Int!
    viewerRole: String
    workflow: Workflow!
    labels: [Label!]!
    issues(
      sort: IssueSort = updatedAt
      direction: SortDirection = desc
      first: Int = 50
      after: String
    ): IssueConnection!
  }

  type Workflow {
    id: ID!
    name: String!
    states: [WorkflowState!]!
  }
  type WorkflowState {
    id: ID!
    name: String!
    type: WorkflowStateType!
    color: String!
    position: Float!
    isDefault: Boolean!
  }
  type Label {
    id: ID!
    name: String!
    color: String!
    description: String
    teamId: ID
  }

  type Issue {
    id: ID!
    identifier: String!
    number: Int!
    title: String!
    priority: Int!
    estimate: Int
    dueDate: String
    startDate: String
    sortOrder: String!
    createdAt: DateTime!
    updatedAt: DateTime!
    completedAt: DateTime
    archivedAt: DateTime
    version: Int!
    subIssueCount: Int!
    commentCount: Int!
    state: WorkflowState!
    assignee: User
    labels: [Label!]!
    team: Team
    project: Project
    parent: Issue
    description: JSON
    creator: User
    children: [Issue!]!
    comments: [Comment!]!
    relations: [IssueRelation!]!
    viewerIsWatching: Boolean!
  }
  type IssueConnection {
    nodes: [Issue!]!
    pageInfo: PageInfo!
  }
  type IssueRelation {
    id: ID!
    type: String!
    direction: String!
    issue: IssueRef!
  }
  type IssueRef {
    id: ID!
    identifier: String!
    title: String!
    stateType: WorkflowStateType!
  }

  type Reaction {
    emoji: String!
    count: Int!
    userIds: [ID!]!
  }
  type Comment {
    id: ID!
    parentId: ID
    author: User
    body: JSON
    createdAt: DateTime!
    editedAt: DateTime
    deletedAt: DateTime
    replyCount: Int!
    reactions: [Reaction!]!
  }

  type Progress {
    total: Int!
    completed: Int!
    started: Int!
    percent: Float!
  }
  type Milestone {
    id: ID!
    name: String!
    targetDate: String
    progress: Progress
  }
  type Project {
    id: ID!
    name: String!
    icon: String
    color: String
    status: ProjectStatus!
    health: String
    startDate: String
    targetDate: String
    createdAt: DateTime!
    progress: Progress!
    lead: User
    teams: [Team!]!
    milestones: [Milestone!]!
    issues(first: Int = 50, after: String): IssueConnection!
  }
  type ProjectConnection {
    nodes: [Project!]!
    pageInfo: PageInfo!
  }

  type Channel {
    id: ID!
    type: String!
    name: String
    topic: String
    isMember: Boolean!
    memberCount: Int!
    unreadCount: Int!
    mentionCount: Int!
    lastSeq: Int!
    messages(first: Int = 50, before: Int): [Message!]!
  }
  type Message {
    id: ID!
    seq: Int!
    author: User
    body: String
    parentId: ID
    replyCount: Int!
    createdAt: DateTime!
    editedAt: DateTime
    deletedAt: DateTime
    reactions: [Reaction!]!
  }

  type Notification {
    id: ID!
    type: String!
    actor: User
    entityType: String!
    entityId: ID!
    data: JSON!
    readAt: DateTime
    createdAt: DateTime!
  }
  type NotificationConnection {
    nodes: [Notification!]!
    pageInfo: PageInfo!
    unreadCount: Int!
  }

  type SearchHit {
    type: String!
    id: ID!
    title: String!
    snippet: String
    href: String!
    score: Float!
  }

  type Mutation {
    createIssue(org: String!, input: JSON!): Issue!
    updateIssue(org: String!, id: String!, input: JSON!): Issue!
    deleteIssue(org: String!, id: String!): Boolean!
    createComment(org: String!, issueId: String!, input: JSON!): Comment!
    updateComment(org: String!, id: ID!, input: JSON!): Comment!
    deleteComment(org: String!, id: ID!): Boolean!
    createProject(org: String!, input: JSON!): Project!
    updateProject(org: String!, id: ID!, input: JSON!): Project!
    sendMessage(org: String!, channelId: ID!, input: JSON!): Message!
    markNotificationsRead(org: String!, ids: [ID!], all: Boolean): Int!
  }
`;

const ORG = Symbol('org');
type WithOrg<T> = T & { [ORG]: OrgContext };

function withOrg<T extends object>(ctx: OrgContext, value: T): WithOrg<T> {
  Object.defineProperty(value, ORG, { value: ctx, enumerable: false });
  return value as WithOrg<T>;
}
const orgOf = (v: object): OrgContext => (v as WithOrg<object>)[ORG];

function parseInput<T>(schema: ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success)
    throw new ValidationError(
      'Invalid input',
      result.error.issues.slice(0, 50).map((i) => ({
        path: ['input', ...i.path.map((p) => (typeof p === 'symbol' ? String(p) : p))],
        message: i.message,
      })),
    );
  return result.data;
}

const scalarJson = new GraphQLScalarType({
  name: 'JSON',
  serialize: (v) => v,
  parseValue: (v) => v,
  parseLiteral: function parseLiteral(ast): unknown {
    switch (ast.kind) {
      case Kind.STRING:
      case Kind.BOOLEAN:
        return ast.value;
      case Kind.INT:
      case Kind.FLOAT:
        return Number(ast.value);
      case Kind.NULL:
        return null;
      case Kind.LIST:
        return ast.values.map((v) => parseLiteral(v));
      case Kind.OBJECT:
        return Object.fromEntries(ast.fields.map((f) => [f.name.value, parseLiteral(f.value)]));
      default:
        return undefined;
    }
  },
});

const scalarDateTime = new GraphQLScalarType({
  name: 'DateTime',
  serialize: (v) => (v instanceof Date ? v.toISOString() : v),
  parseValue: (v) => v,
});

const clamp = (n: number | null | undefined, d = 50) => Math.min(Math.max(n ?? d, 1), 100);

export function buildSchema(deps: CoreDeps) {
  const resolvers = {
    DateTime: scalarDateTime,
    JSON: scalarJson,
    Query: {
      viewer: async (_: unknown, __: unknown, c: GraphQLContext) => {
        const me = await services.users.getMe(deps, c.userId);
        return { ...me, organizations: await services.users.listMyOrganizations(deps, c.userId) };
      },
      organization: async (_: unknown, args: { slug: string }, c: GraphQLContext) => {
        const ctx = await c.org(args.slug);
        if (!ctx) return null;
        return withOrg(ctx, await services.orgs.getOrganization(deps, ctx));
      },
    },
    Organization: {
      teams: async (o: object, args: { includeArchived: boolean }) => {
        const ctx = orgOf(o);
        return (
          await services.teams.listTeams(deps, ctx, { includeArchived: args.includeArchived })
        ).map((t) => withOrg(ctx, t));
      },
      team: async (o: object, args: { key: string }, c: GraphQLContext) => {
        const ctx = orgOf(o);
        const team = await c.loaders(ctx).teamByKey.load(args.key.toUpperCase());
        return team ? withOrg(ctx, team) : null;
      },
      members: async (o: object, args: { search?: string; first: number; after?: string }) => {
        const page = await services.orgs.listMembers(deps, orgOf(o), {
          search: args.search,
          limit: clamp(args.first),
          cursor: args.after,
        });
        return { nodes: page.data, pageInfo: page.pageInfo };
      },
      issues: async (
        o: object,
        args: {
          filter?: unknown;
          sort: 'updatedAt';
          direction: 'asc' | 'desc';
          first: number;
          after?: string;
        },
      ) => {
        const ctx = orgOf(o);
        const filter = parseInput(issueFilterSchema, args.filter ?? {});
        const page = await services.issueQueries.listIssues(deps, ctx, {
          filter,
          sort: args.sort,
          dir: args.direction,
          limit: clamp(args.first),
          cursor: args.after,
        });
        return { nodes: page.data.map((i) => withOrg(ctx, i)), pageInfo: page.pageInfo };
      },
      issue: async (o: object, args: { id: string }) => {
        const ctx = orgOf(o);
        try {
          return withOrg(ctx, await services.issueQueries.getIssueDetail(deps, ctx, args.id));
        } catch (err) {
          if ((err as { code?: string }).code === 'NOT_FOUND') return null;
          throw err;
        }
      },
      projects: async (
        o: object,
        args: { first: number; after?: string; includeArchived: boolean },
      ) => {
        const ctx = orgOf(o);
        const page = await services.projects.listProjects(deps, ctx, {
          includeArchived: args.includeArchived,
          limit: clamp(args.first),
          cursor: args.after,
        });
        return { nodes: page.data.map((p) => withOrg(ctx, p)), pageInfo: page.pageInfo };
      },
      project: async (o: object, args: { id: string }, c: GraphQLContext) => {
        const ctx = orgOf(o);
        const project = await c.loaders(ctx).project.load(args.id);
        return project ? withOrg(ctx, project) : null;
      },
      channels: async (o: object) => {
        const ctx = orgOf(o);
        return (
          await services.chat.listChannels(deps, ctx, { browse: false, includeArchived: false })
        ).map((ch) => withOrg(ctx, ch));
      },
      notifications: async (
        o: object,
        args: { first: number; after?: string; unread?: boolean },
      ) => {
        const page = await services.notifications.listNotifications(deps, orgOf(o), {
          unread: args.unread,
          includeArchived: false,
          limit: clamp(args.first),
          cursor: args.after,
        });
        return { nodes: page.data, pageInfo: page.pageInfo, unreadCount: page.unreadCount };
      },
      search: async (o: object, args: { query: string; first: number }) =>
        (
          await services.search.search(deps, orgOf(o), {
            q: args.query,
            limit: Math.min(clamp(args.first, 20), 50),
          })
        ).hits,
    },
    Team: {
      workflow: (t: TeamDto & object) => services.workflows.getTeamWorkflow(deps, orgOf(t), t.id),
      labels: (t: TeamDto & object) => services.labels.listLabels(deps, orgOf(t), t.id),
      issues: async (
        t: TeamDto & object,
        args: { sort: 'updatedAt'; direction: 'asc' | 'desc'; first: number; after?: string },
      ) => {
        const ctx = orgOf(t);
        const page = await services.issueQueries.listIssues(deps, ctx, {
          filter: { teamIds: [t.id] },
          sort: args.sort,
          dir: args.direction,
          limit: clamp(args.first),
          cursor: args.after,
        });
        return { nodes: page.data.map((i) => withOrg(ctx, i)), pageInfo: page.pageInfo };
      },
    },
    Issue: {
      team: async (i: IssueSummary & object, _: unknown, c: GraphQLContext) => {
        const ctx = orgOf(i);
        const team = await c.loaders(ctx).team.load(i.teamId);
        return team ? withOrg(ctx, team) : null;
      },
      project: async (i: IssueSummary & object, _: unknown, c: GraphQLContext) => {
        if (!i.projectId) return null;
        const ctx = orgOf(i);
        const project = await c.loaders(ctx).project.load(i.projectId);
        return project ? withOrg(ctx, project) : null;
      },
      parent: async (i: IssueSummary & object, _: unknown, c: GraphQLContext) => {
        if (!i.parentId) return null;
        const ctx = orgOf(i);
        const parent = await c.loaders(ctx).issueSummary.load(i.parentId);
        return parent ? withOrg(ctx, parent) : null;
      },
      children: async (i: IssueSummary & object, _: unknown, c: GraphQLContext) => {
        const ctx = orgOf(i);
        return (await c.loaders(ctx).childrenOf.load(i.id)).map((child) => withOrg(ctx, child));
      },
      description: async (
        i: IssueSummary & Partial<IssueDetail> & object,
        _: unknown,
        c: GraphQLContext,
      ) =>
        'description' in i
          ? i.description
          : ((await c.loaders(orgOf(i)).issueDetail.load(i.id))?.description ?? null),
      creator: async (
        i: IssueSummary & Partial<IssueDetail> & object,
        _: unknown,
        c: GraphQLContext,
      ) =>
        'creator' in i
          ? i.creator
          : ((await c.loaders(orgOf(i)).issueDetail.load(i.id))?.creator ?? null),
      relations: async (
        i: IssueSummary & Partial<IssueDetail> & object,
        _: unknown,
        c: GraphQLContext,
      ) =>
        'relations' in i
          ? i.relations
          : ((await c.loaders(orgOf(i)).issueDetail.load(i.id))?.relations ?? []),
      viewerIsWatching: async (
        i: IssueSummary & Partial<IssueDetail> & object,
        _: unknown,
        c: GraphQLContext,
      ) =>
        'viewerIsWatching' in i
          ? i.viewerIsWatching
          : ((await c.loaders(orgOf(i)).issueDetail.load(i.id))?.viewerIsWatching ?? false),
      comments: (i: IssueSummary & object, _: unknown, c: GraphQLContext) =>
        c.loaders(orgOf(i)).comments.load(i.id),
    },
    Project: {
      lead: (p: ProjectDto) => p.lead ?? null,
      teams: async (p: ProjectDto & object, _: unknown, c: GraphQLContext) => {
        const ctx = orgOf(p);
        const teams = await Promise.all(p.teamIds.map((id) => c.loaders(ctx).team.load(id)));
        return teams.filter((t): t is TeamDto => t !== null).map((t) => withOrg(ctx, t));
      },
      milestones: (p: ProjectDto & object) =>
        services.projects.listMilestones(deps, orgOf(p), p.id),
      issues: async (p: ProjectDto & object, args: { first: number; after?: string }) => {
        const ctx = orgOf(p);
        const page = await services.issueQueries.listIssues(deps, ctx, {
          filter: { projectIds: [p.id] },
          sort: 'updatedAt',
          dir: 'desc',
          limit: clamp(args.first),
          cursor: args.after,
        });
        return { nodes: page.data.map((i) => withOrg(ctx, i)), pageInfo: page.pageInfo };
      },
    },
    Channel: {
      messages: async (ch: { id: string } & object, args: { first: number; before?: number }) =>
        (
          await services.chat.listMessages(deps, orgOf(ch), ch.id, {
            limit: clamp(args.first),
            before: args.before,
          })
        ).data,
    },
    Mutation: {
      createIssue: async (_: unknown, args: { org: string; input: unknown }, c: GraphQLContext) => {
        const ctx = await c.requireOrg(args.org);
        return withOrg(
          ctx,
          await services.issues.createIssue(deps, ctx, parseInput(createIssueSchema, args.input)),
        );
      },
      updateIssue: async (
        _: unknown,
        args: { org: string; id: string; input: unknown },
        c: GraphQLContext,
      ) => {
        const ctx = await c.requireOrg(args.org);
        return withOrg(
          ctx,
          await services.issues.updateIssue(
            deps,
            ctx,
            args.id,
            parseInput(updateIssueSchema, args.input),
          ),
        );
      },
      deleteIssue: async (_: unknown, args: { org: string; id: string }, c: GraphQLContext) => {
        await services.issues.deleteIssue(deps, await c.requireOrg(args.org), args.id);
        return true;
      },
      createComment: async (
        _: unknown,
        args: { org: string; issueId: string; input: unknown },
        c: GraphQLContext,
      ) => {
        const ctx = await c.requireOrg(args.org);
        const issue = await services.issueQueries.getIssueDetail(deps, ctx, args.issueId);
        return services.comments.createComment(
          deps,
          ctx,
          { issueId: issue.id },
          parseInput(createCommentSchema, args.input),
        );
      },
      updateComment: async (
        _: unknown,
        args: { org: string; id: string; input: unknown },
        c: GraphQLContext,
      ) =>
        services.comments.updateComment(
          deps,
          await c.requireOrg(args.org),
          args.id,
          parseInput(updateCommentSchema, args.input).body,
        ),
      deleteComment: async (_: unknown, args: { org: string; id: string }, c: GraphQLContext) => {
        await services.comments.deleteComment(deps, await c.requireOrg(args.org), args.id);
        return true;
      },
      createProject: async (
        _: unknown,
        args: { org: string; input: unknown },
        c: GraphQLContext,
      ) => {
        const ctx = await c.requireOrg(args.org);
        return withOrg(
          ctx,
          await services.projects.createProject(
            deps,
            ctx,
            parseInput(createProjectSchema, args.input),
          ),
        );
      },
      updateProject: async (
        _: unknown,
        args: { org: string; id: string; input: unknown },
        c: GraphQLContext,
      ) => {
        const ctx = await c.requireOrg(args.org);
        return withOrg(
          ctx,
          await services.projects.updateProject(
            deps,
            ctx,
            args.id,
            parseInput(updateProjectSchema, args.input),
          ),
        );
      },
      sendMessage: async (
        _: unknown,
        args: { org: string; channelId: string; input: unknown },
        c: GraphQLContext,
      ) =>
        services.chat.sendMessage(
          deps,
          await c.requireOrg(args.org),
          args.channelId,
          parseInput(sendMessageSchema, args.input),
        ),
      markNotificationsRead: async (
        _: unknown,
        args: { org: string; ids?: string[]; all?: boolean },
        c: GraphQLContext,
      ) =>
        (
          await services.notifications.markNotificationsRead(deps, await c.requireOrg(args.org), {
            ids: args.ids,
            all: args.all,
          })
        ).updated,
    },
  };
  // The server context (`ctx`) is merged into the execution context by Yoga.
  return createSchema<GraphQLContext & { ctx: GraphQLContext }>({ typeDefs, resolvers });
}
