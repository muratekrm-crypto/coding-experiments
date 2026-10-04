import { isUniqueViolation, type Prisma } from '@nexus/db';
import {
  extractIssueIdentifiers,
  type IntegrationProvider,
  type WebhookEventType,
} from '@nexus/shared';
import { plainTextToRichText } from '@nexus/shared/rich-text';
import { integrationConfigSchemas, type IntegrationDto } from '@nexus/shared/schemas';
import { z } from 'zod';
import { assertCan, loadPrincipal } from '../authz.js';
import type { Actor, OrgContext } from '../context.js';
import { randomBase62 } from '../crypto.js';
import type { CoreDeps } from '../deps.js';
import { AuthenticationError, NotFoundError, ValidationError } from '../errors.js';
import { transact, type OutboxEvent } from '../events.js';
import { asJson, iso, isoOrNull } from '../presenters.js';
import { enforceRateLimit, RATE_LIMITS } from '../rate-limit.js';
import { deliverHttp } from '../webhooks/delivery.js';
import {
  generateWebhookSecret,
  verifyGithubSignature,
  verifyWebhook,
} from '../webhooks/signing.js';
import { recordActivity } from './activity.js';
import { audit } from './audit.js';
import { resolveIssue } from './issues/common.js';
import { createIssue, updateIssue } from './issues/mutations.js';

/*
 * Integrations.
 *
 * Inbound (GitHub, generic webhook, inbound email): each integration has an unguessable
 * URL token AND a signing secret; requests must carry a valid HMAC signature (GitHub's
 * X-Hub-Signature-256 or Standard Webhooks headers). Provider delivery ids are unique
 * per integration, so replays are acknowledged without being processed twice.
 * Actions run as the integration (actor type INTEGRATION) with the permissions of the
 * administrator who configured it — re-checked on every request.
 *
 * Outbound (Slack): selected events are posted to an incoming-webhook URL, stored
 * encrypted. Only content visible to every organization member is posted (public teams,
 * public channels, public spaces), because a Slack channel's audience is not governed
 * by NEXUS permissions.
 */

const INBOUND_PROVIDERS: ReadonlySet<IntegrationProvider> = new Set([
  'GITHUB',
  'EMAIL',
  'GENERIC_WEBHOOK',
]);
const INBOUND_PATH: Partial<Record<IntegrationProvider, string>> = {
  GITHUB: 'github',
  EMAIL: 'email',
  GENERIC_WEBHOOK: 'webhook',
};

const INTEGRATION_SELECT = {
  id: true,
  provider: true,
  name: true,
  enabled: true,
  config: true,
  inboundToken: true,
  createdAt: true,
  lastEventAt: true,
  createdById: true,
} as const;

type IntegrationRow = Prisma.IntegrationGetPayload<{ select: typeof INTEGRATION_SELECT }>;

export function inboundUrl(
  deps: CoreDeps,
  provider: IntegrationProvider,
  token: string,
): string | null {
  const path = INBOUND_PATH[provider];
  return path ? `${deps.config.appUrl}/api/v1/integrations/${path}/${token}` : null;
}

function integrationDto(deps: CoreDeps, row: IntegrationRow): IntegrationDto {
  return {
    id: row.id,
    provider: row.provider,
    name: row.name,
    enabled: row.enabled,
    config: (row.config ?? {}) as Record<string, unknown>,
    inboundUrl: inboundUrl(deps, row.provider, row.inboundToken),
    createdAt: iso(row.createdAt),
    lastEventAt: isoOrNull(row.lastEventAt),
  };
}

/**
 * Validates provider config; returns the non-secret part to store in `config` and the
 * secret part (Slack webhook URL) to store encrypted.
 */
