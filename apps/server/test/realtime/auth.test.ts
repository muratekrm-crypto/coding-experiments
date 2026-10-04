import { eq } from 'drizzle-orm';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { WS_CLOSE } from '@nexus/shared/realtime';
import { schema } from '@nexus/db';
import { apiClient, registerUser } from '../helpers/app';
import {
  closeAllClients,
  connect,
  issueTicket,
  openSocket,
  startRealtimeApp,
  type RealtimeTestApp,
} from './helpers';

let t: RealtimeTestApp;
beforeAll(async () => {
  t = await startRealtimeApp();
});
afterEach(() => closeAllClients());

describe('websocket authentication', () => {
  it('accepts a valid ticket and sends ready first', async () => {
    const user = await registerUser(t.app);
    const ticket = await issueTicket(t, user);
    const client = openSocket(t, `?ticket=${ticket}`);
    const first = await client.next(() => true);
    expect(first).toEqual({
      type: 'ready',
      connectionId: expect.any(String),
      userId: user.id,
      heartbeatMs: t.ctx.env.WS_HEARTBEAT_INTERVAL_MS,
    });
    client.send({ type: 'ping', t: 42 });
    expect(await client.nextOfType('pong')).toEqual({ type: 'pong', t: 42 });
  });

  it('rejects a missing ticket with 4401', async () => {
    const client = openSocket(t, '');
    expect((await client.closed).code).toBe(WS_CLOSE.unauthenticated);
    expect(client.messages).toEqual([]);
  });

  it('rejects malformed and unknown tickets with 4401', async () => {
    for (const query of [
      '?ticket=',
      '?ticket=short',
      '?ticket=' + 'a'.repeat(200),
      '?ticket=%27%3B--injection-attempt-0000',
      '?ticket=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
    ]) {
      const client = openSocket(t, query);
      expect((await client.closed).code, query).toBe(WS_CLOSE.unauthenticated);
      expect(client.messages, query).toEqual([]);
    }
  });

  it('tickets are single use: a replayed ticket is rejected', async () => {
    const user = await registerUser(t.app);
    const ticket = await issueTicket(t, user);
    const first = openSocket(t, `?ticket=${ticket}`);
    await first.nextOfType('ready');
    const replay = openSocket(t, `?ticket=${ticket}`);
    expect((await replay.closed).code).toBe(WS_CLOSE.unauthenticated);
    // The legitimate connection is unaffected.
    first.send({ type: 'ping' });
    await first.nextOfType('pong');
  });

  it('concurrent use of one ticket yields exactly one connection', async () => {
    const user = await registerUser(t.app);
    const ticket = await issueTicket(t, user);
    const clients = Array.from({ length: 5 }, () => openSocket(t, `?ticket=${ticket}`));
    const outcomes = await Promise.all(
      clients.map((c) =>
        Promise.race([
          c.nextOfType('ready').then(() => 'ready' as const),
          c.closed.then((x) => x.code),
        ]),
      ),
    );
    expect(outcomes.filter((o) => o === 'ready')).toHaveLength(1);
    expect(outcomes.filter((o) => o === WS_CLOSE.unauthenticated)).toHaveLength(4);
  });

  it('rejects a ticket whose session was revoked before connecting', async () => {
    const user = await registerUser(t.app);
    const ticket = await issueTicket(t, user);
    expect((await apiClient(t.app).as(user).post('/api/v1/auth/logout')).statusCode).toBe(200);
    const client = openSocket(t, `?ticket=${ticket}`);
    expect((await client.closed).code).toBe(WS_CLOSE.unauthenticated);
  });

  it('a session revocation that races with the handshake still wins (4409)', async () => {
    const user = await registerUser(t.app);
    const ticket = await issueTicket(t, user);
    const [session] = await t.ctx.db
      .select({ id: schema.sessions.id })
      .from(schema.sessions)
      .where(eq(schema.sessions.userId, user.id));
    // The control message arrives before the database row reflects the revocation (e.g. the
    // revoking transaction has not committed yet when this socket's session check runs).
    await t.ctx.realtime.control({ type: 'session_revoked', sessionId: session!.id });
    await new Promise((resolve) => setTimeout(resolve, 100));
    const client = openSocket(t, `?ticket=${ticket}`);
    expect((await client.closed).code).toBe(WS_CLOSE.sessionRevoked);
    expect(client.messages).toEqual([]);
  });

  it('rejects a ticket of a deleted user', async () => {
    const user = await registerUser(t.app);
    const ticket = await issueTicket(t, user);
    await t.ctx.db
      .update(schema.users)
      .set({ deletedAt: new Date() })
      .where(eq(schema.users.id, user.id));
    const client = openSocket(t, `?ticket=${ticket}`);
    expect((await client.closed).code).toBe(WS_CLOSE.unauthenticated);
  });

  it('rejects a ticket of an expired session', async () => {
    const user = await registerUser(t.app);
    const ticket = await issueTicket(t, user);
    await t.ctx.db
      .update(schema.sessions)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(schema.sessions.userId, user.id));
    const client = openSocket(t, `?ticket=${ticket}`);
    expect((await client.closed).code).toBe(WS_CLOSE.unauthenticated);
  });

  it('rejects ticket payloads that are not bound to a session', async () => {
    const user = await registerUser(t.app);
    const forged = 'Zm9yZ2VkLXRpY2tldC1mb3ItYS1rZXktdGVzdA';
    await t.ctx.redis.set(
      `wsticket:${forged}`,
      JSON.stringify({ userId: user.id, sessionId: null }),
      'EX',
      30,
    );
    const client = openSocket(t, `?ticket=${forged}`);
    expect((await client.closed).code).toBe(WS_CLOSE.unauthenticated);
  });

  it('rejects cross-site browser origins with 4403 without consuming the ticket', async () => {
    const user = await registerUser(t.app);
    const ticket = await issueTicket(t, user);
    const evil = openSocket(t, `?ticket=${ticket}`, { origin: 'https://evil.example' });
    expect((await evil.closed).code).toBe(WS_CLOSE.forbidden);
    const ok = openSocket(t, `?ticket=${ticket}`, { origin: 'http://localhost:3000' });
    await ok.nextOfType('ready');
  });

  it('messages sent before ready are processed after authentication', async () => {
    const user = await registerUser(t.app);
    const ticket = await issueTicket(t, user);
    const client = openSocket(t, `?ticket=${ticket}`);
    await new Promise<void>((resolve) => client.ws.once('open', () => resolve()));
    client.send({ type: 'subscribe', id: 'early', room: `user:${user.id}` });
    await client.nextOfType('ready');
    expect(await client.nextOfType('subscribed')).toEqual({
      type: 'subscribed',
      id: 'early',
      room: `user:${user.id}`,
    });
  });

  it('tracks open connections in the metrics gauge', async () => {
    const user = await registerUser(t.app);
    const before = (await t.ctx.metrics.wsConnections.get()).values[0]?.value ?? 0;
    const client = await connect(t, user);
    expect((await t.ctx.metrics.wsConnections.get()).values[0]?.value).toBe(before + 1);
    client.close();
    await client.closed;
    await expect
      .poll(async () => (await t.ctx.metrics.wsConnections.get()).values[0]?.value)
      .toBe(before);
  });
});

describe('connection limits', () => {
  it('limits connection attempts per user (wsConnectUser) with 4429', async () => {
    const limited = await startRealtimeApp({ rateLimit: true });
    const user = await registerUser(limited.app);
    const outcomes: Array<number | 'ready'> = [];
    for (let i = 0; i < 31; i++) {
      const ticket = await issueTicket(limited, user);
      const client = openSocket(limited, `?ticket=${ticket}`);
      outcomes.push(
        await Promise.race([
          client.nextOfType('ready').then(() => 'ready' as const),
          client.closed.then((c) => c.code),
        ]),
      );
      client.close();
    }
    expect(outcomes.slice(0, 30).every((o) => o === 'ready')).toBe(true);
    expect(outcomes[30]).toBe(WS_CLOSE.rateLimited);
    // Other users are unaffected.
    const other = await registerUser(limited.app);
    await connect(limited, other);
  });
});
