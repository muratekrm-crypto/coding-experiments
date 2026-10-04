import {
  GraphQLBoolean,
  GraphQLID,
  GraphQLInt,
  GraphQLList,
  GraphQLObjectType,
  GraphQLString,
} from 'graphql';
import { and, eq } from 'drizzle-orm';
import { encodeCursor, formatIssueIdentifier, orgRoutes, orgUrl } from '@nexus/shared';
import {
  commentsContract,
  documentsContract,
  issuesContract,
  labelsContract,
  listMembersQuery,
  notificationsContract,
  projectsContract,
  searchContract,
  type Member,
  type MembershipSummary,
  type User,
} from '@nexus/shared/contracts';
import { schema } from '@nexus/db';
import {
  authorize,
  loadIssue,
  loadTeam,
  type IssueRow,
  type ProjectRow,
  type TeamRow,
} from '../../authz/resources';
import { NotFoundError } from '../../lib/errors';
import { RATE_LIMITS } from '../../lib/rate-limit';
import { getDocument, listChildren } from '../../modules/documents/service';
import { listSpaces } from '../../modules/documents/spaces';
import type { IssuePartition, IssueRowPage } from '../../modules/issues/queries';
import { listIssueRows } from '../../modules/issues/queries';
import { listNotifications, unreadCount } from '../../modules/notifications/service';
import { listMemberPage } from '../../modules/organizations/service';
import { loadForRead } from '../../modules/projects/common';
import { listProjectRows } from '../../modules/projects/service';
import { globalSearch } from '../../modules/search/service';
import { listLabels } from '../../modules/teams/labels';
import { listVisibleTeams } from '../../modules/teams/service';
import type { GqlContext, OrgScope } from '../context';
import type {
  IssueListQuery,
  IssueRelationRef,
  LabelSource,
  MilestoneRow,
  Progress,
  SubIssueCounts,
  TeamIssueCounts,
  UserRef,
  WorkflowStateRow,
} from '../loaders';
import { consumeRate, principalSubject } from '../rate';
import { definedEntries, exactlyOne, listPaths, parseArgs, withArgPaths } from '../validation';
import {
  connectionArgs,
  connectionOf,
  connectionType,
  fieldsOf,
  nn,
  type ConnectionArgs,
  type ConnectionSource,
  type ObjectType,
} from './builders';
import {
  DocumentKindEnum,
  IssueRelationTypeEnum,
  NotificationFilterEnum,
  NotificationTypeEnum,
  OrgRoleEnum,
  ProjectHealthEnum,
  ProjectSortFieldEnum,
  ProjectStatusEnum,
  SearchTypeEnum,
  SpaceRoleEnum,
  TeamRoleEnum,
  VisibilityEnum,
  WorkflowStateTypeEnum,
} from './enums';
import {
  IssueFilterInputType,
  IssueOrderInputType,
  ProjectFilterInputType,
  type IssueFilterInput,
  type IssueOrderInput,
  type ProjectFilterInput,
} from './inputs';

/**
 * Object types. Sources are database rows for the core graph (issues, teams, projects, states,
 * milestones) so nested fields resolve lazily through the per-request DataLoaders, and REST
 * DTOs where a service already assembles the object (comments, members, notifications,
 * documents, search hits, labels). Every object reachable here was authorized for the caller:
 * lists come from the services' visibility-filtered queries, single lookups use the authz
 * loaders + `authorize`, and cross-references (parent, relations, project, label team) are
 * re-checked against the caller's readable teams / projects.
 */

// --------------------------------------------------------------------------- source types

export interface OrganizationSource {
  readonly scope: OrgScope;
}
export interface ViewerSource {
  user: User;
  memberships: MembershipSummary[];
}
export type CommentSource = commentsContract.Comment & {
  replies?: commentsContract.Comment[];
  replyCount?: number;
};
export type NotificationSource = notificationsContract.Notification & { orgSlug: string };
export type SpaceSource = documentsContract.Space & { orgSlug: string };
export type DocumentSummarySource = documentsContract.DocumentSummary & { orgSlug: string };
export type DocumentSource = documentsContract.DocumentDetail & { orgSlug: string };
export interface IssueRelationSource {
  id: string;
  type: IssueRelationRef['type'];
  issue: IssueRow;
}

// -------------------------------------------------------------------------------- helpers

const scopeOf = (c: GqlContext, row: { organizationId: string }): OrgScope =>
  c.scopeOf(row.organizationId);
const loadersOf = (c: GqlContext, row: { organizationId: string }) => scopeOf(c, row).loaders;

/** A reference guaranteed by foreign keys; a miss is an internal error (masked). */
async function required<T>(value: Promise<T | null>, what: string): Promise<T> {
  const resolved = await value;
  if (resolved === null) throw new Error(`GraphQL: referenced ${what} is missing`);
  return resolved;
}

/** The issue if the caller can read its team (parents / related issues may live elsewhere). */
async function ifReadable(scope: OrgScope, row: IssueRow | null): Promise<IssueRow | null> {
  if (!row) return null;
  return (await scope.viewer()).readableTeamIds.has(row.teamId) ? row : null;
}

async function readableTeam(c: GqlContext, orgId: string, teamId: string): Promise<TeamRow | null> {
  const scope = c.scopeOf(orgId);
  const [team, viewer] = await Promise.all([scope.loaders.team.load(teamId), scope.viewer()]);
  return team && viewer.readableTeamIds.has(team.id) ? team : null;
}