async function prepareConfig(
  deps: CoreDeps,
  orgId: string,
  provider: IntegrationProvider,
  raw: Record<string, unknown>,
): Promise<{ config: Record<string, unknown>; credentials: Record<string, unknown> | null }> {
  const parsed = integrationConfigSchemas[provider].safeParse(raw);
  if (!parsed.success) {
    throw new ValidationError(
      'Invalid integration configuration',
      parsed.error.issues.map((i) => ({
        path: ['config', ...i.path.map(String)],
        message: i.message,
      })),
    );
  }
  const cfg = parsed.data as Record<string, unknown>;
  if (provider === 'GITHUB' && cfg['mergedStateId']) {
    const state = await deps.db.workflowState.count({
      where: { id: cfg['mergedStateId'] as string, organizationId: orgId },
    });
    if (!state) throw ValidationError.field('config.mergedStateId', 'Unknown workflow state');
  }
  if (provider === 'EMAIL' || provider === 'GENERIC_WEBHOOK') {
    const team = await deps.db.team.count({
      where: { id: cfg['teamId'] as string, organizationId: orgId, archivedAt: null },
    });
    if (!team) throw ValidationError.field('config.teamId', 'Unknown or archived team');
  }
  if (provider === 'SLACK') {
    const { webhookUrl, ...rest } = cfg;
    return { config: rest, credentials: { webhookUrl } };
  }
  return { config: cfg, credentials: null };
}

export async function listIntegrations(deps: CoreDeps, ctx: OrgContext): Promise<IntegrationDto[]> {
  assertCan(ctx.principal, 'read', { kind: 'integration' }, 'Integration');
  const rows = await deps.db.integration.findMany({
    where: { organizationId: ctx.orgId },
    orderBy: { createdAt: 'asc' },
    select: INTEGRATION_SELECT,
  });
  return rows.map((r) => integrationDto(deps, r));
}

async function loadIntegration(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
  action: 'read' | 'update' | 'delete',
): Promise<IntegrationRow> {
  assertCan(ctx.principal, action, { kind: 'integration' }, 'Integration');
  const row = await deps.db.integration.findFirst({
    where: { id, organizationId: ctx.orgId },
    select: INTEGRATION_SELECT,
  });
  if (!row) throw new NotFoundError('Integration');
  return row;
}

export async function createIntegration(
  deps: CoreDeps,
  ctx: OrgContext,
  input: { provider: IntegrationProvider; name: string; config: Record<string, unknown> },
): Promise<IntegrationDto & { inboundSecret: string | null }> {
  assertCan(ctx.principal, 'create', { kind: 'integration' }, 'Integration');
  const { config, credentials } = await prepareConfig(
    deps,
    ctx.orgId,
    input.provider,
    input.config,
  );
  const inboundSecret = INBOUND_PROVIDERS.has(input.provider) ? generateWebhookSecret() : null;
  const row = await transact(deps.db, async (tx) => {
    const created = await tx.integration.create({
      data: {
        organizationId: ctx.orgId,
        provider: input.provider,
        name: input.name,
        config: asJson(config),
        credentialsEncrypted: credentials
          ? deps.encryptor.encrypt(JSON.stringify(credentials))
          : null,
        inboundToken: randomBase62(40),
        inboundSecretEncrypted: inboundSecret ? deps.encryptor.encrypt(inboundSecret) : null,
        createdById: ctx.principal.userId,
      },
      select: INTEGRATION_SELECT,
    });
    await audit(tx, {
      orgId: ctx.orgId,
      actor: ctx.actor,
      action: 'integration.created',
      targetType: 'integration',
      targetId: created.id,
      metadata: { provider: input.provider, name: input.name },
    });
    return created;
  });
  return { ...integrationDto(deps, row), inboundSecret };
}

export async function updateIntegration(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
  input: {
    name?: string | undefined;
    enabled?: boolean | undefined;
    config?: Record<string, unknown> | undefined;
  },
): Promise<IntegrationDto> {
  const current = await loadIntegration(deps, ctx, id, 'update');
  let configUpdate: { config: Prisma.InputJsonValue; credentialsEncrypted?: string } | null = null;
  if (input.config) {
    let raw = input.config;
    // Slack: the stored URL is secret and never returned; omitting it keeps the current one.
    if (current.provider === 'SLACK' && raw['webhookUrl'] === undefined) {
      const existing = await deps.db.integration.findUniqueOrThrow({
        where: { id },
        select: { credentialsEncrypted: true },
      });
      const creds = existing.credentialsEncrypted
        ? (JSON.parse(deps.encryptor.decrypt(existing.credentialsEncrypted)) as Record<
            string,
            unknown
          >)
        : {};
      raw = { ...raw, webhookUrl: creds['webhookUrl'] };
    }
    const prepared = await prepareConfig(deps, ctx.orgId, current.provider, raw);
    configUpdate = {
      config: asJson(prepared.config),
      ...(prepared.credentials
        ? { credentialsEncrypted: deps.encryptor.encrypt(JSON.stringify(prepared.credentials)) }
        : {}),
    };
  }
  const row = await transact(deps.db, async (tx) => {
    const updated = await tx.integration.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.enabled !== undefined ? { enabled: input.enabled } : {}),
        ...(configUpdate ?? {}),
      },
      select: INTEGRATION_SELECT,
    });
    await audit(tx, {
      orgId: ctx.orgId,
      actor: ctx.actor,
      action: 'integration.updated',
      targetType: 'integration',
      targetId: id,
      metadata: { fields: Object.keys(input) },
    });
    return updated;
  });
  return integrationDto(deps, row);
}

