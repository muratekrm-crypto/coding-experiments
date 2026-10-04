import { and, desc, eq, sql } from 'drizzle-orm';
import { searchContract } from '@nexus/shared/contracts';
import { orgUrl } from '@nexus/shared';
import { schema, type Executor } from '@nexus/db';
import { inTransaction, type AppContext } from '../../context';
import {
  authorize,
  loadProject,
  loadTeam,
  readableChannelIds,
  readableSpaceIds,
  readableTeamIds,
} from '../../authz/resources';
import type { OrgContext } from '../../http/route';
import type { SearchEntityType, SearchScope } from '../../search/provider';

type SearchHit = searchContract.SearchHit;
type RecentSearch = searchContract.RecentSearch;

/**
 * Global search + recent searches.
 *
 * The scope handed to the provider is computed here with the central authz loaders, so the
 * provider never decides visibility on its own: readable teams (issues, teams, projects),
 * readable spaces (documents), readable channels (channels, messages) and explicit project
 * memberships (projects reachable only through membership).
 */
export async function buildSearchScope(db: Executor, org: OrgContext): Promise<SearchScope> {
  const [teams, spaces, channels, projects] = await Promise.all([
    readableTeamIds(db, org),
    readableSpaceIds(db, org),
    readableChannelIds(db, org),
    db
      .select({ id: schema.projectMembers.projectId })
      .from(schema.projectMembers)
      .where(
        and(
          eq(schema.projectMembers.organizationId, org.id),
          eq(schema.projectMembers.userId, org.subject.userId),
        ),
      ),
  ]);
  return {
    organizationId: org.id,
    viewerId: org.subject.userId,
    readableTeamIds: teams,
    readableSpaceIds: spaces,
    readableChannelIds: channels,
    readableProjectIds: projects.map((p) => p.id),
    isGuest: org.role === 'guest',
    // Same rule as the member directory (organizations.listMembers).
    canSeeMemberEmails: org.role !== 'guest' && org.role !== 'viewer',
  };
}

export async function globalSearch(
  ctx: AppContext,
  org: OrgContext,
  query: {
    q: string;
    types?: SearchEntityType[];
    teamId?: string;
    projectId?: string;
    limit: number;
  },
): Promise<SearchHit[]> {
  authorize(org, 'read', { kind: 'organization' }, 'Organization');
  // Filters must reference something the caller can read (404 otherwise — no existence leak).
  if (query.teamId) {
    const team = await loadTeam(ctx.db, org, query.teamId);
    authorize(org, 'read', { kind: 'team', team: team.ctx }, 'Team');
  }
  if (query.projectId) {
    const project = await loadProject(ctx.db, org, query.projectId);
    authorize(org, 'read', project.resource, 'Project');
  }
  const scope = await buildSearchScope(ctx.db, org);
  const hits = await ctx.search.search(scope, {
    text: query.q,
    types: query.types ?? [],
    limit: query.limit,
    ...(query.teamId ? { teamId: query.teamId } : {}),
    ...(query.projectId ? { projectId: query.projectId } : {}),
  });
  // Providers return org-relative paths; clients get full app paths.
  return hits.map((h) => ({ ...h, url: orgUrl(org.slug, h.url) }));
}

// --------------------------------------------------------------------------- recent searches

const rs = schema.recentSearches;

function toRecentDto(row: typeof rs.$inferSelect): RecentSearch {
  return { id: row.id, query: row.query, createdAt: row.createdAt.toISOString() };
}

export async function listRecentSearches(
  ctx: AppContext,
  org: OrgContext,
): Promise<RecentSearch[]> {
  const rows = await ctx.db
    .select()
    .from(rs)
    .where(and(eq(rs.organizationId, org.id), eq(rs.userId, org.subject.userId)))
    .orderBy(desc(rs.createdAt), desc(rs.id))
    .limit(searchContract.RECENT_SEARCHES_MAX);
  return rows.map(toRecentDto);
}

/**
 * Record a search. Case-insensitive duplicates are replaced (the newest spelling wins and moves
 * to the top) and only the RECENT_SEARCHES_MAX newest entries are kept. Writers for the same
 * user/org are serialized with a transaction-scoped advisory lock, so concurrent submissions
 * can never leave more than the maximum or lose the newest entry.
 */
export async function addRecentSearch(
  ctx: AppContext,
  org: OrgContext,
  query: string,
): Promise<RecentSearch> {
  const userId = org.subject.userId;
  return inTransaction(ctx, async (tx) => {
    await tx.execute(
      sql`SELECT pg_advisory_xact_lock(hashtextextended(${`recent-search:${org.id}:${userId}`}, 0))`,
    );
    await tx
      .delete(rs)
      .where(
        and(
          eq(rs.organizationId, org.id),
          eq(rs.userId, userId),
          sql`lower(${rs.query}) = lower(${query})`,
        ),
      );
    const [row] = await tx
      .insert(rs)
      .values({ organizationId: org.id, userId, query, createdAt: ctx.clock.now() })
      .returning();
    await tx.execute(sql`
      DELETE FROM ${rs}
      WHERE ${rs.organizationId} = ${org.id} AND ${rs.userId} = ${userId}
        AND ${rs.id} NOT IN (
          SELECT ${rs.id} FROM ${rs}
          WHERE ${rs.organizationId} = ${org.id} AND ${rs.userId} = ${userId}
          ORDER BY ${rs.createdAt} DESC, ${rs.id} DESC
          LIMIT ${searchContract.RECENT_SEARCHES_MAX}
        )`);
    return toRecentDto(row!);
  });
}

export async function clearRecentSearches(ctx: AppContext, org: OrgContext): Promise<void> {
  await ctx.db
    .delete(rs)
    .where(and(eq(rs.organizationId, org.id), eq(rs.userId, org.subject.userId)));
}
