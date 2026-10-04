import { and, count, desc, eq, gte, inArray, isNull, lt, sql, type SQL } from 'drizzle-orm';
import { decodeCursor, encodeCursor, isUuid, type NotificationType } from '@nexus/shared';
import type { notificationsContract as NC, UserSummary } from '@nexus/shared/contracts';
import { formatRoom } from '@nexus/shared/realtime';
import { schema, type Executor } from '@nexus/db';
import { inTransaction, type AfterCommit, type AppContext } from '../../context';
import {
  allowed,
  authorize,
  loadChannel,
  loadDocument,
  loadIssue,
  loadProject,
  readableSpaceIds,
  readableTeamIds,
} from '../../authz/resources';
import { loadOrgContext } from '../../authz/org-context';
import type { Principal } from '../../auth/principal';
import type { OrgContext } from '../../http/route';
import { NotFoundError } from '../../lib/errors';
import type { AccessCheck, PlannedNotification } from './plan';
import { mergeSettings, resolveSettings, wantsInApp, wantsInstantEmail } from './settings';

export type NotificationRow = typeof schema.notifications.$inferSelect;
type Notification = NC.Notification;

const n = schema.notifications;
const u = schema.users;

/** Instant emails per user (across organizations) per window; the excess is batched into a digest. */
export const INSTANT_EMAIL_LIMIT = 5;
export const INSTANT_EMAIL_WINDOW_MS = 10 * 60_000;

// ------------------------------------------------------------------------------------ DTOs

export function toNotificationDto(
  row: NotificationRow,
  actor: UserSummary | null,
  group?: { count: number; unreadCount: number },
  accessible = true,
): Notification {
  const data = row.data as Notification['data'];
  return {
    id: row.id,
    type: row.type,
    actor,
    entityType: row.entityType,
    entityId: row.entityId,
    groupKey: row.groupKey,
    // The render snapshot reveals titles and excerpts: never show it once access is gone.
    data: accessible
      ? { ...data, title: String(data.title ?? ''), url: String(data.url ?? '') }
      : { title: '', url: '' },
    accessible,
    readAt: row.readAt?.toISOString() ?? null,
    archivedAt: row.archivedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    ...(group ? { group } : {}),
  };
}

const actorColumns = { actorName: u.name, actorAvatarUrl: u.avatarUrl };

function actorOf(row: {
  actorId: string | null;
  actorName: string | null;
  actorAvatarUrl: string | null;
}): UserSummary | null {
  return row.actorId && row.actorName !== null
    ? { id: row.actorId, name: row.actorName, avatarUrl: row.actorAvatarUrl }
    : null;
}

export function absoluteUrl(ctx: Pick<AppContext, 'env'>, orgSlug: string, path: string): string {
  const base = ctx.env.APP_URL.replace(/\/$/, '');
  const rel = path.startsWith('/') ? path : `/${path}`;
  return `${base}/${orgSlug}${rel}`;
}

// ------------------------------------------------------------------------ delivery pipeline

interface RecipientUser {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  locale: 'en' | 'tr';
  timezone: string;
  emailVerifiedAt: Date | null;
  deletedAt: Date | null;
}

/**
 * The recipient's authorization context in the organization, built exactly like a request's
 * (loadOrgContext: membership required, deleted organizations excluded). Null = not a member.
 */
export async function recipientOrgContext(
  ctx: { db: Executor },
  user: RecipientUser,
  orgId: string,
): Promise<OrgContext | null> {
  const principal: Principal = {
    userId: user.id,
    email: user.email,
    name: user.name,
    emailVerified: user.emailVerifiedAt !== null,
    locale: user.locale,
    timezone: user.timezone,
    sessionId: null,
    apiKey: null,
    via: 'bearer',
  };
  try {
    return await loadOrgContext(ctx, principal, orgId);
  } catch (err) {
    if (err instanceof NotFoundError) return null;
    throw err;
  }
}

