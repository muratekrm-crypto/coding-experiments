import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { formatRoom, TYPING_TTL_MS, WS_CLOSE } from '@nexus/shared/realtime';
import { schema } from '@nexus/db';
import type { OrgRole } from '@nexus/shared';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import {
  addChannelMember,
  closeAllClients,
  connect,
  createChannel,
  createDocument,
  createIssue,
  createProject,
  createSpace,
  createTeam,
  isEventWith,
  publish,
  settle,
  startRealtimeApp,
  type RealtimeTestApp,
  type WsClient,
} from './helpers';

let t: RealtimeTestApp;
let a: OrgFixture;
let b: OrgFixture;
const rooms: Record<string, string> = {};

beforeAll(async () => {
  t = await startRealtimeApp();
  [a, b] = await Promise.all([createOrgFixture(t, 'RT Alpha'), createOrgFixture(t, 'RT Beta')]);
  const privateTeam = await createTeam(t, a.orgId, {
    visibility: 'private',
    members: [[a.owner.id, 'lead']],
  });
  const privateChannel = await createChannel(t, a.orgId, {
    type: 'private',
    members: [a.owner.id, a.admin.id],
  });
  const dm = await createChannel(t, a.orgId, { type: 'dm', members: [a.owner.id, a.admin.id] });
  const privateSpace = await createSpace(t, a.orgId, {
    visibility: 'private',
    members: [[a.owner.id, 'admin']],
  });
  const teamlessProject = await createProject(t, a.orgId);
  const privateTeamProject = await createProject(t, a.orgId, { teamIds: [privateTeam] });
  Object.assign(rooms, {
    org: formatRoom('org', a.orgId),
    publicTeam: formatRoom('team', a.teamId),
    privateTeam: formatRoom('team', privateTeam),
    general: formatRoom('channel', a.channelId),
    privateChannel: formatRoom('channel', privateChannel),
    dm: formatRoom('channel', dm),
    space: formatRoom('space', a.spaceId),
    doc: formatRoom('doc', await createDocument(t, a.orgId, a.spaceId, a.owner.id)),
    privateDoc: formatRoom('doc', await createDocument(t, a.orgId, privateSpace, a.owner.id)),
    issue: formatRoom('issue', await createIssue(t, a.orgId, a.teamId, a.owner.id)),
    privateIssue: formatRoom('issue', await createIssue(t, a.orgId, privateTeam, a.owner.id)),
    teamlessProject: formatRoom('project', teamlessProject),
    privateTeamProject: formatRoom('project', privateTeamProject),
  });
});
afterEach(() => closeAllClients());

describe('event delivery', () => {
  it('delivers events published via ctx.realtime to subscribers of the room only', async () => {
    const owner = await connect(t, a.owner);
    const member = await connect(t, a.member);
    await owner.expectSubscribed(rooms.publicTeam!);
    await owner.expectSubscribed(rooms.org!);
    await member.expectSubscribed(rooms.org!);

    const marker = await publish(t, rooms.publicTeam!, a.orgId, 'issue.updated');
    const delivered = await owner.next(isEventWith(marker));
    expect(delivered).toEqual({
      type: 'event',
      room: rooms.publicTeam,
      event: {
        id: expect.any(String),
        type: 'issue.updated',
        orgId: a.orgId,
        actorId: null,
        data: { marker },
        ts: expect.any(String),
      },
    });

    const orgMarker = await publish(t, rooms.org!, a.orgId);
    await owner.next(isEventWith(orgMarker));
    await member.next(isEventWith(orgMarker));
    await settle();
    // The member never subscribed to the team room.
    expect(member.since(0, isEventWith(marker))).toEqual([]);
  });

  it('unsubscribe stops delivery and is acknowledged', async () => {
    const owner = await connect(t, a.owner);
    await owner.expectSubscribed(rooms.general!);
    owner.send({ type: 'unsubscribe', id: 'u1', room: rooms.general });
    expect(await owner.nextOfType('unsubscribed')).toEqual({
      type: 'unsubscribed',
      room: rooms.general,
      reason: 'client',
    });
    const marker = await publish(t, rooms.general!, a.orgId);
    await settle();
    expect(owner.since(0, isEventWith(marker))).toEqual([]);
  });

  it('subscribing twice is idempotent and events are delivered once', async () => {
    const owner = await connect(t, a.owner);
    await owner.expectSubscribed(rooms.publicTeam!);
    await owner.expectSubscribed(rooms.publicTeam!);
    const marker = await publish(t, rooms.publicTeam!, a.orgId);
    await owner.next(isEventWith(marker));
    await settle();
    expect(owner.since(0, isEventWith(marker))).toHaveLength(1);
  });

  it('normalizes upper-case room ids', async () => {
    const owner = await connect(t, a.owner);
    const answer = await owner.subscribe(`team:${a.teamId.toUpperCase()}`);
    expect(answer).toMatchObject({ type: 'subscribed', room: rooms.publicTeam });
    const marker = await publish(t, rooms.publicTeam!, a.orgId);
    await owner.next(isEventWith(marker));
  });

  it('keeps delivering to remaining subscribers when one of several local sockets leaves', async () => {
    const one = await connect(t, a.owner);
    const two = await connect(t, a.admin);
    await one.expectSubscribed(rooms.general!);
    await two.expectSubscribed(rooms.general!);
    one.close();
    await one.closed;
    const marker = await publish(t, rooms.general!, a.orgId);
    await two.next(isEventWith(marker));
  });
});

