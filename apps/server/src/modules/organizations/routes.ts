import { z } from 'zod';
import {
  accountInvitationParams,
  accountInvitationSchema,
  changeRoleBody,
  createInvitationBody,
  createOrganizationBody,
  deleteOrganizationBody,
  invitationAcceptedSchema,
  invitationPreviewSchema,
  invitationSchema,
  listMembersQuery,
  memberSchema,
  membershipSummarySchema,
  okResponse,
  orgParams,
  organizationSchema,
  pageOf,
  transferOwnershipBody,
  updateOrganizationBody,
  uuidSchema,
} from '@nexus/shared/contracts';
import { and, eq, isNull } from 'drizzle-orm';
import { schema } from '@nexus/db';
import { defineRoute, type AnyRoute } from '../../http/route';
import { RATE_LIMITS } from '../../lib/rate-limit';
import { NotFoundError } from '../../lib/errors';
import { listMemberships } from '../../auth/service';
import { loadOrgContext } from '../../authz/org-context';
import * as invitations from './invitations';
import * as orgs from './service';

const TAG = ['Organizations'];
const MEMBERS = ['Members'];
const INVITES = ['Invitations'];
const tokenBody = z.object({ token: z.string().min(16).max(512) }).strict();

export const organizationsRoutes: AnyRoute[] = [
  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs',
    tags: TAG,
    summary: 'List organizations the caller belongs to',
    auth: 'required',
    allowApiKey: true,
    response: { 200: z.object({ data: z.array(membershipSummarySchema) }) },
    handler: async ({ ctx, principal }) => {
      const rows = await listMemberships(ctx.db, principal.userId);
      return {
        data: principal.apiKey
          ? rows.filter((r) => r.organizationId === principal.apiKey!.organizationId)
          : rows,
      };
    },
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/orgs',
    tags: TAG,
    summary: 'Create an organization (the caller becomes its owner)',
    auth: 'required',
    body: createOrganizationBody,
    response: { 201: z.object({ data: organizationSchema }) },
    handler: async ({ ctx, principal, body, meta, reply }) => {
      const row = await orgs.createOrganization(ctx, principal, body, meta);
      reply.code(201);
      return { data: await orgs.toOrganizationDto(ctx.db, row, 'owner') };
    },
  }),

  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/by-slug/:slug',
    tags: TAG,
    summary: 'Resolve an organization by slug (members only)',
    auth: 'required',
    allowApiKey: true,
    params: z.object({ slug: z.string().min(1).max(64) }),
    response: { 200: z.object({ data: organizationSchema }) },
    handler: async ({ ctx, principal, params }) => {
      const [row] = await ctx.db
        .select()
        .from(schema.organizations)
        .where(
          and(
            eq(schema.organizations.slug, params.slug.toLowerCase()),
            isNull(schema.organizations.deletedAt),
          ),
        )
        .limit(1);
      if (!row) throw new NotFoundError('Organization');
      const org = await loadOrgContext(ctx, principal, row.id);
      return { data: await orgs.toOrganizationDto(ctx.db, row, org.role) };
    },
  }),

  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId',
    tags: TAG,
    summary: 'Get an organization',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: orgParams,
    response: { 200: z.object({ data: organizationSchema }) },
    handler: async ({ ctx, org }) => ({
      data: await orgs.toOrganizationDto(ctx.db, await orgs.getOrg(ctx.db, org.id), org.role),
    }),
  }),

  defineRoute({
    method: 'PATCH',
    url: '/api/v1/orgs/:orgId',
    tags: TAG,
    summary: 'Rename / change slug, icon or settings (admin)',
    auth: 'required',
    org: true,
    params: orgParams,
    body: updateOrganizationBody,
    response: { 200: z.object({ data: organizationSchema }) },
    handler: async ({ ctx, org, actor, body, meta }) => ({
      data: await orgs.toOrganizationDto(
        ctx.db,
        await orgs.updateOrganization(ctx, org, actor, body, meta),
        org.role,
      ),
    }),
  }),

  defineRoute({
    method: 'DELETE',
    url: '/api/v1/orgs/:orgId',
    tags: TAG,
    summary: 'Delete an organization (owner; requires typing the slug)',
    description:
      'The organization becomes inaccessible immediately and is permanently purged after 30 days.',
    auth: 'required',
    org: true,
    allowApiKey: false,
    params: orgParams,
    body: deleteOrganizationBody,
    response: { 204: z.null() },
    handler: async ({ ctx, org, actor, body, meta, reply }) => {
      await orgs.deleteOrganization(ctx, org, actor, body.confirmSlug, meta);
      reply.code(204);
    },
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/orgs/:orgId/transfer-ownership',
    tags: TAG,
    summary: 'Transfer ownership to another admin or member (owner; password required)',
    auth: 'required',
    org: true,
    allowApiKey: false,
    params: orgParams,
    body: transferOwnershipBody,
    // The password check must not become an unthrottled guessing oracle for a stolen session.
    rateLimit: [{ rule: RATE_LIMITS.passwordConfirmUser, by: 'principal' }],
    response: { 200: okResponse },
    handler: async ({ ctx, org, principal, body, meta }) => {
      await orgs.transferOwnership(ctx, org, principal, body, meta);
      return { ok: true as const };
    },
  }),

  // -------------------------------------------------------------------------- members
  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/members',
    tags: MEMBERS,
    summary: 'List members (emails are hidden from guests and viewers)',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: orgParams,
    query: listMembersQuery,
    response: { 200: pageOf(memberSchema) },
    handler: async ({ ctx, org, query }) => orgs.listMembers(ctx, org, query),
  }),

  defineRoute({
    method: 'PATCH',
    url: '/api/v1/orgs/:orgId/members/:userId',
    tags: MEMBERS,
    summary: "Change a member's role",
    auth: 'required',
    org: true,
    params: z.object({ orgId: uuidSchema, userId: uuidSchema }),
    body: changeRoleBody,
    response: { 200: z.object({ data: memberSchema }) },
    handler: async ({ ctx, org, actor, params, body, meta }) => ({
      data: await orgs.changeMemberRole(ctx, org, actor, params.userId, body.role, meta),
    }),
  }),

  defineRoute({
    method: 'DELETE',
    url: '/api/v1/orgs/:orgId/members/:userId',
    tags: MEMBERS,
    summary: 'Remove a member (or leave, when userId is yourself)',
    description:
      "Removes team/project/space/channel memberships and revokes the member's API keys for this organization. Authored content is kept.",
    auth: 'required',
    org: true,
    params: z.object({ orgId: uuidSchema, userId: uuidSchema }),
    response: { 204: z.null() },
    handler: async ({ ctx, org, actor, params, meta, reply }) => {
      await orgs.removeMember(ctx, org, actor, params.userId, meta);
      reply.code(204);
    },
  }),

  // ---------------------------------------------------------------------- invitations
  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/invitations',
    tags: INVITES,
    summary: 'List pending invitations',
    auth: 'required',
    org: true,
    params: orgParams,
    response: { 200: z.object({ data: z.array(invitationSchema) }) },
    handler: async ({ ctx, org }) => ({ data: await invitations.listInvitations(ctx, org) }),
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/orgs/:orgId/invitations',
    tags: INVITES,
    summary: 'Invite someone by email',
    auth: 'required',
    org: true,
    params: orgParams,
    body: createInvitationBody,
    rateLimit: [{ rule: RATE_LIMITS.inviteOrg, by: 'org' }],
    response: { 201: z.object({ data: invitationSchema }) },
    handler: async ({ ctx, org, principal, actor, body, meta, reply }) => {
      const data = await invitations.createInvitation(ctx, org, principal, actor, body, meta);
      reply.code(201);
      return { data };
    },
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/orgs/:orgId/invitations/:invitationId/resend',
    tags: INVITES,
    summary: 'Resend an invitation (issues a new link and extends expiry)',
    auth: 'required',
    org: true,
    params: z.object({ orgId: uuidSchema, invitationId: uuidSchema }),
    rateLimit: [{ rule: RATE_LIMITS.inviteOrg, by: 'org' }],
    response: { 200: z.object({ data: invitationSchema }) },
    handler: async ({ ctx, org, principal, actor, params, meta }) => ({
      data: await invitations.resendInvitation(
        ctx,
        org,
        principal,
        actor,
        params.invitationId,
        meta,
      ),
    }),
  }),

  defineRoute({
    method: 'DELETE',
    url: '/api/v1/orgs/:orgId/invitations/:invitationId',
    tags: INVITES,
    summary: 'Cancel an invitation',
    auth: 'required',
    org: true,
    params: z.object({ orgId: uuidSchema, invitationId: uuidSchema }),
    response: { 204: z.null() },
    handler: async ({ ctx, org, actor, params, meta, reply }) => {
      await invitations.revokeInvitation(ctx, org, actor, params.invitationId, meta);
      reply.code(204);
    },
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/invitations/preview',
    tags: INVITES,
    summary: 'Inspect an invitation token before accepting',
    auth: 'optional',
    body: tokenBody,
    rateLimit: [{ rule: RATE_LIMITS.inviteAcceptIp, by: 'ip' }],
    response: { 200: z.object({ data: invitationPreviewSchema }) },
    handler: async ({ ctx, body, principal }) => ({
      data: await invitations.previewInvitation(ctx, body.token, principal),
    }),
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/invitations/accept',
    tags: INVITES,
    summary: 'Accept an invitation (the signed-in email must match)',
    auth: 'required',
    body: tokenBody,
    rateLimit: [{ rule: RATE_LIMITS.inviteAcceptIp, by: 'ip' }],
    response: { 200: z.object({ data: invitationAcceptedSchema }) },
    handler: async ({ ctx, principal, body, meta }) => ({
      data: await invitations.acceptInvitation(ctx, principal, body.token, meta),
    }),
  }),

  // Account-level (no org context, so API keys — which are org-bound — are rejected).
  defineRoute({
    method: 'GET',
    url: '/api/v1/account/invitations',
    tags: INVITES,
    summary: 'My pending invitations',
    description:
      'Open, unexpired invitations addressed to the signed-in user’s email, for organizations they do not belong to yet. Empty unless the email is verified.',
    auth: 'required',
    response: { 200: z.object({ data: z.array(accountInvitationSchema) }) },
    handler: async ({ ctx, principal }) => ({
      data: await invitations.listAccountInvitations(ctx, principal),
    }),
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/account/invitations/:invitationId/accept',
    tags: INVITES,
    summary: 'Accept one of my invitations',
    description:
      'Same checks and effects as accepting with the emailed token. Requires a verified email (403); another person’s invitation is 404; a revoked, accepted or expired one is 410.',
    auth: 'required',
    params: accountInvitationParams,
    rateLimit: [{ rule: RATE_LIMITS.inviteAcceptIp, by: 'ip' }],
    response: { 200: z.object({ data: invitationAcceptedSchema }) },
    handler: async ({ ctx, principal, params, meta }) => ({
      data: await invitations.acceptAccountInvitation(ctx, principal, params.invitationId, meta),
    }),
  }),
];
