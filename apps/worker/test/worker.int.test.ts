import { randomBytes } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import {
  createRuntime,
  loadPrincipal,
  MAINTENANCE_TASKS,
  MemoryRealtimePublisher,
  NoopRateLimiter,
  QUEUE_NAMES,
  services,
  testConfig,
  verifyWebhook,
  type CoreRuntime,
  type EmailTransport,
  type OrgContext,
  type OutgoingEmail,
} from '@nexus/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHealthServer } from '../src/health.js';
import { startWorker, type RunningWorker } from '../src/worker.js';

/*
 * End-to-end worker test: a real worker (BullMQ on Redis, PostgreSQL) runs in-process
 * against an isolated queue prefix. A change made through a service must flow through
 * the outbox relay to every consumer: in-app notification, batched email, signed
 * webhook delivery and search indexing.
 */

class CapturingTransport implements EmailTransport {
  readonly name = 'capture';
  readonly storesBodies = true;
  readonly sent: OutgoingEmail[] = [];
  async deliver(email: OutgoingEmail): Promise<{ providerMessageId?: string }> {
    this.sent.push(email);
    return {};
  }
}

interface Received {
  headers: Record<string, string | string[] | undefined>;
  body: string;
}

const emails = new CapturingTransport();
let runtime: CoreRuntime;
let worker: RunningWorker;
let receiver: Server;
let receiverUrl: string;
const received: Received[] = [];

async function waitFor<T>(
  probe: () => Promise<T | null | undefined | false>,
  what: string,
  timeoutMs = 20_000,
): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = await probe();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${what}`);
    await new Promise((r) => setTimeout(r, 50));
  }
}

function suffix(): string {
  return randomBytes(4).toString('hex');
}

async function ctxFor(userId: string, orgId: string): Promise<OrgContext> {
  const loaded = await loadPrincipal(runtime.deps.db, userId, orgId);
  if (!loaded) throw new Error('not a member');
  return { orgId, principal: loaded.principal, actor: { type: 'USER', userId } };
}

async function newUser(name: string) {
  return runtime.deps.db.user.create({
    data: {
      email: `${name.toLowerCase()}-${suffix()}@example.test`,
      name,
      emailVerifiedAt: new Date(),
    },
    select: { id: true, email: true },
  });
}

beforeAll(async () => {
  receiver = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => chunks.push(c));
    req.on('end', () => {
      received.push({ headers: req.headers, body: Buffer.concat(chunks).toString('utf8') });
      res.writeHead(204).end();
    });
  });
  await new Promise<void>((resolve) => receiver.listen(0, '127.0.0.1', resolve));
  receiverUrl = `http://127.0.0.1:${(receiver.address() as AddressInfo).port}/hook`;

  runtime = createRuntime(testConfig(), {
    service: 'test',
    realtime: new MemoryRealtimePublisher(),
    emailTransport: emails,
    rateLimiter: new NoopRateLimiter(),
    queuePrefix: `wt${suffix()}`,
  });
  worker = await startWorker(runtime, { relay: { intervalMs: 50 }, gaugeIntervalMs: 60_000 });
});

afterAll(async () => {
  await worker?.close();
  await runtime?.shutdown();
  await new Promise((resolve) => receiver?.close(resolve));
});

