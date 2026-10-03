import { z } from 'zod';
import { teamsContract, workflowsContract as wf } from '@nexus/shared/contracts';
import { defineRoute, type AnyRoute } from '../../http/route';
import * as workflow from './workflow';

const TAG = ['Workflow states'];
const statesResponse = z.object({ data: z.array(wf.workflowStateSchema) });
const stateResponse = z.object({ data: wf.workflowStateSchema });

export const workflowRoutes: AnyRoute[] = [
  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/teams/:teamId/states',
    tags: TAG,
    summary: "List a team's workflow states (canonical order: type group, then position)",
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: teamsContract.teamParams,
    response: { 200: statesResponse },
    handler: async ({ ctx, org, params }) => ({
      data: await workflow.listStates(ctx, org, params.teamId),
    }),
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/orgs/:orgId/teams/:teamId/states',
    tags: TAG,
    summary: 'Add a workflow state (team managers)',
    description:
      'The resulting workflow is validated as a whole: 422 with details.violations when invalid, 409 on a duplicate name.',
    auth: 'required',
    org: true,
    params: teamsContract.teamParams,
    body: wf.createWorkflowStateBody,
    response: { 201: stateResponse },
    handler: async ({ ctx, org, params, body, reply }) => {
      const data = await workflow.createState(ctx, org, params.teamId, body);
      reply.code(201);
      return { data };
    },
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/orgs/:orgId/teams/:teamId/states/reorder',
    tags: TAG,
    summary: "Reorder a team's workflow states (every state id exactly once)",
    auth: 'required',
    org: true,
    params: teamsContract.teamParams,
    body: wf.reorderWorkflowStatesBody,
    response: { 200: statesResponse },
    handler: async ({ ctx, org, params, body }) => ({
      data: await workflow.reorderStates(ctx, org, params.teamId, body.stateIds),
    }),
  }),

  defineRoute({
    method: 'PATCH',
    url: '/api/v1/orgs/:orgId/teams/:teamId/states/:stateId',
    tags: TAG,
    summary: 'Rename, recolor, retype or move a workflow state (team managers)',
    description:
      "Retyping moves the state's issues into the new status category in the same transaction (lifecycle timestamps adjusted, issue.updated emitted with changedFields ['stateType']).",
    auth: 'required',
    org: true,
    params: wf.workflowStateParams,
    body: wf.updateWorkflowStateBody,
    response: { 200: stateResponse },
    handler: async ({ ctx, org, actor, params, body }) => ({
      data: await workflow.updateState(ctx, org, actor, params.teamId, params.stateId, body),
    }),
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/orgs/:orgId/teams/:teamId/states/:stateId/default',
    tags: TAG,
    summary: 'Make a backlog/unstarted state the default for new issues',
    auth: 'required',
    org: true,
    params: wf.workflowStateParams,
    response: { 200: statesResponse },
    handler: async ({ ctx, org, params }) => ({
      data: await workflow.setDefaultState(ctx, org, params.teamId, params.stateId),
    }),
  }),

  defineRoute({
    method: 'DELETE',
    url: '/api/v1/orgs/:orgId/teams/:teamId/states/:stateId',
    tags: TAG,
    summary: 'Delete a workflow state, moving its issues to a replacement state',
    description:
      'replacementStateId is required when issues (including archived ones) use the state; they are moved in the same transaction and emit issue.updated.',
    auth: 'required',
    org: true,
    params: wf.workflowStateParams,
    query: wf.deleteWorkflowStateQuery,
    response: { 200: z.object({ data: z.object({ movedIssues: z.number().int() }) }) },
    handler: async ({ ctx, org, actor, params, query }) => ({
      data: await workflow.deleteState(
        ctx,
        org,
        actor,
        params.teamId,
        params.stateId,
        query.replacementStateId,
      ),
    }),
  }),
];
