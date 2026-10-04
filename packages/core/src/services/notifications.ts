import type { DbOrTx, Prisma } from '@nexus/db';
import { buildPage, type NotificationType, type Page } from '@nexus/shared';
import {
  DEFAULT_NOTIFICATION_SETTING,
  notificationSettingsSchema,
  type NotificationDto,
  type NotificationSettings,
} from '@nexus/shared/schemas';
import type { OrgContext } from '../context.js';
import type { CoreDeps } from '../deps.js';
import { NotFoundError } from '../errors.js';
import { realtimeEvent } from '../events.js';
import { beforeCreatedAt, readCursor } from '../pagination.js';
import { asJson, iso, isoOrNull, userSummary, USER_SUMMARY_SELECT } from '../presenters.js';
import { jobId, QUEUE_NAMES } from '../queues.js';

/*
 * Notifications are per user and organization. The worker creates them from outbox
 * events (`createNotifications`); fan-out is idempotent through the
 * (user, source event, type) unique index. Each notification carries a denormalized
 * display snapshot so the inbox renders without per-row lookups.
 *
 * Delivery preferences (per type: in-app on/off, email instant/digest/off) are applied
 * at creation time for in-app and at send time for email, so a preference change takes
 * effect for emails that have not gone out yet.
 */

const NOTIFICATION_SELECT = {
  id: true,
  type: true,
  entityType: true,
  entityId: true,
  groupKey: true,
  data: true,
  readAt: true,
  archivedAt: true,
  createdAt: true,
  actorId: true,
} as const;

type NotificationRow = Prisma.NotificationGetPayload<{ select: typeof NOTIFICATION_SELECT }>;

async function actorsById(db: DbOrTx, ids: (string | null)[]) {
  const unique = [...new Set(ids.filter((v): v is string => v !== null))];
  if (unique.length === 0)
    return new Map<string, { id: string; name: string; avatarUrl: string | null }>();
  const users = await db.user.findMany({
    where: { id: { in: unique } },
    select: USER_SUMMARY_SELECT,
  });
  return new Map(users.map((u) => [u.id, u]));
}

function toDto(
  n: NotificationRow,
  actors: Map<string, { id: string; name: string; avatarUrl: string | null }>,
): NotificationDto {
  return {
    id: n.id,
    type: n.type,
    actor: userSummary(n.actorId ? actors.get(n.actorId) : null),
    entityType: n.entityType,
    entityId: n.entityId,
    groupKey: n.groupKey,
    data: (n.data ?? {}) as Record<string, unknown>,
    readAt: isoOrNull(n.readAt),
    archivedAt: isoOrNull(n.archivedAt),
    createdAt: iso(n.createdAt),
  };
}

export async function notificationDtos(
  db: DbOrTx,
  rows: NotificationRow[],
): Promise<NotificationDto[]> {
  const actors = await actorsById(
    db,
    rows.map((r) => r.actorId),
  );
  return rows.map((r) => toDto(r, actors));
}

function own(ctx: OrgContext) {
  return { userId: ctx.principal.userId, organizationId: ctx.orgId };
}

export async function unreadNotificationCount(deps: CoreDeps, ctx: OrgContext): Promise<number> {
  return deps.db.notification.count({ where: { ...own(ctx), readAt: null, archivedAt: null } });
}

export async function listNotifications(
  deps: CoreDeps,
  ctx: OrgContext,
  q: {
    unread?: boolean | undefined;
    includeArchived: boolean;
    limit: number;
    cursor?: string | undefined;
  },
): Promise<Page<NotificationDto> & { unreadCount: number }> {
  const cursor = readCursor(q.cursor, 2);
  const where: Prisma.NotificationWhereInput = {
    ...own(ctx),
    ...(q.includeArchived ? {} : { archivedAt: null }),
    ...(q.unread === true ? { readAt: null } : q.unread === false ? { readAt: { not: null } } : {}),
    ...(beforeCreatedAt(cursor) as Prisma.NotificationWhereInput),
  };
  const [rows, unreadCount] = await Promise.all([
    deps.db.notification.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: q.limit + 1,
      select: NOTIFICATION_SELECT,
    }),
    unreadNotificationCount(deps, ctx),
  ]);
  const page = buildPage(rows, q.limit, (r) => [iso(r.createdAt), r.id]);
  return { data: await notificationDtos(deps.db, page.data), pageInfo: page.pageInfo, unreadCount };
}

