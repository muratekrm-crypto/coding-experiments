import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  controlChannel,
  encodeRoomEnvelope,
  parseRoomEnvelope,
  roomChannel,
  roomOfChannel,
  type RoomEnvelope,
} from './envelope';
import { parseControlMessage } from './publisher';

const ORG = '0190a6f6-1c2d-7e3f-8a4b-5c6d7e8f9a0b';
const USER = '0190a6f6-1c2d-7e3f-8a4b-5c6d7e8f9a0c';
const TEAM = '0190a6f6-1c2d-7e3f-8a4b-5c6d7e8f9a0d';

describe('channel naming', () => {
  it('namespaces room and control channels with the key prefix', () => {
    expect(roomChannel('nexus:', `team:${TEAM}`)).toBe(`nexus:rt:room:team:${TEAM}`);
    expect(controlChannel('nexus:test:1:')).toBe('nexus:test:1:rt:control');
    expect(roomOfChannel('nexus:', `nexus:rt:room:team:${TEAM}`)).toBe(`team:${TEAM}`);
  });

  it('never maps another namespace (or the control channel) to a room', () => {
    expect(roomOfChannel('a:', `b:rt:room:team:${TEAM}`)).toBeNull();
    expect(roomOfChannel('a:', 'a:rt:control')).toBeNull();
    fc.assert(
      fc.property(fc.string(), fc.string(), fc.string(), (ns1, ns2, room) => {
        fc.pre(ns1 !== ns2 && !ns2.startsWith(ns1) && !ns1.startsWith(ns2));
        expect(roomOfChannel(ns1, roomChannel(ns2, room))).toBeNull();
      }),
    );
  });

  it('round-trips any room through its channel', () => {
    fc.assert(
      fc.property(fc.string(), fc.string(), (ns, room) => {
        expect(roomOfChannel(ns, roomChannel(ns, room))).toBe(room);
      }),
    );
  });
});

describe('room envelopes', () => {
  const room = `team:${TEAM}`;

  it('round-trips events, typing signals and presence snapshots', () => {
    const envelopes: RoomEnvelope[] = [
      {
        room,
        event: {
          id: 'e1',
          type: 'issue.created',
          orgId: ORG,
          actorId: null,
          data: { a: 1 },
          ts: '2026-01-01T00:00:00.000Z',
        },
      },
      { room: `channel:${TEAM}`, typing: { userId: USER, expiresAt: 123, origin: 'c1' } },
      { room: `org:${ORG}`, presence: { orgId: ORG, online: [USER], idle: [] } },
    ];
    for (const env of envelopes)
      expect(parseRoomEnvelope(encodeRoomEnvelope(env), env.room)).toEqual(env);
  });

  it('rejects envelopes whose room does not match the channel they arrived on', () => {
    const raw = encodeRoomEnvelope({
      room: `team:${ORG}`,
      typing: { userId: USER, expiresAt: 1, origin: 'c' },
    });
    expect(parseRoomEnvelope(raw, room)).toBeNull();
  });

  it('only accepts presence snapshots on the org room they describe', () => {
    const other = '0190a6f6-1c2d-7e3f-8a4b-000000000000';
    const raw = encodeRoomEnvelope({
      room: `org:${other}`,
      presence: { orgId: ORG, online: [], idle: [] },
    });
    expect(parseRoomEnvelope(raw, `org:${other}`)).toBeNull();
  });

  it('rejects malformed payloads', () => {
    const cases: Array<[string, string]> = [
      ['not json', room],
      ['null', room],
      ['[]', room],
      [JSON.stringify({ room }), room],
      [JSON.stringify({ room, event: { id: 1 } }), room],
      [JSON.stringify({ room, typing: { userId: 'nope', expiresAt: 1, origin: 'c' } }), room],
      [JSON.stringify({ room, typing: { userId: USER, expiresAt: 'soon', origin: 'c' } }), room],
      [JSON.stringify({ room: 'bogus:1', event: {} }), 'bogus:1'],
    ];
    for (const [raw, expectedRoom] of cases)
      expect(parseRoomEnvelope(raw, expectedRoom), raw).toBeNull();
  });

  it('never throws on arbitrary input', () => {
    fc.assert(
      fc.property(fc.string(), fc.string(), (raw, r) => {
        expect(() => parseRoomEnvelope(raw, r)).not.toThrow();
      }),
    );
    fc.assert(
      fc.property(fc.jsonValue(), (value) => {
        expect(() => parseRoomEnvelope(JSON.stringify(value), room)).not.toThrow();
      }),
    );
  });
});

describe('control messages', () => {
  it('parses every control message type and normalizes ids', () => {
    expect(
      parseControlMessage(
        JSON.stringify({ type: 'revalidate', userId: USER.toUpperCase(), orgId: ORG }),
      ),
    ).toEqual({ type: 'revalidate', userId: USER, orgId: ORG });
    expect(
      parseControlMessage(JSON.stringify({ type: 'session_revoked', sessionId: USER })),
    ).toEqual({ type: 'session_revoked', sessionId: USER });
    expect(parseControlMessage(JSON.stringify({ type: 'user_revoked', userId: USER }))).toEqual({
      type: 'user_revoked',
      userId: USER,
    });
    expect(parseControlMessage(JSON.stringify({ type: 'org_revoked', orgId: ORG }))).toEqual({
      type: 'org_revoked',
      orgId: ORG,
    });
    expect(
      parseControlMessage(
        JSON.stringify({
          type: 'revalidate_room',
          orgId: ORG,
          room: `issue:${USER.toUpperCase()}`,
        }),
      ),
    ).toEqual({ type: 'revalidate_room', orgId: ORG, room: `issue:${USER}` });
  });

  it('rejects revalidate_room with an invalid room', () => {
    for (const room of ['issue:*', 'nope:' + USER, '', 42])
      expect(
        parseControlMessage(JSON.stringify({ type: 'revalidate_room', orgId: ORG, room })),
      ).toBeNull();
  });

  it('rejects unknown types and non-uuid ids', () => {
    expect(parseControlMessage('{')).toBeNull();
    expect(parseControlMessage(JSON.stringify({ type: 'reboot' }))).toBeNull();
    expect(parseControlMessage(JSON.stringify({ type: 'revalidate', userId: USER }))).toBeNull();
    expect(
      parseControlMessage(JSON.stringify({ type: 'session_revoked', sessionId: '*' })),
    ).toBeNull();
    fc.assert(
      fc.property(fc.jsonValue(), (value) => {
        expect(() => parseControlMessage(JSON.stringify(value))).not.toThrow();
      }),
    );
  });
});
