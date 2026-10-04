import type { Redis } from 'ioredis';
import { RateLimitError } from './errors.js';
import type { Logger } from './logger.js';

/*
 * Rate limiting: approximate sliding window (current + weighted previous fixed window).
 * O(1) memory per key, smooth at window boundaries, and atomic in Redis via Lua.
 */

export interface RateLimitRule {
  name: string;
  limit: number;
  windowSeconds: number;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  /** Seconds until the current window resets. */
  resetSeconds: number;
  /** Suggested wait before retrying (0 when allowed). */
  retryAfterSeconds: number;
}

export interface RateLimiter {
  consume(rule: RateLimitRule, key: string, cost?: number): Promise<RateLimitResult>;
  reset(rule: RateLimitRule, key: string): Promise<void>;
}

/** Central catalog of limits; values are per key (IP, account, user, org...). */
export const RATE_LIMITS = {
  loginByIp: { name: 'auth.login.ip', limit: 30, windowSeconds: 300 },
  loginByAccount: { name: 'auth.login.account', limit: 10, windowSeconds: 900 },
  registerByIp: { name: 'auth.register.ip', limit: 10, windowSeconds: 3600 },
  passwordResetByIp: { name: 'auth.reset.ip', limit: 10, windowSeconds: 900 },
  passwordResetByAccount: { name: 'auth.reset.account', limit: 3, windowSeconds: 3600 },
  magicLinkByAccount: { name: 'auth.magic.account', limit: 5, windowSeconds: 3600 },
  verificationResend: { name: 'auth.verify.resend', limit: 3, windowSeconds: 3600 },
  refreshByIp: { name: 'auth.refresh.ip', limit: 300, windowSeconds: 300 },
  sensitiveAccountAction: { name: 'account.sensitive', limit: 10, windowSeconds: 900 },
  invites: { name: 'org.invites', limit: 100, windowSeconds: 3600 },
  search: { name: 'search', limit: 120, windowSeconds: 60 },
  apiUser: { name: 'api.user', limit: 1200, windowSeconds: 60 },
  apiKey: { name: 'api.key', limit: 600, windowSeconds: 60 },
  apiAnonymous: { name: 'api.anon', limit: 300, windowSeconds: 60 },
  webhookTest: { name: 'webhook.test', limit: 10, windowSeconds: 60 },
  wsConnect: { name: 'ws.connect', limit: 60, windowSeconds: 60 },
  wsMessages: { name: 'ws.messages', limit: 600, windowSeconds: 60 },
  chatSend: { name: 'chat.send', limit: 120, windowSeconds: 60 },
  uploads: { name: 'uploads', limit: 120, windowSeconds: 3600 },
  inboundIntegration: { name: 'integration.inbound', limit: 600, windowSeconds: 60 },
} as const satisfies Record<string, RateLimitRule>;

const SLIDING_WINDOW_LUA = `
local limit = tonumber(ARGV[1])
local window = tonumber(ARGV[2])
local now = tonumber(ARGV[3])
local cost = tonumber(ARGV[4])
local current = tonumber(redis.call('GET', KEYS[1]) or '0')
local previous = tonumber(redis.call('GET', KEYS[2]) or '0')
local elapsed = now % window
local weight = (window - elapsed) / window
local estimated = previous * weight + current
if estimated + cost > limit then
  return {0, math.max(0, math.floor(limit - estimated)), window - elapsed}
end
redis.call('INCRBY', KEYS[1], cost)
redis.call('PEXPIRE', KEYS[1], window * 2)
return {1, math.max(0, math.floor(limit - estimated - cost)), window - elapsed}
`;

function keysFor(rule: RateLimitRule, key: string, nowMs: number): [string, string] {
  const windowMs = rule.windowSeconds * 1000;
  const idx = Math.floor(nowMs / windowMs);
  const base = `rl:${rule.name}:${key}`;
  return [`${base}:${idx}`, `${base}:${idx - 1}`];
}

function result(
  rule: RateLimitRule,
  allowed: boolean,
  remaining: number,
  msToReset: number,
): RateLimitResult {
  const resetSeconds = Math.max(1, Math.ceil(msToReset / 1000));
  return {
    allowed,
    limit: rule.limit,
    remaining,
    resetSeconds,
    retryAfterSeconds: allowed ? 0 : resetSeconds,
  };
}

export class RedisRateLimiter implements RateLimiter {
  constructor(
    private readonly redis: Redis,
    private readonly now: () => number = Date.now,
  ) {}

