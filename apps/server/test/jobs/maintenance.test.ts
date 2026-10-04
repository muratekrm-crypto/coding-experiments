import { Readable } from 'node:stream';
import { and, eq, getTableName, inArray, sql } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { schema } from '@nexus/db';
import {
  coreMaintenance,
  purgeScopes,
  RETENTION,
  retentionScopes,
  type DeleteScope,
} from '../../src/jobs/core-maintenance';
import { MAINTENANCE_HANDLERS } from '../../src/jobs/maintenance';
import { MAINTENANCE_TASKS } from '../../src/jobs/queues';
import { sha256Hex } from '../../src/lib/crypto';
import { createTestApp, registerUser, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { createIssue, emitEvent, insertNotification, userActor } from '../notifications/helpers';

let t: TestApp;
let f: OrgFixture;
beforeAll(async () => {
  t = await createTestApp();
  f = await createOrgFixture(t, 'Maintenance Org');
});

const DAY = 86_400_000;
const daysAgo = (d: number) => new Date(Date.now() - d * DAY);
const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000);
const token = () => sha256Hex(crypto.randomUUID());

describe('maintenance registry', () => {
  it('has a handler for every scheduled task', () => {
    for (const task of MAINTENANCE_TASKS)
      expect(typeof MAINTENANCE_HANDLERS[task], task).toBe('function');
  });
});

