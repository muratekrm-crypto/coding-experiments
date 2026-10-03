import { describe, expect, it } from 'vitest';
import * as shared from '@nexus/shared';
import * as s from '../src/schema';

describe('Postgres enums mirror the shared domain vocabulary', () => {
  const pairs: Array<[string, readonly string[], readonly string[]]> = [
    ['org_role', s.orgRoleEnum.enumValues, shared.ORG_ROLES],
    ['team_role', s.teamRoleEnum.enumValues, shared.TEAM_ROLES],
    ['visibility', s.visibilityEnum.enumValues, shared.VISIBILITIES],
    ['workflow_state_type', s.workflowStateTypeEnum.enumValues, shared.WORKFLOW_STATE_TYPES],
    ['issue_relation_type', s.issueRelationTypeEnum.enumValues, shared.ISSUE_RELATION_TYPES],
    ['project_status', s.projectStatusEnum.enumValues, shared.PROJECT_STATUSES],
    ['project_health', s.projectHealthEnum.enumValues, shared.PROJECT_HEALTH],
    ['document_kind', s.documentKindEnum.enumValues, shared.DOCUMENT_KINDS],
    [
      'database_property_type',
      s.databasePropertyTypeEnum.enumValues,
      shared.DATABASE_PROPERTY_TYPES,
    ],
    ['database_view_type', s.databaseViewTypeEnum.enumValues, shared.DATABASE_VIEW_TYPES],
    ['channel_type', s.channelTypeEnum.enumValues, shared.CHANNEL_TYPES],
    ['notification_type', s.notificationTypeEnum.enumValues, shared.NOTIFICATION_TYPES],
    ['actor_type', s.actorTypeEnum.enumValues, shared.ACTOR_TYPES],
    [
      'webhook_delivery_status',
      s.webhookDeliveryStatusEnum.enumValues,
      shared.WEBHOOK_DELIVERY_STATUSES,
    ],
  ];
  for (const [name, db, domain] of pairs) {
    it(name, () => expect([...db]).toEqual([...domain]));
  }
});
