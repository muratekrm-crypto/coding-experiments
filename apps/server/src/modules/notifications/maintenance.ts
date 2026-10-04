import { and, desc, eq, getTableColumns, gt, inArray, isNull, lt, sql } from 'drizzle-orm';
import type { Locale, NotificationType } from '@nexus/shared';
import { schema, type Executor } from '@nexus/db';
import { inTransaction, type AfterCommit, type AppContext } from '../../context';
import type { TemplateData } from '../../email/templates';
import {
  absoluteUrl,
  accessibleRowsFor,
  INSTANT_EMAIL_WINDOW_MS,
  type NotificationRow,
} from './service';
import {
  digestTypes,
  INSTANT_EMAIL_TYPES,
  isDigestDue,
  resolveSettings,
  safeTimeZone,
  wantsInstantEmail,
} from './settings';

/**
 * Scheduled maintenance for the notifications module (see jobs/maintenance.ts). Idempotent and
 * safe on several workers at once (row locks with SKIP LOCKED):
 *  1. Daily digests: users with emailMode 'daily' get one email at their local `digestHour`
 *     (users.timezone) with unread, un-emailed notifications since their last digest.
 *  2. Throttled instant emails: mentions/assignments that were not emailed because the
 *     per-user instant-email limit was hit are batched into one digest email per user and org.
 */
export const DIGEST_MAX_ITEMS = 50;
/** First digest (no previous one) covers this far back. */
export const DIGEST_FIRST_LOOKBACK_MS = 24 * 3600_000;
/** Throttled instant emails older than this are no longer worth sending. */
export const THROTTLED_MAX_AGE_MS = 6 * 3600_000;
const PAGE = 500;

const n = schema.notifications;
const ns = schema.notificationSettings;

interface Recipient {
  userId: string;
  organizationId: string;
  email: string;
  name: string;
  locale: Locale;
  timezone: string;
  orgName: string;
  orgSlug: string;
}

const SUMMARY: Record<Locale, Record<NotificationType, (actor: string) => string>> = {
  en: {
    assignment: (a) => `${a} assigned you`,
    mention: (a) => `${a} mentioned you`,
    comment: (a) => `${a} commented`,
    project_update: (a) => `${a} posted a project update`,
    invite: (a) => `${a} joined the organization`,
    status_change: (a) => `${a} changed the status`,
    dependency_change: (a) => `${a} changed dependencies`,
    thread_reply: (a) => `${a} replied in a thread`,
    automation: () => 'Automation notification',
  },
  tr: {
    assignment: (a) => `${a} sizi atadı`,
    mention: (a) => `${a} sizden bahsetti`,
    comment: (a) => `${a} yorum yaptı`,
    project_update: (a) => `${a} bir proje güncellemesi paylaştı`,
    invite: (a) => `${a} organizasyona katıldı`,
    status_change: (a) => `${a} durumu değiştirdi`,
    dependency_change: (a) => `${a} bağımlılıkları değiştirdi`,
    thread_reply: (a) => `${a} bir başlıkta yanıt verdi`,
    automation: () => 'Otomasyon bildirimi',
  },
};
const MORE: Record<Locale, (k: number) => { title: string; summary: string }> = {
  en: (k) => ({ title: `+${k} more`, summary: 'Open your inbox to see everything.' }),
  tr: (k) => ({ title: `+${k} daha`, summary: 'Tümünü görmek için gelen kutunuzu açın.' }),
};
const SOMEONE: Record<Locale, string> = { en: 'Someone', tr: 'Birisi' };

type DigestItem = TemplateData['digest']['items'][number];

function digestItem(
  ctx: AppContext,
  r: Recipient,
  row: NotificationRow & { actorName: string | null },
): DigestItem {
  const data = row.data as {
    title?: unknown;
    identifier?: unknown;
    excerpt?: unknown;
    url?: unknown;
  };
  const title = String(data.title ?? '');
  const identifier = typeof data.identifier === 'string' ? data.identifier : null;
  const excerpt = typeof data.excerpt === 'string' && data.excerpt ? `: ${data.excerpt}` : '';
  const summary = SUMMARY[r.locale][row.type](row.actorName ?? SOMEONE[r.locale]);
  return {
    title: identifier ? `${identifier} ${title}` : title,
    summary: `${summary}${excerpt}`.slice(0, 400),
    url: absoluteUrl(ctx, r.orgSlug, typeof data.url === 'string' ? data.url : '/inbox'),
  };
}