describe('core maintenance', () => {
  it('cleanupSessions deletes sessions revoked/expired over 30 days ago; refresh tokens cascade', async () => {
    const u = await registerUser(t.app);
    const mk = async (values: { expiresAt: Date; revokedAt?: Date | null }) => {
      const [s] = await t.ctx.db
        .insert(schema.sessions)
        .values({ userId: u.id, ...values })
        .returning();
      await t.ctx.db
        .insert(schema.refreshTokens)
        .values({ sessionId: s!.id, tokenHash: token(), expiresAt: values.expiresAt });
      return s!.id;
    };
    const oldRevoked = await mk({ expiresAt: daysAgo(-10), revokedAt: daysAgo(31) });
    const oldExpired = await mk({ expiresAt: daysAgo(31) });
    const recentRevoked = await mk({ expiresAt: daysAgo(-10), revokedAt: daysAgo(2) });
    const recentExpired = await mk({ expiresAt: daysAgo(5) });
    const active = await mk({ expiresAt: daysAgo(-30) });

    const res = await coreMaintenance.cleanupSessions(t.ctx);
    expect(res.affected).toBeGreaterThanOrEqual(2);
    const mine = [oldRevoked, oldExpired, recentRevoked, recentExpired, active];
    const left = (
      await t.ctx.db
        .select({ id: schema.sessions.id })
        .from(schema.sessions)
        .where(inArray(schema.sessions.id, mine))
    ).map((r) => r.id);
    expect(left.sort()).toEqual([recentRevoked, recentExpired, active].sort());
    const orphanTokens = await t.ctx.db
      .select()
      .from(schema.refreshTokens)
      .where(inArray(schema.refreshTokens.sessionId, [oldRevoked, oldExpired]));
    expect(orphanTokens).toEqual([]);
    // Idempotent.
    await coreMaintenance.cleanupSessions(t.ctx);
    expect(
      (await t.ctx.db.select().from(schema.sessions).where(inArray(schema.sessions.id, mine)))
        .length,
    ).toBe(3);
  });

  it('cleanupVerificationTokens removes long-expired and long-consumed tokens only', async () => {
    const u = await registerUser(t.app);
    const mk = async (expiresAt: Date, consumedAt: Date | null = null) => {
      const [row] = await t.ctx.db
        .insert(schema.verificationTokens)
        .values({
          userId: u.id,
          email: u.email,
          purpose: 'password_reset',
          tokenHash: token(),
          expiresAt,
          consumedAt,
        })
        .returning();
      return row!.id;
    };
    await mk(daysAgo(8));
    await mk(daysAgo(-1), daysAgo(8));
    const fresh = await mk(daysAgo(-1));
    const recentlyUsed = await mk(daysAgo(-1), daysAgo(1));
    await coreMaintenance.cleanupVerificationTokens(t.ctx);
    const left = await t.ctx.db
      .select({ id: schema.verificationTokens.id })
      .from(schema.verificationTokens)
      .where(
        and(
          eq(schema.verificationTokens.userId, u.id),
          eq(schema.verificationTokens.purpose, 'password_reset'),
        ),
      );
    expect(left.map((r) => r.id).sort()).toEqual([fresh, recentlyUsed].sort());
  });

  it('expireInvitations revokes invitations expired over 30 days ago (frees the email)', async () => {
    const mk = async (email: string, expiresAt: Date) => {
      const [row] = await t.ctx.db
        .insert(schema.invitations)
        .values({ organizationId: f.orgId, email, role: 'member', tokenHash: token(), expiresAt })
        .returning();
      return row!.id;
    };
    const old = await mk(`old.${Date.now()}@example.test`, daysAgo(31));
    const recent = await mk(`recent.${Date.now()}@example.test`, daysAgo(3));
    await coreMaintenance.expireInvitations(t.ctx);
    const rows = await t.ctx.db
      .select()
      .from(schema.invitations)
      .where(inArray(schema.invitations.id, [old, recent]));
    expect(rows.find((r) => r.id === old)!.revokedAt).not.toBeNull();
    expect(rows.find((r) => r.id === recent)!.revokedAt).toBeNull();
  });

  it('retention removes old operational rows and trims recent searches to the newest 10', async () => {
    const event = async (dispatchedAt: Date | null) => {
      const id = await emitEvent(
        t.ctx,
        f.orgId,
        'team.created',
        { team: { id: f.teamId, name: 'T', key: 'T' } },
        userActor(f.owner.id),
        f.teamId,
      );
      await t.ctx.db
        .update(schema.outboxEvents)
        .set({ dispatchedAt })
        .where(eq(schema.outboxEvents.id, id));
      return id;
    };
    const oldDispatched = await event(daysAgo(8));
    const newDispatched = await event(daysAgo(6));
    const oldPending = await event(null);
    await t.ctx.db
      .update(schema.outboxEvents)
      .set({ createdAt: daysAgo(20) })
      .where(eq(schema.outboxEvents.id, oldPending));

    const email = async (createdAt: Date) => {
      const [row] = await t.ctx.db
        .insert(schema.emailOutbox)
        .values({
          toAddress: 'r@example.test',
          template: 'verify_email',
          subject: 's',
          html: 'h',
          text: 't',
          status: 'sent',
          createdAt,
        })
        .returning();
      return row!.id;
    };
    const oldEmail = await email(daysAgo(15));
    const newEmail = await email(daysAgo(13));

    const [endpoint] = await t.ctx.db
      .insert(schema.webhookEndpoints)
      .values({
        organizationId: f.orgId,
        url: 'https://example.test/hook',
        secretEncrypted: 'x',
        secretPrefix: 'whsec_x',
        events: ['*'],
        createdById: f.owner.id,
      })
      .returning();
    const delivery = async (createdAt: Date) => {
      const [d] = await t.ctx.db
        .insert(schema.webhookDeliveries)
        .values({
          organizationId: f.orgId,
          endpointId: endpoint!.id,
          eventId: crypto.randomUUID(),
          eventType: 'team.created',
          payload: {},
          status: 'succeeded',
          createdAt,
        })
        .returning();
      await t.ctx.db
        .insert(schema.webhookDeliveryAttempts)
        .values({ organizationId: f.orgId, deliveryId: d!.id, attemptNumber: 1, createdAt });
      return d!.id;
    };
    const oldDelivery = await delivery(daysAgo(31));
    const newDelivery = await delivery(daysAgo(29));

    const [integration] = await t.ctx.db
      .insert(schema.integrations)
      .values({ organizationId: f.orgId, provider: 'slack', name: 'Retention' })
      .returning();
    const integrationEvent = async (createdAt: Date) => {
      const [row] = await t.ctx.db
        .insert(schema.integrationEvents)
        .values({
          organizationId: f.orgId,
          integrationId: integration!.id,
          externalId: `outbound:${crypto.randomUUID()}`,
          type: 'issue.created',
          payload: { direction: 'outbound' },
          createdAt,
        })
        .returning();
      return row!.id;
    };
    const oldIntegrationEvent = await integrationEvent(daysAgo(31));
    const newIntegrationEvent = await integrationEvent(daysAgo(29));

    const failure = async (resolvedAt: Date | null) => {
      const [row] = await t.ctx.db
        .insert(schema.jobFailures)
        .values({ queue: 'q', jobName: 'n', error: 'e', attempts: 1, resolvedAt })
        .returning();
      return row!.id;
    };
    const oldResolved = await failure(daysAgo(31));
    const unresolved = await failure(null);
    const newResolved = await failure(daysAgo(1));

    const key = async (expiresAt: Date) => {
      const [row] = await t.ctx.db
        .insert(schema.idempotencyKeys)
        .values({ scope: f.owner.id, key: crypto.randomUUID(), requestHash: 'h', expiresAt })
        .returning();
      return row!.id;
    };
    const expiredKey = await key(minutesAgo(1));
    const liveKey = await key(daysAgo(-1));

    const searcher = await registerUser(t.app);
    await t.ctx.db
      .insert(schema.memberships)
      .values({ organizationId: f.orgId, userId: searcher.id, role: 'member' });
    for (let i = 0; i < 13; i++)
      await t.ctx.db.insert(schema.recentSearches).values({
        userId: searcher.id,
        organizationId: f.orgId,
        query: `q${i}`,
        createdAt: minutesAgo(100 - i),
      });

    const res = await coreMaintenance.retention(t.ctx);
    expect(res.affected).toBeGreaterThanOrEqual(7);

    const ids = async <T extends { id: string }>(rows: Promise<T[]>) =>
      (await rows).map((r) => r.id);
    expect(
      await ids(
        t.ctx.db
          .select({ id: schema.outboxEvents.id })
          .from(schema.outboxEvents)
          .where(inArray(schema.outboxEvents.id, [oldDispatched, newDispatched, oldPending])),
      ),
    ).toEqual(expect.arrayContaining([newDispatched, oldPending]));
    expect(
      (
        await t.ctx.db
          .select()
          .from(schema.outboxEvents)
          .where(eq(schema.outboxEvents.id, oldDispatched))
      ).length,
    ).toBe(0);
    expect(
      await ids(
        t.ctx.db
          .select({ id: schema.emailOutbox.id })
          .from(schema.emailOutbox)
          .where(inArray(schema.emailOutbox.id, [oldEmail, newEmail])),
      ),
    ).toEqual([newEmail]);
    expect(
      await ids(
        t.ctx.db
          .select({ id: schema.webhookDeliveries.id })
          .from(schema.webhookDeliveries)
          .where(inArray(schema.webhookDeliveries.id, [oldDelivery, newDelivery])),
      ),
    ).toEqual([newDelivery]);
    expect(
      (
        await t.ctx.db
          .select()
          .from(schema.webhookDeliveryAttempts)
          .where(eq(schema.webhookDeliveryAttempts.deliveryId, newDelivery))
      ).length,
    ).toBe(1);
    // Attempts go with their delivery (cascade; no separate scan of the attempts table).
    expect(
      (
        await t.ctx.db
          .select()
          .from(schema.webhookDeliveryAttempts)
          .where(eq(schema.webhookDeliveryAttempts.deliveryId, oldDelivery))
      ).length,
    ).toBe(0);
    expect(
      await ids(
        t.ctx.db
          .select({ id: schema.integrationEvents.id })
          .from(schema.integrationEvents)
          .where(inArray(schema.integrationEvents.id, [oldIntegrationEvent, newIntegrationEvent])),
      ),
    ).toEqual([newIntegrationEvent]);
    expect(
      (
        await ids(
          t.ctx.db
            .select({ id: schema.jobFailures.id })
            .from(schema.jobFailures)
            .where(inArray(schema.jobFailures.id, [oldResolved, unresolved, newResolved])),
        )
      ).sort(),
    ).toEqual([unresolved, newResolved].sort());
    expect(
      await ids(
        t.ctx.db
          .select({ id: schema.idempotencyKeys.id })
          .from(schema.idempotencyKeys)
          .where(inArray(schema.idempotencyKeys.id, [expiredKey, liveKey])),
      ),
    ).toEqual([liveKey]);
    const searches = await t.ctx.db
      .select({ query: schema.recentSearches.query })
      .from(schema.recentSearches)
      .where(eq(schema.recentSearches.userId, searcher.id));
    expect(searches.map((s) => s.query).sort()).toEqual(
      Array.from({ length: 10 }, (_, i) => `q${i + 3}`).sort(),
    );
  });

  it('sweepEmails re-enqueues stuck pending emails and gives up after max attempts', async () => {
    const mk = async (values: {
      createdAt: Date;
      status?: 'pending' | 'sent';
      attempts?: number;
    }) => {
      const [row] = await t.ctx.db
        .insert(schema.emailOutbox)
        .values({
          toAddress: 'sweep@example.test',
          template: 'verify_email',
          subject: 's',
          html: 'h',
          text: 't',
          ...values,
        })
        .returning();
      return row!.id;
    };
    const stuck = await mk({ createdAt: minutesAgo(2) });
    const fresh = await mk({ createdAt: new Date() });
    const sent = await mk({ createdAt: minutesAgo(5), status: 'sent' });
    const exhausted = await mk({ createdAt: minutesAgo(30), attempts: RETENTION.emailMaxAttempts });
    const before = t.queues.jobs.length;
    await coreMaintenance.sweepEmails(t.ctx);
    const jobs = t.queues.jobs.slice(before).map((j) => j.opts?.jobId);
    expect(jobs).toContain(`email-${stuck}`);
    expect(jobs).not.toContain(`email-${fresh}`);
    expect(jobs).not.toContain(`email-${sent}`);
    expect(jobs).not.toContain(`email-${exhausted}`);
    const [ex] = await t.ctx.db
      .select()
      .from(schema.emailOutbox)
      .where(eq(schema.emailOutbox.id, exhausted));
    expect(ex!.status).toBe('failed');
  });
});