/** Can the recipient (as `org`) still read what the notification is about? */
export async function canAccess(
  db: Executor,
  org: OrgContext,
  access: AccessCheck,
): Promise<boolean> {
  try {
    switch (access.kind) {
      case 'org':
        return allowed(org, 'read', { kind: 'organization' });
      case 'issue':
        return allowed(org, 'read', (await loadIssue(db, org, access.id)).resource);
      case 'document':
        return allowed(org, 'read', (await loadDocument(db, org, access.id)).resource);
      case 'project':
        return allowed(org, 'read', (await loadProject(db, org, access.id)).resource);
      case 'channel': {
        const { ctx: channel } = await loadChannel(db, org, access.id);
        return allowed(org, 'read', { kind: 'channel', channel });
      }
    }
  } catch (err) {
    if (err instanceof NotFoundError) return false;
    throw err;
  }
}

export interface DeliverInput {
  organizationId: string;
  /** Source event id: with (user, type) it makes delivery idempotent. Null = not deduplicated. */
  eventId: string | null;
  /** The acting user (never notified; shown as the notification's actor). */
  actorUserId: string | null;
  notifications: readonly PlannedNotification[];
}

/**
 * Create notifications for planned recipients. Exported for other producers (e.g. automation
 * "notify" actions, type 'automation'). Steps per recipient: skip the actor, non-members,
 * deleted users, recipients who can no longer read the entity, and types disabled in-app; insert
 * idempotently (ON CONFLICT DO NOTHING on (event_id, user_id, type)); publish
 * `notification.created` to the recipient's user room after commit; send an instant email for
 * mentions/assignments when the recipient's settings ask for it (throttled per user).
 *
 * By default reads happen outside the write transaction, which is opened here. With `within`,
 * everything runs in the caller's transaction (automation runs: notifications commit or roll
 * back together with the run) and side effects are registered on the caller's hooks.
 */
export async function deliverNotifications(
  ctx: AppContext,
  input: DeliverInput,
  within?: { tx: Executor; hooks: AfterCommit },
): Promise<{ created: number; emailed: number }> {
  const planned = input.notifications.filter((p) => p.userId !== input.actorUserId);
  if (planned.length === 0) return { created: 0, emailed: 0 };
  const db: Executor = within?.tx ?? ctx.db;

  const [org] = await db
    .select({ id: schema.organizations.id, slug: schema.organizations.slug })
    .from(schema.organizations)
    .where(
      and(
        eq(schema.organizations.id, input.organizationId),
        isNull(schema.organizations.deletedAt),
      ),
    )
    .limit(1);
  if (!org) return { created: 0, emailed: 0 };

  const recipientIds = [...new Set(planned.map((p) => p.userId))].filter(isUuid).sort();
  const userIds = input.actorUserId ? [...recipientIds, input.actorUserId] : recipientIds;
  const users = await db
    .select({
      id: u.id,
      email: u.email,
      name: u.name,
      avatarUrl: u.avatarUrl,
      locale: u.locale,
      timezone: u.timezone,
      emailVerifiedAt: u.emailVerifiedAt,
      deletedAt: u.deletedAt,
    })
    .from(u)
    .where(inArray(u.id, userIds));
  const userById = new Map(users.map((r) => [r.id, r]));
  const actorRow = input.actorUserId ? userById.get(input.actorUserId) : undefined;
  const actor: UserSummary | null = actorRow
    ? { id: actorRow.id, name: actorRow.name, avatarUrl: actorRow.avatarUrl }
    : null;

  const settingsRows = recipientIds.length
    ? await db
        .select({
          userId: schema.notificationSettings.userId,
          settings: schema.notificationSettings.settings,
        })
        .from(schema.notificationSettings)
        .where(
          and(
            eq(schema.notificationSettings.organizationId, org.id),
            inArray(schema.notificationSettings.userId, recipientIds),
          ),
        )
    : [];
  const settingsByUser = new Map(settingsRows.map((r) => [r.userId, resolveSettings(r.settings)]));

  // Filter by membership, access and in-app preference (reads only; outside the write tx).
  const accepted: PlannedNotification[] = [];
  for (const userId of recipientIds) {
    const user = userById.get(userId);
    if (!user || user.deletedAt) continue;
    const orgCtx = await recipientOrgContext({ db }, user, org.id);
    if (!orgCtx) continue;
    const settings = settingsByUser.get(userId) ?? resolveSettings(null);
    const accessCache = new Map<string, boolean>();
    for (const p of planned) {
      if (p.userId !== userId || !wantsInApp(settings, p.type)) continue;
      const key = JSON.stringify(p.access);
      let ok = accessCache.get(key);
      if (ok === undefined) {
        ok = await canAccess(db, orgCtx, p.access);
        accessCache.set(key, ok);
      }
      if (ok) accepted.push(p);
    }
  }
  if (accepted.length === 0) return { created: 0, emailed: 0 };

  const write = async (tx: Executor, hooks: AfterCommit) => {
    const inserted = await tx
      .insert(n)
      .values(
        accepted.map((p) => ({
          organizationId: org.id,
          userId: p.userId,
          type: p.type,
          actorId: actor?.id ?? null,
          entityType: p.entityType,
          entityId: p.entityId,
          groupKey: p.groupKey.slice(0, 100),
          data: p.data,
          eventId: input.eventId,
        })),
      )
      .onConflictDoNothing()
      .returning();

    let emailed = 0;
    // Stable order: per-user advisory locks are always taken in the same order (no deadlocks).
    const sorted = [...inserted].sort((a, b) =>
      a.userId < b.userId ? -1 : a.userId > b.userId ? 1 : 0,
    );
    for (const row of sorted) {
      const user = userById.get(row.userId)!;
      const settings = settingsByUser.get(row.userId) ?? resolveSettings(null);
      if (wantsInstantEmail(settings, row.type)) {
        if (await sendInstantEmail(ctx, tx, hooks, { row, user, actor, orgSlug: org.slug })) {
          row.emailedAt = ctx.clock.now();
          emailed += 1;
        }
      }
      const dto = toNotificationDto(row, actor);
      hooks.afterCommit(() =>
        ctx.realtime.publish([formatRoom('user', row.userId)], {
          type: 'notification.created',
          orgId: org.id,
          actorId: actor?.id ?? null,
          data: dto,
        }),
      );
    }
    return { created: inserted.length, emailed };
  };
  return within ? write(within.tx, within.hooks) : inTransaction(ctx, write);
}

