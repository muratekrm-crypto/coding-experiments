import { REALTIME } from '@nexus/shared';
import type { Redis } from 'ioredis';

/*
 * Presence: who in an organization is online. Each instance refreshes a member's score
 * (an expiry timestamp) in a per-organization sorted set on connect and on every
 * heartbeat; "online" means a score in the future. A member whose last local socket
 * closes is marked offline immediately; if they are still connected through another
 * instance, that instance's next heartbeat (≤ 25 s) marks them online again.
 */

const key = (orgId: string) => `presence:${orgId}`;

export class PresenceStore {
  constructor(
    private readonly redis: Redis,
    private readonly ttlMs = REALTIME.presenceTtlSeconds * 1000,
  ) {}

  /** Marks the user online; returns true if they were offline before. */
  async touch(orgId: string, userId: string, now = Date.now()): Promise<boolean> {
    const previous = await this.redis.zscore(key(orgId), userId);
    await this.redis.zadd(key(orgId), now + this.ttlMs, userId);
    await this.redis.pexpire(key(orgId), this.ttlMs * 2);
    return previous === null || Number(previous) <= now;
  }

  async markOffline(orgId: string, userId: string): Promise<void> {
    await this.redis.zrem(key(orgId), userId);
  }

  async online(orgId: string, now = Date.now()): Promise<string[]> {
    // Lazily drop expired members so the set does not grow without bound.
    await this.redis.zremrangebyscore(key(orgId), '-inf', now);
    return this.redis.zrangebyscore(key(orgId), now, '+inf');
  }
}
