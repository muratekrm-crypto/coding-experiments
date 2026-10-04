import { Prisma } from '@nexus/db';
import { type Locale, type NotificationType, zonedParts } from '@nexus/shared';
import { createTranslator, isLocale, type MessageKey } from '@nexus/shared/i18n';
import type { CoreDeps } from '../deps.js';
import type { DigestItem } from '../email/templates.js';
import { preferenceFor, resolveNotificationSettings } from '../services/notifications.js';

/*
 * Notification emails.
 *
 * Instant: delayed by the user's batch window so a burst of activity becomes one email.
 * Digest: once a day at the user's chosen local hour.
 * Preferences are read at send time. Notifications already read in the app are not
 * emailed (marked SKIPPED). Rows are claimed atomically before sending, so concurrent
 * jobs never email the same notification twice; a failed send releases them for retry.
 */

const MAX_ITEMS = 25;

interface PendingRow {
  id: string;
  type: NotificationType;
  actorId: string | null;
  data: unknown;
  readAt: Date | null;
}

async function recipient(deps: CoreDeps, userId: string, orgId: string) {
  const membership = await deps.db.membership.findUnique({
    where: { organizationId_userId: { organizationId: orgId, userId } },
    select: {
      user: {
        select: {
          email: true,
          name: true,
          locale: true,
          timezone: true,
          deactivatedAt: true,
          emailVerifiedAt: true,
        },
      },
      organization: { select: { name: true, deletedAt: true } },
    },
  });
  if (!membership || membership.user.deactivatedAt || membership.organization.deletedAt)
    return null;
  const settingsRow = await deps.db.notificationSetting.findUnique({
    where: { userId_organizationId: { userId, organizationId: orgId } },
    select: { settings: true, lastDigestAt: true },
  });
  return {
    ...membership.user,
    orgName: membership.organization.name,
    settings: resolveNotificationSettings(settingsRow?.settings),
    lastDigestAt: settingsRow?.lastDigestAt ?? null,
  };
}

async function toItems(deps: CoreDeps, locale: Locale, rows: PendingRow[]): Promise<DigestItem[]> {
  const t = createTranslator(locale);
  const actorIds = [...new Set(rows.map((r) => r.actorId).filter((v): v is string => v !== null))];
  const actors = new Map(
    (
      await deps.db.user.findMany({
        where: { id: { in: actorIds } },
        select: { id: true, name: true },
      })
    ).map((u) => [u.id, u.name]),
  );
  return rows.slice(0, MAX_ITEMS).map((r) => {
    const d = (r.data ?? {}) as {
      identifier?: string;
      title?: string;
      channelName?: string | null;
      excerpt?: string;
      url?: string;
    };
    const target = d.identifier
      ? `${d.identifier} ${d.title ?? ''}`.trim()
      : (d.title ?? (d.channelName ? `#${d.channelName}` : ''));
    const title = t(`notifications.types.${r.type}` as MessageKey, {
      actor: r.actorId ? (actors.get(r.actorId) ?? '—') : 'NEXUS',
      target,
    });
    return {
      title,
      ...(d.excerpt ? { detail: d.excerpt } : {}),
      url: `${deps.config.appUrl}${d.url ?? ''}`,
    };
  });
}

async function claim(
  deps: CoreDeps,
  ids: string[],
  status: 'SENT' | 'DIGESTED',
): Promise<string[]> {
  if (ids.length === 0) return [];
  const now = deps.now();
  // Row-by-row conditional update: only rows still PENDING are ours.
  const res = await deps.db.notification.updateManyAndReturn({
    where: { id: { in: ids }, emailStatus: 'PENDING' },
    data: { emailStatus: status, emailedAt: now },
    select: { id: true },
  });
  return res.map((r) => r.id);
}

async function release(deps: CoreDeps, ids: string[]): Promise<void> {
  await deps.db.notification.updateMany({
    where: { id: { in: ids } },
    data: { emailStatus: 'PENDING', emailedAt: null },
  });
}

async function pending(
  deps: CoreDeps,
  userId: string,
  orgId: string,
  mode: 'INSTANT' | 'DIGEST',
  settings: ReturnType<typeof resolveNotificationSettings>,
): Promise<{ send: PendingRow[]; skip: string[] }> {
  const rows = await deps.db.notification.findMany({
    where: { userId, organizationId: orgId, emailStatus: 'PENDING' },
    orderBy: { createdAt: 'asc' },
    take: 500,
    select: { id: true, type: true, actorId: true, data: true, readAt: true, archivedAt: true },
  });
  const forMode = rows.filter((r) => preferenceFor(settings, r.type).email === mode);
  const offNow = rows
    .filter((r) => preferenceFor(settings, r.type).email === 'OFF')
    .map((r) => r.id);
  // Read in the app before the email went out (and not an email-only row): skip it.
  const alreadySeen = forMode
    .filter((r) => r.readAt !== null && r.archivedAt === null)
    .map((r) => r.id);
  return {
    send: forMode.filter((r) => !alreadySeen.includes(r.id)),
    skip: [...offNow, ...alreadySeen],
  };
}