/**
 * Queue an instant email for a mention/assignment unless the recipient already received
 * INSTANT_EMAIL_LIMIT notification emails in the last 10 minutes (then it stays un-emailed and
 * the digest job batches it). A transaction-scoped advisory lock per user makes the count exact
 * under concurrent consumers.
 */
async function sendInstantEmail(
  ctx: AppContext,
  tx: Executor,
  hooks: AfterCommit,
  input: {
    row: NotificationRow;
    user: RecipientUser;
    actor: UserSummary | null;
    orgSlug: string;
  },
): Promise<boolean> {
  const { row, user } = input;
  await tx.execute(
    sql`SELECT pg_advisory_xact_lock(hashtextextended(${`notif-email:${user.id}`}, 0))`,
  );
  const now = ctx.clock.now();
  const since = new Date(now.getTime() - INSTANT_EMAIL_WINDOW_MS);
  const [recent] = await tx
    .select({ c: count() })
    .from(n)
    .where(and(eq(n.userId, user.id), gte(n.createdAt, since), gte(n.emailedAt, since)));
  if (Number(recent?.c ?? 0) >= INSTANT_EMAIL_LIMIT) {
    ctx.logger.debug({ userId: user.id, notificationId: row.id }, 'instant email throttled');
    return false;
  }
  const data = row.data as Notification['data'];
  const contextTitle = data.identifier ? `${data.identifier}: ${data.title}` : data.title;
  await ctx.email.queue(tx, hooks, {
    to: user.email,
    template: 'mention',
    locale: user.locale,
    data: {
      actorName: input.actor?.name ?? 'NEXUS',
      contextTitle,
      excerpt: data.excerpt || contextTitle,
      url: absoluteUrl(ctx, input.orgSlug, data.url),
      kind: row.type === 'assignment' ? 'assignment' : 'mention',
    },
    organizationId: row.organizationId,
    userId: user.id,
  });
  await tx.update(n).set({ emailedAt: now }).where(eq(n.id, row.id));
  return true;
}

// ------------------------------------------------------------------------------ inbox API

function ownScope(org: OrgContext): SQL {
  return and(eq(n.userId, org.subject.userId), eq(n.organizationId, org.id))!;
}

function filterCondition(filter: NC.ListNotificationsQuery['filter']): SQL {
  switch (filter) {
    case 'all':
      return isNull(n.archivedAt);
    case 'unread':
      return and(isNull(n.archivedAt), isNull(n.readAt))!;
    case 'archived':
      return sql`${n.archivedAt} IS NOT NULL`;
  }
}