describe('purgeDeletedOrgs', () => {
  async function tenantTables(): Promise<string[]> {
    const res = await t.ctx.db.execute(
      sql`SELECT DISTINCT table_name FROM information_schema.columns WHERE table_schema = 'public' AND column_name = 'organization_id' ORDER BY table_name`,
    );
    return (res.rows as Array<{ table_name: string }>).map((r) => r.table_name);
  }

  async function remainingRows(orgId: string): Promise<Record<string, number>> {
    const out: Record<string, number> = {};
    for (const table of await tenantTables()) {
      const res = await t.ctx.db.execute(
        sql`SELECT count(*)::int AS n FROM ${sql.identifier(table)} WHERE organization_id = ${orgId}`,
      );
      const n = (res.rows[0] as { n: number }).n;
      if (n > 0) out[table] = n;
    }
    return out;
  }

  /** Populate an org with representative data across modules (incl. append-only rows). */
  async function populate(g: OrgFixture): Promise<{ storageKey: string }> {
    const issue = await createIssue(t.ctx, g, { assigneeId: g.member.id });
    const [project] = await t.ctx.db
      .insert(schema.projects)
      .values({ organizationId: g.orgId, name: 'P', leadId: g.admin.id })
      .returning();
    await t.ctx.db
      .update(schema.issues)
      .set({ projectId: project!.id })
      .where(eq(schema.issues.id, issue.id));
    await t.ctx.db
      .insert(schema.issueSubscribers)
      .values({ issueId: issue.id, userId: g.member.id, organizationId: g.orgId });
    const [comment] = await t.ctx.db
      .insert(schema.comments)
      .values({
        organizationId: g.orgId,
        issueId: issue.id,
        authorId: g.owner.id,
        body: { type: 'doc', content: [] },
      })
      .returning();
    // Activity rows reference the project and team (SET NULL FKs on an append-only table).
    await t.ctx.db.insert(schema.activities).values({
      organizationId: g.orgId,
      actorType: 'user',
      actorId: g.owner.id,
      entityType: 'issue',
      entityId: issue.id,
      action: 'created',
      projectId: project!.id,
      teamId: g.teamId,
    });
    await t.ctx.db.insert(schema.auditLogs).values({
      organizationId: g.orgId,
      actorType: 'user',
      actorUserId: g.owner.id,
      action: 'org.deleted',
    });
    const [root] = await t.ctx.db
      .insert(schema.messages)
      .values({
        organizationId: g.orgId,
        channelId: g.channelId,
        seq: 1,
        authorId: g.owner.id,
        body: 'hi',
      })
      .returning();
    await t.ctx.db.insert(schema.messages).values({
      organizationId: g.orgId,
      channelId: g.channelId,
      seq: 2,
      authorId: g.member.id,
      body: 'reply',
      threadRootId: root!.id,
    });
    await insertNotification(t.ctx, { orgId: g.orgId, userId: g.member.id });
    // A notification of someone who is no longer a member (removal race): the purge's
    // membership-based batch misses it, the final cascade must not.
    await insertNotification(t.ctx, { orgId: g.orgId, userId: g.outsider.id });
    const [doc] = await t.ctx.db
      .insert(schema.documents)
      .values({ organizationId: g.orgId, spaceId: g.spaceId, title: 'Doc' })
      .returning();
    await t.ctx.db.insert(schema.documentUpdates).values({
      organizationId: g.orgId,
      documentId: doc!.id,
      update: new Uint8Array([1, 2, 3]),
      userId: g.owner.id,
    });
    await t.ctx.db
      .insert(schema.documentFavorites)
      .values({ userId: g.member.id, documentId: doc!.id, organizationId: g.orgId });
    const [endpoint] = await t.ctx.db
      .insert(schema.webhookEndpoints)
      .values({
        organizationId: g.orgId,
        url: 'https://example.test/hook',
        secretEncrypted: 'x',
        secretPrefix: 'whsec_x',
        events: ['*'],
      })
      .returning();
    const [delivery] = await t.ctx.db
      .insert(schema.webhookDeliveries)
      .values({
        organizationId: g.orgId,
        endpointId: endpoint!.id,
        eventId: crypto.randomUUID(),
        eventType: 'issue.created',
        payload: {},
      })
      .returning();
    await t.ctx.db
      .insert(schema.webhookDeliveryAttempts)
      .values({ organizationId: g.orgId, deliveryId: delivery!.id, attemptNumber: 1 });
    const [integration] = await t.ctx.db
      .insert(schema.integrations)
      .values({ organizationId: g.orgId, provider: 'slack', name: 'S' })
      .returning();
    await t.ctx.db.insert(schema.integrationEvents).values({
      organizationId: g.orgId,
      integrationId: integration!.id,
      externalId: 'outbound:x',
      type: 'issue.created',
      payload: {},
    });
    await emitEvent(t.ctx, g.orgId, 'issue.created', { issue }, userActor(g.owner.id), issue.id);
    const storageKey = `${g.orgId}/2026/01/${crypto.randomUUID()}`;
    await t.ctx.storage.put(storageKey, Readable.from(Buffer.from('file bytes')), {
      contentType: 'text/plain',
      sizeLimitBytes: 1024,
    });
    await t.ctx.db.insert(schema.attachments).values({
      organizationId: g.orgId,
      uploaderId: g.owner.id,
      storageKey,
      filename: 'a.txt',
      contentType: 'text/plain',
      sizeBytes: 10,
      sha256: sha256Hex('file bytes'),
      status: 'linked',
      commentId: comment!.id,
    });
    return { storageKey };
  }

  it('hard-deletes orgs soft-deleted over 30 days ago, leaving no tenant rows or files', async () => {
    const [old, recent] = await Promise.all([
      createOrgFixture(t, 'Purge Old'),
      createOrgFixture(t, 'Purge Recent'),
    ]);
    const oldData = await populate(old);
    const recentData = await populate(recent);
    await t.ctx.db
      .update(schema.organizations)
      .set({ deletedAt: daysAgo(31) })
      .where(eq(schema.organizations.id, old.orgId));
    await t.ctx.db
      .update(schema.organizations)
      .set({ deletedAt: daysAgo(5) })
      .where(eq(schema.organizations.id, recent.orgId));
    expect(Object.keys(await remainingRows(old.orgId)).length).toBeGreaterThan(5);
    const liveBefore = await remainingRows(f.orgId);

    const res = await coreMaintenance.purgeDeletedOrgs(t.ctx);
    expect(res.affected).toBeGreaterThanOrEqual(1);

    expect(
      await t.ctx.db
        .select()
        .from(schema.organizations)
        .where(eq(schema.organizations.id, old.orgId)),
    ).toEqual([]);
    expect(await remainingRows(old.orgId)).toEqual({});
    expect(await t.ctx.storage.exists(oldData.storageKey)).toBe(false);
    // Users are global accounts: they survive the purge of one tenant.
    expect(
      (await t.ctx.db.select().from(schema.users).where(eq(schema.users.id, old.member.id))).length,
    ).toBe(1);

    // Within the grace period: untouched. Live orgs: untouched.
    expect(
      (
        await t.ctx.db
          .select()
          .from(schema.organizations)
          .where(eq(schema.organizations.id, recent.orgId))
      ).length,
    ).toBe(1);
    expect(await t.ctx.storage.exists(recentData.storageKey)).toBe(true);
    expect(await remainingRows(f.orgId)).toEqual(liveBefore);
    // Idempotent.
    await coreMaintenance.purgeDeletedOrgs(t.ctx);
    expect(
      (
        await t.ctx.db
          .select()
          .from(schema.organizations)
          .where(eq(schema.organizations.id, recent.orgId))
      ).length,
    ).toBe(1);
    await t.ctx.storage.delete(recentData.storageKey); // test files only
  });
});

