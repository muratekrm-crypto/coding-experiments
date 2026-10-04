import { services, type CoreDeps } from '@nexus/core';
import {
  activityQuerySchema,
  activitySchema,
  createMilestoneSchema,
  createProjectDependencySchema,
  createProjectSchema,
  createProjectUpdateSchema,
  listProjectsQuerySchema,
  milestoneSchema,
  pageInfoSchema,
  projectDependencySchema,
  projectSchema,
  projectUpdateSchema,
  setProjectMembersSchema,
  updateMilestoneSchema,
  updateProjectSchema,
} from '@nexus/shared/schemas';
import { z } from 'zod';
import { orgAnd, orgParam, route, type AnyRoute } from '../http/route.js';

const P = '/api/v1/orgs/:org';
const page = <T extends z.ZodType>(item: T) =>
  z.object({ data: z.array(item), pageInfo: pageInfoSchema });
const projectParams = orgAnd({ projectId: z.uuid() });

export function projectRoutes(deps: CoreDeps): AnyRoute[] {
  return [
    route({
      method: 'GET',
      path: `${P}/projects`,
      operationId: 'listProjects',
      summary: 'Projects visible to the viewer, with progress',
      tags: ['Projects'],
      auth: 'org',
      params: orgParam,
      query: listProjectsQuerySchema,
      response: page(projectSchema),
      handler: async ({ org, query }) => services.projects.listProjects(deps, org, query),
    }),
    route({
      method: 'POST',
      path: `${P}/projects`,
      operationId: 'createProject',
      summary: 'Create a project',
      tags: ['Projects'],
      auth: 'org',
      params: orgParam,
      body: createProjectSchema,
      response: projectSchema,
      status: 201,
      handler: async ({ org, body }) => services.projects.createProject(deps, org, body),
    }),
    route({
      method: 'GET',
      path: `${P}/projects/:projectId`,
      operationId: 'getProject',
      summary: 'Project details',
      tags: ['Projects'],
      auth: 'org',
      params: projectParams,
      response: projectSchema,
      handler: async ({ org, params }) => services.projects.getProject(deps, org, params.projectId),
    }),
    route({
      method: 'PATCH',
      path: `${P}/projects/:projectId`,
      operationId: 'updateProject',
      summary: 'Update a project',
      tags: ['Projects'],
      auth: 'org',
      params: projectParams,
      body: updateProjectSchema,
      response: projectSchema,
      handler: async ({ org, params, body }) =>
        services.projects.updateProject(deps, org, params.projectId, body),
    }),
    route({
      method: 'PUT',
      path: `${P}/projects/:projectId/members`,
      operationId: 'setProjectMembers',
      summary: 'Replace the project member list',
      tags: ['Projects'],
      auth: 'org',
      params: projectParams,
      body: setProjectMembersSchema,
      response: projectSchema,
      handler: async ({ org, params, body }) =>
        services.projects.setProjectMembers(deps, org, params.projectId, body.memberIds),
    }),
    route({
      method: 'POST',
      path: `${P}/projects/:projectId/archive`,
      operationId: 'archiveProject',
      summary: 'Archive or unarchive a project',
      tags: ['Projects'],
      auth: 'org',
      params: projectParams,
      body: z.strictObject({ archived: z.boolean() }),
      response: projectSchema,
      handler: async ({ org, params, body }) =>
        services.projects.setProjectArchived(deps, org, params.projectId, body.archived),
    }),
    route({
      method: 'DELETE',
      path: `${P}/projects/:projectId`,
      operationId: 'deleteProject',
      summary: 'Move a project to the trash (issues keep existing)',
      tags: ['Projects'],
      auth: 'org',
      params: projectParams,
      handler: async ({ org, params }) =>
        services.projects.deleteProject(deps, org, params.projectId),
    }),
    route({
      method: 'POST',
      path: `${P}/projects/:projectId/restore`,
      operationId: 'restoreProject',
      summary: 'Restore a project from the trash',
      tags: ['Projects'],
      auth: 'org',
      params: projectParams,
      response: projectSchema,
      handler: async ({ org, params }) =>
        services.projects.restoreProject(deps, org, params.projectId),
    }),
    route({
      method: 'GET',
      path: `${P}/projects/:projectId/activity`,
      operationId: 'listProjectActivity',
      summary: 'Project history',
      tags: ['Projects'],
      auth: 'org',
      params: projectParams,
      query: activityQuerySchema,
      response: page(activitySchema),
      handler: async ({ org, params, query }) =>
        services.projects.projectActivity(deps, org, params.projectId, query),
    }),
    route({
      method: 'GET',
      path: `${P}/projects/:projectId/analytics`,
      operationId: 'getProjectAnalytics',
      summary: 'Burn-up and breakdowns for the project analytics view',
      tags: ['Projects'],
      auth: 'org',
      params: projectParams,
      query: z.object({ days: z.coerce.number().int().min(7).max(365).default(30) }),
      response: z.object({
        projectId: z.string(),
        burnup: z.array(z.object({ date: z.string(), scope: z.number(), completed: z.number() })),
        byAssignee: z.array(
          z.object({
            userId: z.string().nullable(),
            name: z.string(),
            total: z.number(),
            completed: z.number(),
          }),
        ),
        progress: z
          .object({
            total: z.number(),
            completed: z.number(),
            started: z.number(),
            canceled: z.number(),
            percent: z.number(),
          })
          .optional(),
      }),
      handler: async ({ org, params, query }) =>
        services.projects.projectAnalytics(deps, org, params.projectId, query.days),
    }),
    // ---------------------------------------------------------------- milestones
    route({
      method: 'GET',
      path: `${P}/projects/:projectId/milestones`,
      operationId: 'listMilestones',
      summary: 'Milestones with progress',
      tags: ['Projects'],
      auth: 'org',
      params: projectParams,
      response: z.array(milestoneSchema),
      handler: async ({ org, params }) =>
        services.projects.listMilestones(deps, org, params.projectId),
    }),
    route({
      method: 'POST',
      path: `${P}/projects/:projectId/milestones`,
      operationId: 'createMilestone',
      summary: 'Add a milestone',
      tags: ['Projects'],
      auth: 'org',
      params: projectParams,
      body: createMilestoneSchema,
      response: z.array(milestoneSchema),
      status: 201,
      handler: async ({ org, params, body }) =>
        services.projects.createMilestone(deps, org, params.projectId, body),
    }),
    route({
      method: 'PATCH',
      path: `${P}/milestones/:milestoneId`,
      operationId: 'updateMilestone',
      summary: 'Update a milestone',
      tags: ['Projects'],
      auth: 'org',
      params: orgAnd({ milestoneId: z.uuid() }),
      body: updateMilestoneSchema,
      response: z.array(milestoneSchema),
      handler: async ({ org, params, body }) =>
        services.projects.updateMilestone(deps, org, params.milestoneId, body),
    }),
    route({
      method: 'DELETE',
      path: `${P}/milestones/:milestoneId`,
      operationId: 'deleteMilestone',
      summary: 'Delete a milestone (its issues stay in the project)',
      tags: ['Projects'],
      auth: 'org',
      params: orgAnd({ milestoneId: z.uuid() }),
      handler: async ({ org, params }) =>
        services.projects.deleteMilestone(deps, org, params.milestoneId),
    }),
    // ---------------------------------------------------------------- dependencies
    route({
      method: 'GET',
      path: `${P}/projects/:projectId/dependencies`,
      operationId: 'listProjectDependencies',
      summary: 'Projects this project depends on',
      tags: ['Projects'],
      auth: 'org',
      params: projectParams,
      response: z.array(projectDependencySchema),
      handler: async ({ org, params }) =>
        services.projects.listProjectDependencies(deps, org, params.projectId),
    }),
    route({
      method: 'POST',
      path: `${P}/projects/:projectId/dependencies`,
      operationId: 'addProjectDependency',
      summary: 'Add a dependency (cycles are rejected)',
      tags: ['Projects'],
      auth: 'org',
      params: projectParams,
      body: createProjectDependencySchema,
      status: 201,
      handler: async ({ org, params, body }) =>
        services.projects.addProjectDependency(
          deps,
          org,
          params.projectId,
          body.dependsOnProjectId,
        ),
    }),
    route({
      method: 'DELETE',
      path: `${P}/project-dependencies/:dependencyId`,
      operationId: 'removeProjectDependency',
      summary: 'Remove a dependency',
      tags: ['Projects'],
      auth: 'org',
      params: orgAnd({ dependencyId: z.uuid() }),
      handler: async ({ org, params }) =>
        services.projects.removeProjectDependency(deps, org, params.dependencyId),
    }),
    // ---------------------------------------------------------------- updates
    route({
      method: 'GET',
      path: `${P}/projects/:projectId/updates`,
      operationId: 'listProjectUpdates',
      summary: 'Status updates (health reports)',
      tags: ['Projects'],
      auth: 'org',
      params: projectParams,
      response: z.array(projectUpdateSchema),
      handler: async ({ org, params }) =>
        services.projects.listProjectUpdates(deps, org, params.projectId),
    }),
    route({
      method: 'POST',
      path: `${P}/projects/:projectId/updates`,
      operationId: 'postProjectUpdate',
      summary: 'Post a status update (sets project health)',
      tags: ['Projects'],
      auth: 'org',
      params: projectParams,
      body: createProjectUpdateSchema,
      response: projectUpdateSchema,
      status: 201,
      handler: async ({ org, params, body }) =>
        services.projects.postProjectUpdate(deps, org, params.projectId, body),
    }),
    route({
      method: 'DELETE',
      path: `${P}/project-updates/:updateId`,
      operationId: 'deleteProjectUpdate',
      summary: 'Delete a status update',
      tags: ['Projects'],
      auth: 'org',
      params: orgAnd({ updateId: z.uuid() }),
      handler: async ({ org, params }) =>
        services.projects.deleteProjectUpdate(deps, org, params.updateId),
    }),
  ];
}
