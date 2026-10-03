import type { Redis } from 'ioredis';
import type { RealtimeEvent } from '@nexus/shared/realtime';
import { uuidv7 } from '@nexus/db';
import type { Logger } from '../lib/logger';

/**
 * Cross-instance real-time fan-out over Redis pub/sub. Each room has its own channel; gateway
 * instances subscribe only to rooms their local sockets joined, so Redis performs the routing.
 * Real-time delivery is best-effort: clients re-fetch on reconnect, and durable side effects
 * (notifications, webhooks) go through the transactional outbox instead.
 */
export const ROOM_CHANNEL_PREFIX = 'rt:room:';
export const CONTROL_CHANNEL = 'rt:control';

export type ControlMessage =
  /** Re-check every subscription of this user in this org (role change, removal, team change). */
  | { type: 'revalidate'; userId: string; orgId: string }
  /** Close all sockets bound to this session (logout, revocation). */
  | { type: 'session_revoked'; sessionId: string }
  /** Close all sockets of this user (password reset, account deletion). */
  | { type: 'user_revoked'; userId: string }
  /** Drop every subscription in this org (organization deleted). */
  | { type: 'org_revoked'; orgId: string };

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
  constructor(
    private readonly redis: Redis,
    private readonly logger: Logger,
  ) {}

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
        pipeline.publish(ROOM_CHANNEL_PREFIX + room, JSON.stringify({ room, event }));
      }
      await pipeline.exec();
    } catch (err) {
      this.logger.warn({ err, type: input.type }, 'realtime publish failed');
    }
  }

  async control(message: ControlMessage): Promise<void> {
    try {
      await this.redis.publish(CONTROL_CHANNEL, JSON.stringify(message));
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