describe('room authorization matrix', () => {
  const Y = true;
  const N = false;
  // Expected access per role, mirroring the shared policy (owner, admin, member, guest, viewer, outsider).
  const matrix: Array<[string, [boolean, boolean, boolean, boolean, boolean, boolean]]> = [
    ['org', [Y, Y, Y, Y, Y, N]],
    ['publicTeam', [Y, Y, Y, N, Y, N]],
    ['privateTeam', [Y, Y, N, N, N, N]],
    ['general', [Y, Y, Y, N, Y, N]],
    ['privateChannel', [Y, Y, N, N, N, N]],
    ['dm', [Y, Y, N, N, N, N]],
    ['space', [Y, Y, Y, N, Y, N]],
    ['doc', [Y, Y, Y, N, Y, N]],
    ['privateDoc', [Y, Y, N, N, N, N]],
    ['issue', [Y, Y, Y, N, Y, N]],
    ['privateIssue', [Y, Y, N, N, N, N]],
    ['teamlessProject', [Y, Y, Y, N, Y, N]],
    ['privateTeamProject', [Y, Y, N, N, N, N]],
  ];
  const roles: Array<OrgRole | 'none'> = ['owner', 'admin', 'member', 'guest', 'viewer', 'none'];

  it.each(roles.map((r, i) => [r, i] as const))(
    '%s gets exactly the rooms the policy allows, denials look like unknown rooms',
    async (role, index) => {
      const client = await connect(t, a.byRole[role]);
      for (const [name, expected] of matrix) {
        const answer = await client.subscribe(rooms[name]!);
        if (expected[index])
          expect(answer, `${role} → ${name}`).toMatchObject({ type: 'subscribed' });
        else
          expect(answer, `${role} → ${name}`).toEqual({
            type: 'error',
            id: expect.any(String),
            code: 'not_found',
            message: 'Room not found',
          });
      }
      // Denied rooms never leak events.
      const markers = await Promise.all(
        matrix.filter(([, e]) => !e[index]).map(([name]) => publish(t, rooms[name]!, a.orgId)),
      );
      await settle();
      for (const marker of markers) expect(client.since(0, isEventWith(marker))).toEqual([]);
    },
  );
});

describe('cross-tenant isolation', () => {
  it('denies every room of another organization, and those events never arrive', async () => {
    const client = await connect(t, a.owner);
    const bChannel = formatRoom('channel', b.channelId);
    const bDoc = formatRoom('doc', await createDocument(t, b.orgId, b.spaceId, b.owner.id));
    const bIssue = formatRoom('issue', await createIssue(t, b.orgId, b.teamId, b.owner.id));
    const foreign = [
      formatRoom('org', b.orgId),
      formatRoom('team', b.teamId),
      bChannel,
      formatRoom('space', b.spaceId),
      bDoc,
      bIssue,
      formatRoom('project', await createProject(t, b.orgId)),
      formatRoom('user', b.owner.id),
      formatRoom('user', a.member.id),
      formatRoom('team', '00000000-0000-4000-8000-000000000000'),
    ];
    for (const room of foreign) await client.expectDenied(room);
    const markers = await Promise.all(foreign.map((room) => publish(t, room, b.orgId)));
    await settle();
    for (const marker of markers) expect(client.since(0, isEventWith(marker))).toEqual([]);
  });

  it('a DM is visible only to its participants', async () => {
    const dm = formatRoom(
      'channel',
      await createChannel(t, a.orgId, { type: 'dm', members: [a.member.id, a.viewer.id] }),
    );
    const owner = await connect(t, a.owner);
    const participant = await connect(t, a.member);
    await owner.expectDenied(dm);
    await participant.expectSubscribed(dm);
    const marker = await publish(t, dm, a.orgId);
    await participant.next(isEventWith(marker));
    await settle();
    expect(owner.since(0, isEventWith(marker))).toEqual([]);
  });

  it('rejects malformed room ids as bad requests', async () => {
    const client = await connect(t, a.owner);
    for (const room of [
      'team:not-a-uuid',
      `galaxy:${a.teamId}`,
      'org:',
      `:${a.orgId}`,
      `team:${a.teamId}:extra`,
      `TEAM:${a.teamId}`,
      'x'.repeat(65),
      `team:${a.teamId}' OR 1=1 --`,
    ]) {
      await client.expectDenied(room, 'bad_request');
    }
    client.send({ type: 'subscribe', id: 'n', room: 42 });
    expect(await client.nextOfType('error', (m) => m.id === 'n')).toMatchObject({
      code: 'bad_request',
    });
  });
});

