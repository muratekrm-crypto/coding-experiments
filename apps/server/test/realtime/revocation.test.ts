import { and, eq } from 'drizzle-orm';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { formatRoom, WS_CLOSE } from '@nexus/shared/realtime';
import { schema } from '@nexus/db';
import { apiClient, type TestUser } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import {
  closeAllClients,
  connect,
  createChannel,
  createDocument,
  createTeam,
  isEventWith,
  publish,
  settle,
  startRealtimeApp,
  type RealtimeTestApp,
  type WsClient,
} from './helpers';

let t: RealtimeTestApp;
beforeAll(async () => {
  t = await startRealtimeApp();
});
afterEach(() => closeAllClients());

const api = () => apiClient(t.app);

async function revokedRooms(client: WsClient, count: number): Promise<string[]> {
  const rooms: string[] = [];
  for (let i = 0; i < count; i++)
    rooms.push((await client.nextOfType('unsubscribed', (m) => m.reason === 'revoked')).room);
  return rooms.sort();
}

async function login(user: TestUser): Promise<TestUser> {
  const res = await api().post('/api/v1/auth/login', {
    email: user.email,
    password: user.password,
    tokenTransport: 'body',
  });
  expect(res.statusCode).toBe(200);
  return { ...user, accessToken: res.json().accessToken, refreshToken: res.json().refreshToken };
}