describe('notification and document version retention', () => {
  it('deletes archived notifications after 90 days and every notification after 365', async () => {
    const u = await registerUser(t.app);
    await t.ctx.db
      .insert(schema.memberships)
      .values({ organizationId: f.orgId, userId: u.id, role: 'member' });
    const mk = (createdAt: Date, archivedAt: Date | null = null, readAt: Date | null = null) =>
      insertNotification(t.ctx, { orgId: f.orgId, userId: u.id, createdAt, archivedAt, readAt });
    const keep = [
      await mk(daysAgo(10)), // recent, unread
      await mk(daysAgo(200), null, daysAgo(199)), // read, not archived, < 365 days
      await mk(daysAgo(120), daysAgo(30)), // archived recently
      await mk(daysAgo(364)), // unread, just under a year
    ];
    const drop = [
      await mk(daysAgo(100), daysAgo(95)), // archived 95 days ago
      await mk(daysAgo(400)), // older than a year, unread
      await mk(daysAgo(366), daysAgo(1)), // older than a year, archived yesterday
    ];
    await coreMaintenance.retention(t.ctx);
    const left = (
      await t.ctx.db
        .select({ id: schema.notifications.id })
        .from(schema.notifications)
        .where(eq(schema.notifications.userId, u.id))
    ).map((r) => r.id);
    expect(left.sort()).toEqual(keep.map((n) => n.id).sort());
    expect(left).not.toEqual(expect.arrayContaining([drop[0]!.id]));
  });

  it('thins autosave versions older than 90 days but keeps manual/restore and the latest version', async () => {
    const [doc] = await t.ctx.db
      .insert(schema.documents)
      .values({
        organizationId: f.orgId,
        spaceId: f.spaceId,
        title: 'Retention doc',
        position: 1,
        createdById: f.owner.id,
      })
      .returning({ id: schema.documents.id });
    const version = (n: number, reason: 'autosave' | 'manual' | 'restore', age: number) => ({
      organizationId: f.orgId,
      documentId: doc!.id,
      version: n,
      title: `v${n}`,
      reason,
      createdAt: daysAgo(age),
    });
    await t.ctx.db.insert(schema.documentVersions).values([
      version(1, 'autosave', 200), // old autosave → deleted
      version(2, 'manual', 190), // manual → kept
      version(3, 'autosave', 150), // old autosave → deleted
      version(4, 'restore', 140), // restore → kept
      version(5, 'autosave', 30), // recent autosave → kept
    ]);
    // A second document whose only (old, autosave) version is its latest → kept.
    const [lonely] = await t.ctx.db
      .insert(schema.documents)
      .values({
        organizationId: f.orgId,
        spaceId: f.spaceId,
        title: 'Untouched doc',
        position: 2,
        createdById: f.owner.id,
      })
      .returning({ id: schema.documents.id });
    await t.ctx.db.insert(schema.documentVersions).values({
      ...version(1, 'autosave', 300),
      documentId: lonely!.id,
    });

    await coreMaintenance.retention(t.ctx);
    const versions = async (documentId: string) =>
      (
        await t.ctx.db
          .select({ v: schema.documentVersions.version })
          .from(schema.documentVersions)
          .where(eq(schema.documentVersions.documentId, documentId))
      )
        .map((r) => r.v)
        .sort();
    expect(await versions(doc!.id)).toEqual([2, 4, 5]);
    expect(await versions(lonely!.id)).toEqual([1]);
  });
});