describe('typing indicators', () => {
  let channel: string;
  beforeAll(async () => {
    channel = formatRoom(
      'channel',
      await createChannel(t, a.orgId, {
        type: 'public',
        members: [a.owner.id, a.member.id, a.viewer.id],
      }),
    );
  });

  async function trio(): Promise<{ owner: WsClient; member: WsClient; viewer: WsClient }> {
    const [owner, member, viewer] = await Promise.all([
      connect(t, a.owner),
      connect(t, a.member),
      connect(t, a.viewer),
    ]);
    for (const c of [owner!, member!, viewer!]) await c.expectSubscribed(channel);
    return { owner: owner!, member: member!, viewer: viewer! };
  }

  it('broadcasts typing to the other subscribers of the room, not back to the typist', async () => {
    const { owner, member, viewer } = await trio();
    const before = Date.now();
    owner.send({ type: 'typing', room: channel });
    const seen = await member.nextOfType('typing');
    expect(seen).toEqual({
      type: 'typing',
      room: channel,
      userId: a.owner.id,
      expiresAt: expect.any(Number),
    });
    expect(seen.expiresAt).toBeGreaterThanOrEqual(before + TYPING_TTL_MS - 1000);
    await viewer.nextOfType('typing', (m) => m.userId === a.owner.id);
    await settle();
    expect(owner.since(0, (m) => m.type === 'typing')).toEqual([]);
  });

  it('coalesces rapid typing signals', async () => {
    const { owner, member } = await trio();
    for (let i = 0; i < 5; i++) owner.send({ type: 'typing', room: channel });
    await member.nextOfType('typing');
    await settle(300);
    expect(member.since(0, (m) => m.type === 'typing')).toHaveLength(1);
  });

  it('rejects typing from users who cannot post (viewer) and delivers nothing', async () => {
    const { owner, viewer } = await trio();
    viewer.send({ type: 'typing', room: channel });
    expect(await viewer.nextOfType('error')).toMatchObject({ code: 'forbidden' });
    await settle();
    expect(owner.since(0, (m) => m.type === 'typing')).toEqual([]);
  });

  it('requires an active subscription and a typing-capable room kind', async () => {
    const member = await connect(t, a.member);
    member.send({ type: 'typing', room: channel });
    expect(await member.nextOfType('error')).toMatchObject({ code: 'not_found' });
    await member.expectSubscribed(rooms.publicTeam!);
    member.send({ type: 'typing', room: rooms.publicTeam });
    expect(await member.nextOfType('error')).toMatchObject({ code: 'bad_request' });
  });

  it('never reaches sockets whose subscription was denied (guest, outsider, other tenant)', async () => {
    const { owner } = await trio();
    const guest = await connect(t, a.guest);
    const outsider = await connect(t, a.outsider);
    const foreign = await connect(t, b.owner);
    for (const c of [guest, outsider, foreign]) await c.expectDenied(channel);
    owner.send({ type: 'typing', room: channel });
    await settle(300);
    for (const c of [guest, outsider, foreign])
      expect(c.since(0, (m) => m.type === 'typing')).toEqual([]);
  });

  it('works in issue and document rooms for users who may comment', async () => {
    const owner = await connect(t, a.owner);
    const member = await connect(t, a.member);
    for (const room of [rooms.issue!, rooms.doc!]) {
      await owner.expectSubscribed(room);
      await member.expectSubscribed(room);
      member.send({ type: 'typing', room });
      expect(await owner.nextOfType('typing', (m) => m.room === room)).toMatchObject({
        userId: a.member.id,
      });
    }
  });
});

