import { and, count, desc, eq, inArray, lt } from 'drizzle-orm';
import type { z } from 'zod';
import { decodeCursor, isUuid, toPage, type IntegrationProvider, type Page } from '@nexus/shared';
import { integrationsContract } from '@nexus/shared/contracts';
import { schema, uuidv7, type Executor } from '@nexus/db';
import { inTransaction, type AppContext } from '../../context';
import { recordAudit, type RequestMeta } from '../../events/audit';
import type { EventActor } from '../../events/outbox';
import { assertTeamsInOrg, authorize } from '../../authz/resources';
import { randomToken, sha256Hex } from '../../lib/crypto';
import { AppError, NotFoundError, ValidationError } from '../../lib/errors';
import type { OrgContext } from '../../http/route';
import { assertOutboundUrl, generateSigningSecret } from '../webhooks/service';

const { INTEGRATION_CONFIG_SCHEMAS } = integrationsContract;

type Integration = integrationsContract.Integration;
type IntegrationWithSecret = integrationsContract.IntegrationWithSecret;
type IntegrationEvent = integrationsContract.IntegrationEvent;
type CreateIntegrationInput = integrationsContract.CreateIntegrationInput;
type UpdateIntegrationInput = integrationsContract.UpdateIntegrationInput;

export type IntegrationRow = typeof schema.integrations.$inferSelect;

export const MAX_INTEGRATIONS_PER_ORG = 50;
/** Prefix of inbound email tokens (recognized by log redaction). */
export const EMAIL_TOKEN_PREFIX = 'nxe_';

const INTEGRATION = { kind: 'integration' } as const;

/** Stored-only config keys: never returned by the API. */
interface StoredEmailConfig {
  teamId: string;
  inboundTokenHash: string;
}

export function generateEmailToken(): string {
  return `${EMAIL_TOKEN_PREFIX}${randomToken(32)}`;
}

function issuesOf(error: z.ZodError, prefix: string) {
  return error.issues.slice(0, 50).map((issue) => ({
    path: [prefix, ...issue.path.map(String)].join('.'),
    message: issue.message,
    code: issue.code,
  }));
}

/** Validate (and normalize) a provider configuration from a request body. */
export function parseProviderConfig(
  provider: IntegrationProvider,
  raw: unknown,
  path = 'body.config',
): Record<string, unknown> {
  const result = INTEGRATION_CONFIG_SCHEMAS[provider].safeParse(raw);
  if (!result.success)
    throw new ValidationError('Invalid integration configuration', issuesOf(result.error, path));
  return result.data as Record<string, unknown>;
}

/** The non-secret part of a stored configuration (strips e.g. the email token hash). */
export function publicConfig(
  row: Pick<IntegrationRow, 'provider' | 'config'>,
): Record<string, unknown> {
  const parsed = INTEGRATION_CONFIG_SCHEMAS[row.provider].strip().safeParse(row.config);
  return parsed.success ? (parsed.data as Record<string, unknown>) : {};
}

export function inboundUrlOf(
  ctx: Pick<AppContext, 'env'>,
  row: Pick<IntegrationRow, 'id' | 'provider'>,
): string | null {
  const base = ctx.env.API_PUBLIC_URL.replace(/\/+$/, '');
  if (row.provider === 'github') return `${base}/api/v1/integrations/github/${row.id}/webhook`;
  if (row.provider === 'email') return `${base}/api/v1/integrations/email/${row.id}/inbound`;
  return null;
}

function hasSecret(row: IntegrationRow): boolean {
  if (row.provider === 'email')
    return typeof (row.config as Partial<StoredEmailConfig>).inboundTokenHash === 'string';
  return row.secretEncrypted !== null;
}