async function loadRecipient(
  db: Executor,
  userId: string,
  organizationId: string,
): Promise<Recipient | null> {
  const [row] = await db
    .select({
      userId: schema.users.id,
      email: schema.users.email,
      name: schema.users.name,
      locale: schema.users.locale,
      timezone: schema.users.timezone,
      orgName: schema.organizations.name,
      orgSlug: schema.organizations.slug,
    })
    .from(schema.memberships)
    .innerJoin(schema.users, eq(schema.users.id, schema.memberships.userId))
    .innerJoin(schema.organizations, eq(schema.organizations.id, schema.memberships.organizationId))
    .where(
      and(
        eq(schema.memberships.userId, userId),
        eq(schema.memberships.organizationId, organizationId),
        isNull(schema.users.deletedAt),
        isNull(schema.organizations.deletedAt),
      ),
    )
    .limit(1);
  return row ? { ...row, organizationId } : null;
}

/** Render + queue one digest email for the given rows and mark them emailed (inside `tx`). */
async function emailDigest(
  ctx: AppContext,
  tx: Executor,
  hooks: AfterCommit,
  r: Recipient,
  rows: Array<NotificationRow & { actorName: string | null }>,
  extra: number,
): Promise<void> {
  const items = rows.map((row) => digestItem(ctx, r, row));
  if (extra > 0)
    items.push({ ...MORE[r.locale](extra), url: absoluteUrl(ctx, r.orgSlug, '/inbox') });
  await ctx.email.queue(tx, hooks, {
    to: r.email,
    template: 'digest',
    locale: r.locale,
    data: { name: r.name, orgName: r.orgName, items, url: absoluteUrl(ctx, r.orgSlug, '/inbox') },
    organizationId: r.organizationId,
    userId: r.userId,
  });
  await tx
    .update(n)
    .set({ emailedAt: ctx.clock.now() })
    .where(
      inArray(
        n.id,
        rows.map((row) => row.id),
      ),
    );
}

const withActorName = { actorName: schema.users.name };

/** Send one user's daily digest for one organization. Returns true when an email was queued. */
export async function sendDigestFor(
  ctx: AppContext,
  userId: string,
  organizationId: string,
): Promise<boolean> {
  const recipient = await loadRecipient(ctx.db, userId, organizationId);
  if (!recipient) return false;
  const now = ctx.clock.now();
  return inTransaction(ctx, async (tx, hooks) => {
    // Lock the settings row: a concurrent worker skips it instead of sending a duplicate.
    const [locked] = await tx
      .select()
      .from(ns)
      .where(and(eq(ns.userId, userId), eq(ns.organizationId, organizationId)))
      .for('update', { skipLocked: true })
      .limit(1);
    if (!locked) return false;
    const settings = resolveSettings(locked.settings);
    if (
      settings.emailMode !== 'daily' ||
      !isDigestDue({
        digestHour: settings.digestHour,
        timeZone: recipient.timezone,
        lastDigestAt: locked.lastDigestAt,
        now,
      })
    )
      return false;
    const types = digestTypes(settings);
    const since = locked.lastDigestAt ?? new Date(now.getTime() - DIGEST_FIRST_LOOKBACK_MS);
    const rows = types.length
      ? await tx
          .select({ ...getTableColumns(n), ...withActorName })
          .from(n)
          .leftJoin(schema.users, eq(schema.users.id, n.actorId))
          .where(
            and(
              eq(n.userId, userId),
              eq(n.organizationId, organizationId),
              isNull(n.readAt),
              isNull(n.emailedAt),
              isNull(n.archivedAt),
              gt(n.createdAt, since),
              inArray(n.type, types),
            ),
          )
          .orderBy(desc(n.id))
          .limit(DIGEST_MAX_ITEMS + 1)
      : [];
    // Subjects the recipient lost access to since the notification was created are left out.
    const readable = await accessibleRowsFor(tx, userId, organizationId, rows);
    const withheld = rows.length - readable.length;
    const shown = readable.slice(0, DIGEST_MAX_ITEMS);
    let extra = 0;
    if (rows.length > DIGEST_MAX_ITEMS) {
      const [c] = await tx
        .select({ c: sql<number>`count(*)` })
        .from(n)
        .where(
          and(
            eq(n.userId, userId),
            eq(n.organizationId, organizationId),
            isNull(n.readAt),
            isNull(n.emailedAt),
            isNull(n.archivedAt),
            gt(n.createdAt, since),
            inArray(n.type, types),
          ),
        );
      extra = Math.max(0, Number(c?.c ?? 0) - shown.length - withheld);
    }
    if (shown.length) await emailDigest(ctx, tx, hooks, recipient, shown, extra);
    // Recorded even when there was nothing to send: the day's digest slot is consumed.
    await tx
      .update(ns)
      .set({ lastDigestAt: now })
      .where(and(eq(ns.userId, userId), eq(ns.organizationId, organizationId)));
    return shown.length > 0;
  });
}

