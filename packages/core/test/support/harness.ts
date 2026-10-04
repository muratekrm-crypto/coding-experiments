import type { OrgRole } from '@nexus/shared';
import { afterAll } from 'vitest';
import { loadPrincipal } from '../../src/authz.js';
import { testConfig } from '../../src/config.js';
import type { Actor, OrgContext } from '../../src/context.js';
import { createRuntime, type CoreDeps, type CoreRuntime } from '../../src/deps.js';
import type { EmailTransport, OutgoingEmail } from '../../src/email/provider.js';
import { MemoryRealtimePublisher } from '../../src/events.js';
import { NoopRateLimiter, type RateLimiter } from '../../src/rate-limit.js';
import { createOrganization } from '../../src/services/orgs.js';

/*
 * Integration-test harness for @nexus/core: a real runtime (PostgreSQL + Redis from the
 * per-worker test databases) with in-memory realtime publishing and captured email.
 * Factories create isolated organizations per test, so tests never share mutable state
 * and can run in any order.
 */

export class CapturingTransport implements EmailTransport {
  readonly name = 'capture';
  readonly storesBodies = true;
  readonly sent: OutgoingEmail[] = [];
  async deliver(email: OutgoingEmail): Promise<{ providerMessageId?: string }> {
    this.sent.push(email);
    return {};
  }
}

export interface TestEnv {
  runtime: CoreRuntime;
  deps: CoreDeps;
  realtime: MemoryRealtimePublisher;
  emails: CapturingTransport;
}

export function setupCore(
  options: {
    rateLimiter?: RateLimiter;
    config?: Record<string, string>;
    queuePrefix?: string;
  } = {},
): TestEnv {
  const realtime = new MemoryRealtimePublisher();
  const emails = new CapturingTransport();
  const runtime = createRuntime(testConfig(options.config), {
    service: 'test',
    realtime,
    emailTransport: emails,
    rateLimiter: options.rateLimiter ?? new NoopRateLimiter(),
    ...(options.queuePrefix ? { queuePrefix: options.queuePrefix } : {}),
  });
  afterAll(async () => {
    await runtime.shutdown();
  });
  return { runtime, deps: runtime.deps, realtime, emails };
}

let counter = 0;
export function uniq(prefix = 'x'): string {
  counter += 1;
  return `${prefix}${Date.now().toString(36)}${process.pid.toString(36)}${counter}`;
}

export interface TestUser {
  id: string;
  email: string;
  name: string;
}

export async function createUser(
  deps: CoreDeps,
  overrides: Partial<Pick<TestUser, 'email' | 'name'>> = {},
): Promise<TestUser> {
  const id = uniq('u');
  const user = await deps.db.user.create({
    data: {
      email: overrides.email ?? `${id}@example.test`,
      name: overrides.name ?? `User ${id}`,
      emailVerifiedAt: new Date(),
    },
    select: { id: true, email: true, name: true },
  });
  return user;
}

export function userActor(userId: string): Actor {
  return { type: 'USER', userId };
}

export async function ctxFor(deps: CoreDeps, userId: string, orgId: string): Promise<OrgContext> {
  const loaded = await loadPrincipal(deps.db, userId, orgId);
  if (!loaded) throw new Error(`user ${userId} is not a member of ${orgId}`);
  return { orgId, principal: loaded.principal, actor: userActor(userId) };
}

export interface TestOrg {
  id: string;
  slug: string;
  owner: TestUser;
  ownerCtx: OrgContext;
  generalTeamId: string;
  spaceId: string;
}

export async function createOrg(deps: CoreDeps, owner?: TestUser): Promise<TestOrg> {
  const user = owner ?? (await createUser(deps));
  const org = await createOrganization(deps, userActor(user.id), { name: `Org ${uniq()}` });
  const team = await deps.db.team.findFirstOrThrow({
    where: { organizationId: org.id, key: 'GEN' },
    select: { id: true },
  });
  const space = await deps.db.space.findFirstOrThrow({
    where: { organizationId: org.id },
    select: { id: true },
  });
  return {
    id: org.id,
    slug: org.slug,
    owner: user,
    ownerCtx: await ctxFor(deps, user.id, org.id),
    generalTeamId: team.id,
    spaceId: space.id,
  };
}

export interface TestMember {
  user: TestUser;
  ctx: OrgContext;
}

/** Adds a new user with `role`; optionally to teams (as MEMBER) as well. */
export async function addMember(
  deps: CoreDeps,
  org: TestOrg,
  role: Exclude<OrgRole, 'OWNER'>,
  teamIds: string[] = [],
): Promise<TestMember> {
  const user = await createUser(deps);
  await deps.db.membership.create({ data: { organizationId: org.id, userId: user.id, role } });
  for (const teamId of teamIds) {
    await deps.db.teamMembership.create({
      data: { organizationId: org.id, teamId, userId: user.id, role: 'MEMBER' },
    });
  }
  return { user, ctx: await ctxFor(deps, user.id, org.id) };
}

/** Refreshes a context after membership changes (principals are snapshots). */
export async function refresh(deps: CoreDeps, ctx: OrgContext): Promise<OrgContext> {
  return ctxFor(deps, ctx.principal.userId, ctx.orgId);
}
