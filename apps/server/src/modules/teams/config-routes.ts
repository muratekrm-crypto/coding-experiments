import { z } from 'zod';
import { labelsContract as lc, orgParams, teamsContract as tc } from '@nexus/shared/contracts';
import { defineRoute, type AnyRoute } from '../../http/route';
import * as customFields from './custom-fields';
import * as labels from './labels';
import * as templates from './templates';

const LABELS = ['Labels'];
const TEMPLATES = ['Issue templates'];
const FIELDS = ['Custom fields'];

const labelResponse = z.object({ data: lc.labelSchema });
const templateResponse = z.object({ data: tc.issueTemplateSchema });
const fieldResponse = z.object({ data: tc.customFieldSchema });

const labelRoutes: AnyRoute[] = [
  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/labels',
    tags: LABELS,
    summary: 'List org-wide labels plus labels of readable teams (or of one team)',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: orgParams,
    query: lc.listLabelsQuery,
    response: { 200: z.object({ data: z.array(lc.labelSchema) }) },
    handler: async ({ ctx, org, query }) => ({ data: await labels.listLabels(ctx, org, query) }),
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/orgs/:orgId/labels',
    tags: LABELS,
    summary: 'Create an org-wide or team label (owners, admins, members)',
    auth: 'required',
    org: true,
    params: orgParams,
    body: lc.createLabelBody,
    response: { 201: labelResponse },
    handler: async ({ ctx, org, body, reply }) => {
      const data = await labels.createLabel(ctx, org, body);
      reply.code(201);
      return { data };
    },
  }),

  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/labels/:labelId',
    tags: LABELS,
    summary: 'Get a label',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: lc.labelParams,
    response: { 200: labelResponse },
    handler: async ({ ctx, org, params }) => ({
      data: await labels.getLabel(ctx, org, params.labelId),
    }),
  }),

  defineRoute({
    method: 'PATCH',
    url: '/api/v1/orgs/:orgId/labels/:labelId',
    tags: LABELS,
    summary: 'Rename / recolor a label (org admins for org-wide labels, team managers otherwise)',
    auth: 'required',
    org: true,
    params: lc.labelParams,
    body: lc.updateLabelBody,
    response: { 200: labelResponse },
    handler: async ({ ctx, org, params, body }) => ({
      data: await labels.updateLabel(ctx, org, params.labelId, body),
    }),
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/orgs/:orgId/labels/:labelId/archive',
    tags: LABELS,
    summary: 'Archive a label (hidden from pickers; existing issue labels are kept)',
    auth: 'required',
    org: true,
    params: lc.labelParams,
    response: { 200: labelResponse },
    handler: async ({ ctx, org, params }) => ({
      data: await labels.updateLabel(ctx, org, params.labelId, { archived: true }),
    }),
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/orgs/:orgId/labels/:labelId/unarchive',
    tags: LABELS,
    summary: 'Restore an archived label',
    auth: 'required',
    org: true,
    params: lc.labelParams,
    response: { 200: labelResponse },
    handler: async ({ ctx, org, params }) => ({
      data: await labels.updateLabel(ctx, org, params.labelId, { archived: false }),
    }),
  }),

  defineRoute({
    method: 'DELETE',
    url: '/api/v1/orgs/:orgId/labels/:labelId',
    tags: LABELS,
    summary: 'Delete a label (removed from every issue)',
    auth: 'required',
    org: true,
    params: lc.labelParams,
    response: { 204: z.null() },
    handler: async ({ ctx, org, params, reply }) => {
      await labels.deleteLabel(ctx, org, params.labelId);
      reply.code(204);
    },
  }),
];

