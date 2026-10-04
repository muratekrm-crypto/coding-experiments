import { randomBytes } from 'node:crypto';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { formatRoom, ROOM_KINDS, type RoomKind } from '@nexus/shared/realtime';
import { apiClient, type TestUser } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import {
  closeAllClients,
  connect,
  settle,
  startRealtimeApp,
  type RealtimeTestApp,
  type WsClient,
} from '../realtime/helpers';
import { rich, seedEveryResource, type Ids } from './seed';

/**
 * WebSocket scanner (the realtime counterpart of cross-tenant.test.ts / concealed.test.ts).
 *
 *  1. Every room KIND of the protocol is probed with ids of another organization (and of the
 *     caller's own organization that the policy hides: private team, private channel, DM of
 *     others, private space, issue / project / document inside them). Every subscription must
 *     be refused exactly like an unknown room; typing, presence and doc frames for those rooms
 *     must be refused too. A kind without a probe fails the test (new kinds must be added).
 *  2. Events produced by real REST mutations on concealed content never reach low-privilege
 *     sockets that subscribed to everything they legitimately may (org, public team, general
 *     channel, public space, their own user room) — the "narrowest room" rule end to end.
 */

let t: RealtimeTestApp;
let a: OrgFixture;
let b: OrgFixture;
let victim: Ids = {};
const hidden: Record<string, string> = {};
let MARK = '';

const api = () => apiClient(t.app);
const base = (orgId: string) => `/api/v1/orgs/${orgId}`;

async function post(user: TestUser, orgId: string, path: string, body: unknown): Promise<string> {
  const res = await api()
    .as(user)
    .post(`${base(orgId)}${path}`, body);
  if (res.statusCode >= 300) throw new Error(`${path}: ${res.statusCode} ${res.body}`);
  return res.json().data.id as string;
}

beforeAll(async () => {
  t = await startRealtimeApp();
  [a, b] = await Promise.all([createOrgFixture(t, 'RT Scan A'), createOrgFixture(t, 'RT Scan B')]);
  ({ ids: victim } = await seedEveryResource(t, b));
  MARK = `XRTHIDE${randomBytes(6).toString('hex')}`;
  // Concealed containers inside A, owned by A's owner (member/viewer/guest are not in them).
  hidden.team = await post(a.owner, a.orgId, '/teams', {
    name: 'Hidden team',
    key: `R${randomBytes(2).toString('hex').toUpperCase()}`,
    visibility: 'private',
  });
  hidden.space = await post(a.owner, a.orgId, '/spaces', { name: 'Hidden', visibility: 'private' });
  hidden.channel = await post(a.owner, a.orgId, '/channels', {
    type: 'private',
    name: `hidden-${randomBytes(3).toString('hex')}`,
  });
  const dm = await api()
    .as(a.owner)
    .post(`${base(a.orgId)}/channels/direct`, { userIds: [a.admin.id] });
  if (dm.statusCode >= 300) throw new Error(`dm: ${dm.statusCode} ${dm.body}`);
  hidden.dm = dm.json().data.id;
  hidden.issue = await post(a.owner, a.orgId, '/issues', { teamId: hidden.team, title: 'hidden' });
  hidden.project = await post(a.owner, a.orgId, '/projects', {
    name: 'Hidden project',
    teamIds: [hidden.team],
  });
  hidden.doc = await post(a.owner, a.orgId, `/spaces/${hidden.space}/documents`, {
    title: 'Hidden doc',
  });
}, 120_000);
afterEach(() => closeAllClients());

/** Rooms of org B (cross-tenant) per kind. */
function foreignRooms(): Array<[RoomKind, string]> {
  return [
    ['org', b.orgId],
    ['team', b.teamId],
    ['project', victim.projectId!],
    ['issue', victim.issueId!],
    ['channel', b.channelId],
    ['doc', victim.documentId!],
    ['space', b.spaceId],
    ['user', b.owner.id],
  ];
}

/** Rooms inside A that member / viewer / guest may not read. */
function concealedRooms(): Array<[RoomKind, string]> {
  return [
    ['team', hidden.team!],
    ['project', hidden.project!],
    ['issue', hidden.issue!],
    ['channel', hidden.channel!],
    ['channel', hidden.dm!],
    ['doc', hidden.doc!],
    ['space', hidden.space!],
    ['user', a.owner.id],
  ];
}

