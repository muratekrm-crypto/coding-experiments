import type { Redis } from 'ioredis';
import { formatRoom, parseRoom, type RealtimeEvent } from '@nexus/shared/realtime';
import { isUuid } from '@nexus/shared';
import { uuidv7 } from '@nexus/db';
import type { Logger } from '../lib/logger';
import { controlChannel, encodeRoomEnvelope, roomChannel } from './envelope';

/**
 * Cross-instance real-time fan-out over Redis pub/sub. Each room has its own channel; gateway
 * instances subscribe only to rooms their local sockets joined, so Redis performs the routing.
 * Real-time delivery is best-effort: clients re-fetch on reconnect, and durable side effects
 * (notifications, webhooks) go through the transactional outbox instead.
 *
 * Channel names are namespaced with the Redis key prefix (ioredis does not prefix channels), so
 * environments sharing one Redis (staging/prod, parallel test workers) never see each other's
 * traffic. See ./envelope.ts for the wire format.
 */

export type ControlMessage =
  /** Re-check every subscription of this user in this org (role change, removal, team change). */
  | { type: 'revalidate'; userId: string; orgId: string }
  /**
   * Re-check every subscriber of one room: its content moved somewhere with a different audience
   * (an issue moved to another team), so the affected users are not known up front.
   */
  | { type: 'revalidate_room'; orgId: string; room: string }
  /** Close all sockets bound to this session (logout, revocation). */
  | { type: 'session_revoked'; sessionId: string }
  /** Close all sockets of this user (password reset, account deletion). */
  | { type: 'user_revoked'; userId: string }
  /** Drop every subscription in this org (organization deleted). */
  | { type: 'org_revoked'; orgId: string };

/** Defensive parse of a control-channel payload (null when malformed). */
export function parseControlMessage(raw: string): ControlMessage | null {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof value !== 'object' || value === null) return null;
  const v = value as Record<string, unknown>;
  const id = (key: string): string | null => {
    const x = v[key];
    return typeof x === 'string' && isUuid(x) ? x.toLowerCase() : null;
  };
  switch (v.type) {
    case 'revalidate': {
      const userId = id('userId');
      const orgId = id('orgId');
      return userId && orgId ? { type: 'revalidate', userId, orgId } : null;
    }
    case 'revalidate_room': {
      const orgId = id('orgId');
      const room = typeof v.room === 'string' ? parseRoom(v.room) : null;
      return orgId && room
        ? { type: 'revalidate_room', orgId, room: formatRoom(room.kind, room.id) }
        : null;
    }
    case 'session_revoked': {
      const sessionId = id('sessionId');
      return sessionId ? { type: 'session_revoked', sessionId } : null;
    }
    case 'user_revoked': {
      const userId = id('userId');
      return userId ? { type: 'user_revoked', userId } : null;
    }
    case 'org_revoked': {
      const orgId = id('orgId');
      return orgId ? { type: 'org_revoked', orgId } : null;
    }
    default:
      return null;
  }
}

export interface PublishInput {
  type: string;
  orgId: string;
  actorId: string | null;
  data: unknown;
  id?: string;
}

export interface RealtimePublisher {
  publish(rooms: readonly string[], event: PublishInput): Promise<void>;
  control(message: ControlMessage): Promise<void>;
}

export class RedisRealtimePublisher implements RealtimePublisher {
  private readonly namespace: string;

  /**
   * @param namespace channel namespace; defaults to the connection's `keyPrefix` so it always
   *   matches the gateway subscriber (which duplicates the same connection).
   */
  constructor(
    private readonly redis: Redis,
    private readonly logger: Logger,
    namespace?: string,
  ) {
    this.namespace = namespace ?? redis.options.keyPrefix ?? '';
  }

  async publish(rooms: readonly string[], input: PublishInput): Promise<void> {
    if (rooms.length === 0) return;
    const event: RealtimeEvent = {
      id: input.id ?? uuidv7(),
      type: input.type,
      orgId: input.orgId,
      actorId: input.actorId,
      data: input.data,
      ts: new Date().toISOString(),
    };
    try {
      const pipeline = this.redis.pipeline();
      for (const room of new Set(rooms)) {
        pipeline.publish(roomChannel(this.namespace, room), encodeRoomEnvelope({ room, event }));
      }
      await pipeline.exec();
    } catch (err) {
      this.logger.warn({ err, type: input.type }, 'realtime publish failed');
    }
  }

  async control(message: ControlMessage): Promise<void> {
    try {
      await this.redis.publish(controlChannel(this.namespace), JSON.stringify(message));
    } catch (err) {
      this.logger.warn({ err, type: message.type }, 'realtime control publish failed');
    }
  }
}

/** In-memory publisher for unit tests. */
export class RecordingRealtimePublisher implements RealtimePublisher {
  readonly published: Array<{ rooms: readonly string[]; event: PublishInput }> = [];
  readonly controls: ControlMessage[] = [];
  async publish(rooms: readonly string[], event: PublishInput): Promise<void> {
    this.published.push({ rooms, event });
  }
  async control(message: ControlMessage): Promise<void> {
    this.controls.push(message);
  }
}
