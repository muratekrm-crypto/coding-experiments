import {
  DOCUMENT_KINDS,
  NOTIFICATION_TYPES,
  ORG_ROLES,
  PROJECT_HEALTH,
  PROJECT_STATUSES,
  TEAM_ROLES,
  VISIBILITIES,
  WORKFLOW_STATE_TYPES,
} from '@nexus/shared';
import {
  documentsContract,
  issuesContract,
  notificationsContract,
  searchContract,
} from '@nexus/shared/contracts';
import { enumType, mappedEnumType } from './builders';

/** Enums: GraphQL names are UPPER_CASE, internal values are the domain strings used by REST. */

export const OrgRoleEnum = enumType('OrgRole', ORG_ROLES);
export const TeamRoleEnum = enumType('TeamRole', TEAM_ROLES);
export const SpaceRoleEnum = enumType('SpaceRole', documentsContract.SPACE_ROLES);
export const VisibilityEnum = enumType('Visibility', VISIBILITIES);
export const WorkflowStateTypeEnum = enumType('WorkflowStateType', WORKFLOW_STATE_TYPES);
export const ProjectStatusEnum = enumType('ProjectStatus', PROJECT_STATUSES);
export const ProjectHealthEnum = enumType('ProjectHealth', PROJECT_HEALTH);
export const IssueRelationTypeEnum = enumType(
  'IssueRelationType',
  issuesContract.ISSUE_RELATION_INPUT_TYPES,
  'A relation as seen from the issue it is listed on (reverse directions: BLOCKED_BY, DUPLICATED_BY).',
);
export const NotificationTypeEnum = enumType('NotificationType', NOTIFICATION_TYPES);
export const NotificationFilterEnum = enumType(
  'NotificationFilter',
  notificationsContract.NOTIFICATION_FILTERS,
  'ALL: inbox (not archived); UNREAD: unread inbox items; ARCHIVED: archived items.',
);
export const DocumentKindEnum = enumType('DocumentKind', DOCUMENT_KINDS);
export const SearchTypeEnum = enumType('SearchType', searchContract.SEARCH_TYPES);

export const OrderDirectionEnum = mappedEnumType('OrderDirection', {
  ASC: 'asc',
  DESC: 'desc',
} as const);

export const IssueSortFieldEnum = mappedEnumType('IssueSortField', {
  UPDATED_AT: 'updatedAt',
  CREATED_AT: 'createdAt',
  PRIORITY: 'priority',
  DUE_DATE: 'dueDate',
  SORT_ORDER: 'sortOrder',
  NUMBER: 'number',
} as const satisfies Record<string, issuesContract.IssueSort>);

export const ProjectSortFieldEnum = mappedEnumType(
  'ProjectSortField',
  { UPDATED: 'updated', CREATED: 'created', NAME: 'name' } as const,
  'UPDATED and CREATED sort newest first; NAME sorts A→Z.',
);
