import {
  ISSUE_SUMMARY_SELECT,
  issueSummary,
  NotFoundError,
  services,
  type CoreDeps,
  type OrgContext,
} from '@nexus/core';
import type {
  CommentDto,
  IssueDetail,
  IssueSummary,
  ProjectDto,
  TeamDto,
} from '@nexus/shared/schemas';
import DataLoader from 'dataloader';
import type { FastifyRequest } from 'fastify';
import { resolveOrgContext, type AuthState } from '../http/auth.js';

/*
 * Per-request GraphQL context. DataLoaders batch and de-duplicate lookups within one
 * request (no N+1 for `issues { team project parent children }`), and every loader only
 * ever returns what the caller may read: they are built from the same visibility-aware
 * service calls as the REST API.
 */

export interface OrgLoaders {
  team: DataLoader<string, TeamDto | null>;
  teamByKey: DataLoader<string, TeamDto | null>;
  project: DataLoader<string, ProjectDto | null>;
  issueSummary: DataLoader<string, IssueSummary | null>;
  issueDetail: DataLoader<string, IssueDetail | null>;
  childrenOf: DataLoader<string, IssueSummary[]>;
  comments: DataLoader<string, CommentDto[]>;
}

export interface GraphQLContext {
  userId: string;
  /** Organization context by slug/id, or null when the caller is not a member. */
  org(ref: string): Promise<OrgContext | null>;
  requireOrg(ref: string): Promise<OrgContext>;
  loaders(ctx: OrgContext): OrgLoaders;
}

const notFound = (err: unknown) => {
  if ((err as { code?: string }).code === 'NOT_FOUND') return null;
  throw err;
};

function createOrgLoaders(deps: CoreDeps, ctx: OrgContext): OrgLoaders {
  let teams: Promise<TeamDto[]> | null = null;
  const allTeams = () => (teams ??= services.teams.listTeams(deps, ctx, { includeArchived: true }));
  return {
    team: new DataLoader(async (ids) => {
      const byId = new Map((await allTeams()).map((t) => [t.id, t]));
      return ids.map((id) => byId.get(id) ?? null);
    }),
    teamByKey: new DataLoader(async (keys) => {
      const byKey = new Map((await allTeams()).map((t) => [t.key, t]));
      return keys.map((k) => byKey.get(k) ?? null);
    }),
    project: new DataLoader(async (ids) =>
      Promise.all(ids.map((id) => services.projects.getProject(deps, ctx, id).catch(notFound))),
    ),
    issueSummary: new DataLoader(async (ids) => {
      const rows = await visibleIssueSummaries(deps, ctx, { id: { in: [...ids] } });
      const byId = new Map(rows.map((r) => [r.id, r]));
      return ids.map((id) => byId.get(id) ?? null);
    }),
    issueDetail: new DataLoader(
      async (ids) =>
        Promise.all(
          ids.map((id) => services.issueQueries.getIssueDetail(deps, ctx, id).catch(notFound)),
        ),
      { maxBatchSize: 50 },
    ),
    childrenOf: new DataLoader(async (parentIds) => {
      const rows = await visibleIssueSummaries(deps, ctx, {
        parentId: { in: [...parentIds] },
        deletedAt: null,
      });
      return parentIds.map((pid) => rows.filter((r) => r.parentId === pid));
    }),
    comments: new DataLoader(
      async (issueIds) =>
        Promise.all(
          issueIds.map((issueId) =>
            services.comments.listComments(deps, ctx, { issueId }).catch(() => []),
          ),
        ),
      { maxBatchSize: 50 },
    ),
  };
}

export function createGraphQLContext(
  deps: CoreDeps,
  req: FastifyRequest,
  auth: AuthState,
): GraphQLContext {
  const orgs = new Map<string, Promise<OrgContext | null>>();
  const loaders = new Map<string, OrgLoaders>();
  const org = (ref: string) => {
    let pending = orgs.get(ref);
    if (!pending) {
      pending = resolveOrgContext(deps, req, auth, ref).catch(notFound);
      orgs.set(ref, pending);
    }
    return pending;
  };
  return {
    userId: auth.userId,
    org,
    requireOrg: async (ref) => {
      const ctx = await org(ref);
      if (!ctx) throw new NotFoundError('Organization');
      return ctx;
    },
    loaders: (ctx) => {
      let l = loaders.get(ctx.orgId);
      if (!l) {
        l = createOrgLoaders(deps, ctx);
        loaders.set(ctx.orgId, l);
      }
      return l;
    },
  };
}

/** Shared by loaders: issue summaries visible to the context, in one query. */
export async function visibleIssueSummaries(
  deps: CoreDeps,
  ctx: OrgContext,
  where: Record<string, unknown>,
): Promise<IssueSummary[]> {
  const base = await services.issueQueries.buildIssueWhere(deps, ctx, { includeArchived: true });
  const rows = await deps.db.issue.findMany({
    where: { AND: [base, where] },
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    take: 500,
    select: ISSUE_SUMMARY_SELECT,
  });
  return rows.map((r) => issueSummary(r as never));
}