async function expectRefusedEverywhere(client: WsClient, rooms: Array<[RoomKind, string]>) {
  for (const [kind, id] of rooms) {
    const room = formatRoom(kind, id);
    const answer = await client.subscribe(room);
    expect(answer, room).toEqual({
      type: 'error',
      id: expect.any(String),
      code: 'not_found',
      message: 'Room not found',
    });
    // An unknown id of the same kind answers identically (no existence oracle).
    const control = await client.subscribe(formatRoom(kind, crypto.randomUUID()));
    expect({ ...control, id: 'x' }, `${room} vs unknown`).toEqual({ ...answer, id: 'x' });
    // Frames addressed to a room the socket could not join are refused.
    const before = client.mark();
    client.send({ type: 'typing', room });
    if (kind === 'doc') {
      client.send({ type: 'doc.sync', docId: id, data: 'AAA=' });
      client.send({ type: 'doc.awareness', docId: id, data: 'AAA=' });
    }
    const expected = kind === 'doc' ? 3 : 1;
    for (let waited = 0; waited < 3000; waited += 25) {
      if (client.since(before, (m) => m.type === 'error').length >= expected) break;
      await settle(25);
    }
    const errors = client.since(before, (m) => m.type === 'error');
    expect(errors.length, `${room} frames`).toBeGreaterThanOrEqual(expected);
    expect(client.since(before, (m) => m.type === 'doc.sync' || m.type === 'subscribed')).toEqual(
      [],
    );
  }
}

describe('WebSocket room scanner', () => {
  it('covers every room kind of the protocol', () => {
    const probed = new Set([...foreignRooms(), ...concealedRooms()].map(([k]) => k));
    expect([...ROOM_KINDS].filter((k) => !probed.has(k))).toEqual([]);
  });

  it.each(['owner', 'admin', 'member', 'guest', 'viewer'] as const)(
    'an org-A %s is refused every room of organization B',
    async (role) => {
      const client = await connect(t, a[role]);
      await expectRefusedEverywhere(client, foreignRooms());
      const before = client.mark();
      client.send({ type: 'presence', orgId: b.orgId, status: 'active' });
      const answer = await client.nextOfType('error', (m) => /organization/i.test(m.message));
      expect(answer).toMatchObject({ code: 'not_found' });
      expect(client.since(before, (m) => m.type === 'presence')).toEqual([]);
    },
    60_000,
  );

  it.each(['member', 'viewer', 'guest'] as const)(
    'an org-A %s is refused every concealed room of their own organization',
    async (role) => {
      const client = await connect(t, a[role]);
      await expectRefusedEverywhere(client, concealedRooms());
    },
    60_000,
  );

  it('events of concealed content never reach low-privilege sockets subscribed to everything they may read', async () => {
    const watchers = await Promise.all(
      (['member', 'viewer', 'guest'] as const).map(async (role) => {
        const client = await connect(t, a[role]);
        for (const room of [
          formatRoom('org', a.orgId),
          formatRoom('team', a.teamId),
          formatRoom('channel', a.channelId),
          formatRoom('space', a.spaceId),
          formatRoom('user', a[role].id),
        ])
          await client.subscribe(room); // guests are refused some of these; that is fine
        return { role, client };
      }),
    );
    const owner = await connect(t, a.owner);
    await owner.expectSubscribed(formatRoom('team', hidden.team!));
    await owner.expectSubscribed(formatRoom('channel', hidden.channel!));

    // Mutations on concealed content, each carrying the marker.
    const as = api().as(a.owner);
    const url = base(a.orgId);
    const ok = (res: { statusCode: number; body: string }) =>
      expect(res.statusCode, res.body).toBeLessThan(300);
    ok(await as.patch(`${url}/issues/${hidden.issue}`, { title: `${MARK} renamed` }));
    ok(await as.post(`${url}/issues/${hidden.issue}/comments`, { body: rich(`${MARK} c`) }));
    ok(await as.post(`${url}/issues`, { teamId: hidden.team, title: `${MARK} new issue` }));
    ok(await as.post(`${url}/channels/${hidden.channel}/messages`, { body: `${MARK} msg` }));
    ok(await as.post(`${url}/channels/${hidden.dm}/messages`, { body: `${MARK} dm` }));
    ok(await as.patch(`${url}/projects/${hidden.project}`, { name: `${MARK} project` }));
    ok(await as.patch(`${url}/documents/${hidden.doc}`, { title: `${MARK} doc` }));
    ok(await as.post(`${url}/spaces/${hidden.space}/documents`, { title: `${MARK} second doc` }));
    ok(
      await as.post(`${url}/labels`, {
        name: MARK.slice(0, 30),
        color: '#abcdef',
        teamId: hidden.team,
      }),
    );
    ok(await as.patch(`${url}/teams/${hidden.team}`, { description: `${MARK} team` }));

    // The owner's sockets do receive these events (the scan is not vacuous).
    await owner.next(
      (m) => m.type === 'event' && JSON.stringify(m).includes(MARK),
      4000,
      'owner event with marker',
    );
    await settle(400);
    for (const { role, client } of watchers) {
      const leaked = client.since(0, (m) => JSON.stringify(m).includes(MARK));
      expect(leaked, `${role} received concealed events`).toEqual([]);
    }
  }, 60_000);
});
