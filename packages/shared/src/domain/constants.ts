/**
 * Domain vocabulary shared by the server, the web client and the database layer.
 * Every enum here is mirrored by a Postgres enum in packages/db; keep them in sync
 * (packages/db has a test asserting equality).
 */

export const ORG_ROLES = ['owner', 'admin', 'member', 'guest', 'viewer'] as const;
export type OrgRole = (typeof ORG_ROLES)[number];

/** Roles that may be granted through invitations / role changes (ownership is transferred, never granted). */
export const ASSIGNABLE_ORG_ROLES = ['admin', 'member', 'guest', 'viewer'] as const;
export type AssignableOrgRole = (typeof ASSIGNABLE_ORG_ROLES)[number];

export const TEAM_ROLES = ['lead', 'member'] as const;
export type TeamRole = (typeof TEAM_ROLES)[number];

export const VISIBILITIES = ['public', 'private'] as const;
export type Visibility = (typeof VISIBILITIES)[number];

export const WORKFLOW_STATE_TYPES = [
  'backlog',
  'unstarted',
  'started',
  'completed',
  'canceled',
] as const;
export type WorkflowStateType = (typeof WORKFLOW_STATE_TYPES)[number];

/** Linear-style priority scale: 0 = none, 1 = urgent … 4 = low. */
export const ISSUE_PRIORITIES = [0, 1, 2, 3, 4] as const;
export type IssuePriority = (typeof ISSUE_PRIORITIES)[number];
export const PRIORITY_LABELS: Record<IssuePriority, string> = {
  0: 'No priority',
  1: 'Urgent',
  2: 'High',
  3: 'Medium',
  4: 'Low',
};

export const ISSUE_RELATION_TYPES = ['blocks', 'relates', 'duplicates'] as const;
export type IssueRelationType = (typeof ISSUE_RELATION_TYPES)[number];

export const PROJECT_STATUSES = ['planned', 'started', 'paused', 'completed', 'canceled'] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const PROJECT_HEALTH = ['on_track', 'at_risk', 'off_track'] as const;
export type ProjectHealth = (typeof PROJECT_HEALTH)[number];

export const DOCUMENT_KINDS = ['page', 'database'] as const;
export type DocumentKind = (typeof DOCUMENT_KINDS)[number];

export const DATABASE_PROPERTY_TYPES = [
  'text',
  'number',
  'select',
  'multi_select',
  'date',
  'checkbox',
  'person',
  'url',
] as const;
export type DatabasePropertyType = (typeof DATABASE_PROPERTY_TYPES)[number];

export const DATABASE_VIEW_TYPES = ['table', 'board'] as const;
export type DatabaseViewType = (typeof DATABASE_VIEW_TYPES)[number];

export const CHANNEL_TYPES = ['public', 'private', 'dm', 'group_dm'] as const;
export type ChannelType = (typeof CHANNEL_TYPES)[number];

