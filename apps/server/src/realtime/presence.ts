import type { Redis } from 'ioredis';
import type { PresenceSnapshot } from './envelope';

export type PresenceStatus = 'active' | 'idle';

/** Entries not refreshed for this long are considered offline (crashed instance, lost socket). */
export const PRESENCE_TTL_MS = 60_000;

/**
 * Org presence in Redis, shared by every API instance.
 *
 * Two sorted sets per org — one per status — whose members are `<userId>:<connectionId>` and
 * whose scores are the last time the connection was seen (ms). A user is "online" when any of
 * their connections is active and "idle" when all of their connections are idle. Entries are
 * refreshed on every heartbeat and pruned by score, so a crashed instance's sockets disappear
 * after PRESENCE_TTL_MS; the keys themselves expire once an org has nobody connected.
 */
export class PresenceStore {
  constructor(
    private readonly redis: Redis,
    private readonly ttlMs = PRESENCE_TTL_MS,
  ) {}

  private key(orgId: string, status: PresenceStatus): string {
    return `rt:presence:${orgId}:${status}`;
  }

  private static member(userId: string, connectionId: string): string {
    return `${userId}:${connectionId}`;
  }

  async set(
    orgId: string,
    userId: string,
    connectionId: string,
    status: PresenceStatus,
    now: number,
  ): Promise<void> {
    const member = PresenceStore.member(userId, connectionId);
    const other: PresenceStatus = status === 'active' ? 'idle' : 'active';
    await this.redis
      .multi()
      .zrem(this.key(orgId, other), member)
      .zadd(this.key(orgId, status), now, member)
      .pexpire(this.key(orgId, status), this.ttlMs * 2)
      .exec();
  }

  /** Refresh last-seen scores of live connections (XX: never resurrect removed entries). */
  async touch(
    entries: ReadonlyArray<{
      orgId: string;
      userId: string;
      connectionId: string;
      status: PresenceStatus;
    }>,
    now: number,
  ): Promise<void> {
    if (entries.length === 0) return;
    const pipeline = this.redis.pipeline();
    const keys = new Set<string>();
    for (const e of entries) {
      const key = this.key(e.orgId, e.status);
      pipeline.zadd(key, 'XX', now, PresenceStore.member(e.userId, e.connectionId));
      keys.add(key);
    }
    for (const key of keys) pipeline.pexpire(key, this.ttlMs * 2);
    await pipeline.exec();
  }

  async remove(orgId: string, userId: string, connectionId: string): Promise<void> {
    const member = PresenceStore.member(userId, connectionId);
    await this.redis
      .pipeline()
      .zrem(this.key(orgId, 'active'), member)
      .zrem(this.key(orgId, 'idle'), member)
      .exec();
  }

  async clear(orgId: string): Promise<void> {
    await this.redis.del(this.key(orgId, 'active'), this.key(orgId, 'idle'));
  }

  /** Current snapshot (stale entries are pruned first). */
  async snapshot(orgId: string, now: number): Promise<PresenceSnapshot> {
    const cutoff = now - this.ttlMs;
    const active = this.key(orgId, 'active');
    const idle = this.key(orgId, 'idle');
    const results = await this.redis
      .pipeline()
      .zremrangebyscore(active, '-inf', `(${cutoff}`)
      .zremrangebyscore(idle, '-inf', `(${cutoff}`)
      .zrange(active, 0, -1)
      .zrange(idle, 0, -1)
      .exec();
    const members = (index: number): string[] => {
      const entry = results?.[index];
      if (!entry || entry[0]) return [];
      const value = entry[1];
      return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
    };
    return { orgId, ...summarizePresence(members(2), members(3)) };
  }
}

function userOf(member: string): string {
  const idx = member.indexOf(':');
  return idx > 0 ? member.slice(0, idx) : member;
}

/**
 * Collapse per-connection entries into per-user status: online when any connection is active,
 * idle when every connection is idle. Output lists are sorted and disjoint.
 */
export function summarizePresence(
  activeMembers: readonly string[],
  idleMembers: readonly string[],
): { online: string[]; idle: string[] } {
  const online = new Set(activeMembers.map(userOf));
  const idle = new Set<string>();
  for (const m of idleMembers) {
    const user = userOf(m);
    if (!online.has(user)) idle.add(user);
  }
  return { online: [...online].sort(), idle: [...idle].sort() };
}

export function samePresence(a: PresenceSnapshot | undefined, b: PresenceSnapshot): boolean {
  if (!a) return false;
  return (
    a.online.length === b.online.length &&
    a.idle.length === b.idle.length &&
    a.online.every((u, i) => u === b.online[i]) &&
    a.idle.every((u, i) => u === b.idle[i])
  );
}