async function identifierOf(c: GqlContext, issue: IssueRow): Promise<string> {
  const team = await required(loadersOf(c, issue).team.load(issue.teamId), 'team');
  return formatIssueIdentifier(team.key, issue.number);
}

// ---------------------------------------------------------------------- connection inputs

export interface IssueConnectionArgs extends ConnectionArgs {
  filter?: IssueFilterInput | null;
  orderBy?: IssueOrderInput | null;
}

export const issueConnectionArgs = {
  ...connectionArgs,
  filter: { type: IssueFilterInputType },
  orderBy: { type: IssueOrderInputType },
};

/** GraphQL issue-connection arguments → the validated REST list query. */
export function issueQuery(args: IssueConnectionArgs): IssueListQuery {
  const filter = definedEntries(args.filter);
  if (Array.isArray(filter.priorities)) filter.priorities = filter.priorities.map(String);
  return parseArgs(
    issuesContract.listIssuesQuery,
    {
      ...filter,
      ...(args.orderBy ? { sort: args.orderBy.field, order: args.orderBy.direction } : {}),
      ...(args.first != null ? { limit: args.first } : {}),
      ...(args.after != null ? { cursor: args.after } : {}),
    },
    listPaths(),
  );
}

export function issueConnection(
  page: IssueRowPage,
  after: string | null | undefined,
): ConnectionSource<IssueRow> {
  return connectionOf(
    {
      nodes: page.rows.map((r) => r.issue),
      cursors: page.rows.map((r) => r.cursor),
      hasMore: page.pageInfo.hasMore,
    },
    after,
  );
}

/** A team's / project's / parent issue's issues: one batched query for every parent in a list. */
function nestedIssues(
  c: GqlContext,
  parent: { organizationId: string },
  by: IssuePartition,
  id: string,
  args: IssueConnectionArgs,
): Promise<ConnectionSource<IssueRow>> {
  const query = issueQuery(args);
  return withArgPaths(listPaths(), async () =>
    issueConnection(await loadersOf(c, parent).issueConnection.load({ by, id, query }), args.after),
  );
}

const includeArchivedArg = {
  includeArchived: { type: nn(GraphQLBoolean), defaultValue: false },
};

// ------------------------------------------------------------------------------- people

export const UserType: ObjectType<UserRef> = new GraphQLObjectType<UserRef, GqlContext>({
  name: 'User',
  description: 'A person (public profile fields only).',
  fields: () => {
    const f = fieldsOf<UserRef>();
    return {
      id: f.id((u) => u.id),
      name: f.string((u) => u.name),
      avatarUrl: f.nullableString((u) => u.avatarUrl),
    };
  },
});

export const CurrentUserType: ObjectType<User> = new GraphQLObjectType<User, GqlContext>({
  name: 'CurrentUser',
  description: 'The authenticated user (private profile fields).',
  fields: () => {
    const f = fieldsOf<User>();
    return {
      id: f.id((u) => u.id),
      email: f.string((u) => u.email),
      name: f.string((u) => u.name),
      avatarUrl: f.nullableString((u) => u.avatarUrl),
      emailVerified: f.boolean((u) => u.emailVerified),
      locale: f.string((u) => u.locale),
      timezone: f.string((u) => u.timezone),
      createdAt: f.dateTime((u) => u.createdAt),
    };
  },
});

export const MembershipType: ObjectType<MembershipSummary> = new GraphQLObjectType<
  MembershipSummary,
  GqlContext
>({
  name: 'Membership',
  description: 'An organization the viewer belongs to (API keys only see their own organization).',
  fields: () => {
    const f = fieldsOf<MembershipSummary>();
    return {
      organizationId: f.id((m) => m.organizationId),
      name: f.string((m) => m.name),
      slug: f.string((m) => m.slug),
      icon: f.nullableString((m) => m.icon),
      role: f.enum(OrgRoleEnum, (m) => m.role),
    };
  },
});

export const ViewerType: ObjectType<ViewerSource> = new GraphQLObjectType<ViewerSource, GqlContext>(
  {
    name: 'Viewer',
    fields: () => {
      const f = fieldsOf<ViewerSource>();
      return {
        user: f.object(CurrentUserType, (v) => v.user),
        memberships: f.list(MembershipType, (v) => v.memberships),
      };
    },
  },
);

export const MemberType: ObjectType<Member> = new GraphQLObjectType<Member, GqlContext>({
  name: 'Member',
  description: 'A member of the organization.',
  fields: () => {
    const f = fieldsOf<Member>();
    return {
      user: f.object(UserType, (m) => ({ id: m.userId, name: m.name, avatarUrl: m.avatarUrl })),
      email: f.nullableString((m) => m.email, {
        description: 'Hidden (null) from guests and viewers, except their own.',
      }),
      role: f.enum(OrgRoleEnum, (m) => m.role),
      joinedAt: f.dateTime((m) => m.joinedAt),
    };
  },
});

// ------------------------------------------------------------------------- team & config

export const IssueCountsType: ObjectType<TeamIssueCounts> = new GraphQLObjectType<
  TeamIssueCounts,
  GqlContext
>({
  name: 'IssueCountsByStateType',
  description: 'Non-archived issues per workflow state type.',
  fields: () => {
    const f = fieldsOf<TeamIssueCounts>();
    return {
      backlog: f.int((x) => x.backlog),
      unstarted: f.int((x) => x.unstarted),
      started: f.int((x) => x.started),
      completed: f.int((x) => x.completed),
      canceled: f.int((x) => x.canceled),
    };
  },
});

export const WorkflowStateObject: ObjectType<WorkflowStateRow> = new GraphQLObjectType<
  WorkflowStateRow,
  GqlContext