async function toDtos(
  ctx: AppContext,
  db: Executor,
  rows: IntegrationRow[],
): Promise<Integration[]> {
  const creatorIds = [...new Set(rows.map((r) => r.createdById).filter((x): x is string => !!x))];
  const users =
    creatorIds.length === 0
      ? []
      : await db
          .select({
            id: schema.users.id,
            name: schema.users.name,
            avatarUrl: schema.users.avatarUrl,
          })
          .from(schema.users)
          .where(inArray(schema.users.id, creatorIds));
  const byId = new Map(users.map((u) => [u.id, u]));
  return rows.map((r) => ({
    id: r.id,
    provider: r.provider,
    name: r.name,
    enabled: r.enabled,
    config: publicConfig(r),
    hasSecret: hasSecret(r),
    lastError: r.lastError,
    inboundUrl: inboundUrlOf(ctx, r),
    createdBy: (r.createdById && byId.get(r.createdById)) || null,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  }));
}

async function toDto(ctx: AppContext, row: IntegrationRow): Promise<Integration> {
  return (await toDtos(ctx, ctx.db, [row]))[0]!;
}

/** Tenant-scoped lookup. */
export async function loadIntegration(
  db: Executor,
  org: OrgContext,
  integrationId: string,
  options: { forUpdate?: boolean } = {},
): Promise<IntegrationRow> {
  if (!isUuid(integrationId)) throw new NotFoundError('Integration');
  const query = db
    .select()
    .from(schema.integrations)
    .where(
      and(
        eq(schema.integrations.id, integrationId),
        eq(schema.integrations.organizationId, org.id),
      ),
    )
    .limit(1);
  const [row] = options.forUpdate ? await query.for('update') : await query;
  if (!row) throw new NotFoundError('Integration');
  return row;
}

/** Verify ids and URLs referenced by a configuration belong to / are allowed for this org. */
async function assertConfigReferences(
  ctx: AppContext,
  db: Executor,
  orgId: string,
  provider: IntegrationProvider,
  config: Record<string, unknown>,
): Promise<void> {
  const teamIds = Array.isArray(config.teamIds) ? (config.teamIds as string[]) : [];
  if (provider === 'email') teamIds.push(config.teamId as string);
  await assertTeamsInOrg(db, orgId, teamIds);
  if (provider === 'webhook') assertOutboundUrl(ctx, config.url as string, 'body.config.url');
}

export async function listIntegrations(
  ctx: AppContext,
  org: OrgContext,
  query: { cursor?: string; limit: number; provider?: IntegrationProvider },
): Promise<Page<Integration>> {
  authorize(org, 'read', INTEGRATION, 'Integration');
  const it = schema.integrations;
  const cursor = decodeCursor(query.cursor);
  const rows = await ctx.db
    .select()
    .from(it)
    .where(
      and(
        eq(it.organizationId, org.id),
        query.provider ? eq(it.provider, query.provider) : undefined,
        cursor && isUuid(cursor.id) ? lt(it.id, cursor.id) : undefined,
      ),
    )
    .orderBy(desc(it.id))
    .limit(query.limit + 1);
  const page = toPage(rows, query.limit, (r) => ({ k: null, id: r.id }));
  return { data: await toDtos(ctx, ctx.db, page.data), pageInfo: page.pageInfo };
}

export async function getIntegration(
  ctx: AppContext,
  org: OrgContext,
  integrationId: string,
): Promise<Integration> {
  authorize(org, 'read', INTEGRATION, 'Integration');
  return toDto(ctx, await loadIntegration(ctx.db, org, integrationId));
}