describe('worker', () => {
  it('relays a change to notifications, batched email, signed webhooks and search', async () => {
    const { deps } = runtime;
    const owner = await newUser('Owner');
    const member = await newUser('Member');
    const org = await services.orgs.createOrganization(
      deps,
      { type: 'USER', userId: owner.id },
      { name: `Worker ${suffix()}` },
    );
    await deps.db.membership.create({
      data: { organizationId: org.id, userId: member.id, role: 'MEMBER' },
    });
    const team = await deps.db.team.findFirstOrThrow({
      where: { organizationId: org.id, key: 'GEN' },
      select: { id: true },
    });
    await deps.db.teamMembership.create({
      data: { organizationId: org.id, teamId: team.id, userId: member.id, role: 'MEMBER' },
    });
    const ownerCtx = await ctxFor(owner.id, org.id);
    const memberCtx = await ctxFor(member.id, org.id);
    // No batching delay, so the instant email goes out right away.
    await services.notifications.updateNotificationSettings(deps, memberCtx, {
      batchWindowMinutes: 0,
    });
    const hook = await services.webhooks.createWebhook(deps, ownerCtx, {
      url: receiverUrl,
      events: ['issue.created'],
      enabled: true,
    });

    const title = `Ship the worker ${suffix()}`;
    const issue = await services.issues.createIssue(deps, ownerCtx, {
      teamId: team.id,
      title,
      priority: 1,
      labelIds: [],
      assigneeId: member.id,
    });
    const event = await deps.db.domainEvent.findFirstOrThrow({
      where: { organizationId: org.id, type: 'issue.created', entityId: issue.id },
      select: { id: true },
    });

    const notification = await waitFor(
      () =>
        deps.db.notification.findFirst({
          where: { organizationId: org.id, userId: member.id, sourceEventId: event.id },
        }),
      'the in-app notification',
    );
    expect(notification.type).toBe('ISSUE_ASSIGNED');

    const email = await waitFor(
      async () => emails.sent.find((e) => e.to === member.email),
      'the notification email',
    );
    expect(email.text).toContain(title);

    const delivery = await waitFor(
      async () => received.find((r) => r.headers['webhook-id'] === event.id),
      'the webhook delivery',
    );
    const verified = verifyWebhook(
      hook.secret,
      {
        id: String(delivery.headers['webhook-id']),
        timestamp: String(delivery.headers['webhook-timestamp']),
        signature: String(delivery.headers['webhook-signature']),
      },
      delivery.body,
    );
    expect(verified).toEqual({ ok: true });
    const payload = JSON.parse(delivery.body) as { type: string; data: { issue: { id: string } } };
    expect(payload.type).toBe('issue.created');
    expect(payload.data.issue.id).toBe(issue.id);
    await waitFor(
      () =>
        deps.db.webhookDelivery.findFirst({
          where: { endpointId: hook.id, eventId: event.id, status: 'SUCCEEDED' },
        }),
      'the delivery to be recorded as succeeded',
    );

    const indexed = await waitFor(
      () =>
        deps.db.searchDocument.findFirst({
          where: { entityType: 'ISSUE', entityId: issue.id },
          select: { title: true },
        }),
      'the search document',
    );
    expect(indexed.title).toContain(title);
  });

  it('dead-letters jobs that fail permanently', async () => {
    const { deps } = runtime;
    const id = `bogus__${suffix()}`;
    await deps.queues.enqueue(
      QUEUE_NAMES.search,
      'index',
      { orgId: '00000000-0000-0000-0000-000000000000', entityType: 'BOGUS', entityId: id },
      { jobId: id },
    );
    const failure = await waitFor(
      () => deps.db.jobFailure.findFirst({ where: { queue: QUEUE_NAMES.search, jobId: id } }),
      'the dead-letter record',
    );
    expect(failure.error).toContain('Unknown search entity type');
    expect(failure.resolvedAt).toBeNull();
  });

  it('registers each maintenance schedule once, however many workers start', async () => {
    const queue = runtime.deps.queues.get(QUEUE_NAMES.maintenance);
    const second = await startWorker(runtime, { relay: false, gaugeIntervalMs: 60_000 });
    try {
      const schedulers = await queue.getJobSchedulers();
      expect(schedulers.map((s) => s.key).sort()).toEqual(
        MAINTENANCE_TASKS.map((t) => `maintenance__${t}`).sort(),
      );
    } finally {
      await second.close();
    }
  });

  it('serves liveness, readiness and metrics', async () => {
    const server = await startHealthServer(runtime.deps, worker, 0, '127.0.0.1');
    try {
      const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
      const live = await fetch(`${base}/healthz`);
      expect(live.status).toBe(200);
      const ready = await fetch(`${base}/readyz`);
      expect(ready.status).toBe(200);
      expect(await ready.json()).toMatchObject({
        status: 'ready',
        checks: { database: true, redis: true, relay: true, workers: true },
      });
      expect((await fetch(`${base}/metrics`)).status).toBe(200);
      expect((await fetch(`${base}/nope`)).status).toBe(404);
      expect((await fetch(`${base}/healthz`, { method: 'POST' })).status).toBe(405);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });
});
