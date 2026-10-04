import type { WebSocket } from 'ws';
import type { RoomKind, ServerMessage } from '@nexus/shared/realtime';
import type { Principal } from '../auth/principal';
import type { Metrics } from '../lib/metrics';
import type { DocPeer } from './doc-sync';
import type { FixedWindow } from './limits';
import type { PresenceStatus } from './presence';

/** Outbound buffer above which a client is considered too slow and is disconnected. */
export const MAX_BUFFERED_BYTES = 8 * 1024 * 1024;
/** Queued, not yet processed inbound messages per connection. */
export const MAX_PENDING_MESSAGES = 256;

export interface Subscription {
  room: string;
  kind: RoomKind;
  id: string;
  /** Owning organization (null for `user:` rooms) — revocations are matched on it. */
  orgId: string | null;
  canType: boolean;
  /** Collaborative-editing peer (doc rooms only). */
  peer: DocPeer | null;
  lastTypingAt: number;
}

/**
 * State of one authenticated socket. Inbound messages are processed strictly in order through
 * `enqueue` (subscribe → doc.sync ordering matters), with a bounded backlog.
 */
export class Connection {
  readonly subscriptions = new Map<string, Subscription>();
  /** Orgs this connection reported presence for, with the last status. */
  readonly presence = new Map<string, PresenceStatus>();
  /** Bumped by every revocation pass; in-flight authorizations re-check when it changed. */
  generation = 0;
  awaitingPong = false;
  missedPongs = 0;
  closed = false;
  private queue: Promise<void> = Promise.resolve();
  private pending = 0;

  constructor(
    readonly id: string,
    readonly socket: WebSocket,
    readonly principal: Principal,
    readonly sessionId: string,
    readonly messageWindow: FixedWindow,
    readonly invalidWindow: FixedWindow,
    private readonly metrics: Metrics,
  ) {}

  get userId(): string {
    return this.principal.userId;
  }

  get isOpen(): boolean {
    return !this.closed && this.socket.readyState === this.socket.OPEN;
  }

  send(message: ServerMessage): boolean {
    return this.sendRaw(message.type, JSON.stringify(message));
  }

  /** Send a pre-serialized message (fan-out serializes once for all recipients). */
  sendRaw(type: string, payload: string): boolean {
    if (!this.isOpen) return false;
    if (this.socket.bufferedAmount > MAX_BUFFERED_BYTES) {
      // Slow consumer: dropping messages silently would desynchronize it. Disconnect; the
      // client reconnects and resyncs its caches.
      this.close(1013, 'client too slow');
      return false;
    }
    this.socket.send(payload);
    this.metrics.wsMessagesTotal.inc({ direction: 'out', type });
    return true;
  }

  close(code: number, reason: string): void {
    if (this.closed) return;
    this.closed = true;
    try {
      this.socket.close(code, reason);
    } catch {
      this.socket.terminate();
    }
  }

  /** Queue `task` behind earlier messages; false when the backlog is full. */
  enqueue(task: () => Promise<void>, onError: (err: unknown) => void): boolean {
    if (this.pending >= MAX_PENDING_MESSAGES) return false;
    this.pending += 1;
    this.queue = this.queue
      .then(async () => {
        if (!this.closed) await task();
      })
      .catch(onError)
      .finally(() => {
        this.pending -= 1;
      });
    return true;
  }

  /** Resolves once every queued task has finished. */
  drained(): Promise<void> {
    return this.queue;
  }
}