>({
  name: 'WorkflowState',
  fields: () => {
    const f = fieldsOf<WorkflowStateRow>();
    return {
      id: f.id((s) => s.id),
      name: f.string((s) => s.name),
      type: f.enum(WorkflowStateTypeEnum, (s) => s.type),
      color: f.string((s) => s.color),
      position: f.float((s) => s.position),
      isDefault: f.boolean((s) => s.isDefault),
      team: f.object(TeamType, (s, _a, c) => required(loadersOf(c, s).team.load(s.teamId), 'team')),
    };
  },
});

export const LabelType: ObjectType<LabelSource> = new GraphQLObjectType<LabelSource, GqlContext>({
  name: 'Label',
  fields: () => {
    const f = fieldsOf<LabelSource>();
    return {
      id: f.id((l) => l.id),
      name: f.string((l) => l.name),
      color: f.string((l) => l.color),
      description: f.nullableString((l) => l.description),
      archivedAt: f.nullableDateTime((l) => l.archivedAt),
      createdAt: f.dateTime((l) => l.createdAt),
      team: f.nullableObject(
        TeamType,
        (l, _a, c) => (l.teamId ? readableTeam(c, l.organizationId, l.teamId) : null),
        { description: 'Null for organization-wide labels.' },
      ),
    };
  },
});

export const TeamType: ObjectType<TeamRow> = new GraphQLObjectType<TeamRow, GqlContext>({
  name: 'Team',
  fields: () => {
    const f = fieldsOf<TeamRow>();
    return {
      id: f.id((t) => t.id),
      key: f.string((t) => t.key),
      name: f.string((t) => t.name),
      description: f.nullableString((t) => t.description),
      icon: f.nullableString((t) => t.icon),
      color: f.nullableString((t) => t.color),
      visibility: f.enum(VisibilityEnum, (t) => t.visibility),
      archivedAt: f.nullableDateTime((t) => t.archivedAt),
      createdAt: f.dateTime((t) => t.createdAt),
      updatedAt: f.dateTime((t) => t.updatedAt),
      myRole: f.nullableEnum(TeamRoleEnum, (t, _a, c) => loadersOf(c, t).teamRole.load(t.id), {
        description: "The viewer's role in the team (null when not a member).",
      }),
      memberCount: f.int((t, _a, c) => loadersOf(c, t).teamMemberCount.load(t.id)),
      issueCounts: f.object(IssueCountsType, (t, _a, c) =>
        loadersOf(c, t).teamIssueCounts.load(t.id),
      ),
      states: f.list(WorkflowStateObject, (t, _a, c) => loadersOf(c, t).teamStates.load(t.id)),
      labels: f.list(
        LabelType,
        async (t, args: { includeArchived: boolean }, c) =>
          (await loadersOf(c, t).teamLabels.load(t.id)).filter(
            (l) => args.includeArchived || l.archivedAt === null,
          ),
        { args: includeArchivedArg, description: 'Organization-wide labels plus the team’s own.' },
      ),
      issues: f.object(
        IssueConnectionType,
        (t, args: IssueConnectionArgs, c) => nestedIssues(c, t, 'teamId', t.id, args),
        { args: issueConnectionArgs },
      ),
      url: f.string((t, _a, c) => orgUrl(scopeOf(c, t).org.slug, orgRoutes.team(t.key))),
    };
  },
});

// -------------------------------------------------------------------------------- projects

export const ProgressType: ObjectType<Progress> = new GraphQLObjectType<Progress, GqlContext>({
  name: 'Progress',
  description:
    'Issue progress counted over non-archived issues in teams the viewer can read; total excludes canceled.',
  fields: () => {
    const f = fieldsOf<Progress>();
    return {
      total: f.int((p) => p.total),
      completed: f.int((p) => p.completed),
      started: f.int((p) => p.started),
      canceled: f.int((p) => p.canceled),
      percent: f.int((p) => p.percent),
    };
  },
});

export const MilestoneType: ObjectType<MilestoneRow> = new GraphQLObjectType<
  MilestoneRow,
  GqlContext
>({
  name: 'Milestone',
  fields: () => {
    const f = fieldsOf<MilestoneRow>();
    return {
      id: f.id((m) => m.id),
      name: f.string((m) => m.name),
      description: f.nullableString((m) => m.description),
      targetDate: f.nullableDate((m) => m.targetDate),
      completedAt: f.nullableDateTime((m) => m.completedAt),
      progress: f.object(ProgressType, (m, _a, c) => loadersOf(c, m).milestoneProgress.load(m.id)),
      project: f.nullableObject(
        ProjectType,
        (m, _a, c) => loadersOf(c, m).project.load(m.projectId),
        {
          description: 'Null when the viewer cannot read the project.',
        },
      ),
    };
  },
});