describe('batched deletes read through indexes (regression: database review)', () => {
  /**
   * Plan of one batch with sequential scans disabled: the planner still falls back to a
   * sequential scan when no index can serve the predicate, so a "Seq Scan on <table>" means the
   * batch would scan the whole (multi-tenant) table — again for every batch.
   */
  async function batchPlan(scope: DeleteScope): Promise<string> {
    return t.ctx.db.transaction(async (tx) => {
      await tx.execute(sql`SET LOCAL enable_seqscan = off`);
      const res = await tx.execute(
        sql`EXPLAIN SELECT ctid FROM ${scope.table} WHERE ${scope.where} LIMIT 1000`,
      );
      return (res.rows as Array<Record<string, string>>).map((r) => r['QUERY PLAN']).join('\n');
    });
  }

  it('retention batches', async () => {
    // job_failures holds a handful of dead letters; a scan of it is fine.
    const scopes = retentionScopes(t.ctx).filter((s) => s.name !== 'jobFailures');
    expect(scopes.map((s) => s.name)).toEqual(
      expect.arrayContaining([
        'webhookDeliveries',
        'integrationEvents',
        'automationRuns',
        'notifications',
        'documentVersions',
      ]),
    );
    for (const scope of scopes)
      expect(await batchPlan(scope), scope.name).not.toMatch(
        new RegExp(`Seq Scan on ${getTableName(scope.table)}\\b`),
      );
  });

  it('organization purge batches', async () => {
    const scopes = purgeScopes(f.orgId);
    expect(scopes.map((s) => s.name)).toEqual(
      expect.arrayContaining(['messages', 'notifications', 'webhookDeliveries', 'documentUpdates']),
    );
    for (const scope of scopes)
      expect(await batchPlan(scope), scope.name).not.toMatch(
        new RegExp(`Seq Scan on ${getTableName(scope.table)}\\b`),
      );
    // purgeAttachments: storage objects are removed per organization, 200 rows at a time.
    const a = schema.attachments;
    expect(
      await batchPlan({ name: 'attachments', table: a, where: eq(a.organizationId, f.orgId) }),
    ).not.toMatch(/Seq Scan on attachments\b/);
  });
});
