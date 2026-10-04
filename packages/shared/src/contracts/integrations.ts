/**
 * API contracts for the integrations module (request/response zod schemas + inferred types).
 * Conventions: see contracts/common.ts and docs/architecture.md#api-conventions.
 *
 * Providers:
 *   - github  — inbound webhook (POST /api/v1/integrations/github/:integrationId/webhook) links
 *               pull requests / commits to issues by identifier ("ENG-42"), optionally moving
 *               issues to a completed state when the PR merges.
 *   - slack   — outbound: selected domain events are posted to a Slack incoming-webhook URL.
 *   - email   — inbound: POST /api/v1/integrations/email/:integrationId/inbound (Bearer token)
 *               turns an email ({ from, subject, text }) into an issue in the configured team.
 *   - webhook — outbound: selected domain events are POSTed as signed JSON to a URL.
 * Credentials (GitHub/webhook signing secrets, the Slack URL, the email token) are write-only:
 * responses only expose `hasSecret`.
 */
import { z } from 'zod';
import { DOMAIN_EVENT_TYPES, INTEGRATION_PROVIDERS, LIMITS } from '../domain/constants';
import {
  emailSchema,
  isoDateTime,
  nameSchema,
  paginationQuery,
  urlSchema,
  userSummarySchema,
  uuidSchema,
} from './common';

export const integrationProviderSchema = z.enum(INTEGRATION_PROVIDERS);

const repositoryName = z
  .string()
  .trim()
  .max(200)
  .regex(/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/, 'Expected "owner/repository"');

const teamIdsFilter = z.array(uuidSchema).max(50);

const forwardedEvents = z
  .array(z.enum(DOMAIN_EVENT_TYPES))
  .min(1, 'Select at least one event type')
  .max(LIMITS.webhookEventsMax)
  .transform((events) => [...new Set(events)]);

export const githubConfigSchema = z
  .object({
    /** Allowed repositories ("owner/repo", case-insensitive). Empty = any repository. */
    repositories: z.array(repositoryName).max(50).default([]),
    /** Only link issues of these teams. Empty = every team of the organization. */
    teamIds: teamIdsFilter.default([]),
    /** Move linked issues to the team's first completed state when the pull request merges. */
    moveOnMerge: z.boolean().default(true),
  })
  .strict();

export const slackConfigSchema = z
  .object({
    events: forwardedEvents,
    /** Only forward events of these teams (events without a team are skipped). Empty = all. */
    teamIds: teamIdsFilter.default([]),
  })
  .strict();

export const emailConfigSchema = z
  .object({
    /** Team in which inbound emails create issues. */
    teamId: uuidSchema,
  })
  .strict();

export const webhookIntegrationConfigSchema = z
  .object({
    url: urlSchema,
    events: forwardedEvents,
    teamIds: teamIdsFilter.default([]),
  })
  .strict();

export const INTEGRATION_CONFIG_SCHEMAS = {
  github: githubConfigSchema,
  slack: slackConfigSchema,
  email: emailConfigSchema,
  webhook: webhookIntegrationConfigSchema,
} as const;

export type GithubConfig = z.infer<typeof githubConfigSchema>;
export type SlackConfig = z.infer<typeof slackConfigSchema>;
export type EmailConfig = z.infer<typeof emailConfigSchema>;
export type WebhookIntegrationConfig = z.infer<typeof webhookIntegrationConfigSchema>;

/** User-supplied signing secret (GitHub webhook secret, generic webhook signing secret). */
export const integrationSecretSchema = z
  .string()
  .min(16, 'Use at least 16 characters')
  .max(256)
  .refine((s) => s.trim() === s, 'Must not start or end with whitespace');

const base = {
  name: nameSchema,
  enabled: z.boolean().default(true),
};

export const createIntegrationBody = z.discriminatedUnion('provider', [
  z
    .object({
      provider: z.literal('github'),
      ...base,
      config: githubConfigSchema.prefault({}),
      /** Webhook secret configured in GitHub; generated (and returned once) when omitted. */
      secret: integrationSecretSchema.optional(),
    })
    .strict(),
  z
    .object({
      provider: z.literal('slack'),
      ...base,
      config: slackConfigSchema,
      /** Slack incoming-webhook URL (a credential: stored encrypted, never returned). */
      webhookUrl: urlSchema,
    })
    .strict(),
  z
    .object({
      provider: z.literal('email'),
      ...base,
      config: emailConfigSchema,
    })
    .strict(),
  z
    .object({
      provider: z.literal('webhook'),
      ...base,
      config: webhookIntegrationConfigSchema,
      /** Signing secret for `Nexus-Signature`; generated (and returned once) when omitted. */
      secret: integrationSecretSchema.optional(),
    })
    .strict(),
]);
export type CreateIntegrationInput = z.infer<typeof createIntegrationBody>;