async function publishCount(
  deps: CoreDeps,
  ctx: OrgContext,
  extra: Record<string, unknown>,
): Promise<void> {
  const unreadCount = await unreadNotificationCount(deps, ctx);
  await deps.realtime.publish(
    `user:${ctx.principal.userId}`,
    realtimeEvent(
      'notifications.changed',
      ctx.orgId,
      ctx.principal.userId,
      { unreadCount, ...extra },
      deps.now(),
    ),
  );
}

/** Marks notifications read: specific ids, a whole group (e.g. one issue), or everything. */
export async function markNotificationsRead(
  deps: CoreDeps,
  ctx: OrgContext,
  input: { ids?: string[] | undefined; groupKey?: string | undefined; all?: boolean | undefined },
): Promise<{ updated: number; unreadCount: number }> {
  const scope: Prisma.NotificationWhereInput = input.all
    ? {}
    : input.groupKey
      ? { groupKey: input.groupKey }
      : { id: { in: input.ids ?? [] } };
  if (!input.all && !input.groupKey && (input.ids ?? []).length === 0)
    return { updated: 0, unreadCount: await unreadNotificationCount(deps, ctx) };
  const res = await deps.db.notification.updateMany({
    where: { ...own(ctx), ...scope, readAt: null },
    data: { readAt: deps.now() },
  });
  if (res.count > 0)
    await publishCount(deps, ctx, { read: input.all ? 'all' : (input.ids ?? input.groupKey) });
  return { updated: res.count, unreadCount: await unreadNotificationCount(deps, ctx) };
}

export async function markNotificationUnread(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
): Promise<void> {
  const res = await deps.db.notification.updateMany({
    where: { ...own(ctx), id },
    data: { readAt: null },
  });
  if (res.count === 0) throw new NotFoundError('Notification');
  await publishCount(deps, ctx, { unread: [id] });
}