export const ProjectType: ObjectType<ProjectRow> = new GraphQLObjectType<ProjectRow, GqlContext>({
  name: 'Project',
  fields: () => {
    const f = fieldsOf<ProjectRow>();
    return {
      id: f.id((p) => p.id),
      name: f.string((p) => p.name),
      description: f.nullableJson((p) => p.description, {
        description: 'Rich text (ProseMirror JSON).',
      }),
      icon: f.nullableString((p) => p.icon),
      color: f.nullableString((p) => p.color),
      status: f.enum(ProjectStatusEnum, (p) => p.status),
      health: f.nullableEnum(ProjectHealthEnum, (p) => p.health),
      startDate: f.nullableDate((p) => p.startDate),
      targetDate: f.nullableDate((p) => p.targetDate),
      lead: f.nullableObject(UserType, (p, _a, c) => (p.leadId ? c.users.load(p.leadId) : null)),
      teams: f.list(
        TeamType,
        async (p, _a, c) => {
          const loaders = loadersOf(c, p);
          const ids = await loaders.projectTeamIds.load(p.id);
          const rows = await Promise.all(ids.map((id) => loaders.team.load(id)));
          return rows.filter((t): t is TeamRow => t !== null);
        },
        { description: 'Linked teams the viewer can read.' },
      ),
      milestones: f.list(MilestoneType, (p, _a, c) => loadersOf(c, p).projectMilestones.load(p.id)),
      progress: f.object(ProgressType, (p, _a, c) => loadersOf(c, p).projectProgress.load(p.id)),
      createdAt: f.dateTime((p) => p.createdAt),
      updatedAt: f.dateTime((p) => p.updatedAt),
      archivedAt: f.nullableDateTime((p) => p.archivedAt),
      completedAt: f.nullableDateTime((p) => p.completedAt),
      issues: f.object(
        IssueConnectionType,
        (p, args: IssueConnectionArgs, c) => nestedIssues(c, p, 'projectId', p.id, args),
        {
          args: issueConnectionArgs,
          description: 'Issues of the project in teams the viewer can read.',
        },
      ),
      url: f.string((p, _a, c) => orgUrl(scopeOf(c, p).org.slug, orgRoutes.project(p.id))),
    };
  },
});

// ---------------------------------------------------------------------------------- issues

export const SubIssueCountsType: ObjectType<SubIssueCounts> = new GraphQLObjectType<
  SubIssueCounts,
  GqlContext
>({
  name: 'SubIssueCounts',
  description: 'Non-archived sub-issues in readable teams; completed = completed or canceled.',
  fields: () => {
    const f = fieldsOf<SubIssueCounts>();
    return { total: f.int((s) => s.total), completed: f.int((s) => s.completed) };
  },
});

export const IssueRelationObject: ObjectType<IssueRelationSource> = new GraphQLObjectType<
  IssueRelationSource,
  GqlContext
>({
  name: 'IssueRelation',
  fields: () => {
    const f = fieldsOf<IssueRelationSource>();
    return {
      id: f.id((r) => r.id, { description: 'Relation id.' }),
      type: f.enum(IssueRelationTypeEnum, (r) => r.type),
      issue: f.object(IssueType, (r) => r.issue, { description: 'The related issue.' }),
    };
  },
});

export const IssueType: ObjectType<IssueRow> = new GraphQLObjectType<IssueRow, GqlContext>({
  name: 'Issue',
  fields: () => {
    const f = fieldsOf<IssueRow>();
    return {
      id: f.id((i) => i.id),
      identifier: f.string((i, _a, c) => identifierOf(c, i), { description: 'e.g. ENG-42' }),
      number: f.int((i) => i.number),
      title: f.string((i) => i.title),
      description: f.nullableJson((i) => i.description ?? null, {
        description: 'Rich text (ProseMirror JSON).',
      }),
      priority: f.int((i) => i.priority, {
        description: '0 none, 1 urgent, 2 high, 3 medium, 4 low.',
      }),
      estimate: f.nullableFloat((i) => i.estimate),
      dueDate: f.nullableDate((i) => i.dueDate),
      startDate: f.nullableDate((i) => i.startDate),
      sortOrder: f.float((i) => i.sortOrder),
      state: f.object(WorkflowStateObject, (i, _a, c) =>
        required(loadersOf(c, i).state.load(i.stateId), 'workflow state'),
      ),
      team: f.object(TeamType, (i, _a, c) => required(loadersOf(c, i).team.load(i.teamId), 'team')),
      assignee: f.nullableObject(UserType, (i, _a, c) =>
        i.assigneeId ? c.users.load(i.assigneeId) : null,
      ),
      creator: f.nullableObject(UserType, (i, _a, c) =>
        i.creatorId ? c.users.load(i.creatorId) : null,
      ),
      labels: f.list(LabelType, (i, _a, c) => loadersOf(c, i).issueLabels.load(i.id)),
      project: f.nullableObject(
        ProjectType,
        (i, _a, c) => (i.projectId ? loadersOf(c, i).project.load(i.projectId) : null),
        { description: 'Null when unset or when the viewer cannot read the project.' },
      ),
      milestone: f.nullableObject(
        MilestoneType,
        async (i, _a, c) => {
          if (!i.milestoneId) return null;
          const loaders = loadersOf(c, i);
          const milestone = await loaders.milestone.load(i.milestoneId);
          // A milestone is visible only through its (readable) project.
          return milestone && (await loaders.project.load(milestone.projectId)) ? milestone : null;
        },
        { description: 'Null when unset or when the viewer cannot read its project.' },
      ),
      parent: f.nullableObject(
        IssueType,
        async (i, _a, c) =>
          i.parentId
            ? ifReadable(scopeOf(c, i), await loadersOf(c, i).issue.load(i.parentId))
            : null,
        { description: 'Null when top-level or when the viewer cannot read the parent’s team.' },
      ),
      children: f.object(
        IssueConnectionType,
        (i, args: IssueConnectionArgs, c) => nestedIssues(c, i, 'parentId', i.id, args),
        { args: issueConnectionArgs, description: 'Sub-issues in teams the viewer can read.' },
      ),
      subIssueCounts: f.object(SubIssueCountsType, (i, _a, c) =>
        loadersOf(c, i).subIssueCounts.load(i.id),
      ),
      relations: f.list(
        IssueRelationObject,
        async (i, _a, c) => {
          const scope = scopeOf(c, i);
          const refs = await scope.loaders.relations.load(i.id);
          const others = await Promise.all(refs.map((r) => scope.loaders.issue.load(r.otherId)));
          const viewer = await scope.viewer();
          return refs.flatMap((r, idx) => {
            const other = others[idx];
            return other && viewer.readableTeamIds.has(other.teamId)
              ? [{ id: r.id, type: r.type, issue: other }]
              : [];
          });
        },
        { description: 'Relations to issues the viewer can read.' },
      ),
      comments: f.object(
        CommentConnectionType,
        (i, args: ConnectionArgs, c) => {
          const query = parseArgs(
            commentsContract.listCommentsQuery,
            definedEntries({ limit: args.first, cursor: args.after }),
            listPaths({}, null),
          );
          return loadersOf(c, i)
            .commentConnection.load({ issueId: i.id, query })
            .then((page) =>
              connectionOf(
                { nodes: page.data, cursors: page.cursors, hasMore: page.pageInfo.hasMore },
                args.after,
              ),
            );
        },
        {
          args: connectionArgs,
          description:
            'Thread roots oldest first, each with its live replies. Deleted roots with replies are tombstones (body null).',
        },
      ),
      commentCount: f.int((i, _a, c) => loadersOf(c, i).commentCount.load(i.id), {
        description: 'Live comments, replies included.',
      }),
      customFields: f.json((i) => i.customFields ?? {}, {
        description: 'Values keyed by custom field id.',
      }),
      recurrence: f.nullableJson((i) =>
        i.recurrence ? { rule: i.recurrence.rule, nextDate: i.recurrence.nextDate } : null,
      ),
      version: f.int((i) => i.version, {
        description: 'Optimistic concurrency token for updateIssue.',
      }),
      startedAt: f.nullableDateTime((i) => i.startedAt),
      completedAt: f.nullableDateTime((i) => i.completedAt),
      canceledAt: f.nullableDateTime((i) => i.canceledAt),
      archivedAt: f.nullableDateTime((i) => i.archivedAt),
      createdAt: f.dateTime((i) => i.createdAt),
      updatedAt: f.dateTime((i) => i.updatedAt),
      url: f.string(async (i, _a, c) =>
        orgUrl(scopeOf(c, i).org.slug, orgRoutes.issue(await identifierOf(c, i))),
      ),
    };
  },
});

