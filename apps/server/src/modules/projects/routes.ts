import { z } from 'zod';
import {
  orgParams,
  pageOf,
  projectsContract as c,
  userSummarySchema,
} from '@nexus/shared/contracts';
import { defineRoute, type AnyRoute } from '../../http/route';
import { projectAnalytics } from './analytics';
import { projectCalendar } from './calendar';
import { addDependency, listDependencies, removeDependency } from './dependencies';
import { addMember, addTeam, listMembers, listTeams, removeMember, removeTeam } from './membership';
import {
  createMilestone,
  deleteMilestone,
  getMilestone,
  listMilestones,
  moveMilestone,
  updateMilestone,
} from './milestones';
import {
  createProject,
  deleteProject,
  getProject,
  listProjects,
  setArchived,
  updateProject,
} from './service';
import { deleteUpdate, editUpdate, listUpdates, postUpdate } from './updates';

const PROJECTS = ['Projects'];
const MILESTONES = ['Project milestones'];
const UPDATES = ['Project updates'];

const BASE = '/api/v1/orgs/:orgId/projects';
const ONE = `${BASE}/:projectId`;

const detail = z.object({ data: c.projectDetailSchema });
const teamList = z.object({ data: z.array(c.teamRefSchema) });
const memberList = z.object({ data: z.array(userSummarySchema) });
const milestone = z.object({ data: c.milestoneSchema });
const milestoneList = z.object({ data: z.array(c.milestoneSchema) });
const dependencies = z.object({ data: c.projectDependenciesSchema });
const projectUpdate = z.object({ data: c.projectUpdateSchema });

