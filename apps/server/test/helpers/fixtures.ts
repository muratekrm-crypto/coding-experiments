import { and, eq } from 'drizzle-orm';
import type { OrgRole } from '@nexus/shared';
import { schema } from '@nexus/db';
import { apiClient, registerUser, type TestApp, type TestUser } from './app';

export interface OrgFixture {
  orgId: string;
  slug: string;
  /** Default team / space / channel provisioned with the org. */
  teamId: string;
  spaceId: string;
  channelId: string;
  owner: TestUser;
  admin: TestUser;
  member: TestUser;
  guest: TestUser;
  viewer: TestUser;
  /** Registered user who is NOT a member of this org. */
  outsider: TestUser;
  byRole: Record<OrgRole | 'none', TestUser>;
}

let orgSeq = 0;

/**
 * An organization populated with one user per role plus an outsider. Membership rows are
 * inserted directly (the invitation flow has its own tests) to keep suites fast.
 */
export async function createOrgFixture(t: TestApp, name = 'Fixture Org'): Promise<OrgFixture> {
  const [owner, admin, member, guest, viewer, outsider] = await Promise.all(
    ['owner', 'admin', 'member', 'guest', 'viewer', 'outsider'].map((r) =>
      registerUser(t.app, { name: `${r[0]!.toUpperCase()}${r.slice(1)} User` }),
    ),
  );
  orgSeq += 1;
  const res = await apiClient(t.app)
    .as(owner!)
    .post('/api/v1/orgs', {
      name: `${name} ${process.env.VITEST_POOL_ID ?? 0}-${orgSeq}-${Date.now().toString(36)}`,
    });
  if (res.statusCode !== 201) throw new Error(`org create failed: ${res.body}`);
  const org = res.json().data as { id: string; slug: string };
  for (const [user, role] of [
    [admin, 'admin'],
    [member, 'member'],
    [guest, 'guest'],
    [viewer, 'viewer'],
  ] as const) {
    await t.ctx.db
      .insert(schema.memberships)
      .values({ organizationId: org.id, userId: user!.id, role });
  }
  const [team] = await t.ctx.db
    .select({ id: schema.teams.id })
    .from(schema.teams)
    .where(eq(schema.teams.organizationId, org.id))
    .limit(1);
  const [space] = await t.ctx.db
    .select({ id: schema.spaces.id })
    .from(schema.spaces)
    .where(eq(schema.spaces.organizationId, org.id))
    .limit(1);
  const [channel] = await t.ctx.db
    .select({ id: schema.channels.id })
    .from(schema.channels)
    .where(and(eq(schema.channels.organizationId, org.id), eq(schema.channels.name, 'general')))
    .limit(1);
  return {
    orgId: org.id,
    slug: org.slug,
    teamId: team!.id,
    spaceId: space!.id,
    channelId: channel!.id,
    owner: owner!,
    admin: admin!,
    member: member!,
    guest: guest!,
    viewer: viewer!,
    outsider: outsider!,
    byRole: {
      owner: owner!,
      admin: admin!,
      member: member!,
      guest: guest!,
      viewer: viewer!,
      none: outsider!,
    },
  };
}

/** Add a user to a team directly. */
export async function addTeamMember(
  t: TestApp,
  orgId: string,
  teamId: string,
  userId: string,
  role: 'lead' | 'member' = 'member',
) {
  await t.ctx.db
    .insert(schema.teamMembers)
    .values({ teamId, userId, organizationId: orgId, role })
    .onConflictDoNothing();
}