// -------------------------------------------------------------------------------- comments

type Reaction = commentsContract.ReactionSummary;
type CommentAttachment = commentsContract.CommentAttachment;

export const ReactionType: ObjectType<Reaction> = new GraphQLObjectType<Reaction, GqlContext>({
  name: 'Reaction',
  fields: () => {
    const f = fieldsOf<Reaction>();
    return {
      emoji: f.string((r) => r.emoji),
      count: f.int((r) => r.count),
      reactedByMe: f.boolean((r) => r.reactedByMe),
    };
  },
});

export const CommentAttachmentType: ObjectType<CommentAttachment> = new GraphQLObjectType<
  CommentAttachment,
  GqlContext
>({
  name: 'CommentAttachment',
  fields: () => {
    const f = fieldsOf<CommentAttachment>();
    return {
      id: f.id((a) => a.id),
      filename: f.string((a) => a.filename),
      contentType: f.string((a) => a.contentType),
      sizeBytes: f.int((a) => a.sizeBytes),
      createdAt: f.dateTime((a) => a.createdAt),
    };
  },
});

export const CommentType: ObjectType<CommentSource> = new GraphQLObjectType<
  CommentSource,
  GqlContext
>({
  name: 'Comment',
  fields: () => {
    const f = fieldsOf<CommentSource>();
    return {
      id: f.id((x) => x.id),
      parentId: f.nullableId((x) => x.parentId, { description: 'Root comment id for replies.' }),
      author: f.nullableObject(UserType, (x) => x.author, {
        description: 'Null for deleted comments or deleted accounts.',
      }),
      body: f.nullableJson((x) => x.body, { description: 'Rich text; null for deleted comments.' }),
      bodyText: f.string((x) => x.bodyText),
      createdAt: f.dateTime((x) => x.createdAt),
      updatedAt: f.dateTime((x) => x.updatedAt),
      editedAt: f.nullableDateTime((x) => x.editedAt),
      deletedAt: f.nullableDateTime((x) => x.deletedAt),
      reactions: f.list(ReactionType, (x) => x.reactions),
      attachments: f.list(CommentAttachmentType, (x) => x.attachments),
      replies: f.list(CommentType, (x) => x.replies ?? [], {
        description: 'Live replies, oldest first (thread roots only).',
      }),
      replyCount: f.int((x) => x.replyCount ?? 0),
    };
  },
});

// ------------------------------------------------------------------------------- documents

function documentFields<T extends DocumentSummarySource>() {
  const f = fieldsOf<T>();
  return {
    id: f.id((d) => d.id),
    spaceId: f.id((d) => d.spaceId),
    parentId: f.nullableId((d) => d.parentId),
    projectId: f.nullableId((d) => d.projectId),
    kind: f.enum(DocumentKindEnum, (d) => d.kind),
    title: f.string((d) => d.title),
    icon: f.nullableString((d) => d.icon),
    position: f.float((d) => d.position),
    hasChildren: f.boolean((d) => d.hasChildren),
    revision: f.int((d) => d.revision),
    createdAt: f.dateTime((d) => d.createdAt),
    updatedAt: f.dateTime((d) => d.updatedAt),
    archivedAt: f.nullableDateTime((d) => d.archivedAt),
    url: f.string((d) => orgUrl(d.orgSlug, orgRoutes.doc(d.id))),
  };
}