export async function createIntegration(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  input: CreateIntegrationInput,
  meta: RequestMeta,
): Promise<IntegrationWithSecret> {
  authorize(org, 'create', INTEGRATION, 'Integration');
  const id = uuidv7();
  let config: Record<string, unknown> = { ...input.config };
  let secret: string | null = null;
  /** Secret generated by the server: returned once in the response. */
  let revealed: string | null = null;
  switch (input.provider) {
    case 'github':
      secret = input.secret ?? randomToken(32);
      revealed = input.secret ? null : secret;
      break;
    case 'webhook':
      secret = input.secret ?? generateSigningSecret();
      revealed = input.secret ? null : secret;
      break;
    case 'slack':
      secret = assertOutboundUrl(ctx, input.webhookUrl, 'body.webhookUrl');
      break;
    case 'email': {
      revealed = generateEmailToken();
      const stored: StoredEmailConfig = {
        teamId: input.config.teamId,
        inboundTokenHash: sha256Hex(revealed),
      };
      config = { ...stored };
      break;
    }
  }

  const row = await inTransaction(ctx, async (tx) => {
    await assertConfigReferences(ctx, tx, org.id, input.provider, config);
    await tx
      .select({ id: schema.organizations.id })
      .from(schema.organizations)
      .where(eq(schema.organizations.id, org.id))
      .for('update');
    const [existing] = await tx
      .select({ n: count() })
      .from(schema.integrations)
      .where(eq(schema.integrations.organizationId, org.id));
    if (Number(existing?.n ?? 0) >= MAX_INTEGRATIONS_PER_ORG)
      throw new AppError(
        'unprocessable',
        `An organization can have at most ${MAX_INTEGRATIONS_PER_ORG} integrations`,
      );
    const [created] = await tx
      .insert(schema.integrations)
      .values({
        id,
        organizationId: org.id,
        provider: input.provider,
        name: input.name,
        config,
        // AAD = integration id: ciphertexts cannot be swapped between rows.
        secretEncrypted: secret !== null ? ctx.secretBox.encrypt(secret, id) : null,
        enabled: input.enabled,
        createdById: actor.type === 'user' || actor.type === 'api_key' ? actor.id : null,
      })
      .returning();
    await recordAudit(tx, {
      organizationId: org.id,
      actor,
      action: 'integration.created',
      targetType: 'integration',
      targetId: id,
      metadata: { provider: input.provider, name: input.name },
      request: meta,
    });
    return created!;
  });
  return { ...(await toDto(ctx, row)), secret: revealed };
}

export async function updateIntegration(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  integrationId: string,
  input: UpdateIntegrationInput,
  meta: RequestMeta,
): Promise<Integration> {
  authorize(org, 'update', INTEGRATION, 'Integration');
  const row = await inTransaction(ctx, async (tx) => {
    const current = await loadIntegration(tx, org, integrationId, { forUpdate: true });
    const provider = current.provider;
    let config: Record<string, unknown> | undefined;
    if (input.config !== undefined) {
      config = parseProviderConfig(provider, input.config);
      await assertConfigReferences(ctx, tx, org.id, provider, config);
      if (provider === 'email') {
        // Keep the inbound token: configuration edits do not invalidate it.
        const stored = current.config as Partial<StoredEmailConfig>;
        config = { ...config, inboundTokenHash: stored.inboundTokenHash };
      }
    }
    let secretEncrypted: string | undefined;
    if (input.secret !== undefined) {
      if (provider !== 'github' && provider !== 'webhook')
        throw new ValidationError('This provider does not take a signing secret', [
          { path: 'body.secret', message: 'Not supported for this provider' },
        ]);
      secretEncrypted = ctx.secretBox.encrypt(input.secret, current.id);
    }
    if (input.webhookUrl !== undefined) {
      if (provider !== 'slack')
        throw new ValidationError('Only Slack integrations take a webhook URL', [
          { path: 'body.webhookUrl', message: 'Not supported for this provider' },
        ]);
      const url = assertOutboundUrl(ctx, input.webhookUrl, 'body.webhookUrl');
      secretEncrypted = ctx.secretBox.encrypt(url, current.id);
    }
    const [updated] = await tx
      .update(schema.integrations)
      .set({
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.enabled !== undefined ? { enabled: input.enabled } : {}),
        ...(config !== undefined ? { config } : {}),
        ...(secretEncrypted !== undefined ? { secretEncrypted } : {}),
        // A configuration or credential change starts with a clean slate.
        ...(config !== undefined || secretEncrypted !== undefined || input.enabled === true
          ? { lastError: null }
          : {}),
      })
      .where(
        and(eq(schema.integrations.id, current.id), eq(schema.integrations.organizationId, org.id)),
      )
      .returning();
    await recordAudit(tx, {
      organizationId: org.id,
      actor,
      action: 'integration.updated',
      targetType: 'integration',
      targetId: current.id,
      metadata: {
        provider,
        fields: Object.entries(input)
          .filter(([, v]) => v !== undefined)
          .map(([k]) => k),
      },
      request: meta,
    });
    return updated!;
  });
  return toDto(ctx, row);
}

