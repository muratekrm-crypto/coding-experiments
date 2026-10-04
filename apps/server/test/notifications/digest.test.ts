import { and, eq, inArray } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { schema } from '@nexus/db';
import type { AppContext, Clock } from '../../src/context';
import { sendNotificationDigests } from '../../src/modules/notifications/maintenance';
import { createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { emailsTo, insertNotification, notificationsOf, setSettings } from './helpers';

let t: TestApp;
let f: OrgFixture;

beforeAll(async () => {
  t = await createTestApp();
  f = await createOrgFixture(t, 'Digest Org');
  // Three daily-digest users at 09:00 local time in different zones.
  for (const [user, tz] of [
    [f.owner, 'UTC'],
    [f.admin, 'Europe/Istanbul'],
    [f.member, 'America/Los_Angeles'],
  ] as const) {
    await t.ctx.db.update(schema.users).set({ timezone: tz }).where(eq(schema.users.id, user.id));
    await setSettings(t.ctx, f.orgId, user.id, { emailMode: 'daily', digestHour: 9 });
  }
});

const clockAt = (iso: string): Clock => ({ now: () => new Date(iso) });
const ctxAt = (iso: string): AppContext => ({ ...t.ctx, clock: clockAt(iso) });
const hoursBefore = (iso: string, h: number) => new Date(new Date(iso).getTime() - h * 3600_000);

async function digestsTo(email: string) {
  return (await emailsTo(t.ctx, email)).filter((m) => m.template === 'digest');
}

describe('daily notification digests', () => {
  it('selects recipients by their local hour (UTC vs Istanbul vs Los Angeles)', async () => {
    const day = '2026-01-15';
    for (const u of [f.owner, f.admin, f.member]) {
      await insertNotification(t.ctx, {
        orgId: f.orgId,
        userId: u.id,
        actorId: f.viewer.id,
        title: `For ${u.name}`,
        createdAt: hoursBefore(`${day}T06:00:00Z`, 2),
      });
    }

    // 06:30Z = 09:30 in Istanbul (UTC+3) → only the admin.
    await sendNotificationDigests(ctxAt(`${day}T06:30:00Z`));
    expect(await digestsTo(f.admin.email)).toHaveLength(1);
    expect(await digestsTo(f.owner.email)).toHaveLength(0);
    expect(await digestsTo(f.member.email)).toHaveLength(0);

    // 09:30Z = 09:30 UTC → the owner (Istanbul is at 12:30, LA at 01:30).
    await sendNotificationDigests(ctxAt(`${day}T09:30:00Z`));
    expect(await digestsTo(f.owner.email)).toHaveLength(1);
    expect(await digestsTo(f.admin.email)).toHaveLength(1);
    expect(await digestsTo(f.member.email)).toHaveLength(0);

    // 17:30Z = 09:30 in Los Angeles (UTC-8 in January) → the member.
    await sendNotificationDigests(ctxAt(`${day}T17:30:00Z`));
    expect(await digestsTo(f.member.email)).toHaveLength(1);

    const [mail] = await digestsTo(f.owner.email);
    expect(mail!.subject).toContain('Your daily summary for');
    expect(mail!.text).toContain('For Owner User');
    expect(mail!.text).toContain('Viewer User mentioned you');
    expect(mail!.text).toContain(`http://localhost:3000/${f.slug}/issues/`);
    // Included notifications are marked emailed; last_digest_at recorded.
    for (const u of [f.owner, f.admin, f.member])
      expect((await notificationsOf(t.ctx, u.id, f.orgId)).every((n) => n.emailedAt !== null)).toBe(
        true,
      );
  });

  it('is idempotent per local day and only includes new, unread, un-emailed notifications', async () => {
    const day = '2026-01-15';
    // Same hour again: nothing new is sent even with a fresh notification.
    await insertNotification(t.ctx, {
      orgId: f.orgId,
      userId: f.owner.id,
      title: 'late',
      createdAt: new Date(`${day}T09:40:00Z`),
    });
    await sendNotificationDigests(ctxAt(`${day}T09:50:00Z`));
    expect(await digestsTo(f.owner.email)).toHaveLength(1);

    // Next day at 09:xx UTC: a new digest with only the unread, un-emailed items since the last one.
    const next = '2026-01-16';
    await insertNotification(t.ctx, {
      orgId: f.orgId,
      userId: f.owner.id,
      title: 'already read',
      readAt: new Date(),
      createdAt: new Date(`${next}T08:00:00Z`),
    });
    await insertNotification(t.ctx, {
      orgId: f.orgId,
      userId: f.owner.id,
      title: 'archived',
      archivedAt: new Date(),
      readAt: new Date(),
      createdAt: new Date(`${next}T08:00:00Z`),
    });
    await sendNotificationDigests(ctxAt(`${next}T09:10:00Z`));
    const mails = await digestsTo(f.owner.email);
    expect(mails).toHaveLength(2);
    expect(mails[1]!.text).toContain('late');
    expect(mails[1]!.text).not.toContain('already read');
    expect(mails[1]!.text).not.toContain('archived');
    expect(mails[1]!.text).not.toContain('For Owner User');
  });

  it('respects per-type email switches, instant/off modes and membership', async () => {
    const g = await createOrgFixture(t, 'Digest Settings Org');
    const at = '2026-02-10T09:15:00Z';
    // member: daily but comment emails off; admin: instant (no daily digest); viewer: off.
    await setSettings(t.ctx, g.orgId, g.member.id, {
      emailMode: 'daily',
      digestHour: 9,
      types: { comment: { email: false } },
    });
    await setSettings(t.ctx, g.orgId, g.admin.id, { emailMode: 'instant', digestHour: 9 });
    await setSettings(t.ctx, g.orgId, g.viewer.id, { emailMode: 'off', digestHour: 9 });
    await setSettings(t.ctx, g.orgId, g.guest.id, { emailMode: 'daily', digestHour: 9 });
    for (const u of [g.member, g.admin, g.viewer, g.guest]) {
      await insertNotification(t.ctx, {
        orgId: g.orgId,
        userId: u.id,
        type: 'comment',
        title: 'a comment',
        createdAt: hoursBefore(at, 1),
      });
    }
    await insertNotification(t.ctx, {
      orgId: g.orgId,
      userId: g.member.id,
      type: 'status_change',
      title: 'a status',
      createdAt: hoursBefore(at, 1),
    });
    // The guest left the organization: no digest.
    await t.ctx.db
      .delete(schema.memberships)
      .where(
        and(
          eq(schema.memberships.organizationId, g.orgId),
          eq(schema.memberships.userId, g.guest.id),
        ),
      );

    await sendNotificationDigests(ctxAt(at));
    const memberMails = await digestsTo(g.member.email);
    expect(memberMails).toHaveLength(1);
    expect(memberMails[0]!.text).toContain('a status');
    expect(memberMails[0]!.text).not.toContain('a comment');
    for (const u of [g.admin, g.viewer, g.guest])
      expect(await digestsTo(u.email), u.name).toHaveLength(0);
  });

  it('concurrent runs send a single digest', async () => {
    const g = await createOrgFixture(t, 'Digest Race Org');
    const at = '2026-03-03T09:05:00Z';
    await setSettings(t.ctx, g.orgId, g.member.id, { emailMode: 'daily', digestHour: 9 });
    await insertNotification(t.ctx, {
      orgId: g.orgId,
      userId: g.member.id,
      title: 'race',
      createdAt: hoursBefore(at, 1),
    });
    await Promise.all([
      sendNotificationDigests(ctxAt(at)),
      sendNotificationDigests(ctxAt(at)),
      sendNotificationDigests(ctxAt(at)),
    ]);
    expect(await digestsTo(g.member.email)).toHaveLength(1);
    const [settings] = await t.ctx.db
      .select()
      .from(schema.notificationSettings)
      .where(
        and(
          eq(schema.notificationSettings.userId, g.member.id),
          inArray(schema.notificationSettings.organizationId, [g.orgId]),
        ),
      );
    expect(settings!.lastDigestAt?.toISOString()).toBe(new Date(at).toISOString());
  });
});
