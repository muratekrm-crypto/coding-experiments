/**
 * Domain constants shared by the API, worker and web client.
 *
 * These are the canonical value sets for enumerations. The Prisma schema mirrors
 * them as database enums; `packages/core/test/enum-parity.test.ts` asserts the two
 * stay in sync so the browser bundle never has to import Prisma.
 */

export const ORG_ROLES = ['OWNER', 'ADMIN', 'MEMBER', 'GUEST', 'VIEWER'] as const;
export type OrgRole = (typeof ORG_ROLES)[number];

/** Roles that can be granted through invitations or role changes (ownership is transferred, never granted). */
export const ASSIGNABLE_ROLES = ['ADMIN', 'MEMBER', 'GUEST', 'VIEWER'] as const;
export type AssignableRole = (typeof ASSIGNABLE_ROLES)[number];

/** Higher number = more privilege. Used for "may not grant more than you have" checks. */
export const ROLE_RANK: Readonly<Record<OrgRole, number>> = {
  OWNER: 50,
  ADMIN: 40,
  MEMBER: 30,
  VIEWER: 20,
  GUEST: 10,
};

export const TEAM_ROLES = ['LEAD', 'MEMBER'] as const;
export type TeamRole = (typeof TEAM_ROLES)[number];

export const VISIBILITIES = ['PUBLIC', 'PRIVATE'] as const;
export type Visibility = (typeof VISIBILITIES)[number];

export const WORKFLOW_STATE_TYPES = [
  'BACKLOG',
  'UNSTARTED',
  'STARTED',
  'COMPLETED',
  'CANCELED',
] as const;
export type WorkflowStateType = (typeof WORKFLOW_STATE_TYPES)[number];

/** Linear-style priority scale: 0 = none, 1 = urgent ... 4 = low. */
export const ISSUE_PRIORITIES = [0, 1, 2, 3, 4] as const;
export type IssuePriority = (typeof ISSUE_PRIORITIES)[number];
export const PRIORITY_LABEL_KEYS: Readonly<Record<IssuePriority, string>> = {
  0: 'priority.none',
  1: 'priority.urgent',
  2: 'priority.high',
  3: 'priority.medium',
  4: 'priority.low',
};

export const ISSUE_RELATION_TYPES = ['BLOCKS', 'RELATES', 'DUPLICATE'] as const;
export type IssueRelationType = (typeof ISSUE_RELATION_TYPES)[number];

export const PROJECT_STATUSES = [
  'BACKLOG',
  'PLANNED',
  'IN_PROGRESS',
  'PAUSED',
  'COMPLETED',
  'CANCELED',
] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const PROJECT_HEALTH = ['ON_TRACK', 'AT_RISK', 'OFF_TRACK'] as const;
export type ProjectHealth = (typeof PROJECT_HEALTH)[number];

export const CHANNEL_TYPES = ['PUBLIC', 'PRIVATE', 'DM', 'GROUP_DM'] as const;
export type ChannelType = (typeof CHANNEL_TYPES)[number];

export const DOCUMENT_KINDS = ['PAGE', 'DATABASE'] as const;
export type DocumentKind = (typeof DOCUMENT_KINDS)[number];

export const SPACE_ROLES = ['ADMIN', 'EDITOR', 'VIEWER'] as const;
export type SpaceRole = (typeof SPACE_ROLES)[number];

export const DATABASE_PROPERTY_TYPES = [
  'TEXT',
  'NUMBER',
  'SELECT',
  'MULTI_SELECT',
  'DATE',
  'CHECKBOX',
  'PERSON',
  'URL',
] as const;
export type DatabasePropertyType = (typeof DATABASE_PROPERTY_TYPES)[number];

export const DATABASE_VIEW_TYPES = ['TABLE', 'BOARD'] as const;
export type DatabaseViewType = (typeof DATABASE_VIEW_TYPES)[number];

