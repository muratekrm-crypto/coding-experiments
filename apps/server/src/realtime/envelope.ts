import { parseRoom, type RealtimeEvent } from '@nexus/shared/realtime';
import { isUuid } from '@nexus/shared';

/**
 * Wire format of messages travelling over Redis pub/sub between API instances.
 *
 * Every room has one channel (`<namespace>rt:room:<room>`); the payload is one of three
 * envelopes, distinguished by their payload key:
 *   - `event`    — a domain event published with `ctx.realtime.publish` (durable state changed),
 *   - `typing`   — an ephemeral typing indicator (never persisted),
 *   - `presence` — an org presence snapshot (only on `org:<id>` rooms).
 * The control channel (`<namespace>rt:control`) carries `ControlMessage`s (revocations).
 *
 * Envelopes come from our own processes, but Redis is a shared, network-reachable component:
 * parsing is defensive and never throws, and anything malformed is dropped.
 */
export interface TypingSignal {
  userId: string;
  expiresAt: number;
  /** Connection that produced the signal (never echoed back to it). */
  origin: string;
}

export interface PresenceSnapshot {
  orgId: string;
  online: string[];
  idle: string[];
}

export type RoomEnvelope =
  | { room: string; event: RealtimeEvent }
  | { room: string; typing: TypingSignal }
  | { room: string; presence: PresenceSnapshot };

export const ROOM_CHANNEL_PREFIX = 'rt:room:';
export const CONTROL_CHANNEL = 'rt:control';

/**
 * ioredis applies `keyPrefix` to keys but NOT to pub/sub channel names, so the namespace (the
 * Redis key prefix, e.g. `nexus:` or a per-test-worker prefix) is added explicitly. Publisher and
 * subscriber must use these helpers so they always agree.
 */
export function roomChannel(namespace: string, room: string): string {
  return `${namespace}${ROOM_CHANNEL_PREFIX}${room}`;
}

export function controlChannel(namespace: string): string {
  return `${namespace}${CONTROL_CHANNEL}`;
}

/** Room name carried by a room channel name, or null for any other channel. */
export function roomOfChannel(namespace: string, channel: string): string | null {
  const prefix = namespace + ROOM_CHANNEL_PREFIX;
  return channel.startsWith(prefix) ? channel.slice(prefix.length) : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((v) => typeof v === 'string');
}

function parseEvent(value: unknown): RealtimeEvent | null {
  if (!isRecord(value)) return null;
  const { id, type, orgId, actorId, ts } = value;
  if (typeof id !== 'string' || typeof type !== 'string' || typeof orgId !== 'string') return null;
  if (actorId !== null && typeof actorId !== 'string') return null;
  if (typeof ts !== 'string') return null;
  return { id, type, orgId, actorId, data: value.data ?? null, ts };
}

function parseTyping(value: unknown): TypingSignal | null {
  if (!isRecord(value)) return null;
  const { userId, expiresAt, origin } = value;
  if (typeof userId !== 'string' || !isUuid(userId)) return null;
  if (typeof expiresAt !== 'number' || !Number.isFinite(expiresAt)) return null;
  if (typeof origin !== 'string') return null;
  return { userId, expiresAt, origin };
}

function parsePresence(value: unknown): PresenceSnapshot | null {
  if (!isRecord(value)) return null;
  const { orgId, online, idle } = value;
  if (typeof orgId !== 'string' || !isUuid(orgId)) return null;
  if (!isStringArray(online) || !isStringArray(idle)) return null;
  return { orgId, online, idle };
}

/** Parse a room-channel payload; null when malformed or when `room` does not match the channel. */
export function parseRoomEnvelope(raw: string, expectedRoom: string): RoomEnvelope | null {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(value) || value.room !== expectedRoom || parseRoom(expectedRoom) === null)
    return null;
  const room = expectedRoom;
  if ('event' in value) {
    const event = parseEvent(value.event);
    return event ? { room, event } : null;
  }
  if ('typing' in value) {
    const typing = parseTyping(value.typing);
    return typing ? { room, typing } : null;
  }
  if ('presence' in value) {
    const presence = parsePresence(value.presence);
    // Presence snapshots only ever travel on the org's own room.
    return presence && room === `org:${presence.orgId}` ? { room, presence } : null;
  }
  return null;
}

export function encodeRoomEnvelope(envelope: RoomEnvelope): string {
  return JSON.stringify(envelope);
}