async function sendDailyDigests(ctx: AppContext): Promise<number> {
  const now = ctx.clock.now();
  let sent = 0;
  let after: { userId: string; organizationId: string } | null = null;
  for (;;) {
    const candidates: Array<{
      userId: string;
      organizationId: string;
      settings: typeof ns.$inferSelect.settings;
      lastDigestAt: Date | null;
      timezone: string;
    }> = await ctx.db
      .select({
        userId: ns.userId,
        organizationId: ns.organizationId,
        settings: ns.settings,
        lastDigestAt: ns.lastDigestAt,
        timezone: schema.users.timezone,
      })
      .from(ns)
      .innerJoin(schema.users, eq(schema.users.id, ns.userId))
      .where(
        and(
          sql`${ns.settings}->>'emailMode' = 'daily'`,
          isNull(schema.users.deletedAt),
          after
            ? sql`(${ns.userId}, ${ns.organizationId}) > (${after.userId}::uuid, ${after.organizationId}::uuid)`
            : undefined,
        ),
      )
      .orderBy(ns.userId, ns.organizationId)
      .limit(PAGE);
    for (const c of candidates) {
      const settings = resolveSettings(c.settings);
      const due = isDigestDue({
        digestHour: settings.digestHour,
        timeZone: safeTimeZone(c.timezone),
        lastDigestAt: c.lastDigestAt,
        now,
      });
      if (due && (await sendDigestFor(ctx, c.userId, c.organizationId))) sent += 1;
    }
    if (candidates.length < PAGE) break;
    const last = candidates[candidates.length - 1]!;
    after = { userId: last.userId, organizationId: last.organizationId };
  }
  return sent;
}

/** Batch mentions/assignments whose instant email was throttled into one email per user/org. */
async function flushThrottledEmails(ctx: AppContext): Promise<number> {
  const now = ctx.clock.now();
  const olderThan = new Date(now.getTime() - INSTANT_EMAIL_WINDOW_MS);
  const newerThan = new Date(now.getTime() - THROTTLED_MAX_AGE_MS);
  const pending = and(
    isNull(n.readAt),
    isNull(n.emailedAt),
    isNull(n.archivedAt),
    inArray(n.type, [...INSTANT_EMAIL_TYPES]),
    lt(n.createdAt, olderThan),
    gt(n.createdAt, newerThan),
  );
  const groups = await ctx.db
    .selectDistinct({ userId: n.userId, organizationId: n.organizationId })
    .from(n)
    .where(pending)
    .limit(200);
  let sent = 0;
  for (const g of groups) {
    const recipient = await loadRecipient(ctx.db, g.userId, g.organizationId);
    if (!recipient) continue;
    const [settingsRow] = await ctx.db
      .select({ settings: ns.settings })
      .from(ns)
      .where(and(eq(ns.userId, g.userId), eq(ns.organizationId, g.organizationId)))
      .limit(1);
    const settings = resolveSettings(settingsRow?.settings);
    const types = [...INSTANT_EMAIL_TYPES].filter((t) => wantsInstantEmail(settings, t));
    if (types.length === 0) continue;
    const queued = await inTransaction(ctx, async (tx, hooks) => {
      // Row locks: concurrent runs never email the same notification twice.
      const rows = await tx
        .select({ ...getTableColumns(n), ...withActorName })
        .from(n)
        .leftJoin(schema.users, eq(schema.users.id, n.actorId))
        .where(
          and(
            pending,
            eq(n.userId, g.userId),
            eq(n.organizationId, g.organizationId),
            inArray(n.type, types),
          ),
        )
        .orderBy(desc(n.id))
        .limit(DIGEST_MAX_ITEMS)
        .for('update', { of: n, skipLocked: true });
      if (rows.length === 0) return false;
      const readable = await accessibleRowsFor(tx, g.userId, g.organizationId, rows);
      const readableIds = new Set(readable.map((r) => r.id));
      const withheld = rows.filter((r) => !readableIds.has(r.id)).map((r) => r.id);
      // Lost access since creation: never email them; mark them handled so runs do not revisit.
      if (withheld.length > 0)
        await tx.update(n).set({ emailedAt: now }).where(inArray(n.id, withheld));
      if (readable.length === 0) return false;
      await emailDigest(ctx, tx, hooks, recipient, readable, 0);
      return true;
    });
    if (queued) sent += 1;
  }
  return sent;
}

export async function sendNotificationDigests(ctx: AppContext): Promise<{ affected: number }> {
  const digests = await sendDailyDigests(ctx);
  const batched = await flushThrottledEmails(ctx);
  if (digests || batched) ctx.logger.info({ digests, batched }, 'notification digests sent');
  return { affected: digests + batched };
}