export async function rotateInboundSecret(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
): Promise<{ inboundSecret: string }> {
  const current = await loadIntegration(deps, ctx, id, 'update');
  if (!INBOUND_PROVIDERS.has(current.provider))
    throw ValidationError.field('provider', 'This integration has no inbound endpoint');
  const inboundSecret = generateWebhookSecret();
  await transact(deps.db, async (tx) => {
    await tx.integration.update({
      where: { id },
      data: { inboundSecretEncrypted: deps.encryptor.encrypt(inboundSecret) },
    });
    await audit(tx, {
      orgId: ctx.orgId,
      actor: ctx.actor,
      action: 'integration.secret_rotated',
      targetType: 'integration',
      targetId: id,
    });
  });
  return { inboundSecret };
}

export async function deleteIntegration(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
): Promise<void> {
  const current = await loadIntegration(deps, ctx, id, 'delete');
  await transact(deps.db, async (tx) => {
    await tx.integration.delete({ where: { id } });
    await audit(tx, {
      orgId: ctx.orgId,
      actor: ctx.actor,
      action: 'integration.deleted',
      targetType: 'integration',
      targetId: id,
      metadata: { provider: current.provider, name: current.name },
    });
  });
}

export async function listIntegrationEvents(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
  limit = 50,
) {
  await loadIntegration(deps, ctx, id, 'read');
  const rows = await deps.db.integrationEvent.findMany({
    where: { integrationId: id },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: Math.min(Math.max(limit, 1), 200),
  });
  return rows.map((e) => ({
    id: e.id,
    direction: e.direction,
    externalId: e.externalId,
    eventType: e.eventType,
    status: e.status,
    summary: e.summary,
    error: e.error,
    createdAt: iso(e.createdAt),
  }));
}

// ---------------------------------------------------------------------------
// Inbound
// ---------------------------------------------------------------------------

export interface InboundRequest {
  headers: Record<string, string | string[] | undefined>;
  rawBody: string;
  ip: string | null;
}

export interface InboundResult {
  status: 'processed' | 'ignored' | 'duplicate';
  detail?: Record<string, unknown>;
}

function header(req: InboundRequest, name: string): string | null {
  const v = req.headers[name.toLowerCase()];
  return Array.isArray(v) ? (v[0] ?? null) : (v ?? null);
}

interface ResolvedInbound {
  integration: {
    id: string;
    organizationId: string;
    provider: IntegrationProvider;
    config: Record<string, unknown>;
    createdById: string | null;
  };
  secret: string;
}

/** Looks up the token; any failure is an indistinguishable 401 (no token oracle). */
async function resolveInbound(
  deps: CoreDeps,
  provider: IntegrationProvider,
  token: string,
): Promise<ResolvedInbound> {
  if (!/^[A-Za-z0-9]{20,64}$/.test(token))
    throw new AuthenticationError('UNAUTHENTICATED', 'Invalid integration credentials');
  await enforceRateLimit(deps.rateLimiter, RATE_LIMITS.inboundIntegration, token);
  const row = await deps.db.integration.findUnique({
    where: { inboundToken: token },
    select: {
      id: true,
      organizationId: true,
      provider: true,
      enabled: true,
      config: true,
      createdById: true,
      inboundSecretEncrypted: true,
      organization: { select: { deletedAt: true } },
    },
  });
  if (
    !row ||
    row.provider !== provider ||
    !row.enabled ||
    !row.inboundSecretEncrypted ||
    row.organization.deletedAt
  )
    throw new AuthenticationError('UNAUTHENTICATED', 'Invalid integration credentials');
  return {
    integration: {
      id: row.id,
      organizationId: row.organizationId,
      provider: row.provider,
      config: (row.config ?? {}) as Record<string, unknown>,
      createdById: row.createdById,
    },
    secret: deps.encryptor.decrypt(row.inboundSecretEncrypted),
  };
}

