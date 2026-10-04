import { z } from 'zod';
import {
  ACTOR_TYPES,
  API_KEY_SCOPES,
  EMAIL_DELIVERY_MODES,
  INTEGRATION_PROVIDERS,
  LIMITS,
  NOTIFICATION_TYPES,
  SEARCH_ENTITY_TYPES,
  WEBHOOK_DELIVERY_STATUSES,
  WEBHOOK_EVENT_TYPES,
} from '../constants.js';
import { automationRuleDefinitionSchema } from '../domain/automation.js';
import { isValidTimeZone } from '../utils/dates.js';
import {
  displayText,
  idSchema,
  isoDateTime,
  nameSchema,
  plainTextSchema,
  queryBoolean,
  queryList,
  userSummarySchema,
} from './common.js';

// Notifications ----------------------------------------------------------------

export const listNotificationsQuerySchema = z.object({
  unread: queryBoolean.optional(),
  includeArchived: queryBoolean.default(false),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  cursor: z.string().max(1024).optional(),
});

export const notificationTypeSettingSchema = z.strictObject({
  inApp: z.boolean(),
  email: z.enum(EMAIL_DELIVERY_MODES),
});

export const notificationSettingsSchema = z.strictObject({
  types: z.partialRecord(z.enum(NOTIFICATION_TYPES), notificationTypeSettingSchema).default({}),
  /** Local hour (0-23) at which daily digests are sent, in the user's timezone. */
  digestHour: z.int().min(0).max(23).default(9),
  /** Delay before instant emails are sent so rapid-fire events are batched. */
  batchWindowMinutes: z.int().min(0).max(60).default(2),
});
export type NotificationSettings = z.infer<typeof notificationSettingsSchema>;

export const DEFAULT_NOTIFICATION_SETTING: Readonly<
  Record<
    (typeof NOTIFICATION_TYPES)[number],
    { inApp: boolean; email: (typeof EMAIL_DELIVERY_MODES)[number] }
  >
> = {
  ISSUE_ASSIGNED: { inApp: true, email: 'INSTANT' },
  MENTIONED: { inApp: true, email: 'INSTANT' },
  ISSUE_COMMENT: { inApp: true, email: 'DIGEST' },
  PROJECT_UPDATE: { inApp: true, email: 'DIGEST' },
  INVITED: { inApp: true, email: 'INSTANT' },
  ISSUE_STATUS_CHANGED: { inApp: true, email: 'DIGEST' },
  ISSUE_DEPENDENCY_CHANGED: { inApp: true, email: 'DIGEST' },
  THREAD_REPLY: { inApp: true, email: 'DIGEST' },
  AUTOMATION: { inApp: true, email: 'OFF' },
};

export const notificationSchema = z.object({
  id: z.string(),
  type: z.enum(NOTIFICATION_TYPES),
  actor: userSummarySchema.nullable(),
  entityType: z.string(),
  entityId: z.string(),
  groupKey: z.string(),
  data: z.record(z.string(), z.unknown()),
  readAt: isoDateTime.nullable(),
  archivedAt: isoDateTime.nullable(),
  createdAt: isoDateTime,
});
export type NotificationDto = z.infer<typeof notificationSchema>;

// Search ------------------------------------------------------------------------