async function markSkipped(deps: CoreDeps, ids: string[]): Promise<void> {
  if (ids.length)
    await deps.db.notification.updateMany({
      where: { id: { in: ids }, emailStatus: 'PENDING' },
      data: { emailStatus: 'SKIPPED' },
    });
}

export async function sendInstantNotificationEmail(
  deps: CoreDeps,
  userId: string,
  orgId: string,
): Promise<number> {
  const r = await recipient(deps, userId, orgId);
  if (!r || !r.emailVerifiedAt) return 0;
  const { send, skip } = await pending(deps, userId, orgId, 'INSTANT', r.settings);
  await markSkipped(deps, skip);
  const claimed = new Set(
    await claim(
      deps,
      send.map((n) => n.id),
      'SENT',
    ),
  );
  const rows = send.filter((n) => claimed.has(n.id));
  if (rows.length === 0) return 0;
  const locale = isLocale(r.locale) ? r.locale : 'en';
  try {
    await deps.email.send({
      to: r.email,
      locale,
      userId,
      orgId,
      template: 'notification',
      data: {
        name: r.name,
        items: await toItems(deps, locale, rows),
        settingsUrl: `${deps.config.appUrl}/settings/notifications`,
      },
    });
  } catch (err) {
    await release(
      deps,
      rows.map((n) => n.id),
    );
    throw err;
  }
  return rows.length;
}

export async function sendDigest(deps: CoreDeps, userId: string, orgId: string): Promise<number> {
  const r = await recipient(deps, userId, orgId);
  if (!r || !r.emailVerifiedAt) return 0;
  const { send, skip } = await pending(deps, userId, orgId, 'DIGEST', r.settings);
  await markSkipped(deps, skip);
  const claimed = new Set(
    await claim(
      deps,
      send.map((n) => n.id),
      'DIGESTED',
    ),
  );
  const rows = send.filter((n) => claimed.has(n.id));
  if (rows.length > 0) {
    const locale = isLocale(r.locale) ? r.locale : 'en';
    try {
      await deps.email.send({
        to: r.email,
        locale,
        userId,
        orgId,
        template: 'digest',
        data: {
          name: r.name,
          orgName: r.orgName,
          items: await toItems(deps, locale, rows),
          settingsUrl: `${deps.config.appUrl}/settings/notifications`,
        },
      });
    } catch (err) {
      // Released rows go out with the retry (or tomorrow's digest); lastDigestAt is
      // only advanced after a successful send so the retry is still "due".
      await release(
        deps,
        rows.map((n) => n.id),
      );
      throw err;
    }
  }
  await deps.db.notificationSetting.upsert({
    where: { userId_organizationId: { userId, organizationId: orgId } },
    create: { userId, organizationId: orgId, lastDigestAt: deps.now() },
    update: { lastDigestAt: deps.now() },
  });
  return rows.length;
}

/**
 * Users whose digest is due: pending notifications, it is their chosen hour locally,
 * and no digest went out in the last 20 hours. The cheap conditions are evaluated in
 * SQL; the local hour in JS (time zone names are validated against Intl, not tzdata).
 */
export async function dueDigests(deps: CoreDeps): Promise<{ userId: string; orgId: string }[]> {
  const now = deps.now();
  const candidates = await deps.db.$queryRaw<
    { user_id: string; organization_id: string; timezone: string; settings: unknown }[]
  >(Prisma.sql`
    SELECT DISTINCT n.user_id, n.organization_id, u.timezone, ns.settings
      FROM notifications n
      JOIN users u ON u.id = n.user_id AND u.deactivated_at IS NULL
      LEFT JOIN notification_settings ns ON ns.user_id = n.user_id AND ns.organization_id = n.organization_id
     WHERE n.email_status = 'PENDING' AND n.created_at < ${now}
       AND (ns.last_digest_at IS NULL OR ns.last_digest_at < ${new Date(now.getTime() - 20 * 3_600_000)})
     LIMIT 5000`);
  return candidates
    .filter(
      (c) =>
        zonedParts(now, c.timezone).hour === resolveNotificationSettings(c.settings).digestHour,
    )
    .map((c) => ({ userId: c.user_id, orgId: c.organization_id }));
}

/** Safety net for lost delayed jobs: (user, org) pairs with instant emails overdue. */
export async function overdueInstantEmails(
  deps: CoreDeps,
  graceMs = 15 * 60_000,
): Promise<{ userId: string; orgId: string }[]> {
  const rows = await deps.db.$queryRaw<{ user_id: string; organization_id: string }[]>(Prisma.sql`
    SELECT DISTINCT user_id, organization_id FROM notifications
     WHERE email_status = 'PENDING' AND created_at < ${new Date(deps.now().getTime() - graceMs)}
     LIMIT 1000`);
  return rows.map((r) => ({ userId: r.user_id, orgId: r.organization_id }));
}