/** Records the delivery; returns null when this external id was already received. */
async function recordInbound(
  deps: CoreDeps,
  integration: ResolvedInbound['integration'],
  externalId: string | null,
  eventType: string,
): Promise<string | null> {
  try {
    const row = await deps.db.integrationEvent.create({
      data: {
        organizationId: integration.organizationId,
        integrationId: integration.id,
        direction: 'in',
        externalId: externalId?.slice(0, 128) ?? null,
        eventType: eventType.slice(0, 64),
        status: 'received',
      },
      select: { id: true },
    });
    await deps.db.integration.update({
      where: { id: integration.id },
      data: { lastEventAt: deps.now() },
    });
    return row.id;
  } catch (err) {
    if (isUniqueViolation(err)) return null;
    throw err;
  }
}

async function finishInbound(
  deps: CoreDeps,
  eventId: string,
  status: 'processed' | 'ignored' | 'failed',
  summary: Record<string, unknown>,
  error?: string,
): Promise<void> {
  await deps.db.integrationEvent.update({
    where: { id: eventId },
    data: { status, summary: asJson(summary), error: error?.slice(0, 1000) ?? null },
  });
}

/** The context integration actions run in: the configuring admin's current permissions. */
async function integrationContext(
  deps: CoreDeps,
  integration: ResolvedInbound['integration'],
): Promise<OrgContext> {
  const loaded = integration.createdById
    ? await loadPrincipal(deps.db, integration.createdById, integration.organizationId)
    : null;
  if (!loaded)
    throw new AuthenticationError(
      'UNAUTHENTICATED',
      'The administrator who configured this integration is no longer a member',
    );
  const actor: Actor = { type: 'INTEGRATION', userId: null, integrationId: integration.id };
  return { orgId: integration.organizationId, principal: loaded.principal, actor };
}

async function runInbound(
  deps: CoreDeps,
  eventId: string,
  fn: () => Promise<InboundResult>,
): Promise<InboundResult> {
  try {
    const result = await fn();
    await finishInbound(
      deps,
      eventId,
      result.status === 'ignored' ? 'ignored' : 'processed',
      result.detail ?? {},
    );
    return result;
  } catch (err) {
    await finishInbound(
      deps,
      eventId,
      'failed',
      {},
      err instanceof Error ? err.message : String(err),
    );
    throw err;
  }
}

const githubPullRequestSchema = z.object({
  action: z.string(),
  repository: z.object({ full_name: z.string() }),
  pull_request: z.object({
    number: z.number(),
    title: z.string(),
    html_url: z.string(),
    merged: z.boolean().nullable().optional(),
    body: z.string().nullable().optional(),
    head: z.object({ ref: z.string() }),
  }),
});

const githubPushSchema = z.object({
  repository: z.object({ full_name: z.string() }),
  commits: z
    .array(z.object({ id: z.string(), message: z.string(), url: z.string() }))
    .max(2048)
    .default([]),
});

