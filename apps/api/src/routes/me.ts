import { AuthenticationError, NotFoundError, services, type CoreDeps } from '@nexus/core';
import {
  changeEmailSchema,
  changePasswordSchema,
  createOrgSchema,
  invitationPreviewSchema,
  meSchema,
  opaqueTokenSchema,
  orgMembershipSummarySchema,
  orgSchema,
  revokeAllSessionsSchema,
  sessionSchema,
  updateProfileSchema,
} from '@nexus/shared/schemas';
import { z } from 'zod';
import { actorFor, clearSessionCookies, resolveOrgContext } from '../http/auth.js';
import { route, type AnyRoute } from '../http/route.js';
import { meta } from './auth.js';

/* The signed-in user's own account: profile, organizations, invitations and sessions. */

export function meRoutes(deps: CoreDeps): AnyRoute[] {
  return [
    route({
      method: 'GET',
      path: '/api/v1/me',
      operationId: 'getMe',
      summary: 'The signed-in user',
      tags: ['Account'],
      auth: 'user',
      response: meSchema,
      handler: async ({ auth }) => services.users.getMe(deps, auth!.userId),
    }),
    route({
      method: 'PATCH',
      path: '/api/v1/me',
      operationId: 'updateMe',
      summary: 'Update profile and preferences (name, language, time zone, theme)',
      tags: ['Account'],
      auth: 'user',
      body: updateProfileSchema,
      response: meSchema,
      handler: async ({ auth, body }) => services.users.updateProfile(deps, auth!.userId, body),
    }),
    route({
      method: 'GET',
      path: '/api/v1/me/organizations',
      operationId: 'listMyOrganizations',
      summary: 'Organizations the user belongs to',
      tags: ['Account'],
      auth: 'user',
      response: z.array(orgMembershipSummarySchema),
      handler: async ({ auth }) => services.users.listMyOrganizations(deps, auth!.userId),
    }),
    route({
      method: 'POST',
      path: '/api/v1/orgs',
      operationId: 'createOrganization',
      summary: 'Create an organization (the caller becomes its owner)',
      tags: ['Organizations'],
      auth: 'user',
      body: createOrgSchema,
      response: orgSchema,
      status: 201,
      handler: async ({ req, auth, body }) => {
        const created = await services.orgs.createOrganization(deps, actorFor(req, auth), body);
        return services.orgs.getOrganization(
          deps,
          await resolveOrgContext(deps, req, auth!, created.id),
        );
      },
    }),
    route({
      method: 'GET',
      path: '/api/v1/me/invitations',
      operationId: 'listMyInvitations',
      summary: 'Pending invitations addressed to the user (verified email only)',
      tags: ['Account'],
      auth: 'user',
      response: z.array(invitationPreviewSchema.extend({ id: z.string() })),
      handler: async ({ auth }) => services.users.listMyInvitations(deps, auth!.userId),
    }),
    route({
      method: 'POST',
      path: '/api/v1/me/invitations/:invitationId/accept',
      operationId: 'acceptMyInvitation',
      summary: 'Accept a pending invitation addressed to the user',
      tags: ['Account'],
      auth: 'user',
      params: z.object({ invitationId: z.uuid() }),
      response: z.object({ orgId: z.string(), orgSlug: z.string() }),
      handler: async ({ req, auth, params }) =>
        services.invitations.acceptInvitationById(deps, params.invitationId, actorFor(req, auth)),
    }),
    route({
      method: 'GET',
      path: '/api/v1/invitations/:token',
      operationId: 'previewInvitation',
      summary: 'Public preview of an invitation (organization, inviter, role)',
      tags: ['Organizations'],
      auth: 'none',
      params: z.object({ token: opaqueTokenSchema }),
      response: invitationPreviewSchema,
      handler: async ({ params }) => services.invitations.previewInvitation(deps, params.token),
    }),
    route({
      method: 'POST',
      path: '/api/v1/invitations/:token/accept',
      operationId: 'acceptInvitation',
      summary: 'Accept an invitation with the emailed token',
      tags: ['Organizations'],
      auth: 'user',
      params: z.object({ token: opaqueTokenSchema }),
      response: z.object({ orgId: z.string(), orgSlug: z.string() }),
      handler: async ({ req, auth, params }) =>
        services.invitations.acceptInvitation(deps, params.token, actorFor(req, auth)),
    }),
    route({
      method: 'POST',
      path: '/api/v1/me/password',
      operationId: 'changePassword',
      summary: 'Change password (other sessions are signed out)',
      tags: ['Account'],
      auth: 'user',
      body: changePasswordSchema,
      handler: async ({ req, auth, body }) => {
        if (auth?.kind !== 'session')
          throw new AuthenticationError('UNAUTHENTICATED', 'Session required');
        await services.auth.changePassword(deps, auth.userId, auth.sessionId, body, meta(req));
      },
    }),
    route({
      method: 'POST',
      path: '/api/v1/me/email',
      operationId: 'requestEmailChange',
      summary: 'Request an email change (confirmed via a link sent to the new address)',
      tags: ['Account'],
      auth: 'user',
      body: changeEmailSchema,
      handler: async ({ req, auth, body }) => {
        await services.auth.requestEmailChange(deps, auth!.userId, body, meta(req));
      },
    }),
    route({
      method: 'GET',
      path: '/api/v1/me/sessions',
      operationId: 'listSessions',
      summary: 'Active sessions (devices)',
      tags: ['Account'],
      auth: 'user',
      response: z.array(sessionSchema),
      handler: async ({ auth }) =>
        services.sessions.listSessions(
          deps,
          auth!.userId,
          auth?.kind === 'session' ? auth.sessionId : null,
        ),
    }),
    route({
      method: 'DELETE',
      path: '/api/v1/me/sessions/:sessionId',
      operationId: 'revokeSession',
      summary: 'Sign out one session',
      tags: ['Account'],
      auth: 'user',
      params: z.object({ sessionId: z.uuid() }),
      handler: async ({ reply, auth, params }) => {
        // Only the user's own sessions; others are indistinguishable from missing ones.
        const owned = await deps.db.session.findFirst({
          where: { id: params.sessionId, userId: auth!.userId, revokedAt: null },
          select: { id: true },
        });
        if (!owned) throw new NotFoundError('Session');
        await services.sessions.revokeSession(deps, params.sessionId, 'user_revoked');
        if (auth?.kind === 'session' && auth.sessionId === params.sessionId)
          clearSessionCookies(reply, deps.config);
      },
    }),
    route({
      method: 'POST',
      path: '/api/v1/me/sessions/revoke-all',
      operationId: 'revokeAllSessions',
      summary: 'Sign out every other session (optionally this one too)',
      tags: ['Account'],
      auth: 'user',
      body: revokeAllSessionsSchema,
      response: z.object({ revoked: z.number().int() }),
      handler: async ({ reply, auth, body }) => {
        const current = auth?.kind === 'session' ? auth.sessionId : null;
        const revoked = await services.sessions.revokeUserSessions(deps, auth!.userId, {
          exceptSessionId: body.includeCurrent ? null : current,
          reason: 'user_revoked_all',
        });
        if (body.includeCurrent) clearSessionCookies(reply, deps.config);
        return { revoked };
      },
    }),
  ];
}