const templateRoutes: AnyRoute[] = [
  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/teams/:teamId/templates',
    tags: TEMPLATES,
    summary: "List a team's issue templates",
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: tc.teamParams,
    response: { 200: z.object({ data: z.array(tc.issueTemplateSchema) }) },
    handler: async ({ ctx, org, params }) => ({
      data: await templates.listTemplates(ctx, org, params.teamId),
    }),
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/orgs/:orgId/teams/:teamId/templates',
    tags: TEMPLATES,
    summary: 'Create an issue template (owners, admins, members who can read the team)',
    auth: 'required',
    org: true,
    params: tc.teamParams,
    body: tc.createIssueTemplateBody,
    response: { 201: templateResponse },
    handler: async ({ ctx, org, params, body, reply }) => {
      const data = await templates.createTemplate(ctx, org, params.teamId, body);
      reply.code(201);
      return { data };
    },
  }),

  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/teams/:teamId/templates/:templateId',
    tags: TEMPLATES,
    summary: 'Get an issue template',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: tc.templateParams,
    response: { 200: templateResponse },
    handler: async ({ ctx, org, params }) => ({
      data: await templates.getTemplate(ctx, org, params.teamId, params.templateId),
    }),
  }),

  defineRoute({
    method: 'PATCH',
    url: '/api/v1/orgs/:orgId/teams/:teamId/templates/:templateId',
    tags: TEMPLATES,
    summary: 'Edit an issue template (its creator or team managers)',
    auth: 'required',
    org: true,
    params: tc.templateParams,
    body: tc.updateIssueTemplateBody,
    response: { 200: templateResponse },
    handler: async ({ ctx, org, params, body }) => ({
      data: await templates.updateTemplate(ctx, org, params.teamId, params.templateId, body),
    }),
  }),

  defineRoute({
    method: 'DELETE',
    url: '/api/v1/orgs/:orgId/teams/:teamId/templates/:templateId',
    tags: TEMPLATES,
    summary: 'Delete an issue template (its creator or team managers)',
    auth: 'required',
    org: true,
    params: tc.templateParams,
    response: { 204: z.null() },
    handler: async ({ ctx, org, params, reply }) => {
      await templates.deleteTemplate(ctx, org, params.teamId, params.templateId);
      reply.code(204);
    },
  }),
];

const customFieldRoutes: AnyRoute[] = [
  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/custom-fields',
    tags: FIELDS,
    summary: 'List org-wide custom fields plus those of readable teams (or of one team)',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: orgParams,
    query: tc.listCustomFieldsQuery,
    response: { 200: z.object({ data: z.array(tc.customFieldSchema) }) },
    handler: async ({ ctx, org, query }) => ({
      data: await customFields.listCustomFields(ctx, org, query),
    }),
  }),

  defineRoute({
    method: 'POST',
    url: '/api/v1/orgs/:orgId/custom-fields',
    tags: FIELDS,
    summary: 'Define a custom field (org admins for org-wide fields, team managers otherwise)',
    auth: 'required',
    org: true,
    params: orgParams,
    body: tc.createCustomFieldBody,
    response: { 201: fieldResponse },
    handler: async ({ ctx, org, body, reply }) => {
      const data = await customFields.createCustomField(ctx, org, body);
      reply.code(201);
      return { data };
    },
  }),

  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/custom-fields/:fieldId',
    tags: FIELDS,
    summary: 'Get a custom field definition',
    auth: 'required',
    org: true,
    allowApiKey: true,
    params: tc.customFieldParams,
    response: { 200: fieldResponse },
    handler: async ({ ctx, org, params }) => ({
      data: await customFields.getCustomField(ctx, org, params.fieldId),
    }),
  }),

  defineRoute({
    method: 'PATCH',
    url: '/api/v1/orgs/:orgId/custom-fields/:fieldId',
    tags: FIELDS,
    summary: 'Rename, reorder or edit the options of a custom field (the type is immutable)',
    description:
      'Options sent with an id keep their identity; options left out are removed and issue values holding them are cleared.',
    auth: 'required',
    org: true,
    params: tc.customFieldParams,
    body: tc.updateCustomFieldBody,
    response: { 200: fieldResponse },
    handler: async ({ ctx, org, params, body }) => ({
      data: await customFields.updateCustomField(ctx, org, params.fieldId, body),
    }),
  }),

  defineRoute({
    method: 'DELETE',
    url: '/api/v1/orgs/:orgId/custom-fields/:fieldId',
    tags: FIELDS,
    summary: 'Delete a custom field and every value stored for it',
    auth: 'required',
    org: true,
    params: tc.customFieldParams,
    response: { 204: z.null() },
    handler: async ({ ctx, org, params, reply }) => {
      await customFields.deleteCustomField(ctx, org, params.fieldId);
      reply.code(204);
    },
  }),
];

export const configRoutes: AnyRoute[] = [...labelRoutes, ...templateRoutes, ...customFieldRoutes];