export async function handleGithubWebhook(
  deps: CoreDeps,
  token: string,
  req: InboundRequest,
): Promise<InboundResult> {
  const { integration, secret } = await resolveInbound(deps, 'GITHUB', token);
  if (!verifyGithubSignature(secret, req.rawBody, header(req, 'x-hub-signature-256')))
    throw new AuthenticationError('UNAUTHENTICATED', 'Invalid signature');
  const eventType = header(req, 'x-github-event') ?? 'unknown';
  const eventId = await recordInbound(
    deps,
    integration,
    header(req, 'x-github-delivery'),
    eventType,
  );
  if (!eventId) return { status: 'duplicate' };
  return runInbound(deps, eventId, async () => {
    if (eventType === 'ping') return { status: 'processed', detail: { ping: true } };
    const repo = String(integration.config['repository'] ?? '').toLowerCase();
    let payload: unknown;
    try {
      payload = JSON.parse(req.rawBody);
    } catch {
      throw ValidationError.field('body', 'Invalid JSON');
    }
    if (eventType === 'pull_request') {
      const pr = githubPullRequestSchema.safeParse(payload);
      if (!pr.success || pr.data.repository.full_name.toLowerCase() !== repo)
        return { status: 'ignored', detail: { reason: 'repository_mismatch_or_invalid' } };
      const { action, pull_request: p } = pr.data;
      const merged = action === 'closed' && p.merged === true;
      const kind = merged
        ? 'merged'
        : action === 'opened' || action === 'reopened'
          ? 'opened'
          : action === 'closed'
            ? 'closed'
            : null;
      if (!kind) return { status: 'ignored', detail: { action } };
      const identifiers = extractIssueIdentifiers(`${p.title} ${p.head.ref} ${p.body ?? ''}`).slice(
        0,
        10,
      );
      const ctx = await integrationContext(deps, integration);
      const linked: string[] = [];
      for (const identifier of identifiers) {
        const issue = await resolveIssue(deps, ctx, identifier).catch(() => null);
        if (!issue) continue;
        await recordActivity(deps.db, {
          orgId: ctx.orgId,
          actor: ctx.actor,
          entityType: 'issue',
          entityId: issue.id,
          action: `github.pull_request.${kind}`,
          metadata: {
            number: p.number,
            title: p.title.slice(0, 300),
            url: p.html_url,
            repository: pr.data.repository.full_name,
            branch: p.head.ref,
          },
        });
        const mergedStateId = integration.config['mergedStateId'];
        if (merged && typeof mergedStateId === 'string') {
          const inWorkflow = await deps.db.workflowState.count({
            where: { id: mergedStateId, workflowId: issue.team.workflowId },
          });
          if (inWorkflow && issue.state.id !== mergedStateId)
            await updateIssue(deps, ctx, issue.id, { stateId: mergedStateId });
        }
        linked.push(identifier);
      }
      return { status: 'processed', detail: { pullRequest: p.number, kind, linked } };
    }
    if (eventType === 'push') {
      const push = githubPushSchema.safeParse(payload);
      if (!push.success || push.data.repository.full_name.toLowerCase() !== repo)
        return { status: 'ignored', detail: { reason: 'repository_mismatch_or_invalid' } };
      const ctx = await integrationContext(deps, integration);
      const linked = new Set<string>();
      for (const commit of push.data.commits.slice(0, 100)) {
        for (const identifier of extractIssueIdentifiers(commit.message).slice(0, 10)) {
          const issue = await resolveIssue(deps, ctx, identifier).catch(() => null);
          if (!issue) continue;
          await recordActivity(deps.db, {
            orgId: ctx.orgId,
            actor: ctx.actor,
            entityType: 'issue',
            entityId: issue.id,
            action: 'github.commit',
            metadata: {
              sha: commit.id.slice(0, 12),
              message: commit.message.split('\n')[0]?.slice(0, 300) ?? '',
              url: commit.url,
              repository: push.data.repository.full_name,
            },
          });
          linked.add(identifier);
        }
      }
      return {
        status: 'processed',
        detail: { commits: push.data.commits.length, linked: [...linked] },
      };
    }
    return { status: 'ignored', detail: { eventType } };
  });
}

const genericIssueSchema = z.strictObject({
  title: z.string().trim().min(1).max(500),
  description: z.string().max(50_000).optional(),
  priority: z.int().min(0).max(4).optional(),
});

function verifyStandardWebhook(deps: CoreDeps, secret: string, req: InboundRequest): string {
  const result = verifyWebhook(
    secret,
    {
      id: header(req, 'webhook-id'),
      timestamp: header(req, 'webhook-timestamp'),
      signature: header(req, 'webhook-signature'),
    },
    req.rawBody,
    Math.floor(deps.now().getTime() / 1000),
  );
  if (!result.ok) throw new AuthenticationError('UNAUTHENTICATED', 'Invalid signature');
  return header(req, 'webhook-id') as string;
}

/** Generic inbound webhook: creates an issue from `{ title, description?, priority? }`. */
export async function handleGenericWebhook(
  deps: CoreDeps,
  token: string,
  req: InboundRequest,
): Promise<InboundResult> {
  const { integration, secret } = await resolveInbound(deps, 'GENERIC_WEBHOOK', token);
  const deliveryId = verifyStandardWebhook(deps, secret, req);
  const eventId = await recordInbound(deps, integration, deliveryId, 'issue.create');
  if (!eventId) return { status: 'duplicate' };
  return runInbound(deps, eventId, async () => {
    let body: unknown;
    try {
      body = JSON.parse(req.rawBody);
    } catch {
      throw ValidationError.field('body', 'Invalid JSON');
    }
    const parsed = genericIssueSchema.safeParse(body);
    if (!parsed.success)
      throw new ValidationError(
        'Invalid payload',
        parsed.error.issues.map((i) => ({ path: i.path.map(String), message: i.message })),
      );
    const ctx = await integrationContext(deps, integration);
    const issue = await createIssue(deps, ctx, {
      teamId: integration.config['teamId'] as string,
      title: parsed.data.title,
      priority: parsed.data.priority ?? 0,
      labelIds: [],
      ...(parsed.data.description
        ? { description: plainTextToRichText(parsed.data.description) }
        : {}),
    });
    return { status: 'processed', detail: { issueId: issue.id, identifier: issue.identifier } };
  });
}

