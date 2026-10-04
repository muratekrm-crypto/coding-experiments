import { LOCALES, THEMES, type Locale } from '@nexus/shared';
import type { InvitationPreview, Me, OrgMembershipSummary } from '@nexus/shared/schemas';
import type { CoreDeps } from '../deps.js';
import { NotFoundError } from '../errors.js';
import { iso } from '../presenters.js';

export const ME_SELECT = {
  id: true,
  email: true,
  name: true,
  avatarUrl: true,
  emailVerifiedAt: true,
  pendingEmail: true,
  locale: true,
  timezone: true,
  theme: true,
  weekStartsOn: true,
  createdAt: true,
  passwordHash: true,
} as const;

export interface MeRow {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  emailVerifiedAt: Date | null;
  pendingEmail: string | null;
  locale: string;
  timezone: string;
  theme: string;
  weekStartsOn: number;
  createdAt: Date;
  passwordHash: string | null;
}

export function meDto(u: MeRow): Me {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    avatarUrl: u.avatarUrl,
    emailVerified: u.emailVerifiedAt !== null,
    locale: (LOCALES as readonly string[]).includes(u.locale) ? (u.locale as Locale) : 'en',
    timezone: u.timezone,
    theme: (THEMES as readonly string[]).includes(u.theme) ? (u.theme as Me['theme']) : 'system',
    weekStartsOn: u.weekStartsOn === 0 ? 0 : 1,
    hasPassword: u.passwordHash !== null,
    pendingEmail: u.pendingEmail,
    createdAt: iso(u.createdAt),
  };
}

export async function getMe(deps: CoreDeps, userId: string): Promise<Me> {
  const user = await deps.db.user.findUnique({ where: { id: userId }, select: ME_SELECT });
  if (!user) throw new NotFoundError('User');
  return meDto(user);
}

export async function updateProfile(
  deps: CoreDeps,
  userId: string,
  input: {
    name?: string | undefined;
    locale?: Locale | undefined;
    timezone?: string | undefined;
    theme?: Me['theme'] | undefined;
    weekStartsOn?: 0 | 1 | undefined;
  },
): Promise<Me> {
  const user = await deps.db.user.update({
    where: { id: userId },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.locale !== undefined ? { locale: input.locale } : {}),
      ...(input.timezone !== undefined ? { timezone: input.timezone } : {}),
      ...(input.theme !== undefined ? { theme: input.theme } : {}),
      ...(input.weekStartsOn !== undefined ? { weekStartsOn: input.weekStartsOn } : {}),
    },
    select: ME_SELECT,
  });
  if (input.name !== undefined) {
    // Member search documents carry the display name.
    const memberships = await deps.db.membership.findMany({
      where: { userId },
      select: { id: true, organizationId: true },
    });
    for (const m of memberships) {
      await deps.queues
        .enqueue(
          'search-index',
          'index',
          { orgId: m.organizationId, entityType: 'MEMBER', entityId: m.id },
          { jobId: `member-${m.id}-${Date.now()}` },
        )
        .catch(() => undefined);
    }
  }
  return meDto(user);
}

export async function listMyOrganizations(
  deps: CoreDeps,
  userId: string,
): Promise<OrgMembershipSummary[]> {
  const rows = await deps.db.membership.findMany({
    where: { userId, organization: { deletedAt: null } },
    select: {
      role: true,
      organization: { select: { id: true, name: true, slug: true, icon: true } },
    },
    orderBy: { createdAt: 'asc' },
  });
  return rows.map((r) => ({
    id: r.organization.id,
    name: r.organization.name,
    slug: r.organization.slug,
    icon: r.organization.icon,
    role: r.role,
  }));
}

/** Pending invitations addressed to the user's (verified) email. */
export async function listMyInvitations(
  deps: CoreDeps,
  userId: string,
): Promise<(InvitationPreview & { id: string })[]> {
  const user = await deps.db.user.findUnique({
    where: { id: userId },
    select: { email: true, emailVerifiedAt: true },
  });
  if (!user || !user.emailVerifiedAt) return [];
  const rows = await deps.db.invitation.findMany({
    where: {
      email: user.email,
      status: 'PENDING',
      expiresAt: { gt: deps.now() },
      organization: { deletedAt: null },
    },
    select: {
      id: true,
      role: true,
      email: true,
      expiresAt: true,
      organization: { select: { name: true, slug: true, icon: true } },
      invitedBy: { select: { name: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });
  return rows.map((r) => ({
    id: r.id,
    orgName: r.organization.name,
    orgSlug: r.organization.slug,
    orgIcon: r.organization.icon,
    inviterName: r.invitedBy?.name ?? null,
    role: r.role,
    email: r.email,
    expiresAt: iso(r.expiresAt),
  }));
}

export async function defaultOrgSlug(deps: CoreDeps, userId: string): Promise<string | null> {
  const m = await deps.db.membership.findFirst({
    where: { userId, organization: { deletedAt: null } },
    orderBy: { createdAt: 'asc' },
    select: { organization: { select: { slug: true } } },
  });
  return m?.organization.slug ?? null;
}