export const searchQuerySchema = z.object({
  q: z.string().trim().min(1).max(LIMITS.searchQueryMax),
  types: queryList(z.enum(SEARCH_ENTITY_TYPES), 7).optional(),
  teamId: idSchema.optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const searchHitSchema = z.object({
  type: z.enum(SEARCH_ENTITY_TYPES),
  id: z.string(),
  title: z.string(),
  snippet: z.string().nullable(),
  href: z.string(),
  score: z.number(),
  updatedAt: isoDateTime,
  meta: z.record(z.string(), z.unknown()),
});
export type SearchHit = z.infer<typeof searchHitSchema>;

export const searchResultSchema = z.object({
  query: z.string(),
  hits: z.array(searchHitSchema),
  tookMs: z.number(),
});

// API keys ----------------------------------------------------------------------

export const createApiKeySchema = z.strictObject({
  name: displayText(80),
  scopes: z.array(z.enum(API_KEY_SCOPES)).min(1).max(LIMITS.apiKeyScopesMax),
  /** Days until expiry; null = never (discouraged; flagged in the UI). */
  expiresInDays: z.int().min(1).max(730).nullable().default(90),
});

export const updateApiKeySchema = z.strictObject({ name: displayText(80) });

export const apiKeySchema = z.object({
  id: z.string(),
  name: z.string(),
  prefix: z.string(),
  scopes: z.array(z.enum(API_KEY_SCOPES)),
  owner: userSummarySchema.nullable(),
  createdAt: isoDateTime,
  expiresAt: isoDateTime.nullable(),
  lastUsedAt: isoDateTime.nullable(),
  revokedAt: isoDateTime.nullable(),
});
export type ApiKeyDto = z.infer<typeof apiKeySchema>;

export const createdApiKeySchema = apiKeySchema.extend({
  /** The full secret. Returned exactly once, at creation. */
  secret: z.string(),
});

// Webhooks ------------------------------------------------------------------------

export const webhookUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .refine(
    (v) => {
      try {
        const u = new URL(v);
        return (
          (u.protocol === 'https:' || u.protocol === 'http:') &&
          u.username === '' &&
          u.password === ''
        );
      } catch {
        return false;
      }
    },
    { message: 'Expected an http(s) URL without credentials' },
  );

export const createWebhookSchema = z.strictObject({
  url: webhookUrlSchema,
  description: plainTextSchema(500).optional(),
  events: z.array(z.enum(WEBHOOK_EVENT_TYPES)).min(1).max(LIMITS.webhookEventsMax),
  enabled: z.boolean().default(true),
});

export const updateWebhookSchema = z.strictObject({
  url: webhookUrlSchema.optional(),
  description: plainTextSchema(500).nullable().optional(),
  events: z.array(z.enum(WEBHOOK_EVENT_TYPES)).min(1).max(LIMITS.webhookEventsMax).optional(),
  enabled: z.boolean().optional(),
});

export const listDeliveriesQuerySchema = z.object({
  status: z.enum(WEBHOOK_DELIVERY_STATUSES).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  cursor: z.string().max(1024).optional(),
});

export const webhookSchema = z.object({
  id: z.string(),
  url: z.string(),
  description: z.string().nullable(),
  events: z.array(z.enum(WEBHOOK_EVENT_TYPES)),
  enabled: z.boolean(),
  disabledReason: z.string().nullable(),
  consecutiveFailures: z.number().int(),
  secretPrefix: z.string(),
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
  lastDeliveryAt: isoDateTime.nullable(),
});
export type WebhookDto = z.infer<typeof webhookSchema>;

export const webhookWithSecretSchema = webhookSchema.extend({ secret: z.string() });

export const webhookDeliverySchema = z.object({
  id: z.string(),
  endpointId: z.string(),
  eventId: z.string(),
  eventType: z.string(),
  status: z.enum(WEBHOOK_DELIVERY_STATUSES),
  attemptCount: z.number().int(),
  nextAttemptAt: isoDateTime.nullable(),
  lastAttemptAt: isoDateTime.nullable(),
  responseStatus: z.number().int().nullable(),
  durationMs: z.number().int().nullable(),
  error: z.string().nullable(),
  createdAt: isoDateTime,
});
export type WebhookDeliveryDto = z.infer<typeof webhookDeliverySchema>;

export const webhookDeliveryDetailSchema = webhookDeliverySchema.extend({
  payload: z.unknown(),
  attempts: z.array(
    z.object({
      attempt: z.number().int(),
      responseStatus: z.number().int().nullable(),
      responseBody: z.string().nullable(),
      durationMs: z.number().int().nullable(),
      error: z.string().nullable(),
      createdAt: isoDateTime,
    }),
  ),
});

// Automations ------------------------------------------------------------------------

export const createAutomationSchema = z.strictObject({
  name: nameSchema,
  description: plainTextSchema(1000).optional(),
  teamId: idSchema.nullable().optional(),
  enabled: z.boolean().default(true),
  definition: automationRuleDefinitionSchema,
});

export const updateAutomationSchema = z.strictObject({
  name: nameSchema.optional(),
  description: plainTextSchema(1000).nullable().optional(),
  enabled: z.boolean().optional(),
  definition: automationRuleDefinitionSchema.optional(),
});

export const automationSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  teamId: z.string().nullable(),
  enabled: z.boolean(),
  definition: automationRuleDefinitionSchema,
  createdBy: userSummarySchema.nullable(),
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
  lastRunAt: isoDateTime.nullable(),
  runCount: z.number().int(),
});
export type AutomationDto = z.infer<typeof automationSchema>;

