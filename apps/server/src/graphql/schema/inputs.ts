import {
  GraphQLBoolean,
  GraphQLFloat,
  GraphQLID,
  GraphQLInputObjectType,
  GraphQLInt,
  GraphQLList,
  GraphQLNonNull,
  GraphQLString,
} from 'graphql';
import type { ProjectStatus, WorkflowStateType } from '@nexus/shared';
import type { issuesContract } from '@nexus/shared/contracts';
import { DateScalar, JSONScalar, nn } from './builders';
import {
  IssueSortFieldEnum,
  OrderDirectionEnum,
  ProjectStatusEnum,
  WorkflowStateTypeEnum,
} from './enums';

/**
 * Input types. Mutation inputs mirror the REST request bodies field by field and are validated
 * with the same zod contracts (strict: unknown fields cannot appear in GraphQL anyway).
 */

const ids = new GraphQLList(nn(GraphQLID));

// ---------------------------------------------------------------------------------- filters

export interface IssueFilterInput {
  teamId?: string | null;
  stateIds?: string[] | null;
  stateTypes?: WorkflowStateType[] | null;
  assigneeId?: string | null;
  creatorId?: string | null;
  projectId?: string | null;
  milestoneId?: string | null;
  labelIds?: string[] | null;
  priorities?: number[] | null;
  parentId?: string | null;
  dueFrom?: string | null;
  dueTo?: string | null;
  q?: string | null;
  includeArchived?: boolean | null;
}

export const IssueFilterInputType = new GraphQLInputObjectType({
  name: 'IssueFilter',
  description: 'Same filters as `GET /api/v1/orgs/{orgId}/issues`.',
  fields: {
    teamId: { type: GraphQLID },
    stateIds: { type: ids },
    stateTypes: { type: new GraphQLList(nn(WorkflowStateTypeEnum)) },
    assigneeId: { type: GraphQLString, description: 'A user id, "me", or "none" (unassigned).' },
    creatorId: { type: GraphQLString, description: 'A user id or "me".' },
    projectId: { type: GraphQLString, description: 'A project id or "none".' },
    milestoneId: { type: GraphQLID },
    labelIds: { type: ids, description: 'Issues carrying ANY of these labels.' },
    priorities: {
      type: new GraphQLList(nn(GraphQLInt)),
      description: '0 none, 1 urgent, 2 high, 3 medium, 4 low.',
    },
    parentId: {
      type: GraphQLString,
      description: 'A parent issue id, or "none" for top-level issues.',
    },
    dueFrom: { type: DateScalar },
    dueTo: { type: DateScalar },
    q: { type: GraphQLString, description: 'Title substring or identifier ("ENG-42", "42").' },
    includeArchived: { type: GraphQLBoolean },
  },
});

export interface IssueOrderInput {
  field: issuesContract.IssueSort;
  direction: 'asc' | 'desc';
}

export const IssueOrderInputType = new GraphQLInputObjectType({
  name: 'IssueOrder',
  fields: {
    field: { type: nn(IssueSortFieldEnum), defaultValue: 'updatedAt' },
    direction: { type: nn(OrderDirectionEnum), defaultValue: 'desc' },
  },
});

export interface ProjectFilterInput {
  status?: ProjectStatus[] | null;
  teamId?: string | null;
  leadId?: string | null;
  includeArchived?: boolean | null;
  q?: string | null;
}

export const ProjectFilterInputType = new GraphQLInputObjectType({
  name: 'ProjectFilter',
  description: 'Same filters as `GET /api/v1/orgs/{orgId}/projects`.',
  fields: {
    status: { type: new GraphQLList(nn(ProjectStatusEnum)) },
    teamId: { type: GraphQLID },
    leadId: { type: GraphQLID },
    includeArchived: { type: GraphQLBoolean },
    q: { type: GraphQLString, description: 'Case-insensitive substring of the project name.' },
  },
});

// -------------------------------------------------------------------------------- mutations

const issueFields = {
  title: { type: GraphQLString },
  description: { type: JSONScalar, description: 'Rich text (ProseMirror JSON) or null.' },
  stateId: { type: GraphQLID },
  priority: { type: GraphQLInt },
  assigneeId: { type: GraphQLID },
  labelIds: { type: ids },
  projectId: { type: GraphQLID },
  milestoneId: { type: GraphQLID },
  parentId: { type: GraphQLID },
  estimate: { type: GraphQLFloat },
  dueDate: { type: DateScalar },
  startDate: { type: DateScalar },
  customFields: { type: JSONScalar, description: 'Values keyed by custom field id.' },
  recurrence: { type: JSONScalar, description: 'Recurrence rule (see REST docs) or null.' },
};

export const CreateIssueInputType = new GraphQLInputObjectType({
  name: 'CreateIssueInput',
  description: 'Same fields and validation as `POST /api/v1/orgs/{orgId}/issues`.',
  fields: {
    teamId: { type: new GraphQLNonNull(GraphQLID) },
    ...issueFields,
    templateId: { type: GraphQLID },
    attachmentIds: { type: ids },
  },
});

export const UpdateIssueInputType = new GraphQLInputObjectType({
  name: 'UpdateIssueInput',
  description:
    'Same fields and validation as `PATCH /api/v1/orgs/{orgId}/issues/{id}`. With `version`, a stale write fails with VERSION_CONFLICT.',
  fields: {
    version: { type: GraphQLInt },
    ...issueFields,
    addLabelIds: { type: ids },
    removeLabelIds: { type: ids },
    teamId: { type: GraphQLID, description: 'Move the issue to another team.' },
  },
});

export const CreateCommentInputType = new GraphQLInputObjectType({
  name: 'CreateCommentInput',
  fields: {
    body: { type: new GraphQLNonNull(JSONScalar), description: 'Rich text (ProseMirror JSON).' },
    parentId: { type: GraphQLID, description: 'Root comment to reply to.' },
    attachmentIds: { type: ids },
    clientId: { type: GraphQLString },
  },
});

export const UpdateCommentInputType = new GraphQLInputObjectType({
  name: 'UpdateCommentInput',
  fields: {
    body: { type: new GraphQLNonNull(JSONScalar), description: 'Rich text (ProseMirror JSON).' },
    clientId: { type: GraphQLString },
  },
});
