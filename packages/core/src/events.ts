import {
  uuidv7,
  withTransaction,
  type Db,
  type DbOrTx,
  type Prisma,
  type TransactionOptions,
  type Tx,
} from '@nexus/db';
import type { RealtimeEvent } from '@nexus/shared';
import type { Redis } from 'ioredis';
import type { Actor } from './context.js';
import type { Logger } from './logger.js';

/*
 * Domain events.
 *
 * Every state change that other parts of the system care about writes a row to the
 * `domain_events` outbox *in the same transaction* as the change. The worker relays
 * outbox rows to notifications, webhooks, automations and search indexing, so those
 * consumers see every committed change exactly once (idempotent consumers) and never
 * see rolled-back ones.
 *
 * Realtime UI updates are latency-sensitive, so they are additionally published to
 * Redis pub/sub *after commit* via the unit of work. That path is best-effort: clients
 * re-sync on reconnect/focus, and the outbox remains the durable record.
 */

export interface DomainEventInput {
  type: string;
  entityType: string;
  entityId: string;
  payload?: Record<string, unknown>;
}

export async function recordEvent(
  tx: DbOrTx,
  orgId: string,
  actor: Actor,
  input: DomainEventInput,
): Promise<string> {
  const id = uuidv7();
  await tx.domainEvent.create({
    data: {
      id,
      organizationId: orgId,
      type: input.type,
      actorId: actor.userId,
      actorType: actor.type,
      entityType: input.entityType,
      entityId: input.entityId,
      payload: (input.payload ?? {}) as Prisma.InputJsonValue,
      metadata: {
        ...(actor.requestId ? { requestId: actor.requestId } : {}),
        ...(actor.causation ? { causation: actor.causation } : {}),
        ...(actor.apiKeyId ? { apiKeyId: actor.apiKeyId } : {}),
        ...(actor.automationRuleId ? { automationRuleId: actor.automationRuleId } : {}),
      } as Prisma.InputJsonValue,
    },
  });
  return id;
}

/** An outbox row as consumers (worker handlers) see it. */
export interface OutboxEvent {
  id: string;
  organizationId: string;
  type: string;
  entityType: string;
  entityId: string;
  payload: Record<string, unknown>;
  actorId: string | null;
  actorType: string;
  createdAt: Date;
}

// ---------------------------------------------------------------------------
// Realtime publishing
// ---------------------------------------------------------------------------

export const REALTIME_CHANNEL_PREFIX = 'rt:';
export const CONTROL_CHANNEL = 'rt-ctl';

export type ControlMessage =
  | { type: 'session.revoked'; sessionIds: string[] }
  | { type: 'user.sessions_revoked'; userId: string; exceptSessionId?: string | null }
  | { type: 'authz.changed'; orgId: string; userIds: string[] | 'all' };

/** Builds the envelope every realtime message shares. */
export function realtimeEvent(
  type: string,
  orgId: string,
  actorId: string | null,
  data: Record<string, unknown>,
  now: Date,
): RealtimeEvent {
  return { type, orgId, actorId, at: now.toISOString(), data };
}

export interface RealtimePublisher {
  publish(topic: string, event: RealtimeEvent): Promise<void>;
  control(message: ControlMessage): Promise<void>;
}

export class RedisRealtimePublisher implements RealtimePublisher {
  constructor(
    private readonly redis: Redis,
    private readonly logger?: Logger,
  ) {}

  async publish(topic: string, event: RealtimeEvent): Promise<void> {
    try {
      await this.redis.publish(`${REALTIME_CHANNEL_PREFIX}${topic}`, JSON.stringify(event));
    } catch (err) {
      this.logger?.debug(
        { err: { message: (err as Error).message }, topic },
        'realtime publish failed',
      );
    }
  }

  async control(message: ControlMessage): Promise<void> {
    try {
      await this.redis.publish(CONTROL_CHANNEL, JSON.stringify(message));
    } catch (err) {
      this.logger?.warn(
        { err: { message: (err as Error).message }, type: message.type },
        'realtime control publish failed',
      );
    }
  }
}

/** Collects published events in memory (tests). */
export class MemoryRealtimePublisher implements RealtimePublisher {
  readonly events: { topic: string; event: RealtimeEvent }[] = [];
  readonly controls: ControlMessage[] = [];
  async publish(topic: string, event: RealtimeEvent): Promise<void> {
    this.events.push({ topic, event });
  }
  async control(message: ControlMessage): Promise<void> {
    this.controls.push(message);
  }
}

// ---------------------------------------------------------------------------
// Unit of work: run a transaction and side effects strictly after commit.
// ---------------------------------------------------------------------------

export class UnitOfWork {
  private callbacks: (() => Promise<void> | void)[] = [];

  afterCommit(fn: () => Promise<void> | void): void {
    this.callbacks.push(fn);
  }

  /** @internal */
  reset(): void {
    this.callbacks = [];
  }

  /** @internal */
  async flush(logger?: Logger): Promise<void> {
    const callbacks = this.callbacks;
    this.callbacks = [];
    for (const cb of callbacks) {
      try {
        await cb();
      } catch (err) {
        logger?.warn({ err }, 'after-commit callback failed');
      }
    }
  }
}

/**
 * Runs `fn` in a (retrying) transaction. Callbacks registered with
 * `uow.afterCommit` run only once the transaction has committed; callbacks from a
 * retried (rolled back) attempt are discarded.
 */
export async function transact<T>(
  db: Db,
  fn: (tx: Tx, uow: UnitOfWork) => Promise<T>,
  options: TransactionOptions & { logger?: Logger } = {},
): Promise<T> {
  const uow = new UnitOfWork();
  const result = await withTransaction(
    db,
    async (tx) => {
      uow.reset();
      return fn(tx, uow);
    },
    options,
  );
  await uow.flush(options.logger);
  return result;
}