export const NOTIFICATION_TYPES = [
  'ISSUE_ASSIGNED',
  'MENTIONED',
  'ISSUE_COMMENT',
  'PROJECT_UPDATE',
  'INVITED',
  'ISSUE_STATUS_CHANGED',
  'ISSUE_DEPENDENCY_CHANGED',
  'THREAD_REPLY',
  'AUTOMATION',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const EMAIL_DELIVERY_MODES = ['INSTANT', 'DIGEST', 'OFF'] as const;
export type EmailDeliveryMode = (typeof EMAIL_DELIVERY_MODES)[number];

export const ACTOR_TYPES = ['USER', 'API_KEY', 'AUTOMATION', 'SYSTEM', 'INTEGRATION'] as const;
export type ActorType = (typeof ACTOR_TYPES)[number];

export const INVITATION_STATUSES = ['PENDING', 'ACCEPTED', 'REVOKED', 'EXPIRED'] as const;
export type InvitationStatus = (typeof INVITATION_STATUSES)[number];

export const WEBHOOK_DELIVERY_STATUSES = ['PENDING', 'SUCCEEDED', 'RETRYING', 'DEAD'] as const;
export type WebhookDeliveryStatus = (typeof WEBHOOK_DELIVERY_STATUSES)[number];

export const INTEGRATION_PROVIDERS = ['GITHUB', 'SLACK', 'EMAIL', 'GENERIC_WEBHOOK'] as const;
export type IntegrationProvider = (typeof INTEGRATION_PROVIDERS)[number];

export const SEARCH_ENTITY_TYPES = [
  'MEMBER',
  'TEAM',
  'PROJECT',
  'ISSUE',
  'DOCUMENT',
  'CHANNEL',
  'MESSAGE',
] as const;
export type SearchEntityType = (typeof SEARCH_ENTITY_TYPES)[number];

export const THEMES = ['system', 'light', 'dark'] as const;
export type ThemePreference = (typeof THEMES)[number];

export const LOCALES = ['en', 'tr'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'en';

/** Content limits enforced at the API boundary (and mirrored by client-side validation). */
export const LIMITS = {
  nameMax: 120,
  titleMax: 500,
  slugMax: 48,
  teamKeyMin: 2,
  teamKeyMax: 7,
  descriptionTextMax: 100_000,
  richTextMaxBytes: 512 * 1024,
  richTextMaxDepth: 24,
  commentTextMax: 50_000,
  messageTextMax: 8_000,
  labelsPerIssueMax: 20,
  workflowStatesMax: 40,
  bulkEditMax: 250,
  pageSizeDefault: 50,
  pageSizeMax: 200,
  searchQueryMax: 200,
  emailMax: 254,
  passwordMin: 10,
  passwordMax: 256,
  webhookEventsMax: 64,
  apiKeyScopesMax: 32,
  attachmentMaxBytes: 25 * 1024 * 1024,
  avatarMaxBytes: 2 * 1024 * 1024,
  databasePropertiesMax: 100,
  selectOptionsMax: 200,
  automationActionsMax: 10,
  automationConditionsMax: 20,
  reactionEmojiMax: 32,
} as const;

/** Webhook event types an endpoint can subscribe to. */
export const WEBHOOK_EVENT_TYPES = [
  'issue.created',
  'issue.updated',
  'issue.deleted',
  'comment.created',
  'comment.updated',
  'comment.deleted',
  'project.created',
  'project.updated',
  'project.deleted',
  'document.created',
  'document.updated',
  'member.added',
  'member.removed',
  'message.created',
] as const;
export type WebhookEventType = (typeof WEBHOOK_EVENT_TYPES)[number];

/** API key scopes. `org:admin` covers administrative actions; others map resource category × read/write. */
export const API_KEY_SCOPES = [
  'org:read',
  'org:admin',
  'issues:read',
  'issues:write',
  'projects:read',
  'projects:write',
  'docs:read',
  'docs:write',
  'chat:read',
  'chat:write',
  'webhooks:manage',
] as const;
export type ApiKeyScope = (typeof API_KEY_SCOPES)[number];
