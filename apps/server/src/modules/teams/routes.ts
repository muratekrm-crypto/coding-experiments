import { z } from 'zod';
import { orgParams, pageOf, paginationQuery, teamsContract as tc } from '@nexus/shared/contracts';
import { defineRoute, type AnyRoute } from '../../http/route';
import { configRoutes } from './config-routes';
import * as teams from './service';
import { workflowRoutes } from './workflow-routes';

const TAG = ['Teams'];
const MEMBERS = ['Team members'];
const teamResponse = z.object({ data: tc.teamSchema });
const memberResponse = z.object({ data: tc.teamMemberSchema });

const teamRoutes: AnyRoute[] = [
  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/teams',
    tags: TAG,
    summary: 'List teams the caller can read (with member and issue counts)',
    description:
      'Private teams are listed only for their members and org admins; guests only see teams they belong to.',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: orgParams,
    query: tc.listTeamsQuery,
    response: { 200: z.object({ data: z.array(tc.teamSchema) }) },
    handler: async ({ ctx, org, query }) => ({ data: await teams.listTeams(ctx, org, query) }),
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/orgs/:orgId/teams',
    tags: TAG,
    summary: 'Create a team (the creator becomes its lead; default workflow is provisioned)',
    auth: 'required',
    org: true,
    params: orgParams,
    body: tc.createTeamBody,
    response: { 201: teamResponse },
    handler: async ({ ctx, org, actor, body, reply }) => {
      const data = await teams.createTeam(ctx, org, actor, body);
      reply.code(201);
      return { data };
    },
  }),

  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/teams/:teamId',
    tags: TAG,
    summary: 'Get a team',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: tc.teamParams,
    response: { 200: teamResponse },
    handler: async ({ ctx, org, params }) => ({
      data: await teams.getTeam(ctx, org, params.teamId),
    }),
  }),

  defineRoute({
    method: 'PATCH',
    url: '/api/v1/orgs/:orgId/teams/:teamId',
    tags: TAG,
    summary: 'Update team settings (team managers)',
    description:
      'Changing the key changes every issue identifier of the team. Visibility changes are audited.',
    auth: 'required',
    org: true,
    params: tc.teamParams,
    body: tc.updateTeamBody,
    response: { 200: teamResponse },
    handler: async ({ ctx, org, actor, params, body, meta }) => ({
      data: await teams.updateTeam(ctx, org, actor, params.teamId, body, meta),
    }),
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/orgs/:orgId/teams/:teamId/archive',
    tags: TAG,
    summary: 'Archive a team (read-only until unarchived)',
    auth: 'required',
    org: true,
    params: tc.teamParams,
    response: { 200: teamResponse },
    handler: async ({ ctx, org, actor, params, meta }) => ({
      data: await teams.setTeamArchived(ctx, org, actor, params.teamId, true, meta),
    }),
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/orgs/:orgId/teams/:teamId/unarchive',
    tags: TAG,
    summary: 'Restore an archived team',
    auth: 'required',
    org: true,
    params: tc.teamParams,
    response: { 200: teamResponse },
    handler: async ({ ctx, org, actor, params, meta }) => ({
      data: await teams.setTeamArchived(ctx, org, actor, params.teamId, false, meta),
    }),
  }),

  // ------------------------------------------------------------------------ membership
  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/teams/:teamId/members',
    tags: MEMBERS,
    summary: 'List team members',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: tc.teamParams,
    query: paginationQuery,
    response: { 200: pageOf(tc.teamMemberSchema) },
    handler: async ({ ctx, org, params, query }) =>
      teams.listTeamMembers(ctx, org, params.teamId, query),
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/orgs/:orgId/teams/:teamId/members',
    tags: MEMBERS,
    summary: 'Add an org member to the team (team managers)',
    description: 'Guests and viewers can be added as plain members only (viewers stay read-only).',
    auth: 'required',
    org: true,
    params: tc.teamParams,
    body: tc.addTeamMemberBody,
    response: { 201: memberResponse },
    handler: async ({ ctx, org, actor, params, body, meta, reply }) => {
      const data = await teams.addTeamMember(ctx, org, actor, params.teamId, body, meta);
      reply.code(201);
      return { data };
    },
  }),

  defineRoute({
    method: 'PATCH',
    url: '/api/v1/orgs/:orgId/teams/:teamId/members/:userId',
    tags: MEMBERS,
    summary: 'Make a member a team lead, or demote a lead (team managers)',
    auth: 'required',
    org: true,
    params: tc.teamMemberParams,
    body: tc.updateTeamMemberBody,
    response: { 200: memberResponse },
    handler: async ({ ctx, org, actor, params, body, meta }) => ({
      data: await teams.updateTeamMember(
        ctx,
        org,
        actor,
        params.teamId,
        params.userId,
        body.role,
        meta,
      ),
    }),
  }),

  defineRoute({
    method: 'DELETE',
    url: '/api/v1/orgs/:orgId/teams/:teamId/members/:userId',
    tags: MEMBERS,
    summary: 'Remove a member (team managers), or leave when userId is yourself',
    auth: 'required',
    org: true,
    params: tc.teamMemberParams,
    response: { 204: z.null() },
    handler: async ({ ctx, org, actor, params, meta, reply }) => {
      await teams.removeTeamMember(ctx, org, actor, params.teamId, params.userId, meta);
      reply.code(204);
    },
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/orgs/:orgId/teams/:teamId/join',
    tags: MEMBERS,
    summary: 'Join a public team (org admins may also join private teams)',
    auth: 'required',
    org: true,
    params: tc.teamParams,
    response: { 201: memberResponse },
    handler: async ({ ctx, org, actor, params, meta, reply }) => {
      const data = await teams.joinTeam(ctx, org, actor, params.teamId, meta);
      reply.code(201);
      return { data };
    },
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/orgs/:orgId/teams/:teamId/leave',
    tags: MEMBERS,
    summary: 'Leave a team',
    auth: 'required',
    org: true,
    params: tc.teamParams,
    response: { 204: z.null() },
    handler: async ({ ctx, org, actor, params, meta, reply }) => {
      await teams.removeTeamMember(ctx, org, actor, params.teamId, org.subject.userId, meta);
      reply.code(204);
    },
  }),
];

/** REST routes for the teams module (teams, membership, workflow, labels, templates, fields). */
export const teamsRoutes: AnyRoute[] = [...teamRoutes, ...workflowRoutes, ...configRoutes];