export const projectsRoutes: AnyRoute[] = [
  // ------------------------------------------------------------------------------ projects
  defineRoute({
    method: 'GET',
    url: BASE,
    tags: PROJECTS,
    summary: 'List projects the caller can read',
    description:
      'Filters: status (comma-separated), teamId, leadId, q (name substring), includeArchived. Keyset-paginated.',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: orgParams,
    query: c.listProjectsQuery,
    response: { 200: pageOf(c.projectSchema) },
    handler: async ({ ctx, org, query }) => listProjects(ctx, org, query),
  }),

  defineRoute({
    method: 'POST',
    url: BASE,
    tags: PROJECTS,
    summary: 'Create a project',
    description:
      'The creator and the lead become explicit project members. Teams must be readable by the caller and not archived.',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: orgParams,
    body: c.createProjectBody,
    response: { 201: detail },
    handler: async ({ ctx, org, actor, body, reply }) => {
      const data = await createProject(ctx, org, actor, body);
      reply.code(201);
      return { data };
    },
  }),

  defineRoute({
    method: 'GET',
    url: ONE,
    tags: PROJECTS,
    summary: 'Get a project with teams, members, lead, progress, milestones and dependencies',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: c.projectParams,
    response: { 200: detail },
    handler: async ({ ctx, org, params }) => ({
      data: await getProject(ctx, org, params.projectId),
    }),
  }),

  defineRoute({
    method: 'PATCH',
    url: ONE,
    tags: PROJECTS,
    summary: 'Update a project (partial)',
    description: 'Archived projects are read-only. Date order is validated against stored values.',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: c.projectParams,
    body: c.updateProjectBody,
    response: { 200: detail },
    handler: async ({ ctx, org, actor, params, body }) => ({
      data: await updateProject(ctx, org, actor, params.projectId, body),
    }),
  }),

  defineRoute({
    method: 'DELETE',
    url: ONE,
    tags: PROJECTS,
    summary: 'Permanently delete a project (requires typing its name)',
    description:
      'Milestones, updates, team/member links and dependencies are deleted; issues are kept and detached from the project.',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: c.projectParams,
    body: c.deleteProjectBody,
    response: { 204: z.null() },
    handler: async ({ ctx, org, actor, params, body, meta, reply }) => {
      await deleteProject(ctx, org, actor, params.projectId, body.confirmName, meta);
      reply.code(204);
    },
  }),

  defineRoute({
    method: 'POST',
    url: `${ONE}/archive`,
    tags: PROJECTS,
    summary: 'Archive a project (idempotent)',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: c.projectParams,
    response: { 200: detail },
    handler: async ({ ctx, org, actor, params }) => ({
      data: await setArchived(ctx, org, actor, params.projectId, true),
    }),
  }),

  defineRoute({
    method: 'POST',
    url: `${ONE}/unarchive`,
    tags: PROJECTS,
    summary: 'Unarchive a project (idempotent)',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: c.projectParams,
    response: { 200: detail },
    handler: async ({ ctx, org, actor, params }) => ({
      data: await setArchived(ctx, org, actor, params.projectId, false),
    }),
  }),

  // ------------------------------------------------------------------------ teams/members
  defineRoute({
    method: 'GET',
    url: `${ONE}/teams`,
    tags: PROJECTS,
    summary: 'List the linked teams the caller can read',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: c.projectParams,
    response: { 200: teamList },
    handler: async ({ ctx, org, params }) => ({
      data: await listTeams(ctx, org, params.projectId),
    }),
  }),

  defineRoute({
    method: 'POST',
    url: `${ONE}/teams`,
    tags: PROJECTS,
    summary: 'Link a team to the project (idempotent)',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: c.projectParams,
    body: c.projectTeamBody,
    response: { 200: teamList },
    handler: async ({ ctx, org, actor, params, body }) => ({
      data: await addTeam(ctx, org, actor, params.projectId, body.teamId),
    }),
  }),

  defineRoute({
    method: 'DELETE',
    url: `${ONE}/teams/:teamId`,
    tags: PROJECTS,
    summary: 'Unlink a team from the project',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: c.projectTeamParams,
    response: { 204: z.null() },
    handler: async ({ ctx, org, actor, params, reply }) => {
      await removeTeam(ctx, org, actor, params.projectId, params.teamId);
      reply.code(204);
    },
  }),

  defineRoute({
    method: 'GET',
    url: `${ONE}/members`,
    tags: PROJECTS,
    summary: 'List explicit project members',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: c.projectParams,
    response: { 200: memberList },
    handler: async ({ ctx, org, params }) => ({
      data: await listMembers(ctx, org, params.projectId),
    }),
  }),

  defineRoute({
    method: 'POST',
    url: `${ONE}/members`,
    tags: PROJECTS,
    summary: 'Add an organization member to the project (idempotent)',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: c.projectParams,
    body: c.projectMemberBody,
    response: { 200: memberList },
    handler: async ({ ctx, org, actor, params, body }) => ({
      data: await addMember(ctx, org, actor, params.projectId, body.userId),
    }),
  }),

  defineRoute({
    method: 'DELETE',
    url: `${ONE}/members/:userId`,
    tags: PROJECTS,
    summary: 'Remove a project member (or leave, when userId is yourself)',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: c.projectMemberParams,
    response: { 204: z.null() },
    handler: async ({ ctx, org, actor, params, reply }) => {
      await removeMember(ctx, org, actor, params.projectId, params.userId);
      reply.code(204);
    },
  }),

  // --------------------------------------------------------------------------- milestones
  defineRoute({
    method: 'GET',
    url: `${ONE}/milestones`,
    tags: MILESTONES,
    summary: 'List milestones in display order, with progress',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: c.projectParams,
    response: { 200: milestoneList },
    handler: async ({ ctx, org, params }) => ({
      data: await listMilestones(ctx, org, params.projectId),
    }),
  }),

  defineRoute({
    method: 'POST',
    url: `${ONE}/milestones`,
    tags: MILESTONES,
    summary: 'Create a milestone (appended last)',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: c.projectParams,
    body: c.createMilestoneBody,
    response: { 201: milestone },
    handler: async ({ ctx, org, actor, params, body, reply }) => {
      const data = await createMilestone(ctx, org, actor, params.projectId, body);
      reply.code(201);
      return { data };
    },
  }),

  defineRoute({
    method: 'GET',
    url: `${ONE}/milestones/:milestoneId`,
    tags: MILESTONES,
    summary: 'Get a milestone with progress',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: c.milestoneParams,
    response: { 200: milestone },
    handler: async ({ ctx, org, params }) => ({
      data: await getMilestone(ctx, org, params.projectId, params.milestoneId),
    }),
  }),

  defineRoute({
    method: 'PATCH',
    url: `${ONE}/milestones/:milestoneId`,
    tags: MILESTONES,
    summary: 'Update a milestone (rename, describe, reschedule, complete / reopen)',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: c.milestoneParams,
    body: c.updateMilestoneBody,
    response: { 200: milestone },
    handler: async ({ ctx, org, actor, params, body }) => ({
      data: await updateMilestone(ctx, org, actor, params.projectId, params.milestoneId, body),
    }),
  }),

  defineRoute({
    method: 'DELETE',
    url: `${ONE}/milestones/:milestoneId`,
    tags: MILESTONES,
    summary: 'Delete a milestone (its issues are kept and detached)',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: c.milestoneParams,
    response: { 204: z.null() },
    handler: async ({ ctx, org, actor, params, reply }) => {
      await deleteMilestone(ctx, org, actor, params.projectId, params.milestoneId);
      reply.code(204);
    },
  }),

  defineRoute({
    method: 'POST',
    url: `${ONE}/milestones/:milestoneId/move`,
    tags: MILESTONES,
    summary: 'Move a milestone after another one (afterId null = first)',
    description: 'Returns the full milestone list in its new order.',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: c.milestoneParams,
    body: c.moveMilestoneBody,
    response: { 200: milestoneList },
    handler: async ({ ctx, org, actor, params, body }) => ({
      data: await moveMilestone(
        ctx,
        org,
        actor,
        params.projectId,
        params.milestoneId,
        body.afterId,
      ),
    }),
  }),

  // ------------------------------------------------------------------------- dependencies
  defineRoute({
    method: 'GET',
    url: `${ONE}/dependencies`,
    tags: PROJECTS,
    summary: 'List dependencies in both directions (readable projects only)',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: c.projectParams,
    response: { 200: dependencies },
    handler: async ({ ctx, org, params }) => ({
      data: await listDependencies(ctx, org, params.projectId),
    }),
  }),

  defineRoute({
    method: 'POST',
    url: `${ONE}/dependencies`,
    tags: PROJECTS,
    summary: 'Declare that this project depends on another project',
    description:
      'Rejects self-dependencies and cycles with 422 (`details.reason` = self_dependency | cycle; a cycle lists its path, with ids of projects the caller cannot read replaced by null).',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: c.projectParams,
    body: c.addDependencyBody,
    response: { 201: dependencies },
    handler: async ({ ctx, org, actor, params, body, reply }) => {
      const data = await addDependency(ctx, org, actor, params.projectId, body.dependsOnProjectId);
      reply.code(201);
      return { data };
    },
  }),

  defineRoute({
    method: 'DELETE',
    url: `${ONE}/dependencies/:dependsOnProjectId`,
    tags: PROJECTS,
    summary: 'Remove a dependency',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: c.dependencyParams,
    response: { 204: z.null() },
    handler: async ({ ctx, org, actor, params, reply }) => {
      await removeDependency(ctx, org, actor, params.projectId, params.dependsOnProjectId);
      reply.code(204);
    },
  }),

  // ------------------------------------------------------------------------------ updates
  defineRoute({
    method: 'GET',
    url: `${ONE}/updates`,
    tags: UPDATES,
    summary: 'List project updates, newest first',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: c.projectParams,
    query: c.listProjectUpdatesQuery,
    response: { 200: pageOf(c.projectUpdateSchema) },
    handler: async ({ ctx, org, params, query }) => listUpdates(ctx, org, params.projectId, query),
  }),

  defineRoute({
    method: 'POST',
    url: `${ONE}/updates`,
    tags: UPDATES,
    summary: 'Post a project update (sets the project health)',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: c.projectParams,
    body: c.createProjectUpdateBody,
    response: { 201: projectUpdate },
    handler: async ({ ctx, org, actor, params, body, reply }) => {
      const data = await postUpdate(ctx, org, actor, params.projectId, body);
      reply.code(201);
      return { data };
    },
  }),

  defineRoute({
    method: 'PATCH',
    url: `${ONE}/updates/:updateId`,
    tags: UPDATES,
    summary: 'Edit your own project update',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: c.projectUpdateParams,
    body: c.editProjectUpdateBody,
    response: { 200: projectUpdate },
    handler: async ({ ctx, org, actor, params, body }) => ({
      data: await editUpdate(ctx, org, actor, params.projectId, params.updateId, body),
    }),
  }),

  defineRoute({
    method: 'DELETE',
    url: `${ONE}/updates/:updateId`,
    tags: UPDATES,
    summary: 'Delete a project update (author, or project administrators)',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: c.projectUpdateParams,
    response: { 204: z.null() },
    handler: async ({ ctx, org, actor, params, reply }) => {
      await deleteUpdate(ctx, org, actor, params.projectId, params.updateId);
      reply.code(204);
    },
  }),

  // ---------------------------------------------------------------- analytics / calendar
  defineRoute({
    method: 'GET',
    url: `${ONE}/analytics`,
    tags: PROJECTS,
    summary: 'Issue analytics: counts by state type and assignee, weekly created vs completed',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: c.projectParams,
    query: c.projectAnalyticsQuery,
    response: { 200: z.object({ data: c.projectAnalyticsSchema }) },
    handler: async ({ ctx, org, params, query }) => ({
      data: await projectAnalytics(ctx, org, params.projectId, query),
    }),
  }),

  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/calendar/projects',
    tags: PROJECTS,
    summary: 'Projects and milestones on the calendar between two dates (inclusive)',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: orgParams,
    query: c.projectCalendarQuery,
    response: { 200: c.projectCalendarResponse },
    handler: async ({ ctx, org, query }) => projectCalendar(ctx, org, query),
  }),
];