describe('membership revocation', () => {
  let f: OrgFixture;
  beforeAll(async () => {
    f = await createOrgFixture(t, 'RT Revoke');
  });

  it('removing a member over REST drops every subscription in that org (and only those)', async () => {
    const channelId = await createChannel(t, f.orgId, {
      type: 'private',
      members: [f.owner.id, f.member.id],
    });
    const docId = await createDocument(t, f.orgId, f.spaceId, f.owner.id);
    const orgRooms = [
      formatRoom('org', f.orgId),
      formatRoom('team', f.teamId),
      formatRoom('channel', f.channelId),
      formatRoom('channel', channelId),
      formatRoom('doc', docId),
      formatRoom('space', f.spaceId),
    ];
    const personal = formatRoom('user', f.member.id);
    const member = await connect(t, f.member);
    const owner = await connect(t, f.owner);
    for (const room of [...orgRooms, personal]) await member.expectSubscribed(room);
    await owner.expectSubscribed(formatRoom('channel', channelId));

    const res = await api().as(f.owner).delete(`/api/v1/orgs/${f.orgId}/members/${f.member.id}`);
    expect(res.statusCode).toBe(204);
    expect(await revokedRooms(member, orgRooms.length)).toEqual([...orgRooms].sort());

    const markers = await Promise.all(orgRooms.map((room) => publish(t, room, f.orgId)));
    const personalMarker = await publish(t, personal, f.orgId);
    await member.next(isEventWith(personalMarker));
    await owner.next(isEventWith(markers[3]!));
    await settle();
    for (const marker of markers) expect(member.since(0, isEventWith(marker))).toEqual([]);
    // Resubscribing is denied now.
    await member.expectDenied(formatRoom('org', f.orgId));
  });

  it('a role change re-authorizes: lost rooms are dropped, capabilities are refreshed', async () => {
    const g = await createOrgFixture(t, 'RT Role');
    const channelId = await createChannel(t, g.orgId, {
      type: 'public',
      members: [g.owner.id, g.member.id, g.viewer.id],
    });
    const channel = formatRoom('channel', channelId);
    const team = formatRoom('team', g.teamId);
    const member = await connect(t, g.member);
    const viewer = await connect(t, g.viewer);
    const owner = await connect(t, g.owner);
    for (const c of [member, viewer, owner]) await c.expectSubscribed(channel);
    await member.expectSubscribed(team);
    await member.expectSubscribed(formatRoom('org', g.orgId));

    // member → guest: the public team (not a team member) becomes invisible; the channel stays.
    const demote = await api()
      .as(g.owner)
      .patch(`/api/v1/orgs/${g.orgId}/members/${g.member.id}`, { role: 'guest' });
    expect(demote.statusCode).toBe(200);
    expect(await member.nextOfType('unsubscribed', (m) => m.reason === 'revoked')).toEqual({
      type: 'unsubscribed',
      room: team,
      reason: 'revoked',
    });
    const marker = await publish(t, channel, g.orgId);
    await member.next(isEventWith(marker));

    // viewer → member: may type in the channel now (capability refreshed without resubscribing).
    viewer.send({ type: 'typing', room: channel });
    expect(await viewer.nextOfType('error')).toMatchObject({ code: 'forbidden' });
    const promote = await api()
      .as(g.owner)
      .patch(`/api/v1/orgs/${g.orgId}/members/${g.viewer.id}`, { role: 'member' });
    expect(promote.statusCode).toBe(200);
    await expect
      .poll(async () => {
        viewer.send({ type: 'typing', room: channel });
        await settle(100);
        return owner.since(0, (m) => m.type === 'typing' && m.userId === g.viewer.id).length;
      })
      .toBeGreaterThan(0);
  });

  it('subscriptions racing with a removal never survive it', async () => {
    const g = await createOrgFixture(t, 'RT Race');
    const teams = await Promise.all(
      Array.from({ length: 8 }, () => createTeam(t, g.orgId, { visibility: 'public' })),
    );
    const rooms = [formatRoom('org', g.orgId), ...teams.map((id) => formatRoom('team', id))];
    const member = await connect(t, g.member);
    rooms.forEach((room, i) => member.send({ type: 'subscribe', id: `r${i}`, room }));
    const removal = api().as(g.owner).delete(`/api/v1/orgs/${g.orgId}/members/${g.member.id}`);
    expect((await removal).statusCode).toBe(204);
    // Every subscribe gets an answer; whatever was granted is revoked afterwards.
    for (let i = 0; i < rooms.length; i++)
      await member.next((m) => (m.type === 'subscribed' || m.type === 'error') && m.id === `r${i}`);
    await settle(300);
    const markers = await Promise.all(rooms.map((room) => publish(t, room, g.orgId)));
    await settle();
    for (const marker of markers) expect(member.since(0, isEventWith(marker))).toEqual([]);
  });

  it('deleting the organization drops all of its subscriptions', async () => {
    const g = await createOrgFixture(t, 'RT Delete');
    const member = await connect(t, g.member);
    const rooms = [formatRoom('org', g.orgId), formatRoom('channel', g.channelId)];
    for (const room of rooms) await member.expectSubscribed(room);
    await member.expectSubscribed(formatRoom('user', g.member.id));
    const res = await api().as(g.owner).delete(`/api/v1/orgs/${g.orgId}`, { confirmSlug: g.slug });
    expect(res.statusCode).toBe(204);
    expect(await revokedRooms(member, 2)).toEqual([...rooms].sort());
    await member.expectDenied(formatRoom('org', g.orgId));
    // The connection itself stays usable.
    await member.expectSubscribed(formatRoom('user', g.member.id));
  });
});

describe('session revocation', () => {
  it('logout closes that session’s sockets with 4409 and leaves other sessions alone', async () => {
    const f = await createOrgFixture(t, 'RT Logout');
    const laptop = f.member;
    const phone = await login(f.member);
    const a = await connect(t, laptop);
    const b = await connect(t, phone);
    expect((await api().as(laptop).post('/api/v1/auth/logout')).statusCode).toBe(200);
    expect((await a.closed).code).toBe(WS_CLOSE.sessionRevoked);
    b.send({ type: 'ping', t: 1 });
    await b.nextOfType('pong');
  });

  it('logout-all closes every socket of the user', async () => {
    const f = await createOrgFixture(t, 'RT Logout All');
    const second = await login(f.member);
    const a = await connect(t, f.member);
    const b = await connect(t, second);
    expect((await api().as(f.member).post('/api/v1/auth/logout-all')).statusCode).toBe(200);
    expect((await a.closed).code).toBe(WS_CLOSE.sessionRevoked);
    expect((await b.closed).code).toBe(WS_CLOSE.sessionRevoked);
  });

  it('user_revoked control closes every socket of that user only', async () => {
    const f = await createOrgFixture(t, 'RT User Revoked');
    const victim = await connect(t, f.member);
    const bystander = await connect(t, f.admin);
    await t.ctx.realtime.control({ type: 'user_revoked', userId: f.member.id });
    expect((await victim.closed).code).toBe(WS_CLOSE.sessionRevoked);
    bystander.send({ type: 'ping' });
    await bystander.nextOfType('pong');
  });
});