/**
 * Inbox listing, newest first. Ids are UUIDv7 (time-ordered), so the keyset is the id alone —
 * exact and immune to timestamp precision loss. With `grouped`, items sharing a group key are
 * collapsed into the newest one (window functions), and the keyset runs over those.
 */
/** What a stored notification is about, for re-checking access when it is read. */
export function accessOfRow(
  row: Pick<NotificationRow, 'entityType' | 'entityId' | 'data'>,
): AccessCheck | null {
  switch (row.entityType) {
    case 'issue':
      return { kind: 'issue', id: row.entityId };
    case 'document':
      return { kind: 'document', id: row.entityId };
    case 'project':
      return { kind: 'project', id: row.entityId };
    case 'message': {
      const channelId = (row.data as { channelId?: unknown }).channelId;
      return typeof channelId === 'string' && isUuid(channelId)
        ? { kind: 'channel', id: channelId }
        : null;
    }
    default:
      return { kind: 'org' };
  }
}

/**
 * Ids of the notifications whose subject the viewer can no longer read. Issues and pages (the bulk
 * of an inbox) are checked in batch against the readable teams/spaces; the rarer project and
 * channel subjects one distinct id at a time.
 */
async function inaccessibleIds(
  db: Executor,
  org: OrgContext,
  rows: readonly NotificationRow[],
): Promise<Set<string>> {
  const hidden = new Set<string>();
  const checks = rows.map((row) => ({ row, access: accessOfRow(row) }));
  const ids = (kind: AccessCheck['kind']) => [
    ...new Set(
      checks.flatMap((c) => (c.access?.kind === kind ? [(c.access as { id: string }).id] : [])),
    ),
  ];
  const readable = new Set<string>();

  const issueIds = ids('issue');
  if (issueIds.length > 0) {
    const teams = new Set(await readableTeamIds(db, org));
    const found = await db
      .select({ id: schema.issues.id, teamId: schema.issues.teamId })
      .from(schema.issues)
      .where(and(eq(schema.issues.organizationId, org.id), inArray(schema.issues.id, issueIds)));
    for (const i of found) if (teams.has(i.teamId)) readable.add(`issue:${i.id}`);
  }
  const documentIds = ids('document');
  if (documentIds.length > 0) {
    const spaces = new Set(await readableSpaceIds(db, org));
    const found = await db
      .select({ id: schema.documents.id, spaceId: schema.documents.spaceId })
      .from(schema.documents)
      .where(
        and(eq(schema.documents.organizationId, org.id), inArray(schema.documents.id, documentIds)),
      );
    for (const d of found) if (spaces.has(d.spaceId)) readable.add(`document:${d.id}`);
  }
  for (const kind of ['project', 'channel'] as const)
    for (const id of ids(kind))
      if (await canAccess(db, org, { kind, id })) readable.add(`${kind}:${id}`);

  for (const { row, access } of checks) {
    if (!access) hidden.add(row.id);
    else if (access.kind === 'org') continue;
    else if (!readable.has(`${access.kind}:${access.id}`)) hidden.add(row.id);
  }
  return hidden;
}

/**
 * The rows (all of one recipient in one organization) whose subject the recipient can still read,
 * for emails assembled after the fact (digests, throttled instant emails). Empty when the recipient
 * is no longer a member.
 */
export async function accessibleRowsFor<R extends NotificationRow>(
  db: Executor,
  userId: string,
  orgId: string,
  rows: readonly R[],
): Promise<R[]> {
  if (rows.length === 0) return [];
  const [user] = await db
    .select({
      id: schema.users.id,
      email: schema.users.email,
      name: schema.users.name,
      avatarUrl: schema.users.avatarUrl,
      locale: schema.users.locale,
      timezone: schema.users.timezone,
      emailVerifiedAt: schema.users.emailVerifiedAt,
      deletedAt: schema.users.deletedAt,
    })
    .from(schema.users)
    .where(eq(schema.users.id, userId))
    .limit(1);
  if (!user) return [];
  const org = await recipientOrgContext({ db }, user, orgId);
  if (!org) return [];
  const hidden = await inaccessibleIds(db, org, rows);
  return rows.filter((r) => !hidden.has(r.id));
}

