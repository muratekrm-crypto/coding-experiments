import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ServerMessage } from '@nexus/shared/realtime';

vi.mock('../../api/client', () => ({
  http: { post: vi.fn(async () => ({ ticket: 't', url: 'ws://test/ws' })) },
  refreshSession: vi.fn(async () => true),
}));

/** Minimal WebSocket stand-in: records what the client sends; tests play server messages. */
class FakeSocket {
  static OPEN = 1;
  static last: FakeSocket | null = null;
  readyState = 0;
  sent: Array<Record<string, unknown>> = [];
  onmessage: ((e: { data: string }) => void) | null = null;
  onclose: ((e: { code: number }) => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(readonly url: string) {
    FakeSocket.last = this;
  }
  send(data: string) {
    this.sent.push(JSON.parse(data) as Record<string, unknown>);
  }
  close() {}
  receive(msg: ServerMessage) {
    this.onmessage?.({ data: JSON.stringify(msg) });
  }
  open() {
    this.readyState = FakeSocket.OPEN;
    this.receive({ type: 'ready', connectionId: 'c', userId: 'u', heartbeatMs: 25_000 });
  }
}

const { RealtimeClient } = await import('../client');

async function connected() {
  const client = new RealtimeClient();
  const raw: ServerMessage[] = [];
  client.onMessage((m) => raw.push(m));
  client.start();
  await vi.waitFor(() => expect(FakeSocket.last).not.toBeNull());
  const socket = FakeSocket.last!;
  return { client, socket, raw };
}

const subscribes = (s: FakeSocket) => s.sent.filter((m) => m.type === 'subscribe');

describe('RealtimeClient subscriptions', () => {
  beforeEach(() => {
    FakeSocket.last = null;
    vi.stubGlobal('WebSocket', FakeSocket);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('a refused subscription is reported like a revocation and not retried', async () => {
    const { client, socket, raw } = await connected();
    client.subscribe('doc:1', () => undefined);
    socket.open();
    const [sub] = subscribes(socket);
    expect(sub).toMatchObject({ type: 'subscribe', room: 'doc:1' });
    socket.receive({
      type: 'error',
      id: sub!.id as string,
      code: 'not_found',
      message: 'Room not found',
    });
    expect(raw).toContainEqual({ type: 'unsubscribed', room: 'doc:1', reason: 'revoked' });
    // After a reconnect the refused room is not subscribed again.
    socket.sent.length = 0;
    socket.open();
    expect(subscribes(socket)).toEqual([]);
    client.stop();
  });

  it('a confirmed subscription is unaffected by later errors with the same id', async () => {
    const { client, socket, raw } = await connected();
    const events: unknown[] = [];
    client.subscribe('team:1', (e) => events.push(e));
    socket.open();
    const [sub] = subscribes(socket);
    socket.receive({ type: 'subscribed', id: sub!.id as string, room: 'team:1' });
    socket.receive({ type: 'error', id: sub!.id as string, code: 'not_found', message: 'x' });
    expect(raw.some((m) => m.type === 'unsubscribed')).toBe(false);
    socket.receive({
      type: 'event',
      room: 'team:1',
      event: { id: 'e', type: 'issue.updated', orgId: 'o', actorId: null, data: {}, ts: '' },
    });
    expect(events).toHaveLength(1);
    client.stop();
  });

  it('other errors (e.g. rate limits) do not drop the room', async () => {
    const { client, socket, raw } = await connected();
    client.subscribe('team:2', () => undefined);
    socket.open();
    const [sub] = subscribes(socket);
    socket.receive({
      type: 'error',
      id: sub!.id as string,
      code: 'rate_limited',
      message: 'slow down',
    });
    expect(raw.some((m) => m.type === 'unsubscribed')).toBe(false);
    socket.sent.length = 0;
    socket.open();
    expect(subscribes(socket)).toEqual([expect.objectContaining({ room: 'team:2' })]);
    client.stop();
  });
});