export const automationRunSchema = z.object({
  id: z.string(),
  eventId: z.string(),
  status: z.enum(['SUCCEEDED', 'FAILED', 'SKIPPED']),
  skipReason: z.string().nullable(),
  depth: z.number().int(),
  actions: z.unknown(),
  error: z.string().nullable(),
  durationMs: z.number().int(),
  createdAt: isoDateTime,
});

// Integrations ------------------------------------------------------------------------

export const integrationConfigSchemas = {
  GITHUB: z.strictObject({
    repository: z.string().regex(/^[A-Za-z0-9_.-]{1,100}\/[A-Za-z0-9_.-]{1,100}$/),
    /** Move linked issues to this state when a PR merges. */
    mergedStateId: idSchema.nullable().default(null),
  }),
  SLACK: z.strictObject({
    /** Incoming-webhook URL; stored encrypted. */
    webhookUrl: z.url().refine((v) => v.startsWith('https://hooks.slack.com/'), {
      message: 'Expected a Slack incoming webhook URL',
    }),
    events: z.array(z.enum(WEBHOOK_EVENT_TYPES)).min(1).max(20),
  }),
  EMAIL: z.strictObject({
    /** Issues created from inbound email land in this team. */
    teamId: idSchema,
  }),
  GENERIC_WEBHOOK: z.strictObject({
    teamId: idSchema,
  }),
} as const;

export const createIntegrationSchema = z.strictObject({
  provider: z.enum(INTEGRATION_PROVIDERS),
  name: displayText(80),
  config: z.record(z.string(), z.unknown()),
});

export const updateIntegrationSchema = z.strictObject({
  name: displayText(80).optional(),
  enabled: z.boolean().optional(),
  config: z.record(z.string(), z.unknown()).optional(),
});

export const integrationSchema = z.object({
  id: z.string(),
  provider: z.enum(INTEGRATION_PROVIDERS),
  name: z.string(),
  enabled: z.boolean(),
  config: z.record(z.string(), z.unknown()),
  /** Inbound endpoint (GitHub, generic webhook, email address), when applicable. */
  inboundUrl: z.string().nullable(),
  createdAt: isoDateTime,
  lastEventAt: isoDateTime.nullable(),
});
export type IntegrationDto = z.infer<typeof integrationSchema>;

export const createdIntegrationSchema = integrationSchema.extend({
  /** Inbound signing secret, returned once. */
  inboundSecret: z.string().nullable(),
});

// Audit & activity ------------------------------------------------------------------

export const auditLogQuerySchema = z.object({
  action: z.string().max(100).optional(),
  actorId: idSchema.optional(),
  targetType: z.string().max(50).optional(),
  targetId: idSchema.optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  cursor: z.string().max(1024).optional(),
});