export async function listNotifications(
  ctx: AppContext,
  org: OrgContext,
  query: NC.ListNotificationsQuery,
): Promise<{ data: Notification[]; pageInfo: { nextCursor: string | null; hasMore: boolean } }> {
  authorize(org, 'read', { kind: 'organization' }, 'Organization');
  const cursor = decodeCursor(query.cursor);
  const cursorId = cursor && isUuid(cursor.id) ? cursor.id : null;
  const where = and(
    ownScope(org),
    filterCondition(query.filter),
    query.type?.length ? inArray(n.type, query.type) : undefined,
  );

  let items: Array<{
    row: NotificationRow;
    actor: UserSummary | null;
    group?: { count: number; unreadCount: number };
  }>;
  if (!query.grouped) {
    const rows = await ctx.db
      .select({ row: n, ...actorColumns })
      .from(n)
      .leftJoin(u, eq(u.id, n.actorId))
      .where(and(where, cursorId ? lt(n.id, cursorId) : undefined))
      .orderBy(desc(n.id))
      .limit(query.limit + 1);
    items = rows.map((r) => ({ row: r.row, actor: actorOf({ actorId: r.row.actorId, ...r }) }));
  } else {
    const ranked = ctx.db
      .select({
        id: n.id,
        rn: sql<number>`row_number() OVER (PARTITION BY ${n.groupKey} ORDER BY ${n.id} DESC)`.as(
          'rn',
        ),
        groupCount: sql<number>`count(*) OVER (PARTITION BY ${n.groupKey})`.as('group_count'),
        groupUnread:
          sql<number>`count(*) FILTER (WHERE ${n.readAt} IS NULL) OVER (PARTITION BY ${n.groupKey})`.as(
            'group_unread',
          ),
      })
      .from(n)
      .where(where)
      .as('ranked');
    const rows = await ctx.db
      .select({
        row: n,
        ...actorColumns,
        groupCount: ranked.groupCount,
        groupUnread: ranked.groupUnread,
      })
      .from(ranked)
      .innerJoin(n, eq(n.id, ranked.id))
      .leftJoin(u, eq(u.id, n.actorId))
      .where(and(eq(ranked.rn, 1), cursorId ? lt(ranked.id, cursorId) : undefined))
      .orderBy(desc(ranked.id))
      .limit(query.limit + 1);
    items = rows.map((r) => ({
      row: r.row,
      actor: actorOf({ actorId: r.row.actorId, ...r }),
      group: { count: Number(r.groupCount), unreadCount: Number(r.groupUnread) },
    }));
  }
  const hasMore = items.length > query.limit;
  const page = items.slice(0, query.limit);
  const last = page.at(-1);
  const hidden = await inaccessibleIds(
    ctx.db,
    org,
    page.map((i) => i.row),
  );
  return {
    data: page.map((i) => toNotificationDto(i.row, i.actor, i.group, !hidden.has(i.row.id))),
    pageInfo: {
      hasMore,
      nextCursor:
        hasMore && last
          ? encodeCursor({ k: last.row.createdAt.toISOString(), id: last.row.id })
          : null,
    },
  };
}

export async function unreadCount(ctx: AppContext, org: OrgContext): Promise<number> {
  authorize(org, 'read', { kind: 'organization' }, 'Organization');
  const [row] = await ctx.db
    .select({ c: count() })
    .from(n)
    .where(and(ownScope(org), isNull(n.readAt), isNull(n.archivedAt)));
  return Number(row?.c ?? 0);
}

async function getOwn(ctx: AppContext, org: OrgContext, id: string): Promise<Notification> {
  const [r] = await ctx.db
    .select({ row: n, ...actorColumns })
    .from(n)
    .leftJoin(u, eq(u.id, n.actorId))
    .where(and(ownScope(org), eq(n.id, id)))
    .limit(1);
  if (!r) throw new NotFoundError('Notification');
  const hidden = await inaccessibleIds(ctx.db, org, [r.row]);
  return toNotificationDto(
    r.row,
    actorOf({ actorId: r.row.actorId, ...r }),
    undefined,
    !hidden.has(r.row.id),
  );
}

type Change = { read: boolean } | { archived: boolean };

