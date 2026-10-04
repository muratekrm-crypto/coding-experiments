import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadPrincipal, assertCan } from '../src/authz.js';
import { AppError } from '../src/errors.js';
import { recordEvent } from '../src/events.js';
import * as apiKeys from '../src/services/api-keys.js';
import * as notifications from '../src/services/notifications.js';
import * as webhooks from '../src/services/webhooks.js';
import { verifyWebhook } from '../src/webhooks/signing.js';
import { addMember, createOrg, setupCore, uniq } from './support/harness.js';

const env = setupCore();
const { deps } = env;

async function expectCode(promise: Promise<unknown>, code: string): Promise<void> {
  await expect(promise).rejects.toSatisfy(
    (err: unknown) => err instanceof AppError && err.code === code,
  );
}

describe('api keys', () => {
  it('shows the secret once, authenticates with it, and stops after revocation', async () => {
    const org = await createOrg(deps);
    const created = await apiKeys.createApiKey(deps, org.ownerCtx, {
      name: 'CI',
      scopes: ['issues:read'],
      expiresInDays: 30,
    });
    expect(created.secret).toMatch(/^nxk_[A-Za-z0-9]{8}_[A-Za-z0-9]{40}$/);
    const stored = await deps.db.apiKey.findUniqueOrThrow({ where: { id: created.id } });
    expect(stored.keyHash).not.toContain(created.secret);
    expect(JSON.stringify(stored)).not.toContain(created.secret);

    const auth = await apiKeys.authenticateApiKey(deps, created.secret, '127.0.0.1');
    expect(auth).toMatchObject({
      id: created.id,
      userId: org.owner.id,
      orgId: org.id,
      scopes: ['issues:read'],
    });
    // Scopes restrict what the key can do even though its owner is the org owner.
    const keyPrincipal = (await loadPrincipal(deps.db, org.owner.id, org.id, auth?.scopes))
      ?.principal;
    expect(keyPrincipal).toBeDefined();
    expect(() => assertCan(keyPrincipal as never, 'update', { kind: 'organization' })).toThrow();

    await apiKeys.revokeApiKey(deps, org.ownerCtx, created.id);
    expect(await apiKeys.authenticateApiKey(deps, created.secret, '127.0.0.1')).toBeNull();
  });

  it('rejects malformed, tampered and expired keys', async () => {
    const org = await createOrg(deps);
    const created = await apiKeys.createApiKey(deps, org.ownerCtx, {
      name: 'k',
      scopes: ['org:read'],
      expiresInDays: 1,
    });
    expect(await apiKeys.authenticateApiKey(deps, 'nxk_short', null)).toBeNull();
    expect(
      await apiKeys.authenticateApiKey(
        deps,
        `${created.secret.slice(0, -1)}${created.secret.endsWith('a') ? 'b' : 'a'}`,
        null,
      ),
    ).toBeNull();
    await deps.db.apiKey.update({
      where: { id: created.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    expect(await apiKeys.authenticateApiKey(deps, created.secret, null)).toBeNull();
  });

  it('members cannot grant admin scopes, cannot see others keys, and keys cannot mint keys', async () => {
    const org = await createOrg(deps);
    const member = await addMember(deps, org, 'MEMBER');
    await expectCode(
      apiKeys.createApiKey(deps, member.ctx, {
        name: 'x',
        scopes: ['org:admin'],
        expiresInDays: 30,
      }),
      'VALIDATION_FAILED',
    );
    const ownerKey = await apiKeys.createApiKey(deps, org.ownerCtx, {
      name: 'owner',
      scopes: ['org:read'],
      expiresInDays: 30,
    });
    await expectCode(apiKeys.revokeApiKey(deps, member.ctx, ownerKey.id), 'NOT_FOUND');
    expect((await apiKeys.listApiKeys(deps, member.ctx)).map((k) => k.id)).not.toContain(
      ownerKey.id,
    );
    const viaKey = await loadPrincipal(deps.db, org.owner.id, org.id, ['org:admin']);
    await expectCode(
      apiKeys.createApiKey(
        deps,
        { ...org.ownerCtx, principal: viaKey!.principal },
        { name: 'y', scopes: ['org:read'], expiresInDays: 30 },
      ),
      'FORBIDDEN',
    );
  });

  it('records audit entries without secrets', async () => {
    const org = await createOrg(deps);
    const created = await apiKeys.createApiKey(deps, org.ownerCtx, {
      name: 'audited',
      scopes: ['org:read'],
      expiresInDays: null,
    });
    const logs = await deps.db.auditLog.findMany({
      where: { organizationId: org.id, action: 'api_key.created' },
    });
    expect(logs).toHaveLength(1);
    expect(JSON.stringify(logs)).not.toContain(created.secret);
  });
});

describe('notifications', () => {
  it('de-duplicates fan-out per (user, event, type) and never notifies the actor', async () => {
    const org = await createOrg(deps);
    const member = await addMember(deps, org, 'MEMBER');
    const eventId = '0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b';
    const input = {
      orgId: org.id,
      type: 'MENTIONED' as const,
      actorId: org.owner.id,
      entityType: 'issue',
      entityId: eventId,
      groupKey: 'issue:x',
      data: { title: 'T' },
      sourceEventId: eventId,
    };
    const first = await notifications.createNotifications(deps, [
      { ...input, userId: member.user.id },
      { ...input, userId: org.owner.id },
    ]);
    expect(first).toHaveLength(1);
    const again = await notifications.createNotifications(deps, [
      { ...input, userId: member.user.id },
    ]);
    expect(again).toHaveLength(0);
    const list = await notifications.listNotifications(deps, member.ctx, {
      includeArchived: false,
      limit: 10,
    });
    expect(list.data).toHaveLength(1);
    expect(list.unreadCount).toBe(1);
    expect(
      env.realtime.events.some(
        (e) => e.topic === `user:${member.user.id}` && e.event.type === 'notification.created',
      ),
    ).toBe(true);
  });

  it('applies preferences: in-app off + email off skips; email-only rows stay out of the inbox', async () => {
    const org = await createOrg(deps);
    const member = await addMember(deps, org, 'MEMBER');
    await notifications.updateNotificationSettings(deps, member.ctx, {
      types: {
        ISSUE_COMMENT: { inApp: false, email: 'OFF' },
        PROJECT_UPDATE: { inApp: false, email: 'DIGEST' },
      },
    });
    const base = {
      orgId: org.id,
      userId: member.user.id,
      actorId: org.owner.id,
      entityType: 'issue',
      entityId: org.id,
      groupKey: 'g',
      data: {},
      sourceEventId: null,
    };
    const created = await notifications.createNotifications(deps, [
      { ...base, type: 'ISSUE_COMMENT' },
      { ...base, type: 'PROJECT_UPDATE' },
    ]);
    expect(created).toHaveLength(0);
    const rows = await deps.db.notification.findMany({
      where: { userId: member.user.id, organizationId: org.id },
    });
    expect(rows.map((r) => r.type)).toEqual(['PROJECT_UPDATE']);
    expect(rows[0]?.archivedAt).not.toBeNull();
    expect(rows[0]?.emailStatus).toBe('PENDING');
    expect(
      (
        await notifications.listNotifications(deps, member.ctx, {
          includeArchived: false,
          limit: 10,
        })
      ).data,
    ).toHaveLength(0);
  });

  it('read/unread/archive only affect the caller own notifications', async () => {
    const org = await createOrg(deps);
    const a = await addMember(deps, org, 'MEMBER');
    const b = await addMember(deps, org, 'MEMBER');
    const [n] = await notifications.createNotifications(deps, [
      {
        orgId: org.id,
        userId: a.user.id,
        type: 'ISSUE_ASSIGNED',
        actorId: null,
        entityType: 'issue',
        entityId: org.id,
        groupKey: 'g',
        data: {},
        sourceEventId: null,
      },
    ]);
    expect(n).toBeDefined();
    await expectCode(notifications.setNotificationArchived(deps, b.ctx, n!.id, true), 'NOT_FOUND');
    expect((await notifications.markNotificationsRead(deps, b.ctx, { ids: [n!.id] })).updated).toBe(
      0,
    );
    expect(
      (await notifications.markNotificationsRead(deps, a.ctx, { ids: [n!.id] })).unreadCount,
    ).toBe(0);
    await notifications.markNotificationUnread(deps, a.ctx, n!.id);
    expect(await notifications.unreadNotificationCount(deps, a.ctx)).toBe(1);
    await notifications.markNotificationsRead(deps, a.ctx, { all: true });
    expect(await notifications.unreadNotificationCount(deps, a.ctx)).toBe(0);
  });
});

describe('webhooks', () => {
  let server: Server;
  let baseUrl = '';
  const received: { headers: IncomingMessage['headers']; body: string }[] = [];
  let respondWith = 200;

  beforeAll(async () => {
    server = createServer((req, res) => {
      let body = '';
      req.on('data', (c: Buffer) => (body += c.toString('utf8')));
      req.on('end', () => {
        received.push({ headers: req.headers, body });
        res.statusCode = respondWith;
        res.end(respondWith === 200 ? 'ok' : 'nope whsec_shouldberedacted123');
      });
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  async function issueEvent(orgId: string, actorId: string) {
    const team = await deps.db.team.findFirstOrThrow({ where: { organizationId: orgId } });
    const eventId = await recordEvent(
      deps.db,
      orgId,
      { type: 'USER', userId: actorId },
      {
        type: 'issue.deleted',
        entityType: 'issue',
        entityId: team.id,
        payload: { teamId: team.id },
      },
    );
    const row = await deps.db.domainEvent.findUniqueOrThrow({ where: { id: eventId } });
    return { ...row, payload: row.payload as Record<string, unknown> };
  }

  it('delivers signed payloads once per endpoint and event', async () => {
    const org = await createOrg(deps);
    const hook = await webhooks.createWebhook(deps, org.ownerCtx, {
      url: `${baseUrl}/hook-${uniq()}`,
      events: ['issue.deleted'],
      enabled: true,
    });
    expect(hook.secret.startsWith('whsec_')).toBe(true);
    const event = await issueEvent(org.id, org.owner.id);
    respondWith = 200;
    expect(await webhooks.createDeliveriesForEvent(deps, event)).toBe(1);
    // Re-processing the same event creates nothing new.
    expect(await webhooks.createDeliveriesForEvent(deps, event)).toBe(0);
    const delivery = await deps.db.webhookDelivery.findFirstOrThrow({
      where: { endpointId: hook.id },
    });
    const before = received.length;
    await webhooks.executeDelivery(deps, delivery.id);
    // A second executor for an already-succeeded delivery sends nothing.
    await webhooks.executeDelivery(deps, delivery.id);
    expect(received.length).toBe(before + 1);
    const got = received[received.length - 1]!;
    const verified = verifyWebhook(
      hook.secret,
      {
        id: got.headers['webhook-id'] as string,
        timestamp: got.headers['webhook-timestamp'] as string,
        signature: got.headers['webhook-signature'] as string,
      },
      got.body,
    );
    expect(verified).toEqual({ ok: true });
    expect(JSON.parse(got.body)).toMatchObject({
      id: event.id,
      type: 'issue.deleted',
      organizationId: org.id,
    });
    const stored = await deps.db.webhookDelivery.findUniqueOrThrow({
      where: { id: delivery.id },
      include: { attempts: true },
    });
    expect(stored.status).toBe('SUCCEEDED');
    expect(JSON.stringify(stored.attempts[0]?.requestHeaders)).toContain('[REDACTED]');
  });

  it('retries failures with backoff, then dead-letters and redacts stored responses', async () => {
    const org = await createOrg(deps);
    const hook = await webhooks.createWebhook(deps, org.ownerCtx, {
      url: `${baseUrl}/fail-${uniq()}`,
      events: ['issue.deleted'],
      enabled: true,
    });
    const event = await issueEvent(org.id, org.owner.id);
    await webhooks.createDeliveriesForEvent(deps, event);
    const delivery = await deps.db.webhookDelivery.findFirstOrThrow({
      where: { endpointId: hook.id },
    });
    respondWith = 500;
    await webhooks.executeDelivery(deps, delivery.id);
    let row = await deps.db.webhookDelivery.findUniqueOrThrow({ where: { id: delivery.id } });
    expect(row.status).toBe('RETRYING');
    expect(row.nextAttemptAt!.getTime()).toBeGreaterThan(Date.now());
    for (let i = 1; i < deps.config.webhooks.maxAttempts; i++)
      await webhooks.executeDelivery(deps, delivery.id);
    row = await deps.db.webhookDelivery.findUniqueOrThrow({ where: { id: delivery.id } });
    expect(row.status).toBe('DEAD');
    expect(row.nextAttemptAt).toBeNull();
    const attempts = await deps.db.webhookAttempt.findMany({ where: { deliveryId: delivery.id } });
    expect(attempts).toHaveLength(deps.config.webhooks.maxAttempts);
    expect(attempts.every((a) => !a.responseBody?.includes('shouldberedacted'))).toBe(true);
    respondWith = 200;
    const retried = await webhooks.retryDelivery(deps, org.ownerCtx, hook.id, delivery.id);
    expect(retried.status).toBe('PENDING');
  });

  it('is admin-only and refuses unsafe URLs in production mode', async () => {
    const org = await createOrg(deps);
    const member = await addMember(deps, org, 'MEMBER');
    await expectCode(webhooks.listWebhooks(deps, member.ctx), 'FORBIDDEN');
    await expectCode(
      webhooks.createWebhook(deps, org.ownerCtx, {
        url: 'ftp://example.com/x',
        events: ['issue.created'],
        enabled: true,
      }),
      'VALIDATION_FAILED',
    );
    const strict = {
      ...deps,
      config: {
        ...deps.config,
        webhooks: { ...deps.config.webhooks, allowPrivateNetworks: false },
      },
    };
    for (const url of [
      'http://example.com/x',
      'https://127.0.0.1/x',
      'https://10.0.0.5/x',
      'https://localhost/x',
      'https://[::1]/x',
      'https://169.254.169.254/latest',
    ]) {
      await expectCode(
        webhooks.createWebhook(strict, org.ownerCtx, {
          url,
          events: ['issue.created'],
          enabled: true,
        }),
        'VALIDATION_FAILED',
      );
    }
  });

  it('does not deliver private chat messages', async () => {
    const org = await createOrg(deps);
    await webhooks.createWebhook(deps, org.ownerCtx, {
      url: `${baseUrl}/chat-${uniq()}`,
      events: ['message.created'],
      enabled: true,
    });
    const eventId = await recordEvent(
      deps.db,
      org.id,
      { type: 'USER', userId: org.owner.id },
      {
        type: 'message.created',
        entityType: 'message',
        entityId: org.id,
        payload: { channelType: 'DM', excerpt: 'secret' },
      },
    );
    const row = await deps.db.domainEvent.findUniqueOrThrow({ where: { id: eventId } });
    expect(
      await webhooks.createDeliveriesForEvent(deps, {
        ...row,
        payload: row.payload as Record<string, unknown>,
      }),
    ).toBe(0);
  });
});
