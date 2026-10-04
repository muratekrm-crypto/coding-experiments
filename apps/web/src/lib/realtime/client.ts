import { WS_CLOSE, type RealtimeEvent, type ServerMessage } from '@nexus/shared/realtime';
import { http, refreshSession } from '../api/client';

/**
 * WebSocket client with:
 *  - ticket authentication (a short-lived single-use ticket fetched over HTTPS; the session
 *    cookie is never exposed to the WS URL),
 *  - reference-counted room subscriptions that are re-established after every reconnect,
 *  - exponential backoff with jitter, immediate retry when the browser comes back online,
 *  - liveness checks (client ping; reconnect if no traffic for 60s),
 *  - a 'resync' signal after reconnects so caches refetch whatever was missed.
 */
export type ConnectionState = 'idle' | 'connecting' | 'open' | 'reconnecting' | 'closed';
type EventHandler = (event: RealtimeEvent, room: string) => void;
type RawHandler = (msg: ServerMessage) => void;

const MAX_BACKOFF_MS = 30_000;
const LIVENESS_MS = 60_000;
const PING_MS = 25_000;

export class RealtimeClient {
  private ws: WebSocket | null = null;
  private state: ConnectionState = 'idle';
  private attempts = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private lastMessageAt = 0;
  private readonly rooms = new Map<string, Set<EventHandler>>();
  /** Subscribe requests awaiting `subscribed` (request id → room). */
  private readonly pendingSubscribes = new Map<string, string>();
  private readonly raw = new Set<RawHandler>();
  private readonly stateListeners = new Set<(s: ConnectionState) => void>();
  private readonly resyncListeners = new Set<() => void>();
  private readonly sessionEndedListeners = new Set<() => void>();
  private stopped = false;
  private seq = 0;
  private hadConnection = false;

  start(): void {
    this.stopped = false;
    if (this.state === 'idle' || this.state === 'closed') void this.connect();
    if (typeof window !== 'undefined') {
      window.addEventListener('online', this.onOnline);
      document.addEventListener('visibilitychange', this.onVisible);
    }
  }