/**
 * Generate a new signing secret (github, webhook) or inbound token (email), returned once.
 * Slack credentials are the incoming-webhook URL itself: replace it with PATCH webhookUrl.
 */
export async function rotateIntegrationSecret(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  integrationId: string,
  meta: RequestMeta,
): Promise<IntegrationWithSecret> {
  authorize(org, 'update', INTEGRATION, 'Integration');
  let revealed = '';
  const row = await inTransaction(ctx, async (tx) => {
    const current = await loadIntegration(tx, org, integrationId, { forUpdate: true });
    let changes: Partial<IntegrationRow>;
    switch (current.provider) {
      case 'github':
        revealed = randomToken(32);
        changes = { secretEncrypted: ctx.secretBox.encrypt(revealed, current.id) };
        break;
      case 'webhook':
        revealed = generateSigningSecret();
        changes = { secretEncrypted: ctx.secretBox.encrypt(revealed, current.id) };
        break;
      case 'email':
        revealed = generateEmailToken();
        changes = { config: { ...current.config, inboundTokenHash: sha256Hex(revealed) } };
        break;
      case 'slack':
        throw new AppError(
          'unprocessable',
          'Slack integrations are authenticated by their webhook URL; update webhookUrl instead',
        );
    }
    const [updated] = await tx
      .update(schema.integrations)
      .set(changes)
      .where(
        and(eq(schema.integrations.id, current.id), eq(schema.integrations.organizationId, org.id)),
      )
      .returning();
    await recordAudit(tx, {
      organizationId: org.id,
      actor,
      action: 'integration.updated',
      targetType: 'integration',
      targetId: current.id,
      metadata: { provider: current.provider, fields: ['credentials'], rotated: true },
      request: meta,
    });
    return updated!;
  });
  return { ...(await toDto(ctx, row)), secret: revealed };
}

export async function deleteIntegration(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  integrationId: string,
  meta: RequestMeta,
): Promise<void> {
  authorize(org, 'delete', INTEGRATION, 'Integration');
  await inTransaction(ctx, async (tx) => {
    const current = await loadIntegration(tx, org, integrationId, { forUpdate: true });
    await tx
      .delete(schema.integrations)
      .where(
        and(eq(schema.integrations.id, current.id), eq(schema.integrations.organizationId, org.id)),
      );
    await recordAudit(tx, {
      organizationId: org.id,
      actor,
      action: 'integration.deleted',
      targetType: 'integration',
      targetId: current.id,
      metadata: { provider: current.provider, name: current.name },
      request: meta,
    });
  });
}

export async function listIntegrationEvents(
  ctx: AppContext,
  org: OrgContext,
  integrationId: string,
  query: { cursor?: string; limit: number },
): Promise<Page<IntegrationEvent>> {
  authorize(org, 'read', INTEGRATION, 'Integration');
  const integration = await loadIntegration(ctx.db, org, integrationId);
  const ev = schema.integrationEvents;
  const cursor = decodeCursor(query.cursor);
  const rows = await ctx.db
    .select({
      id: ev.id,
      externalId: ev.externalId,
      type: ev.type,
      processedAt: ev.processedAt,
      error: ev.error,
      createdAt: ev.createdAt,
    })
    .from(ev)
    .where(
      and(
        eq(ev.organizationId, org.id),
        eq(ev.integrationId, integration.id),
        cursor && isUuid(cursor.id) ? lt(ev.id, cursor.id) : undefined,
      ),
    )
    .orderBy(desc(ev.id))
    .limit(query.limit + 1);
  const page = toPage(rows, query.limit, (r) => ({ k: null, id: r.id }));
  return {
    data: page.data.map((r) => ({
      id: r.id,
      externalId: r.externalId,
      type: r.type,
      processedAt: r.processedAt?.toISOString() ?? null,
      error: r.error,
      createdAt: r.createdAt.toISOString(),
    })),
    pageInfo: page.pageInfo,
  };
}