describe('periodic revalidation', () => {
  it('catches access changes and ended sessions that produced no control message', async () => {
    const f = await createOrgFixture(t, 'RT Periodic');
    const privateTeam = await createTeam(t, f.orgId, {
      visibility: 'private',
      members: [[f.member.id, 'member']],
    });
    const room = formatRoom('team', privateTeam);
    const member = await connect(t, f.member);
    await member.expectSubscribed(room);
    await member.expectSubscribed(formatRoom('org', f.orgId));
    const expired = await connect(t, await login(f.viewer));
    const revoked = await connect(t, await login(f.guest));

    await t.ctx.db
      .delete(schema.teamMembers)
      .where(
        and(eq(schema.teamMembers.teamId, privateTeam), eq(schema.teamMembers.userId, f.member.id)),
      );
    await t.ctx.db
      .update(schema.sessions)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(schema.sessions.userId, f.viewer.id));
    await t.ctx.db
      .update(schema.sessions)
      .set({ revokedAt: new Date() })
      .where(eq(schema.sessions.userId, f.guest.id));

    await t.app.realtimeGateway.revalidateAll();
    expect(await member.nextOfType('unsubscribed')).toEqual({
      type: 'unsubscribed',
      room,
      reason: 'revoked',
    });
    expect((await expired.closed).code).toBe(WS_CLOSE.unauthenticated);
    expect((await revoked.closed).code).toBe(WS_CLOSE.sessionRevoked);
    // Still-valid subscriptions are kept.
    const marker = await publish(t, formatRoom('org', f.orgId), f.orgId);
    await member.next(isEventWith(marker));
  });
});

describe('reconnect', () => {
  it('a new ticket after a disconnect resubscribes and receives events again', async () => {
    const f = await createOrgFixture(t, 'RT Reconnect');
    const room = formatRoom('channel', f.channelId);
    const first = await connect(t, f.member);
    await first.expectSubscribed(room);
    first.close();
    await first.closed;
    const missed = await publish(t, room, f.orgId);

    const second = await connect(t, f.member);
    await second.expectSubscribed(room);
    const marker = await publish(t, room, f.orgId);
    const event = await second.next(isEventWith(marker));
    expect(event).toMatchObject({ type: 'event', room });
    expect(second.since(0, isEventWith(missed))).toEqual([]);
  });
});

describe('multiple API instances', () => {
  it('fans out events, typing and revocations across instances through Redis', async () => {
    const other = await startRealtimeApp();
    const f = await createOrgFixture(t, 'RT Multi');
    const channelId = await createChannel(t, f.orgId, {
      type: 'public',
      members: [f.owner.id, f.member.id],
    });
    const channel = formatRoom('channel', channelId);
    const onA = await connect(t, f.owner);
    const onB = await connect(other, f.member);
    await onA.expectSubscribed(channel);
    await onB.expectSubscribed(channel);

    // Event published by instance A reaches the socket on instance B.
    const marker = await publish(t, channel, f.orgId);
    await onB.next(isEventWith(marker));

    // Typing on A reaches B.
    onA.send({ type: 'typing', room: channel });
    await onB.nextOfType('typing', (m) => m.userId === f.owner.id);

    // Revocation decided on A (REST) applies on B.
    const res = await api().as(f.owner).delete(`/api/v1/orgs/${f.orgId}/members/${f.member.id}`);
    expect(res.statusCode).toBe(204);
    expect(await onB.nextOfType('unsubscribed')).toMatchObject({
      room: channel,
      reason: 'revoked',
    });

    // Logout on A closes the socket on B.
    const second = await connect(other, f.admin);
    expect((await api().as(f.admin).post('/api/v1/auth/logout')).statusCode).toBe(200);
    expect((await second.closed).code).toBe(WS_CLOSE.sessionRevoked);
  });
});