export const auditLogEntrySchema = z.object({
  id: z.string(),
  action: z.string(),
  actor: userSummarySchema.nullable(),
  actorType: z.enum(ACTOR_TYPES),
  targetType: z.string().nullable(),
  targetId: z.string().nullable(),
  ipAddress: z.string().nullable(),
  userAgent: z.string().nullable(),
  metadata: z.record(z.string(), z.unknown()),
  createdAt: isoDateTime,
});
export type AuditLogEntryDto = z.infer<typeof auditLogEntrySchema>;

export const activityQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(50),
  cursor: z.string().max(1024).optional(),
});

export const activitySchema = z.object({
  id: z.string(),
  entityType: z.string(),
  entityId: z.string(),
  action: z.string(),
  actor: userSummarySchema.nullable(),
  actorType: z.enum(ACTOR_TYPES),
  changes: z.record(z.string(), z.object({ from: z.unknown(), to: z.unknown() })),
  metadata: z.record(z.string(), z.unknown()),
  createdAt: isoDateTime,
});
export type ActivityDto = z.infer<typeof activitySchema>;

// Attachments ----------------------------------------------------------------------

export const ATTACHMENT_TARGETS = [
  'ISSUE',
  'COMMENT',
  'DOCUMENT',
  'MESSAGE',
  'PROJECT_UPDATE',
] as const;

export const attachmentUploadQuerySchema = z.object({
  targetType: z.enum(ATTACHMENT_TARGETS).optional(),
  targetId: idSchema.optional(),
});

export const attachmentSchema = z.object({
  id: z.string(),
  filename: z.string(),
  contentType: z.string(),
  size: z.number().int(),
  url: z.string(),
  uploadedBy: userSummarySchema.nullable(),
  createdAt: isoDateTime,
  targetType: z.enum(ATTACHMENT_TARGETS).nullable(),
  targetId: z.string().nullable(),
});
export type AttachmentDto = z.infer<typeof attachmentSchema>;

// Dashboards ----------------------------------------------------------------------

export const WIDGET_TYPES = [
  'issues_by_state',
  'issues_by_assignee',
  'issues_by_priority',
  'created_vs_completed',
  'my_issues',
  'project_progress',
  'recent_activity',
] as const;

export const widgetSchema = z.strictObject({
  id: z.string().regex(/^[A-Za-z0-9_-]{1,36}$/),
  type: z.enum(WIDGET_TYPES),
  title: displayText(80).optional(),
  teamId: idSchema.nullable().default(null),
  projectId: idSchema.nullable().default(null),
  days: z.int().min(7).max(365).default(30),
  /** Grid placement: 12 columns. */
  x: z.int().min(0).max(11).default(0),
  y: z.int().min(0).max(100).default(0),
  w: z.int().min(3).max(12).default(6),
  h: z.int().min(2).max(12).default(4),
});
export type Widget = z.infer<typeof widgetSchema>;

export const createDashboardSchema = z.strictObject({
  name: displayText(80),
  shared: z.boolean().default(false),
  widgets: z.array(widgetSchema).max(24).default([]),
});

export const updateDashboardSchema = z.strictObject({
  name: displayText(80).optional(),
  shared: z.boolean().optional(),
  widgets: z.array(widgetSchema).max(24).optional(),
});

export const dashboardSchema = z.object({
  id: z.string(),
  name: z.string(),
  shared: z.boolean(),
  ownerId: z.string(),
  widgets: z.array(widgetSchema),
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
});
export type DashboardDto = z.infer<typeof dashboardSchema>;

export const widgetDataQuerySchema = z.object({
  type: z.enum(WIDGET_TYPES),
  teamId: idSchema.optional(),
  projectId: idSchema.optional(),
  days: z.coerce.number().int().min(7).max(365).default(30),
  /** IANA time zone used to bucket time series by local day. */
  timezone: z
    .string()
    .max(64)
    .refine(isValidTimeZone, { message: 'Unknown time zone' })
    .default('UTC'),
});
export type WidgetDataQuery = z.infer<typeof widgetDataQuerySchema>;