const inboundEmailSchema = z.object({
  from: z.string().max(320),
  fromName: z.string().max(200).optional(),
  subject: z.string().max(1000).default(''),
  text: z.string().max(100_000).default(''),
  messageId: z.string().max(500).optional(),
});

/**
 * Inbound email (as forwarded by an inbound-parse provider, signed with the
 * integration secret). The sender address is untrusted metadata — email "From" can be
 * forged — so issues are always created by the integration, never as the claimed sender.
 */
export async function handleInboundEmail(
  deps: CoreDeps,
  token: string,
  req: InboundRequest,
): Promise<InboundResult> {
  const { integration, secret } = await resolveInbound(deps, 'EMAIL', token);
  const deliveryId = verifyStandardWebhook(deps, secret, req);
  let body: unknown;
  try {
    body = JSON.parse(req.rawBody);
  } catch {
    throw ValidationError.field('body', 'Invalid JSON');
  }
  const parsed = inboundEmailSchema.safeParse(body);
  if (!parsed.success)
    throw new ValidationError(
      'Invalid payload',
      parsed.error.issues.map((i) => ({ path: i.path.map(String), message: i.message })),
    );
  const eventId = await recordInbound(
    deps,
    integration,
    parsed.data.messageId ?? deliveryId,
    'email.received',
  );
  if (!eventId) return { status: 'duplicate' };
  return runInbound(deps, eventId, async () => {
    const ctx = await integrationContext(deps, integration);
    const sender = parsed.data.fromName
      ? `${parsed.data.fromName} <${parsed.data.from}>`
      : parsed.data.from;
    const text = `${parsed.data.text.trim()}\n\n— Received by email from ${sender}`;
    const issue = await createIssue(deps, ctx, {
      teamId: integration.config['teamId'] as string,
      title: parsed.data.subject.trim().slice(0, 500) || '(no subject)',
      description: plainTextToRichText(text.slice(0, 50_000)),
      priority: 0,
      labelIds: [],
    });
    return {
      status: 'processed',
      detail: {
        issueId: issue.id,
        identifier: issue.identifier,
        from: parsed.data.from.slice(0, 254),
      },
    };
  });
}

// ---------------------------------------------------------------------------
// Outbound (worker)
// ---------------------------------------------------------------------------

/** True when the event's subject is visible to every (non-guest) member. */
async function isOrgPublic(deps: CoreDeps, event: OutboxEvent): Promise<boolean> {
  const p = event.payload;
  if (event.type.startsWith('issue.')) {
    const teamId =
      (p['issue'] as { teamId?: string } | undefined)?.teamId ??
      (p['teamId'] as string | undefined);
    if (!teamId) return false;
    const team = await deps.db.team.findUnique({
      where: { id: teamId },
      select: { visibility: true },
    });
    return team?.visibility === 'PUBLIC';
  }
  if (event.type.startsWith('comment.')) {
    if (p['targetType'] !== 'issue' || typeof p['targetId'] !== 'string') return false;
    const issue = await deps.db.issue.findUnique({
      where: { id: p['targetId'] },
      select: { team: { select: { visibility: true } } },
    });
    return issue?.team.visibility === 'PUBLIC';
  }
  if (event.type.startsWith('project.')) {
    const project = await deps.db.project.findUnique({
      where: { id: event.entityId },
      select: { teams: { select: { team: { select: { visibility: true } } } } },
    });
    return (
      project !== null &&
      (project.teams.length === 0 || project.teams.some((t) => t.team.visibility === 'PUBLIC'))
    );
  }
  if (event.type === 'message.created') return p['channelType'] === 'PUBLIC';
  if (event.type.startsWith('document.')) {
    const doc = await deps.db.document.findUnique({
      where: { id: event.entityId },
      select: { space: { select: { visibility: true } } },
    });
    return doc?.space.visibility === 'PUBLIC';
  }
  return event.type.startsWith('member.');
}

