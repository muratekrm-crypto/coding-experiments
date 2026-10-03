import { and, eq, isNull } from 'drizzle-orm';
import { schema } from '@nexus/db';
import type { AppContext } from '../context';
import { NotFoundError } from '../lib/errors';
import type { OrgContext } from '../http/route';
import type { Principal } from '../auth/principal';

/**
 * Resolve the caller's membership in `orgId`. Non-members (and API keys bound to another org)
 * get a 404 — the existence of other tenants is never revealed.
 */
export async function loadOrgContext(
  ctx: Pick<AppContext, 'db'>,
  principal: Principal,
  orgId: string,
): Promise<OrgContext> {
  if (principal.apiKey && principal.apiKey.organizationId !== orgId)
    throw new NotFoundError('Organization');
  const [row] = await ctx.db
    .select({
      id: schema.organizations.id,
      slug: schema.organizations.slug,
      name: schema.organizations.name,
      role: schema.memberships.role,
    })
    .from(schema.memberships)
    .innerJoin(schema.organizations, eq(schema.organizations.id, schema.memberships.organizationId))
    .where(
      and(
        eq(schema.memberships.organizationId, orgId),
        eq(schema.memberships.userId, principal.userId),
        isNull(schema.organizations.deletedAt),
      ),
    )
    .limit(1);
  if (!row) throw new NotFoundError('Organization');
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    role: row.role,
    subject: {
      userId: principal.userId,
      role: row.role,
      ...(principal.apiKey ? { scopes: principal.apiKey.scopes } : {}),
    },
  };
}
