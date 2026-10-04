import { randomBytes } from 'node:crypto';
import { and, asc, count, desc, eq, inArray, lt } from 'drizzle-orm';
import { decodeCursor, isUuid, toPage, type Page, type WebhookDeliveryStatus } from '@nexus/shared';
import type { webhooksContract } from '@nexus/shared/contracts';
import { schema, uuidv7, type Executor } from '@nexus/db';
import { inTransaction, type AppContext } from '../../context';
import { recordAudit, type RequestMeta } from '../../events/audit';
import type { EventActor } from '../../events/outbox';
import { authorize } from '../../authz/resources';
import { AppError, ConflictError, NotFoundError, ValidationError } from '../../lib/errors';
import { UnsafeUrlError, validateOutboundUrl } from '../../lib/ssrf';
import type { OrgContext } from '../../http/route';
import { buildWebhookBody, deliverWebhook, outboundPolicy, PING_EVENT_TYPE } from './delivery';

type CreateWebhookInput = webhooksContract.CreateWebhookInput;
type UpdateWebhookInput = webhooksContract.UpdateWebhookInput;
type WebhookDelivery = webhooksContract.WebhookDelivery;
type WebhookDeliveryAttempt = webhooksContract.WebhookDeliveryAttempt;
type WebhookDeliveryDetail = webhooksContract.WebhookDeliveryDetail;
type WebhookEndpoint = webhooksContract.WebhookEndpoint;
type WebhookEndpointWithSecret = webhooksContract.WebhookEndpointWithSecret;

export type EndpointRow = typeof schema.webhookEndpoints.$inferSelect;
export type DeliveryRow = typeof schema.webhookDeliveries.$inferSelect;

/** Upper bound on endpoints per organization (each event fans out to every endpoint). */
export const MAX_ENDPOINTS_PER_ORG = 25;
const SECRET_PREFIX_LENGTH = 10; // "whsec_" + 4 characters

const WEBHOOK = { kind: 'webhook' } as const;

export function generateSigningSecret(): string {
  return `whsec_${randomBytes(32).toString('base64url')}`;
}

/** Static SSRF validation of a webhook URL (DNS is re-checked at delivery time). */
export function assertOutboundUrl(
  ctx: Pick<AppContext, 'env'>,
  url: string,
  path = 'body.url',
): string {
  try {
    return validateOutboundUrl(url, outboundPolicy(ctx.env)).toString();
  } catch (err) {
    if (err instanceof UnsafeUrlError)
      throw new ValidationError('This URL is not allowed', [{ path, message: err.message }]);
    throw err;
  }
}

function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return 'invalid';
  }
}

// ------------------------------------------------------------------------------------ DTOs

async function creatorSummaries(
  db: Executor,
  ids: Array<string | null>,
): Promise<Map<string, { id: string; name: string; avatarUrl: string | null }>> {
  const unique = [...new Set(ids.filter((x): x is string => x !== null))];
  if (unique.length === 0) return new Map();
  const rows = await db
    .select({ id: schema.users.id, name: schema.users.name, avatarUrl: schema.users.avatarUrl })
    .from(schema.users)
    .where(inArray(schema.users.id, unique));
  return new Map(rows.map((r) => [r.id, r]));
}