export async function setNotificationArchived(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
  archived: boolean,
): Promise<void> {
  const now = deps.now();
  // Archiving also marks read: an archived notification never counts as unread.
  const res = await deps.db.notification.updateMany({
    where: { ...own(ctx), id },
    data: archived ? { archivedAt: now, readAt: now } : { archivedAt: null },
  });
  if (res.count === 0) throw new NotFoundError('Notification');
  await publishCount(deps, ctx, {
    archived: archived ? [id] : [],
    unarchived: archived ? [] : [id],
  });
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

export function resolveNotificationSettings(stored: unknown): NotificationSettings {
  const parsed = notificationSettingsSchema.safeParse(stored ?? {});
  return parsed.success ? parsed.data : notificationSettingsSchema.parse({});
}

/** Effective per-type preference: explicit setting or the product default. */
export function preferenceFor(settings: NotificationSettings, type: NotificationType) {
  return settings.types[type] ?? DEFAULT_NOTIFICATION_SETTING[type];
}

export async function getNotificationSettings(
  deps: CoreDeps,
  ctx: OrgContext,
): Promise<
  NotificationSettings & {
    effective: Record<NotificationType, { inApp: boolean; email: 'INSTANT' | 'DIGEST' | 'OFF' }>;
  }
> {
  const row = await deps.db.notificationSetting.findUnique({
    where: { userId_organizationId: { userId: ctx.principal.userId, organizationId: ctx.orgId } },
    select: { settings: true },
  });
  const settings = resolveNotificationSettings(row?.settings);
  const effective = Object.fromEntries(
    Object.keys(DEFAULT_NOTIFICATION_SETTING).map((t) => [
      t,
      preferenceFor(settings, t as NotificationType),
    ]),
  ) as Record<NotificationType, { inApp: boolean; email: 'INSTANT' | 'DIGEST' | 'OFF' }>;
  return { ...settings, effective };
}

export async function updateNotificationSettings(
  deps: CoreDeps,
  ctx: OrgContext,
  input: Partial<NotificationSettings>,
): Promise<NotificationSettings> {
  const current = await getNotificationSettings(deps, ctx);
  const next = notificationSettingsSchema.parse({
    types: { ...current.types, ...(input.types ?? {}) },
    digestHour: input.digestHour ?? current.digestHour,
    batchWindowMinutes: input.batchWindowMinutes ?? current.batchWindowMinutes,
  });
  await deps.db.notificationSetting.upsert({
    where: { userId_organizationId: { userId: ctx.principal.userId, organizationId: ctx.orgId } },
    create: { userId: ctx.principal.userId, organizationId: ctx.orgId, settings: asJson(next) },
    update: { settings: asJson(next) },
  });
  return next;
}

// ---------------------------------------------------------------------------
// Creation (worker)
// ---------------------------------------------------------------------------

export interface NotificationInput {
  orgId: string;
  userId: string;
  type: NotificationType;
  actorId: string | null;
  entityType: string;
  entityId: string;
  groupKey: string;
  data: Record<string, unknown>;
  sourceEventId: string | null;
}

/**
 * Creates notifications, applying recipients' preferences, and schedules emails.
 * Never notifies people about their own actions. Returns the rows actually created
 * (duplicates of an already-processed event are skipped by the unique index).
 */
export async function createNotifications(
  deps: CoreDeps,
  inputs: readonly NotificationInput[],
): Promise<NotificationDto[]> {
  const candidates = inputs.filter((n) => n.userId !== n.actorId);
  if (candidates.length === 0) return [];
  const keys = [...new Set(candidates.map((n) => `${n.userId}|${n.orgId}`))];
  const settingRows = await deps.db.notificationSetting.findMany({
    where: {
      OR: keys.map((k) => {
        const [userId, organizationId] = k.split('|') as [string, string];
        return { userId, organizationId };
      }),
    },
    select: { userId: true, organizationId: true, settings: true },
  });
  const settingsByKey = new Map(
    settingRows.map((s) => [
      `${s.userId}|${s.organizationId}`,
      resolveNotificationSettings(s.settings),
    ]),
  );
  const now = deps.now();
  const data: Prisma.NotificationCreateManyInput[] = [];
  const emailWindows = new Map<string, { userId: string; orgId: string; delayMs: number }>();
  for (const n of candidates) {
    const key = `${n.userId}|${n.orgId}`;
    const settings = settingsByKey.get(key) ?? resolveNotificationSettings(null);
    const pref = preferenceFor(settings, n.type);
    if (!pref.inApp && pref.email === 'OFF') continue;
    data.push({
      organizationId: n.orgId,
      userId: n.userId,
      type: n.type,
      actorId: n.actorId,
      entityType: n.entityType,
      entityId: n.entityId,
      groupKey: n.groupKey.slice(0, 80),
      data: asJson(n.data),
      sourceEventId: n.sourceEventId,
      emailStatus: pref.email === 'OFF' ? 'SKIPPED' : 'PENDING',
      // Email-only preference: keep the row for the email pipeline but out of the inbox.
      ...(pref.inApp ? {} : { readAt: now, archivedAt: now }),
      createdAt: now,
    });
    if (pref.email === 'INSTANT')
      emailWindows.set(key, {
        userId: n.userId,
        orgId: n.orgId,
        delayMs: settings.batchWindowMinutes * 60_000,
      });
  }
  if (data.length === 0) return [];
  const created = await deps.db.notification.createManyAndReturn({
    data,
    skipDuplicates: true,
    select: { ...NOTIFICATION_SELECT, userId: true, organizationId: true },
  });
  if (created.length === 0) return [];
  for (const row of created)
    deps.metrics.increment('notifications_created_total', { type: row.type });

  const dtos = await notificationDtos(deps.db, created);
  const visible = created
    .map((row, i) => ({ row, dto: dtos[i] as NotificationDto }))
    .filter(({ row }) => row.archivedAt === null);
  for (const { row, dto } of visible) {
    await deps.realtime.publish(
      `user:${row.userId}`,
      realtimeEvent(
        'notification.created',
        row.organizationId,
        row.actorId,
        { notification: dto },
        now,
      ),
    );
  }
  // Instant emails are batched per user: rapid-fire events within the window share one
  // email (the deterministic job id makes repeated scheduling a no-op).
  const createdKeys = new Set(created.map((r) => `${r.userId}|${r.organizationId}`));
  for (const [key, w] of emailWindows) {
    if (!createdKeys.has(key)) continue;
    const bucket = Math.floor(now.getTime() / Math.max(w.delayMs, 60_000));
    await deps.queues.enqueue(
      QUEUE_NAMES.email,
      'notification-instant',
      { kind: 'notification-instant', userId: w.userId, orgId: w.orgId },
      { jobId: jobId('instant', w.userId, w.orgId, String(bucket)), delay: w.delayMs },
    );
  }
  return visible.map((v) => v.dto);
}
