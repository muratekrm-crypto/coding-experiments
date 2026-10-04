import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { formatRoom, WS_CLOSE } from '@nexus/shared/realtime';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { PresenceStore } from '../../src/realtime/presence';
import {
  closeAllClients,
  connect,
  issueTicket,
  openSocket,
  sleep,
  startRealtimeApp,
  type RealtimeTestApp,
} from './helpers';

const HEARTBEAT_MS = 250;

let t: RealtimeTestApp;
let f: OrgFixture;
beforeAll(async () => {
  t = await startRealtimeApp({ env: { WS_HEARTBEAT_INTERVAL_MS: String(HEARTBEAT_MS) } });
  f = await createOrgFixture(t, 'RT Lifecycle');
});
afterEach(() => closeAllClients());

describe('heartbeat', () => {
  it('announces the configured heartbeat interval', async () => {
    const ticket = await issueTicket(t, f.member);
    const client = openSocket(t, `?ticket=${ticket}`);
    expect(await client.nextOfType('ready')).toMatchObject({ heartbeatMs: HEARTBEAT_MS });
  });

  it('closes clients that stop answering pings with 4408', async () => {
    const silent = await connect(t, f.member, { autoPong: false });
    const started = Date.now();
    const { code } = await silent.closed;
    expect(code).toBe(WS_CLOSE.heartbeatTimeout);
    // Two missed pongs: roughly three intervals, never on the first missed one.
    expect(Date.now() - started).toBeGreaterThanOrEqual(HEARTBEAT_MS * 2 - 50);
  });

  it('keeps responsive clients connected across many intervals', async () => {
    const alive = await connect(t, f.member);
    let pings = 0;
    alive.ws.on('ping', () => (pings += 1));
    await sleep(HEARTBEAT_MS * 8);
    expect(pings).toBeGreaterThanOrEqual(3);
    alive.send({ type: 'ping', t: 7 });
    expect(await alive.nextOfType('pong')).toEqual({ type: 'pong', t: 7 });
  });

  it('a heartbeat timeout removes the socket from presence', async () => {
    const watcher = await connect(t, f.owner);
    await watcher.expectSubscribed(formatRoom('org', f.orgId));
    const silent = await connect(t, f.viewer, { autoPong: false });
    silent.send({ type: 'presence', orgId: f.orgId, status: 'active' });
    await watcher.nextOfType('presence', (m) => m.online.includes(f.viewer.id));
    expect((await silent.closed).code).toBe(WS_CLOSE.heartbeatTimeout);
    await watcher.nextOfType('presence', (m) => !m.online.includes(f.viewer.id));
  });
});

describe('graceful shutdown', () => {
  it('closes sockets with 1001, clears presence and releases the subscriber', async () => {
    const s = await startRealtimeApp();
    const g = await createOrgFixture(s, 'RT Shutdown');
    const a = await connect(s, g.owner);
    const b = await connect(s, g.member);
    await a.expectSubscribed(formatRoom('org', g.orgId));
    b.send({ type: 'presence', orgId: g.orgId, status: 'active' });
    await a.nextOfType('presence', (m) => m.online.includes(g.member.id));

    await s.app.close();
    expect((await a.closed).code).toBe(WS_CLOSE.goingAway);
    expect((await b.closed).code).toBe(WS_CLOSE.goingAway);
    expect(s.app.realtimeGateway.connectionCount).toBe(0);
    expect((await s.ctx.metrics.wsConnections.get()).values[0]?.value).toBe(0);
    const snapshot = await new PresenceStore(s.ctx.redis).snapshot(g.orgId, Date.now());
    expect(snapshot.online).toEqual([]);
  });
});
