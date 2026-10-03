import { pgEnum } from 'drizzle-orm/pg-core';
import {
  ACTOR_TYPES,
  CHANNEL_TYPES,
  CUSTOM_FIELD_TYPES,
  DATABASE_PROPERTY_TYPES,
  DATABASE_VIEW_TYPES,
  DOCUMENT_KINDS,
  INTEGRATION_PROVIDERS,
  ISSUE_RELATION_TYPES,
  NOTIFICATION_TYPES,
  ORG_ROLES,
  PROJECT_HEALTH,
  PROJECT_STATUSES,
  TEAM_ROLES,
  VISIBILITIES,
  WEBHOOK_DELIVERY_STATUSES,
  WORKFLOW_STATE_TYPES,
} from '@nexus/shared';

/* Postgres enums mirror the shared domain vocabulary (test: enums.test.ts). */
export const orgRoleEnum = pgEnum('org_role', ORG_ROLES);
export const teamRoleEnum = pgEnum('team_role', TEAM_ROLES);
export const visibilityEnum = pgEnum('visibility', VISIBILITIES);
export const workflowStateTypeEnum = pgEnum('workflow_state_type', WORKFLOW_STATE_TYPES);
export const issueRelationTypeEnum = pgEnum('issue_relation_type', ISSUE_RELATION_TYPES);
export const projectStatusEnum = pgEnum('project_status', PROJECT_STATUSES);
export const projectHealthEnum = pgEnum('project_health', PROJECT_HEALTH);
export const documentKindEnum = pgEnum('document_kind', DOCUMENT_KINDS);
export const databasePropertyTypeEnum = pgEnum('database_property_type', DATABASE_PROPERTY_TYPES);
export const databaseViewTypeEnum = pgEnum('database_view_type', DATABASE_VIEW_TYPES);
export const channelTypeEnum = pgEnum('channel_type', CHANNEL_TYPES);
export const notificationTypeEnum = pgEnum('notification_type', NOTIFICATION_TYPES);
export const actorTypeEnum = pgEnum('actor_type', ACTOR_TYPES);
export const customFieldTypeEnum = pgEnum('custom_field_type', CUSTOM_FIELD_TYPES);
export const integrationProviderEnum = pgEnum('integration_provider', INTEGRATION_PROVIDERS);
export const webhookDeliveryStatusEnum = pgEnum(
  'webhook_delivery_status',
  WEBHOOK_DELIVERY_STATUSES,
);
export const memberRoleEnum = pgEnum('member_role', ['admin', 'member']);
export const verificationPurposeEnum = pgEnum('verification_purpose', [
  'email_verify',
  'password_reset',
  'magic_link',
  'email_change',
]);
export const emailStatusEnum = pgEnum('email_status', ['pending', 'sent', 'failed']);
export const automationRunStatusEnum = pgEnum('automation_run_status', [
  'succeeded',
  'failed',
  'skipped',
]);
export const attachmentStatusEnum = pgEnum('attachment_status', ['pending', 'linked']);