function slackText(deps: CoreDeps, orgSlug: string, event: OutboxEvent): string {
  const p = event.payload;
  const issue = p['issue'] as { title?: string } | undefined;
  const identifier = typeof p['identifier'] === 'string' ? p['identifier'] : null;
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const link = (path: string, label: string) =>
    `<${deps.config.appUrl}/${orgSlug}${path}|${esc(label)}>`;
  switch (event.type) {
    case 'issue.created':
      return `New issue ${identifier ? link(`/issue/${identifier}`, identifier) : ''}: ${esc(issue?.title ?? '')}`;
    case 'issue.updated':
      return `Updated ${identifier ? link(`/issue/${identifier}`, identifier) : 'issue'}: ${esc(issue?.title ?? '')} (${Object.keys((p['changes'] as object | undefined) ?? {}).join(', ')})`;
    case 'comment.created':
      return `New comment on ${esc(String(p['targetLabel'] ?? 'an issue'))}: ${esc(String(p['excerpt'] ?? '').slice(0, 200))}`;
    case 'project.created':
    case 'project.updated':
      return `Project ${event.type === 'project.created' ? 'created' : 'updated'}: ${link(`/project/${event.entityId}`, String(p['name'] ?? 'project'))}`;
    case 'message.created':
      return `#${esc(String(p['channelName'] ?? 'channel'))}: ${esc(String(p['excerpt'] ?? '').slice(0, 200))}`;
    default:
      return `${event.type} in NEXUS`;
  }
}

/** Posts an event to every enabled Slack integration subscribed to it. Idempotent per event. */
export async function dispatchSlackEvent(deps: CoreDeps, event: OutboxEvent): Promise<number> {
  const integrations = await deps.db.integration.findMany({
    where: { organizationId: event.organizationId, provider: 'SLACK', enabled: true },
    select: {
      id: true,
      organizationId: true,
      config: true,
      credentialsEncrypted: true,
      organization: { select: { slug: true } },
    },
  });
  const subscribed = integrations.filter(
    (i) =>
      Array.isArray((i.config as { events?: unknown }).events) &&
      ((i.config as { events: string[] }).events as WebhookEventType[]).includes(
        event.type as WebhookEventType,
      ),
  );
  if (subscribed.length === 0 || !(await isOrgPublic(deps, event))) return 0;
  let sent = 0;
  for (const integration of subscribed) {
    let recordId: string;
    try {
      const rec = await deps.db.integrationEvent.create({
        data: {
          organizationId: integration.organizationId,
          integrationId: integration.id,
          direction: 'out',
          externalId: event.id,
          eventType: event.type,
          status: 'sending',
        },
        select: { id: true },
      });
      recordId = rec.id;
    } catch (err) {
      if (isUniqueViolation(err)) continue; // already posted for this event
      throw err;
    }
    const creds = integration.credentialsEncrypted
      ? (JSON.parse(deps.encryptor.decrypt(integration.credentialsEncrypted)) as {
          webhookUrl?: string;
        })
      : {};
    if (!creds.webhookUrl) {
      await deps.db.integrationEvent.update({
        where: { id: recordId },
        data: { status: 'failed', error: 'Missing webhook URL' },
      });
      continue;
    }
    const result = await deliverHttp({
      url: creds.webhookUrl,
      body: JSON.stringify({ text: slackText(deps, integration.organization.slug, event) }),
      headers: { 'content-type': 'application/json', 'user-agent': 'NEXUS-Integrations/1.0' },
      timeoutMs: deps.config.webhooks.timeoutMs,
      policy: {
        allowPrivateNetworks: deps.config.webhooks.allowPrivateNetworks,
        requireHttps: true,
      },
    });
    await deps.db.integrationEvent.update({
      where: { id: recordId },
      data: {
        status: result.ok ? 'delivered' : 'failed',
        summary: asJson({ status: result.status, durationMs: result.durationMs }),
        error: result.error?.slice(0, 1000) ?? null,
      },
    });
    if (result.ok) {
      sent++;
      await deps.db.integration.update({
        where: { id: integration.id },
        data: { lastEventAt: deps.now() },
      });
    }
  }
  return sent;
}