function endpointDto(
  row: EndpointRow,
  creators: Map<string, { id: string; name: string; avatarUrl: string | null }>,
): WebhookEndpoint {
  return {
    id: row.id,
    url: row.url,
    description: row.description,
    events: row.events,
    enabled: row.enabled,
    disabledReason: row.disabledReason,
    consecutiveFailures: row.consecutiveFailures,
    secretPrefix: row.secretPrefix,
    createdBy: (row.createdById && creators.get(row.createdById)) || null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function toEndpointDtos(
  db: Executor,
  rows: EndpointRow[],
): Promise<WebhookEndpoint[]> {
  const creators = await creatorSummaries(
    db,
    rows.map((r) => r.createdById),
  );
  return rows.map((r) => endpointDto(r, creators));
}

async function toEndpointDto(db: Executor, row: EndpointRow): Promise<WebhookEndpoint> {
  return (await toEndpointDtos(db, [row]))[0]!;
}

export function deliveryDto(row: DeliveryRow): WebhookDelivery {
  return {
    id: row.id,
    endpointId: row.endpointId,
    eventId: row.eventId,
    eventType: row.eventType,
    status: row.status,
    attemptCount: row.attemptCount,
    nextAttemptAt: row.nextAttemptAt?.toISOString() ?? null,
    lastAttemptAt: row.lastAttemptAt?.toISOString() ?? null,
    lastResponseStatus: row.lastResponseStatus,
    lastError: row.lastError,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function attemptDto(
  row: typeof schema.webhookDeliveryAttempts.$inferSelect,
): WebhookDeliveryAttempt {
  return {
    id: row.id,
    attemptNumber: row.attemptNumber,
    requestHeaders: row.requestHeaders,
    responseStatus: row.responseStatus,
    responseHeaders: row.responseHeaders ?? null,
    responseBodyExcerpt: row.responseBodyExcerpt,
    error: row.error,
    durationMs: row.durationMs,
    manual: row.manual,
    createdAt: row.createdAt.toISOString(),
  };
}

// ------------------------------------------------------------------------------- endpoints

/** Tenant-scoped endpoint lookup: ids of other organizations are indistinguishable from unknown ids. */
export async function loadEndpoint(
  db: Executor,
  org: OrgContext,
  endpointId: string,
  options: { forUpdate?: boolean } = {},
): Promise<EndpointRow> {
  if (!isUuid(endpointId)) throw new NotFoundError('Webhook');
  const query = db
    .select()
    .from(schema.webhookEndpoints)
    .where(
      and(
        eq(schema.webhookEndpoints.id, endpointId),
        eq(schema.webhookEndpoints.organizationId, org.id),
      ),
    )
    .limit(1);
  const [row] = options.forUpdate ? await query.for('update') : await query;
  if (!row) throw new NotFoundError('Webhook');
  return row;
}

export async function listEndpoints(
  ctx: AppContext,
  org: OrgContext,
  query: { cursor?: string; limit: number },
): Promise<Page<WebhookEndpoint>> {
  authorize(org, 'read', WEBHOOK, 'Webhook');
  const e = schema.webhookEndpoints;
  const cursor = decodeCursor(query.cursor);
  const rows = await ctx.db
    .select()
    .from(e)
    .where(
      and(
        eq(e.organizationId, org.id),
        cursor && isUuid(cursor.id) ? lt(e.id, cursor.id) : undefined,
      ),
    )
    .orderBy(desc(e.id))
    .limit(query.limit + 1);
  const page = toPage(rows, query.limit, (r) => ({ k: null, id: r.id }));
  return { data: await toEndpointDtos(ctx.db, page.data), pageInfo: page.pageInfo };
}

export async function getEndpoint(
  ctx: AppContext,
  org: OrgContext,
  endpointId: string,
): Promise<WebhookEndpoint> {
  authorize(org, 'read', WEBHOOK, 'Webhook');
  return toEndpointDto(ctx.db, await loadEndpoint(ctx.db, org, endpointId));
}

export async function createEndpoint(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  input: CreateWebhookInput,
  meta: RequestMeta,
): Promise<WebhookEndpointWithSecret> {
  authorize(org, 'create', WEBHOOK, 'Webhook');
  const url = assertOutboundUrl(ctx, input.url);
  const secret = generateSigningSecret();
  const id = uuidv7();
  const row = await inTransaction(ctx, async (tx) => {
    // Serialize concurrent creations per org so the endpoint cap holds.
    await tx
      .select({ id: schema.organizations.id })
      .from(schema.organizations)
      .where(eq(schema.organizations.id, org.id))
      .for('update');
    const [existing] = await tx
      .select({ n: count() })
      .from(schema.webhookEndpoints)
      .where(eq(schema.webhookEndpoints.organizationId, org.id));
    if (Number(existing?.n ?? 0) >= MAX_ENDPOINTS_PER_ORG)
      throw new AppError(
        'unprocessable',
        `An organization can have at most ${MAX_ENDPOINTS_PER_ORG} webhook endpoints`,
      );
    const [created] = await tx
      .insert(schema.webhookEndpoints)
      .values({
        id,
        organizationId: org.id,
        url,
        description: input.description || null,
        events: input.events,
        // AAD = endpoint id: a ciphertext copied onto another endpoint row fails to decrypt.
        secretEncrypted: ctx.secretBox.encrypt(secret, id),
        secretPrefix: secret.slice(0, SECRET_PREFIX_LENGTH),
        enabled: input.enabled,
        createdById: actor.type === 'user' || actor.type === 'api_key' ? actor.id : null,
      })
      .returning();
    await recordAudit(tx, {
      organizationId: org.id,
      actor,
      action: 'webhook.created',
      targetType: 'webhook',
      targetId: id,
      metadata: { host: hostOf(url), events: input.events, enabled: input.enabled },
      request: meta,
    });
    return created!;
  });
  return { ...(await toEndpointDto(ctx.db, row)), secret };
}

export async function updateEndpoint(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  endpointId: string,
  input: UpdateWebhookInput,
  meta: RequestMeta,
): Promise<WebhookEndpoint> {
  authorize(org, 'update', WEBHOOK, 'Webhook');
  const url = input.url !== undefined ? assertOutboundUrl(ctx, input.url) : undefined;
  const row = await inTransaction(ctx, async (tx) => {
    const current = await loadEndpoint(tx, org, endpointId, { forUpdate: true });
    const reenabling = input.enabled === true && !current.enabled;
    const [updated] = await tx
      .update(schema.webhookEndpoints)
      .set({
        ...(url !== undefined ? { url } : {}),
        ...(input.events !== undefined ? { events: input.events } : {}),
        ...(input.description !== undefined ? { description: input.description || null } : {}),
        ...(input.enabled !== undefined ? { enabled: input.enabled } : {}),
        // Re-enabling clears the automatic-disable state so the endpoint gets a fresh start.
        ...(reenabling ? { consecutiveFailures: 0, disabledReason: null } : {}),
      })
      .where(
        and(
          eq(schema.webhookEndpoints.id, current.id),
          eq(schema.webhookEndpoints.organizationId, org.id),
        ),
      )
      .returning();
    const fields = Object.entries(input)
      .filter(([, v]) => v !== undefined)
      .map(([k]) => k);
    await recordAudit(tx, {
      organizationId: org.id,
      actor,
      action: 'webhook.updated',
      targetType: 'webhook',
      targetId: current.id,
      metadata: {
        fields,
        ...(url !== undefined ? { host: { from: hostOf(current.url), to: hostOf(url) } } : {}),
        ...(input.enabled !== undefined ? { enabled: input.enabled } : {}),
      },
      request: meta,
    });
    return updated!;
  });
  return toEndpointDto(ctx.db, row);
}

export async function deleteEndpoint(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  endpointId: string,
  meta: RequestMeta,
): Promise<void> {
  authorize(org, 'delete', WEBHOOK, 'Webhook');
  await inTransaction(ctx, async (tx) => {
    const current = await loadEndpoint(tx, org, endpointId, { forUpdate: true });
    // Deliveries and attempts cascade.
    await tx
      .delete(schema.webhookEndpoints)
      .where(
        and(
          eq(schema.webhookEndpoints.id, current.id),
          eq(schema.webhookEndpoints.organizationId, org.id),
        ),
      );
    await recordAudit(tx, {
      organizationId: org.id,
      actor,
      action: 'webhook.deleted',
      targetType: 'webhook',
      targetId: current.id,
      metadata: { host: hostOf(current.url) },
      request: meta,
    });
  });
}

export async function rotateEndpointSecret(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  endpointId: string,
  meta: RequestMeta,
): Promise<WebhookEndpointWithSecret> {
  authorize(org, 'update', WEBHOOK, 'Webhook');
  const secret = generateSigningSecret();
  const row = await inTransaction(ctx, async (tx) => {
    const current = await loadEndpoint(tx, org, endpointId, { forUpdate: true });
    const [updated] = await tx
      .update(schema.webhookEndpoints)
      .set({
        secretEncrypted: ctx.secretBox.encrypt(secret, current.id),
        secretPrefix: secret.slice(0, SECRET_PREFIX_LENGTH),
      })
      .where(
        and(
          eq(schema.webhookEndpoints.id, current.id),
          eq(schema.webhookEndpoints.organizationId, org.id),
        ),
      )
      .returning();
    await recordAudit(tx, {
      organizationId: org.id,
      actor,
      action: 'webhook.secret_rotated',
      targetType: 'webhook',
      targetId: current.id,
      metadata: { host: hostOf(current.url) },
      request: meta,
    });
    return updated!;
  });
  return { ...(await toEndpointDto(ctx.db, row)), secret };
}

// ------------------------------------------------------------------------------ deliveries

async function loadDelivery(
  db: Executor,
  org: OrgContext,
  endpointId: string,
  deliveryId: string,
): Promise<DeliveryRow> {
  if (!isUuid(deliveryId)) throw new NotFoundError('Delivery');
  const [row] = await db
    .select()
    .from(schema.webhookDeliveries)
    .where(
      and(
        eq(schema.webhookDeliveries.id, deliveryId),
        eq(schema.webhookDeliveries.endpointId, endpointId),
        eq(schema.webhookDeliveries.organizationId, org.id),
      ),
    )
    .limit(1);
  if (!row) throw new NotFoundError('Delivery');
  return row;
}

export async function listDeliveries(
  ctx: AppContext,
  org: OrgContext,
  endpointId: string,
  query: { cursor?: string; limit: number; status?: WebhookDeliveryStatus[] },
): Promise<Page<WebhookDelivery>> {
  authorize(org, 'read', WEBHOOK, 'Webhook');
  const endpoint = await loadEndpoint(ctx.db, org, endpointId);
  const d = schema.webhookDeliveries;
  const cursor = decodeCursor(query.cursor);
  const rows = await ctx.db
    .select()
    .from(d)
    .where(
      and(
        eq(d.organizationId, org.id),
        eq(d.endpointId, endpoint.id),
        query.status && query.status.length > 0 ? inArray(d.status, query.status) : undefined,
        cursor && isUuid(cursor.id) ? lt(d.id, cursor.id) : undefined,
      ),
    )
    // Ids are UUIDv7 (time-ordered): newest first, stable keyset.
    .orderBy(desc(d.id))
    .limit(query.limit + 1);
  const page = toPage(rows, query.limit, (r) => ({ k: null, id: r.id }));
  return { data: page.data.map(deliveryDto), pageInfo: page.pageInfo };
}

export async function getDeliveryDetail(
  ctx: AppContext,
  org: OrgContext,
  endpointId: string,
  deliveryId: string,
): Promise<WebhookDeliveryDetail> {
  authorize(org, 'read', WEBHOOK, 'Webhook');
  const endpoint = await loadEndpoint(ctx.db, org, endpointId);
  const row = await loadDelivery(ctx.db, org, endpoint.id, deliveryId);
  return deliveryDetailOf(ctx.db, org, row);
}

async function deliveryDetailOf(
  db: Executor,
  org: OrgContext,
  row: DeliveryRow,
): Promise<WebhookDeliveryDetail> {
  const attempts = await db
    .select()
    .from(schema.webhookDeliveryAttempts)
    .where(
      and(
        eq(schema.webhookDeliveryAttempts.deliveryId, row.id),
        eq(schema.webhookDeliveryAttempts.organizationId, org.id),
      ),
    )
    .orderBy(
      asc(schema.webhookDeliveryAttempts.attemptNumber),
      asc(schema.webhookDeliveryAttempts.id),
    );
  return { ...deliveryDto(row), payload: row.payload, attempts: attempts.map(attemptDto) };
}

/** Manual redelivery (also of dead deliveries). Runs synchronously so the caller sees the result. */
export async function retryDelivery(
  ctx: AppContext,
  org: OrgContext,
  endpointId: string,
  deliveryId: string,
): Promise<WebhookDeliveryDetail> {
  authorize(org, 'update', WEBHOOK, 'Webhook');
  const endpoint = await loadEndpoint(ctx.db, org, endpointId);
  const row = await loadDelivery(ctx.db, org, endpoint.id, deliveryId);
  if (row.status === 'succeeded')
    throw new ConflictError('This delivery already succeeded', 'conflict');
  const result = await deliverWebhook(ctx, row.id, { manual: true });
  if (result.outcome === 'skipped') {
    if (result.reason === 'locked')
      throw new ConflictError('This delivery is being attempted right now; try again shortly');
    if (result.reason === 'already_succeeded')
      throw new ConflictError('This delivery already succeeded', 'conflict');
    throw new NotFoundError('Delivery');
  }
  return deliveryDetailOf(ctx.db, org, await loadDelivery(ctx.db, org, endpoint.id, row.id));
}

/** Send a synthetic 'ping' event to the endpoint (works for disabled endpoints too). */
export async function sendTestPing(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  endpointId: string,
): Promise<WebhookDeliveryDetail> {
  authorize(org, 'update', WEBHOOK, 'Webhook');
  const endpoint = await loadEndpoint(ctx.db, org, endpointId);
  const eventId = uuidv7();
  const now = ctx.clock.now();
  const payload = buildWebhookBody({
    id: eventId,
    type: PING_EVENT_TYPE,
    createdAt: now,
    organizationId: org.id,
    data: {
      webhookId: endpoint.id,
      message: 'This is a test delivery from NEXUS.',
      triggeredBy: actor.id,
    },
  });
  const [delivery] = await ctx.db
    .insert(schema.webhookDeliveries)
    .values({
      organizationId: org.id,
      endpointId: endpoint.id,
      eventId,
      eventType: PING_EVENT_TYPE,
      payload: payload as unknown as Record<string, unknown>,
      status: 'pending',
      nextAttemptAt: now,
    })
    .returning();
  await deliverWebhook(ctx, delivery!.id, { manual: true });
  return deliveryDetailOf(ctx.db, org, await loadDelivery(ctx.db, org, endpoint.id, delivery!.id));
}