function changeSet(ctx: AppContext, change: Change) {
  const now = ctx.clock.now();
  if ('read' in change) return { readAt: change.read ? sql`COALESCE(${n.readAt}, ${now})` : null };
  // Archiving means "done": it also marks the notification read.
  return change.archived
    ? {
        archivedAt: sql`COALESCE(${n.archivedAt}, ${now})`,
        readAt: sql`COALESCE(${n.readAt}, ${now})`,
      }
    : { archivedAt: null };
}

function publishChange(
  ctx: AppContext,
  org: OrgContext,
  ids: string[],
  change: Change | { allRead: true },
): Promise<void> {
  return ctx.realtime.publish([formatRoom('user', org.subject.userId)], {
    type: 'allRead' in change ? 'notification.read_all' : 'notification.updated',
    orgId: org.id,
    actorId: org.subject.userId,
    data: { ids, ...change },
  });
}

/** Apply a read/archive change to the caller's own notifications. Foreign ids are ignored. */
export async function applyChange(
  ctx: AppContext,
  org: OrgContext,
  ids: readonly string[],
  change: Change,
): Promise<number> {
  authorize(org, 'read', { kind: 'organization' }, 'Organization');
  const unique = [...new Set(ids)];
  if (unique.length === 0) return 0;
  return inTransaction(ctx, async (tx, hooks) => {
    const rows = await tx
      .update(n)
      .set(changeSet(ctx, change))
      .where(and(ownScope(org), inArray(n.id, unique)))
      .returning({ id: n.id });
    const changed = rows.map((r) => r.id);
    if (changed.length) hooks.afterCommit(() => publishChange(ctx, org, changed, change));
    return changed.length;
  });
}

export async function changeOne(
  ctx: AppContext,
  org: OrgContext,
  id: string,
  change: Change,
): Promise<Notification> {
  const updated = await applyChange(ctx, org, [id], change);
  if (updated === 0) throw new NotFoundError('Notification');
  return getOwn(ctx, org, id);
}

export async function markAllRead(
  ctx: AppContext,
  org: OrgContext,
  types?: readonly NotificationType[],
): Promise<number> {
  authorize(org, 'read', { kind: 'organization' }, 'Organization');
  return inTransaction(ctx, async (tx, hooks) => {
    const rows = await tx
      .update(n)
      .set({ readAt: ctx.clock.now() })
      .where(
        and(
          ownScope(org),
          isNull(n.readAt),
          isNull(n.archivedAt),
          types?.length ? inArray(n.type, [...types]) : undefined,
        ),
      )
      .returning({ id: n.id });
    if (rows.length)
      hooks.afterCommit(() =>
        publishChange(
          ctx,
          org,
          rows.map((r) => r.id),
          { allRead: true },
        ),
      );
    return rows.length;
  });
}

// ------------------------------------------------------------------------------ settings

export async function getSettings(
  ctx: AppContext,
  org: OrgContext,
): Promise<NC.NotificationSettings> {
  authorize(org, 'read', { kind: 'organization' }, 'Organization');
  const [row] = await ctx.db
    .select({ settings: schema.notificationSettings.settings })
    .from(schema.notificationSettings)
    .where(
      and(
        eq(schema.notificationSettings.userId, org.subject.userId),
        eq(schema.notificationSettings.organizationId, org.id),
      ),
    )
    .limit(1);
  return resolveSettings(row?.settings);
}

/** Merge a validated PUT body into the stored settings (row-locked: concurrent PUTs serialize). */
export async function updateSettings(
  ctx: AppContext,
  org: OrgContext,
  patch: NC.UpdateNotificationSettingsInput,
): Promise<NC.NotificationSettings> {
  authorize(org, 'read', { kind: 'organization' }, 'Organization');
  const ns = schema.notificationSettings;
  const stored = await inTransaction(ctx, async (tx) => {
    await tx
      .insert(ns)
      .values({ userId: org.subject.userId, organizationId: org.id, settings: {} })
      .onConflictDoNothing();
    const [current] = await tx
      .select()
      .from(ns)
      .where(and(eq(ns.userId, org.subject.userId), eq(ns.organizationId, org.id)))
      .for('update')
      .limit(1);
    const merged = mergeSettings(current?.settings, patch);
    await tx
      .update(ns)
      .set({ settings: merged })
      .where(and(eq(ns.userId, org.subject.userId), eq(ns.organizationId, org.id)));
    return merged;
  });
  return resolveSettings(stored);
}