export const DocumentSummaryType: ObjectType<DocumentSummarySource> = new GraphQLObjectType<
  DocumentSummarySource,
  GqlContext
>({
  name: 'DocumentSummary',
  description: 'A page in a space tree (metadata only; fetch `document(id)` for content).',
  fields: () => documentFields<DocumentSummarySource>(),
});

type Breadcrumb = documentsContract.Breadcrumb;

export const BreadcrumbType: ObjectType<Breadcrumb> = new GraphQLObjectType<Breadcrumb, GqlContext>(
  {
    name: 'DocumentBreadcrumb',
    fields: () => {
      const f = fieldsOf<Breadcrumb>();
      return {
        id: f.id((b) => b.id),
        title: f.string((b) => b.title),
        icon: f.nullableString((b) => b.icon),
      };
    },
  },
);

export const DocumentType: ObjectType<DocumentSource> = new GraphQLObjectType<
  DocumentSource,
  GqlContext
>({
  name: 'Document',
  description: 'A page with its content.',
  fields: () => {
    const f = fieldsOf<DocumentSource>();
    return {
      ...documentFields<DocumentSource>(),
      content: f.json((d) => d.content, { description: 'Rich text (ProseMirror JSON).' }),
      breadcrumbs: f.list(BreadcrumbType, (d) => d.breadcrumbs, {
        description: 'Ancestors from the root page down to the direct parent.',
      }),
      isFavorite: f.boolean((d) => d.isFavorite),
      viewerCanEdit: f.boolean((d) => d.permissions.canEdit),
      viewerCanDelete: f.boolean((d) => d.permissions.canDelete),
    };
  },
});

export const SpaceType: ObjectType<SpaceSource> = new GraphQLObjectType<SpaceSource, GqlContext>({
  name: 'Space',
  fields: () => {
    const f = fieldsOf<SpaceSource>();
    return {
      id: f.id((s) => s.id),
      name: f.string((s) => s.name),
      icon: f.nullableString((s) => s.icon),
      description: f.nullableString((s) => s.description),
      visibility: f.enum(VisibilityEnum, (s) => s.visibility),
      myRole: f.nullableEnum(SpaceRoleEnum, (s) => s.myRole),
      memberCount: f.int((s) => s.memberCount),
      viewerCanCreateDocuments: f.boolean((s) => s.permissions.canCreateDocuments),
      archivedAt: f.nullableDateTime((s) => s.archivedAt),
      createdAt: f.dateTime((s) => s.createdAt),
      updatedAt: f.dateTime((s) => s.updatedAt),
      url: f.string((s) => orgUrl(s.orgSlug, orgRoutes.space(s.id))),
    };
  },
});

// --------------------------------------------------------------------- notifications & search

export const NotificationObject: ObjectType<NotificationSource> = new GraphQLObjectType<
  NotificationSource,
  GqlContext
>({
  name: 'Notification',
  fields: () => {
    const f = fieldsOf<NotificationSource>();
    return {
      id: f.id((n) => n.id),
      type: f.enum(NotificationTypeEnum, (n) => n.type),
      actor: f.nullableObject(UserType, (n) => n.actor),
      entityType: f.string((n) => n.entityType),
      entityId: f.id((n) => n.entityId),
      groupKey: f.string((n) => n.groupKey),
      accessible: f.boolean((n) => n.accessible, {
        description:
          'False when the viewer can no longer read the subject; title, url and data are then withheld.',
      }),
      title: f.string((n) => n.data.title),
      url: f.string((n) => orgUrl(n.orgSlug, n.data.url), {
        description: 'App path including the org slug.',
      }),
      data: f.json((n) => n.data, { description: 'Type-specific render snapshot.' }),
      readAt: f.nullableDateTime((n) => n.readAt),
      archivedAt: f.nullableDateTime((n) => n.archivedAt),
      createdAt: f.dateTime((n) => n.createdAt),
      groupCount: f.nullableInt((n) => n.group?.count ?? null, {
        description: 'With grouped: true.',
      }),
      groupUnreadCount: f.nullableInt((n) => n.group?.unreadCount ?? null, {
        description: 'With grouped: true.',
      }),
    };
  },
});

type SearchHit = searchContract.SearchHit;

export const SearchHitType: ObjectType<SearchHit> = new GraphQLObjectType<SearchHit, GqlContext>({
  name: 'SearchHit',
  fields: () => {
    const f = fieldsOf<SearchHit>();
    return {
      type: f.enum(SearchTypeEnum, (h) => h.type),
      id: f.id((h) => h.id),
      title: f.string((h) => h.title, { description: 'Plain text.' }),
      snippet: f.nullableString((h) => h.snippet, {
        description: 'HTML whose only markup is <mark>…</mark> (everything else escaped).',
      }),
      url: f.string((h) => h.url),
      score: f.float((h) => h.score),
      meta: f.json((h) => h.meta),
    };
  },
});

// ----------------------------------------------------------------------------- connections

export const IssueConnectionType = connectionType('Issue', IssueType);
export const ProjectConnectionType = connectionType('Project', ProjectType);
export const MemberConnectionType = connectionType('Member', MemberType);
export const CommentConnectionType = connectionType('Comment', CommentType);
export const NotificationConnectionType = connectionType('Notification', NotificationObject);
export const DocumentSummaryConnectionType = connectionType('DocumentSummary', DocumentSummaryType);