export const NOTIFICATION_TYPES = [
  'assignment',
  'mention',
  'comment',
  'project_update',
  'invite',
  'status_change',
  'dependency_change',
  'thread_reply',
  'automation',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const ACTOR_TYPES = ['user', 'system', 'automation', 'api_key', 'integration'] as const;
export type ActorType = (typeof ACTOR_TYPES)[number];

export const CUSTOM_FIELD_TYPES = ['text', 'number', 'select', 'date', 'checkbox'] as const;
export type CustomFieldType = (typeof CUSTOM_FIELD_TYPES)[number];

export const INTEGRATION_PROVIDERS = ['github', 'slack', 'email', 'webhook'] as const;
export type IntegrationProvider = (typeof INTEGRATION_PROVIDERS)[number];

export const WEBHOOK_DELIVERY_STATUSES = [
  'pending',
  'retrying',
  'succeeded',
  'failed',
  'dead',
] as const;
export type WebhookDeliveryStatus = (typeof WEBHOOK_DELIVERY_STATUSES)[number];

/**
 * A webhook endpoint is disabled automatically after this many failed delivery ATTEMPTS in a
 * row — every attempt counts (automatic retries, manual redeliveries and test events), so one
 * delivery that exhausts its retries adds up to 7. Any successful attempt resets the count, and
 * so does enabling the endpoint again.
 */
export const WEBHOOK_AUTO_DISABLE_AFTER_FAILED_ATTEMPTS = 20;

/** Event types emitted through the transactional outbox (webhooks, automations, notifications). */
export const DOMAIN_EVENT_TYPES = [
  'issue.created',
  'issue.updated',
  'issue.deleted',
  'issue.archived',
  'issue.restored',
  'comment.created',
  'comment.updated',
  'comment.deleted',
  'project.created',
  'project.updated',
  'project.deleted',
  'project.update_posted',
  'document.created',
  'document.updated',
  'document.deleted',
  'message.created',
  'message.updated',
  'message.deleted',
  'member.joined',
  'member.removed',
  'member.role_changed',
  'invitation.created',
  'team.created',
  'team.updated',
] as const;
export type DomainEventType = (typeof DOMAIN_EVENT_TYPES)[number];

export const API_KEY_SCOPES = [
  'read',
  'issues:write',
  'projects:write',
  'documents:write',
  'chat:write',
  'teams:write',
  'admin',
] as const;
export type ApiKeyScope = (typeof API_KEY_SCOPES)[number];

export const THEME_PREFERENCES = ['system', 'light', 'dark'] as const;
export type ThemePreference = (typeof THEME_PREFERENCES)[number];

export const LOCALES = ['en', 'tr'] as const;
export type Locale = (typeof LOCALES)[number];

export const EMAIL_TEMPLATES = [
  'verify_email',
  'password_reset',
  'magic_link',
  'email_change',
  'invitation',
  'mention',
  'digest',
  'security_alert',
] as const;
export type EmailTemplate = (typeof EMAIL_TEMPLATES)[number];

/** Shared content limits. Enforced by zod contracts at the network boundary and by DB CHECKs where cheap. */
export const LIMITS = {
  nameMax: 120,
  titleMax: 255,
  slugMax: 48,
  teamKeyMin: 2,
  teamKeyMax: 6,
  descriptionTextMax: 100_000,
  richTextJsonBytesMax: 512 * 1024,
  richTextDepthMax: 24,
  commentTextMax: 20_000,
  messageMax: 8_000,
  searchQueryMax: 200,
  emailMax: 254,
  passwordMin: 10,
  passwordMax: 256,
  urlMax: 2_048,
  labelsPerIssueMax: 20,
  bulkMax: 100,
  pageSizeDefault: 50,
  pageSizeMax: 100,
  attachmentBytesMax: 25 * 1024 * 1024,
  emojiMax: 32,
  webhookEventsMax: 50,
  databasePropertiesMax: 64,
  databaseSelectOptionsMax: 200,
} as const;

/**
 * Creation quotas for reference data. These sets are returned whole (pickers, sidebars, settings
 * pages) instead of paginated, so their size is bounded at creation time. The values are generous
 * enough never to bind normal use; reaching one is a 422 with `details.reason = 'quota_exceeded'`.
 */
export const QUOTAS = {
  teamsPerOrg: 500,
  /** Org-wide and team labels together, archived included (archived labels are still listed). */
  labelsPerOrg: 2_000,
  spacesPerOrg: 1_000,
  customFieldsPerOrg: 200,
  issueTemplatesPerTeam: 100,
  milestonesPerProject: 200,
  pendingInvitationsPerOrg: 500,
  /** Organizations a user belongs to (creating or joining one beyond this is refused). */
  membershipsPerUser: 100,
  /** Active sessions per user; signing in beyond this revokes the least recently used one. */
  sessionsPerUser: 50,
} as const;
