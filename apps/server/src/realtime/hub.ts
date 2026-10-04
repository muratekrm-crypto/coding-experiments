import type { Redis } from 'ioredis';
import type { Logger } from '../lib/logger';
import { roomChannel } from './envelope';

/**
 * Local room membership + reference-counted Redis subscriptions.
 *
 * One Redis subscriber connection per process. The channel of a room is SUBSCRIBEd when the
 * first local socket joins and UNSUBSCRIBEd when the last one leaves. Redis operations for a
 * room are serialized through a per-room chain that reconciles the *desired* state (has local
 * members?) with the *actual* state at execution time, so interleaved join/leave bursts can
 * never end with members but no subscription (or the reverse).
 */
export class RoomHub<M> {
  private readonly members = new Map<string, Set<M>>();
  private readonly subscribed = new Set<string>();
  private readonly ops = new Map<string, Promise<void>>();

  constructor(
    private readonly subscriber: Redis,
    private readonly namespace: string,
    private readonly logger: Logger,
  ) {}

  /** Local members of a room (undefined when nobody on this instance joined it). */
  get(room: string): ReadonlySet<M> | undefined {
    return this.members.get(room);
  }

  rooms(): IterableIterator<string> {
    return this.members.keys();
  }

  get size(): number {
    return this.members.size;
  }

  /**
   * Join `room`. Resolves once this process receives the room's messages, so anything published
   * after the caller acknowledges the subscription is delivered. Rejects (and undoes the join)
   * when Redis refuses the subscription.
   */
  async join(room: string, member: M): Promise<void> {
    let set = this.members.get(room);
    if (!set) {
      set = new Set();
      this.members.set(room, set);
    }
    set.add(member);
    try {
      await this.reconcile(room);
      if (!this.subscribed.has(room) && this.members.get(room)?.has(member))
        throw new Error('room subscription failed');
    } catch (err) {
      this.leave(room, member);
      throw err;
    }
  }

  leave(room: string, member: M): void {
    const set = this.members.get(room);
    if (!set?.delete(member)) return;
    if (set.size > 0) return;
    this.members.delete(room);
    this.reconcile(room).catch((err: unknown) =>
      this.logger.warn({ err, room }, 'realtime room unsubscribe failed'),
    );
  }

  private reconcile(room: string): Promise<void> {
    const prev = this.ops.get(room) ?? Promise.resolve();
    const next = prev
      .catch(() => undefined)
      .then(async () => {
        const wanted = this.members.has(room);
        const active = this.subscribed.has(room);
        const channel = roomChannel(this.namespace, room);
        if (wanted && !active) {
          await this.subscriber.subscribe(channel);
          this.subscribed.add(room);
        } else if (!wanted && active) {
          this.subscribed.delete(room);
          await this.subscriber.unsubscribe(channel);
        }
      });
    this.ops.set(room, next);
    const cleanup = () => {
      if (this.ops.get(room) === next) this.ops.delete(room);
    };
    next.then(cleanup, cleanup);
    return next;
  }
}