  stop(): void {
    this.stopped = true;
    this.clearTimers();
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', this.onOnline);
      document.removeEventListener('visibilitychange', this.onVisible);
    }
    this.ws?.close(WS_CLOSE.normal, 'client stop');
    this.ws = null;
    this.setState('closed');
  }

  getState(): ConnectionState {
    return this.state;
  }

  onState(fn: (s: ConnectionState) => void): () => void {
    this.stateListeners.add(fn);
    return () => this.stateListeners.delete(fn);
  }

  onResync(fn: () => void): () => void {
    this.resyncListeners.add(fn);
    return () => this.resyncListeners.delete(fn);
  }

  onSessionEnded(fn: () => void): () => void {
    this.sessionEndedListeners.add(fn);
    return () => this.sessionEndedListeners.delete(fn);
  }

  /** Low-level listener for every server message (presence, typing, doc sync…). */
  onMessage(fn: RawHandler): () => void {
    this.raw.add(fn);
    return () => this.raw.delete(fn);
  }

  subscribe(room: string, handler: EventHandler): () => void {
    let handlers = this.rooms.get(room);
    if (!handlers) {
      handlers = new Set();
      this.rooms.set(room, handlers);
      this.sendSubscribe(room);
    }
    handlers.add(handler);
    return () => {
      const set = this.rooms.get(room);
      if (!set) return;
      set.delete(handler);
      if (set.size === 0) {
        this.rooms.delete(room);
        this.send({ type: 'unsubscribe', id: this.nextId(), room });
      }
    };
  }

  send(message: Record<string, unknown>): boolean {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
      return true;
    }
    return false;
  }

  private sendSubscribe(room: string): void {
    const id = this.nextId();
    if (this.send({ type: 'subscribe', id, room })) this.pendingSubscribes.set(id, room);
  }

  private nextId(): string {
    this.seq += 1;
    return `c${this.seq}`;
  }

  private setState(s: ConnectionState): void {
    if (this.state === s) return;
    this.state = s;
    this.stateListeners.forEach((l) => l(s));
  }

  private readonly onOnline = () => {
    if (this.state === 'reconnecting') {
      this.clearTimers();
      void this.connect();
    }
  };

  private readonly onVisible = () => {
    if (
      document.visibilityState === 'visible' &&
      Date.now() - this.lastMessageAt > LIVENESS_MS &&
      this.state === 'open'
    ) {
      this.ws?.close(WS_CLOSE.goingAway, 'stale');
    }
  };

  private clearTimers(): void {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    if (this.pingTimer) clearInterval(this.pingTimer);
    this.reconnectTimer = null;
    this.pingTimer = null;
  }

  private async connect(): Promise<void> {
    if (this.stopped) return;
    this.setState(this.hadConnection ? 'reconnecting' : 'connecting');
    let url: string;
    try {
      const ticket = await http.post<{ ticket: string; url: string }>('/api/v1/auth/ws-ticket');
      url = `${ticket.url}?ticket=${encodeURIComponent(ticket.ticket)}`;
    } catch {
      this.scheduleReconnect();
      return;
    }
    if (this.stopped) return;
    const ws = new WebSocket(url);
    this.ws = ws;
    ws.onmessage = (e) => this.handleMessage(e.data);
    ws.onclose = (e) => this.handleClose(e.code);
    ws.onerror = () => undefined; // onclose follows
  }

  private handleMessage(data: unknown): void {
    this.lastMessageAt = Date.now();
    let msg: ServerMessage;
    try {
      msg = JSON.parse(String(data)) as ServerMessage;
    } catch {
      return;
    }
    if (msg.type === 'ready') {
      const reconnected = this.hadConnection;
      this.hadConnection = true;
      this.attempts = 0;
      this.setState('open');
      this.pendingSubscribes.clear();
      for (const room of this.rooms.keys()) this.sendSubscribe(room);
      this.pingTimer = setInterval(() => {
        if (Date.now() - this.lastMessageAt > LIVENESS_MS)
          this.ws?.close(WS_CLOSE.goingAway, 'liveness');
        else this.send({ type: 'ping', t: Date.now() });
      }, PING_MS);
      if (reconnected) this.resyncListeners.forEach((l) => l());
    } else if (msg.type === 'event') {
      this.rooms.get(msg.room)?.forEach((h) => h(msg.event, msg.room));
    } else if (msg.type === 'subscribed') {
      this.pendingSubscribes.delete(msg.id);
    } else if (msg.type === 'unsubscribed' && msg.reason === 'revoked') {
      // Access was removed server-side: stop tracking the room so we do not resubscribe.
      this.rooms.delete(msg.room);
    } else if (msg.type === 'error' && msg.id && this.pendingSubscribes.has(msg.id)) {
      const room = this.pendingSubscribes.get(msg.id)!;
      this.pendingSubscribes.delete(msg.id);
      // A refused subscription means access was lost between loading the page and subscribing
      // (or while reconnecting): tell listeners exactly as for a revocation, so the page drops
      // what it shows instead of waiting for events that will never come.
      if (msg.code === 'not_found' || msg.code === 'forbidden') {
        this.rooms.delete(room);
        this.raw.forEach((h) => h(msg));
        const revoked: ServerMessage = { type: 'unsubscribed', room, reason: 'revoked' };
        this.raw.forEach((h) => h(revoked));
        return;
      }
    }
    this.raw.forEach((h) => h(msg));
  }

  private async handleClose(code: number): Promise<void> {
    this.clearTimers();
    this.ws = null;
    if (this.stopped) return;
    if (code === WS_CLOSE.sessionRevoked) {
      this.setState('closed');
      this.sessionEndedListeners.forEach((l) => l());
      return;
    }
    if (code === WS_CLOSE.unauthenticated) {
      const ok = await refreshSession();
      if (!ok) {
        this.setState('closed');
        this.sessionEndedListeners.forEach((l) => l());
        return;
      }
    }
    this.scheduleReconnect();
  }

  private scheduleReconnect(): void {
    if (this.stopped) return;
    this.setState('reconnecting');
    const base = Math.min(MAX_BACKOFF_MS, 500 * 2 ** this.attempts);
    const delay = base / 2 + Math.random() * (base / 2);
    this.attempts += 1;
    this.reconnectTimer = setTimeout(() => void this.connect(), delay);
  }
}