/**
 * Update. `config` replaces the whole configuration and is validated against the integration's
 * provider schema; `secret` (github, webhook) and `webhookUrl` (slack) replace credentials.
 */
export const updateIntegrationBody = z
  .object({
    name: nameSchema.optional(),
    enabled: z.boolean().optional(),
    config: z.record(z.string(), z.unknown()).optional(),
    secret: integrationSecretSchema.optional(),
    webhookUrl: urlSchema.optional(),
  })
  .strict()
  .refine((b) => Object.values(b).some((v) => v !== undefined), 'Nothing to update');
export type UpdateIntegrationInput = z.infer<typeof updateIntegrationBody>;

export const integrationParams = z.object({ orgId: uuidSchema, integrationId: uuidSchema });

export const listIntegrationsQuery = paginationQuery.extend({
  provider: integrationProviderSchema.optional(),
});

export const integrationSchema = z.object({
  id: z.uuid(),
  provider: integrationProviderSchema,
  name: z.string(),
  enabled: z.boolean(),
  /** Non-secret configuration (provider specific, see the *ConfigSchema exports). */
  config: z.record(z.string(), z.unknown()),
  hasSecret: z.boolean(),
  lastError: z.string().nullable(),
  /** Where the provider must send inbound requests (github, email); null for outbound providers. */
  inboundUrl: z.string().nullable(),
  createdBy: userSummarySchema.nullable(),
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
});
export type Integration = z.infer<typeof integrationSchema>;

/** Create / rotate-secret response: a generated secret or token is returned exactly once. */
export const integrationWithSecretSchema = integrationSchema.extend({
  secret: z.string().nullable(),
});
export type IntegrationWithSecret = z.infer<typeof integrationWithSecretSchema>;

export const integrationEventSchema = z.object({
  id: z.uuid(),
  externalId: z.string(),
  type: z.string(),
  processedAt: isoDateTime.nullable(),
  error: z.string().nullable(),
  createdAt: isoDateTime,
});
export type IntegrationEvent = z.infer<typeof integrationEventSchema>;

// ------------------------------------------------------------------------------- inbound

export const inboundParams = z.object({ integrationId: uuidSchema });

/**
 * GitHub webhook body. Only checked to be a JSON object here: the HMAC signature is verified
 * over the raw body first, then the relevant fields are parsed (see githubPullRequestEvent…).
 */
export const githubWebhookBody = z.record(z.string(), z.unknown());

const githubRepository = z.object({ full_name: z.string().max(300) });

export const githubPullRequestEvent = z.object({
  action: z.string().max(64),
  repository: githubRepository,
  pull_request: z.object({
    number: z.number().int(),
    title: z.string().max(1024),
    html_url: z.string().max(2048),
    merged: z.boolean().nullable().optional(),
    head: z.object({ ref: z.string().max(512) }),
  }),
});
export type GithubPullRequestEvent = z.infer<typeof githubPullRequestEvent>;

export const githubPushEvent = z.object({
  ref: z.string().max(512),
  repository: githubRepository,
  commits: z
    .array(
      z.object({
        id: z.string().max(64),
        message: z.string().max(65_536),
        url: z.string().max(2048),
      }),
    )
    .max(2048)
    .default([]),
});
export type GithubPushEvent = z.infer<typeof githubPushEvent>;

export const githubWebhookResponse = z.object({
  data: z.object({
    received: z.literal(true),
    duplicate: z.boolean(),
    /** Issue identifiers that were linked / updated. */
    linked: z.array(z.string()),
  }),
});

/** Accepts `a@b.c` or `Display Name <a@b.c>`. */
const inboundAddress = z
  .string()
  .max(320)
  .transform((s) => /<([^<>\s]+@[^<>\s]+)>/.exec(s)?.[1] ?? s)
  .pipe(emailSchema);

export const inboundEmailBody = z
  .object({
    from: inboundAddress,
    subject: z.string().max(2000),
    text: z.string().max(LIMITS.descriptionTextMax).default(''),
    /** Provider message id; makes retried deliveries idempotent. */
    messageId: z.string().min(1).max(255).optional(),
  })
  .strict();
export type InboundEmail = z.infer<typeof inboundEmailBody>;

export const inboundEmailResponse = z.object({
  data: z.object({
    issueId: z.uuid(),
    identifier: z.string(),
    duplicate: z.boolean(),
  }),
});