describe('presence', () => {
  it('tracks members online / idle / offline and broadcasts to the org room', async () => {
    const p = await createOrgFixture(t, 'RT Presence');
    const orgRoom = formatRoom('org', p.orgId);
    const watcher = await connect(t, p.owner);
    await watcher.expectSubscribed(orgRoom);
    expect(await watcher.nextOfType('presence')).toEqual({
      type: 'presence',
      orgId: p.orgId,
      online: [],
      idle: [],
    });

    const member = await connect(t, p.member);
    member.send({ type: 'presence', orgId: p.orgId, status: 'active' });
    await watcher.nextOfType('presence', (m) => m.online.includes(p.member.id));

    member.send({ type: 'presence', orgId: p.orgId, status: 'idle' });
    const idle = await watcher.nextOfType('presence', (m) => m.idle.includes(p.member.id));
    expect(idle.online).not.toContain(p.member.id);

    // A second, active tab makes the user online again.
    const tab = await connect(t, p.member);
    tab.send({ type: 'presence', orgId: p.orgId, status: 'active' });
    await watcher.nextOfType('presence', (m) => m.online.includes(p.member.id));

    member.close();
    tab.close();
    const gone = await watcher.nextOfType(
      'presence',
      (m) => !m.online.includes(p.member.id) && !m.idle.includes(p.member.id),
    );
    expect(gone.orgId).toBe(p.orgId);
  });

  it('rejects presence for organizations the user does not belong to', async () => {
    const p = await createOrgFixture(t, 'RT Presence 2');
    const watcher = await connect(t, p.owner);
    await watcher.expectSubscribed(formatRoom('org', p.orgId));
    await watcher.nextOfType('presence');
    const outsider = await connect(t, p.outsider);
    outsider.send({ type: 'presence', orgId: p.orgId, status: 'active' });
    expect(await outsider.nextOfType('error')).toMatchObject({ code: 'not_found' });
    await settle(700);
    const leaked = watcher.since(
      0,
      (m) => m.type === 'presence' && m.online.includes(p.outsider.id),
    );
    expect(leaked).toEqual([]);
  });
});

describe('abuse protection', () => {
  it('answers malformed messages with errors and closes with 4400 after repeated abuse', async () => {
    const client = await connect(t, a.member);
    client.send('{not json');
    expect(await client.nextOfType('error')).toMatchObject({ code: 'bad_request' });
    client.send({ type: 'launch-missiles' });
    expect(await client.nextOfType('error')).toMatchObject({ code: 'bad_request' });
    client.send({ type: 'subscribe', id: 'x1', room: rooms.org, extra: true });
    expect(await client.nextOfType('error', (m) => m.id === 'x1')).toMatchObject({
      code: 'bad_request',
    });
    client.ws.send(Buffer.from([1, 2, 3]), { binary: true });
    expect(await client.nextOfType('error')).toMatchObject({ code: 'bad_request' });
    for (let i = 0; i < 10; i++) client.send('garbage');
    expect((await client.closed).code).toBe(WS_CLOSE.badMessage);
  });

  it('closes flooding clients with 4429', async () => {
    const client = await connect(t, a.member);
    for (let i = 0; i < 400; i++) client.send({ type: 'ping', t: i });
    expect((await client.closed).code).toBe(WS_CLOSE.rateLimited);
    expect(client.since(0, (m) => m.type === 'pong').length).toBeLessThanOrEqual(300);
  });

  it('caps subscriptions per connection', async () => {
    const values = Array.from({ length: 201 }, (_, i) => ({
      organizationId: a.orgId,
      type: 'public' as const,
      name: `cap-${i}-${Date.now().toString(36)}`,
    }));
    const channels = await t.ctx.db
      .insert(schema.channels)
      .values(values)
      .returning({ id: schema.channels.id });
    const client = await connect(t, a.member);
    const answers = [];
    for (const { id } of channels.slice(0, 200))
      answers.push(await client.subscribe(formatRoom('channel', id)));
    expect(answers.every((m) => m.type === 'subscribed')).toBe(true);
    expect(await client.subscribe(formatRoom('channel', channels[200]!.id))).toMatchObject({
      type: 'error',
      code: 'unprocessable',
    });
    // Re-subscribing an existing room is still fine at the cap.
    expect(await client.subscribe(formatRoom('channel', channels[0]!.id))).toMatchObject({
      type: 'subscribed',
    });
  });
});

describe('membership-dependent typing rights', () => {
  it('a public-channel reader who is not a channel member cannot type until they join', async () => {
    const channelId = await createChannel(t, a.orgId, { type: 'public', members: [a.owner.id] });
    const room = formatRoom('channel', channelId);
    const member = await connect(t, a.member);
    await member.expectSubscribed(room);
    member.send({ type: 'typing', room });
    expect(await member.nextOfType('error')).toMatchObject({ code: 'forbidden' });
    await addChannelMember(t, a.orgId, channelId, a.member.id);
    await t.ctx.realtime.control({ type: 'revalidate', userId: a.member.id, orgId: a.orgId });
    const owner = await connect(t, a.owner);
    await owner.expectSubscribed(room);
    await expect
      .poll(async () => {
        member.send({ type: 'typing', room });
        await settle(100);
        return owner.since(0, (m) => m.type === 'typing').length;
      })
      .toBeGreaterThan(0);
  });
});