// ---------------------------------------------------------------------------- organization

interface ProjectConnectionArgs extends ConnectionArgs {
  filter?: ProjectFilterInput | null;
  orderBy?: projectsContract.ListProjectsQuery['sort'] | null;
}

export const OrganizationType: ObjectType<OrganizationSource> = new GraphQLObjectType<
  OrganizationSource,
  GqlContext
>({
  name: 'Organization',
  description: 'Everything below is resolved with the viewer’s role in this organization.',
  fields: () => {
    const f = fieldsOf<OrganizationSource>();
    return {
      id: f.id(({ scope }) => scope.org.id),
      name: f.string(({ scope }) => scope.org.name),
      slug: f.string(({ scope }) => scope.org.slug),
      role: f.enum(OrgRoleEnum, ({ scope }) => scope.org.role, {
        description: "The viewer's role.",
      }),
      icon: f.nullableString(async ({ scope }) => (await scope.details()).icon),
      memberCount: f.int(async ({ scope }) => (await scope.details()).memberCount),
      createdAt: f.dateTime(async ({ scope }) => (await scope.details()).createdAt),

      teams: f.list(
        TeamType,
        async ({ scope }, args: { includeArchived: boolean; mine: boolean }, c) => {
          const rows = await listVisibleTeams(c.app, scope.org, args);
          for (const r of rows) {
            scope.loaders.team.prime(r.team.id, r.team);
            scope.loaders.teamRole.prime(r.team.id, r.myRole);
          }
          return rows.map((r) => r.team);
        },
        {
          args: {
            ...includeArchivedArg,
            mine: { type: nn(GraphQLBoolean), defaultValue: false, description: 'Only my teams.' },
          },
          description: 'Teams the viewer can read, by name.',
        },
      ),
      team: f.nullableObject(
        TeamType,
        async ({ scope }, args: { key: string }, c) => {
          const t = schema.teams;
          const [row] = await c.app.db
            .select({ id: t.id })
            .from(t)
            .where(
              and(eq(t.organizationId, scope.org.id), eq(t.key, args.key.trim().toUpperCase())),
            )
            .limit(1);
          if (!row) throw new NotFoundError('Team');
          const { team, ctx: teamCtx } = await loadTeam(c.app.db, scope.org, row.id);
          authorize(scope.org, 'read', { kind: 'team', team: teamCtx }, 'Team');
          return team;
        },
        { args: { key: { type: nn(GraphQLString) } }, description: 'A team by key (e.g. "ENG").' },
      ),
      members: f.object(
        MemberConnectionType,
        async (
          { scope },
          args: ConnectionArgs & { q?: string | null; role?: Member['role'] | null },
          c,
        ) => {
          const query = parseArgs(
            listMembersQuery,
            definedEntries({ q: args.q, role: args.role, limit: args.first, cursor: args.after }),
            listPaths({}, null),
          );
          const page = await listMemberPage(c.app, scope.org, query);
          return connectionOf(
            {
              nodes: page.data.map((d) => d.member),
              cursors: page.data.map((d) => d.cursor),
              hasMore: page.pageInfo.hasMore,
            },
            args.after,
          );
        },
        {
          args: {
            ...connectionArgs,
            q: { type: GraphQLString, description: 'Name or email substring.' },
            role: { type: OrgRoleEnum },
          },
          description: 'Members by name.',
        },
      ),
      labels: f.list(
        LabelType,
        async ({ scope }, args: { teamId?: string | null; includeArchived: boolean }, c) => {
          const query = parseArgs(
            labelsContract.listLabelsQuery,
            definedEntries({ teamId: args.teamId, includeArchived: args.includeArchived }),
            listPaths({}, null),
          );
          const labels = await listLabels(c.app, scope.org, query);
          return labels.map((l) => ({ ...l, organizationId: scope.org.id }));
        },
        {
          args: { teamId: { type: GraphQLID }, ...includeArchivedArg },
          description: 'Organization-wide labels plus those of readable teams (or of `teamId`).',
        },
      ),
      projects: f.object(
        ProjectConnectionType,
        async ({ scope }, args: ProjectConnectionArgs, c) => {
          const query = parseArgs(
            projectsContract.listProjectsQuery,
            {
              ...definedEntries(args.filter),
              ...(args.orderBy ? { sort: args.orderBy } : {}),
              ...definedEntries({ limit: args.first, cursor: args.after }),
            },
            listPaths({ sort: 'orderBy' }),
          );
          const page = await listProjectRows(c.app, scope.org, query);
          for (const r of page.rows) scope.loaders.project.prime(r.project.id, r.project);
          return connectionOf(
            {
              nodes: page.rows.map((r) => r.project),
              cursors: page.rows.map((r) => r.cursor),
              hasMore: page.pageInfo.hasMore,
            },
            args.after,
          );
        },
        {
          args: {
            ...connectionArgs,
            filter: { type: ProjectFilterInputType },
            orderBy: { type: ProjectSortFieldEnum, defaultValue: 'updated' },
          },
          description: 'Projects the viewer can read.',
        },
      ),
      project: f.nullableObject(
        ProjectType,
        async ({ scope }, args: { id: string }, c) =>
          (await loadForRead(c.app.db, scope.org, args.id)).project,
        { args: { id: { type: nn(GraphQLID) } } },
      ),
      issues: f.object(
        IssueConnectionType,
        ({ scope }, args: IssueConnectionArgs, c) => {
          const query = issueQuery(args);
          return withArgPaths(listPaths(), async () => {
            const page = await listIssueRows(c.app, scope.org, query);
            for (const r of page.rows) scope.loaders.issue.prime(r.issue.id, r.issue);
            return issueConnection(page, args.after);
          });
        },
        {
          args: issueConnectionArgs,
          description: 'Issues in teams the viewer can read (same filters and ordering as REST).',
        },
      ),
      issue: f.nullableObject(
        IssueType,
        async ({ scope }, args: { id?: string | null; identifier?: string | null }, c) => {
          const ref = exactlyOne(args, ['id', 'identifier']).value;
          const access = await loadIssue(c.app.db, scope.org, ref);
          authorize(scope.org, 'read', access.resource, 'Issue');
          scope.loaders.issue.prime(access.issue.id, access.issue);
          return access.issue;
        },
        {
          args: { id: { type: GraphQLID }, identifier: { type: GraphQLString } },
          description: 'An issue by id or identifier (exactly one).',
        },
      ),
      spaces: f.list(
        SpaceType,
        async ({ scope }, args: { includeArchived: boolean }, c) =>
          (await listSpaces(c.app, scope.org, args)).map((s) => ({
            ...s,
            orgSlug: scope.org.slug,
          })),
        { args: includeArchivedArg, description: 'Document spaces the viewer can read.' },
      ),
      documents: f.object(
        DocumentSummaryConnectionType,
        async (
          { scope },
          args: ConnectionArgs & {
            spaceId: string;
            parentId?: string | null;
            includeArchived: boolean;
          },
          c,
        ) => {
          const query = parseArgs(
            documentsContract.listDocumentsQuery,
            definedEntries({
              parentId: args.parentId,
              includeArchived: args.includeArchived,
              limit: args.first,
              cursor: args.after,
            }),
            listPaths({}, null),
          );
          const page = await listChildren(c.app, scope.org, args.spaceId, query);
          return connectionOf(
            {
              nodes: page.data.map((d) => ({ ...d, orgSlug: scope.org.slug })),
              cursors: page.data.map((d) => encodeCursor({ k: d.position, id: d.id })),
              hasMore: page.pageInfo.hasMore,
            },
            args.after,
          );
        },
        {
          args: {
            ...connectionArgs,
            spaceId: { type: nn(GraphQLID) },
            parentId: {
              type: GraphQLID,
              description: 'Children of this page (root pages when omitted).',
            },
            ...includeArchivedArg,
          },
          description:
            'One level of a space’s page tree, by position. Expand nodes with `hasChildren` by querying again with `parentId`.',
        },
      ),
      document: f.nullableObject(
        DocumentType,
        async ({ scope }, args: { id: string }, c) => ({
          ...(await getDocument(c.app, scope.org, args.id)),
          orgSlug: scope.org.slug,
        }),
        { args: { id: { type: nn(GraphQLID) } } },
      ),
      notifications: f.object(
        NotificationConnectionType,
        async (
          { scope },
          args: ConnectionArgs & {
            filter: notificationsContract.ListNotificationsQuery['filter'];
            types?: notificationsContract.Notification['type'][] | null;
            grouped: boolean;
          },
          c,
        ) => {
          const query = parseArgs(
            notificationsContract.listNotificationsQuery,
            definedEntries({
              filter: args.filter,
              type: args.types,
              grouped: args.grouped,
              limit: args.first,
              cursor: args.after,
            }),
            listPaths({ type: 'types', filter: 'filter', grouped: 'grouped' }, null),
          );
          const page = await listNotifications(c.app, scope.org, query);
          return connectionOf(
            {
              nodes: page.data.map((n) => ({ ...n, orgSlug: scope.org.slug })),
              cursors: page.data.map((n) => encodeCursor({ k: n.createdAt, id: n.id })),
              hasMore: page.pageInfo.hasMore,
            },
            args.after,
          );
        },
        {
          args: {
            ...connectionArgs,
            filter: { type: nn(NotificationFilterEnum), defaultValue: 'all' },
            types: { type: new GraphQLList(nn(NotificationTypeEnum)) },
            grouped: {
              type: nn(GraphQLBoolean),
              defaultValue: false,
              description: 'Collapse items sharing a group key into the newest one.',
            },
          },
          description: 'The viewer’s own notifications, newest first.',
        },
      ),
      unreadNotificationCount: f.int(({ scope }, _a, c) => unreadCount(c.app, scope.org)),
      search: f.list(
        SearchHitType,
        async (
          { scope },
          args: {
            query: string;
            types?: SearchHit['type'][] | null;
            teamId?: string | null;
            projectId?: string | null;
            limit?: number | null;
          },
          c,
        ) => {
          const query = parseArgs(
            searchContract.searchQuery,
            definedEntries({
              q: args.query,
              types: args.types,
              teamId: args.teamId,
              projectId: args.projectId,
              limit: args.limit,
            }),
            listPaths({ q: 'query', limit: 'limit' }, null),
          );
          await consumeRate(c.app, RATE_LIMITS.search, principalSubject(c.principal));
          return globalSearch(c.app, scope.org, query);
        },
        {
          args: {
            query: { type: nn(GraphQLString) },
            types: { type: new GraphQLList(nn(SearchTypeEnum)) },
            teamId: { type: GraphQLID },
            projectId: { type: GraphQLID },
            limit: { type: GraphQLInt, description: '1–50 (default 20).' },
          },
          description:
            'Full-text search restricted to what the viewer can read (rate limited like REST).',
        },
      ),
    };
  },
});
