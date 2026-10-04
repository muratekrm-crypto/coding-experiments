import type { SearchEntityType } from '@nexus/shared';
import { isOrgAdmin } from '@nexus/shared/authz';
import type { SearchHit } from '@nexus/shared/schemas';
import { accessibleChannelIds, accessibleSpaceIds, accessibleTeamIds } from '../authz.js';
import type { OrgContext } from '../context.js';
import type { CoreDeps } from '../deps.js';
import { NotFoundError } from '../errors.js';
import { enforceRateLimit, RATE_LIMITS } from '../rate-limit.js';
import type { SearchAccess } from '../search.js';

/*
 * Global search. The caller's access scope (readable teams, spaces and channels) is
 * computed from the same visibility rules as every list endpoint and handed to the
 * provider, which filters inside the query — results the caller cannot open are never
 * returned, ranked or counted.
 */

export async function searchAccess(deps: CoreDeps, ctx: OrgContext): Promise<SearchAccess> {
  const [teamIds, spaceIds, channelIds] = await Promise.all([
    accessibleTeamIds(deps.db, ctx.principal),
    accessibleSpaceIds(deps.db, ctx.principal),
    accessibleChannelIds(deps.db, ctx.principal),
  ]);
  return {
    userId: ctx.principal.userId,
    isAdmin: isOrgAdmin(ctx.principal),
    isGuest: ctx.principal.role === 'GUEST',
    teamIds,
    spaceIds,
    channelIds,
  };
}

export async function search(
  deps: CoreDeps,
  ctx: OrgContext,
  q: {
    q: string;
    types?: SearchEntityType[] | undefined;
    teamId?: string | undefined;
    channelId?: string | undefined;
    limit: number;
  },
): Promise<{ query: string; hits: SearchHit[]; tookMs: number }> {
  await enforceRateLimit(deps.rateLimiter, RATE_LIMITS.search, ctx.principal.userId);
  const started = performance.now();
  const org = await deps.db.organization.findUniqueOrThrow({
    where: { id: ctx.orgId },
    select: { slug: true },
  });
  const access = await searchAccess(deps, ctx);
  if (q.channelId) {
    // Restricting to one channel narrows the scope; it can never widen it.
    if (!access.channelIds.includes(q.channelId)) throw new NotFoundError('Channel');
    access.channelIds = [q.channelId];
  }
  const hits = await deps.search.search({
    orgId: ctx.orgId,
    orgSlug: org.slug,
    text: q.q,
    types: q.types,
    teamId: q.teamId,
    limit: q.limit,
    access,
  });
  const tookMs = Math.round((performance.now() - started) * 10) / 10;
  deps.metrics.increment('search_queries_total');
  deps.metrics.observe('search_duration_seconds', tookMs / 1000);
  return { query: q.q, hits, tookMs };
}