  async consume(rule: RateLimitRule, key: string, cost = 1): Promise<RateLimitResult> {
    const now = this.now();
    const [cur, prev] = keysFor(rule, key, now);
    const reply = (await this.redis.eval(
      SLIDING_WINDOW_LUA,
      2,
      cur,
      prev,
      rule.limit,
      rule.windowSeconds * 1000,
      now,
      cost,
    )) as [number, number, number];
    return result(rule, reply[0] === 1, reply[1], reply[2]);
  }

  async reset(rule: RateLimitRule, key: string): Promise<void> {
    const [cur, prev] = keysFor(rule, key, this.now());
    await this.redis.del(cur, prev);
  }
}

/** In-process implementation with identical semantics (tests, Redis-outage fallback). */
export class MemoryRateLimiter implements RateLimiter {
  private readonly counts = new Map<string, { value: number; expiresAt: number }>();
  private ops = 0;

  constructor(private readonly now: () => number = Date.now) {}

  private get(key: string, now: number): number {
    const entry = this.counts.get(key);
    if (!entry || entry.expiresAt <= now) return 0;
    return entry.value;
  }

  async consume(rule: RateLimitRule, key: string, cost = 1): Promise<RateLimitResult> {
    const now = this.now();
    if (++this.ops % 1000 === 0) this.sweep(now);
    const windowMs = rule.windowSeconds * 1000;
    const [cur, prev] = keysFor(rule, key, now);
    const current = this.get(cur, now);
    const previous = this.get(prev, now);
    const elapsed = now % windowMs;
    const estimated = previous * ((windowMs - elapsed) / windowMs) + current;
    if (estimated + cost > rule.limit) {
      return result(
        rule,
        false,
        Math.max(0, Math.floor(rule.limit - estimated)),
        windowMs - elapsed,
      );
    }
    this.counts.set(cur, { value: current + cost, expiresAt: now + windowMs * 2 });
    return result(
      rule,
      true,
      Math.max(0, Math.floor(rule.limit - estimated - cost)),
      windowMs - elapsed,
    );
  }

  async reset(rule: RateLimitRule, key: string): Promise<void> {
    const [cur, prev] = keysFor(rule, key, this.now());
    this.counts.delete(cur);
    this.counts.delete(prev);
  }

  private sweep(now: number): void {
    for (const [k, v] of this.counts) if (v.expiresAt <= now) this.counts.delete(k);
  }
}

/**
 * Uses Redis normally; if Redis errors, falls back to the in-memory limiter so limits
 * keep applying (per instance) instead of failing open or rejecting everyone.
 */
export class FailoverRateLimiter implements RateLimiter {
  private lastWarn = 0;

  constructor(
    private readonly primary: RateLimiter,
    private readonly fallback: RateLimiter,
    private readonly logger?: Logger,
  ) {}

  async consume(rule: RateLimitRule, key: string, cost = 1): Promise<RateLimitResult> {
    try {
      return await this.primary.consume(rule, key, cost);
    } catch (err) {
      this.warn(err);
      return this.fallback.consume(rule, key, cost);
    }
  }

  async reset(rule: RateLimitRule, key: string): Promise<void> {
    await Promise.allSettled([this.primary.reset(rule, key), this.fallback.reset(rule, key)]);
  }

  private warn(err: unknown): void {
    const now = Date.now();
    if (now - this.lastWarn > 30_000) {
      this.lastWarn = now;
      this.logger?.warn(
        { err: { message: (err as Error).message } },
        'rate limiter: Redis unavailable, using in-memory fallback',
      );
    }
  }
}

/** Disabled limiter (RATE_LIMIT_ENABLED=false) that always allows. */
export class NoopRateLimiter implements RateLimiter {
  async consume(rule: RateLimitRule): Promise<RateLimitResult> {
    return {
      allowed: true,
      limit: rule.limit,
      remaining: rule.limit,
      resetSeconds: rule.windowSeconds,
      retryAfterSeconds: 0,
    };
  }
  async reset(): Promise<void> {}
}

/** Consumes from `rule` and throws RateLimitError (HTTP 429) when the budget is spent. */
export async function enforceRateLimit(
  limiter: RateLimiter,
  rule: RateLimitRule,
  key: string,
  cost = 1,
): Promise<void> {
  const r = await limiter.consume(rule, key, cost);
  if (!r.allowed) throw new RateLimitError(r.retryAfterSeconds);
}
