import type { ClientMessage, RealtimeEvent, ServerMessage } from '@nexus/shared';
import { REALTIME } from '@nexus/shared';

/*
 * Realtime connection (one WebSocket per open organization).
 *
 * Every connection attempt authenticates with a fresh single-use ticket obtained over
 * HTTPS (so an expired access cookie is refreshed by the API client first). Topics are
 * reference-counted: the first listener subscribes, the last one unsubscribes, and all
 * topics are re-subscribed after a reconnect. Reconnects back off exponentially with
 * jitter; an application-level ping detects half-open connections (laptop sleep,
 * network switch) that the browser would otherwise keep for minutes.
 */

export type ConnectionStatus = 'idle' | 'connecting' | 'open' | 'reconnecting' | 'closed';

export type TopicListener = (event: RealtimeEvent, topic: string) => void;

interface TopicEntry {
  listeners: Set<TopicListener>;
  ackListeners: Set<() => void>;
  errorListeners: Set<(code: string) => void>;
  active: boolean;
}

type HandlerMap = {
  [K in ServerMessage['type']]: Set<(msg: Extract<ServerMessage, { type: K }>) => void>;
};

export interface RealtimeClientOptions {
  url: string;
  org: string;
  getTicket: () => Promise<string>;
  /** Called when the server ends the session (revoked); the app signs the user out. */
  onSessionEnded?: () => void;
  WebSocketImpl?: typeof WebSocket;
}

const PING_INTERVAL_MS = 20_000;
const PONG_TIMEOUT_MS = 10_000;
const MAX_BACKOFF_MS = 30_000;

export class RealtimeClient {
  private ws: WebSocket | null = null;
  private status: ConnectionStatus = 'idle';
  private readonly topics = new Map<string, TopicEntry>();
  private readonly handlers = new Map<string, Set<(msg: never) => void>>();
  private readonly statusListeners = new Set<(s: ConnectionStatus) => void>();
  private attempts = 0;
  private stopped = true;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private pongTimer: ReturnType<typeof setTimeout> | null = null;
  private nextRequestId = 1;
  private readonly pendingSubscribes = new Map<string, string>();
  connectionId: string | null = null;
  userId: string | null = null;
  private sessionEndedHandler: (() => void) | undefined;

  constructor(private readonly options: RealtimeClientOptions) {
    this.sessionEndedHandler = options.onSessionEnded;
  }

  setSessionEndedHandler(handler: () => void): void {
    this.sessionEndedHandler = handler;
  }

  getStatus(): ConnectionStatus {
    return this.status;
  }

  onStatus(listener: (s: ConnectionStatus) => void): () => void {
    this.statusListeners.add(listener);
    return () => this.statusListeners.delete(listener);
  }

  start(): void {
    if (!this.stopped) return;
    this.stopped = false;
    void this.connect();
  }

  stop(): void {
    this.stopped = true;
    this.clearTimers();
    const ws = this.ws;
    this.ws = null;
    ws?.close(1000, 'client closed');
    this.setStatus('closed');
  }

  /** Reconnect right away (e.g. the tab became visible or the network came back). */
  nudge(): void {
    if (this.stopped || this.status === 'open' || this.status === 'connecting') return;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = null;
    void this.connect();
  }

  private setStatus(next: ConnectionStatus): void {
    if (this.status === next) return;
    this.status = next;
    for (const l of this.statusListeners) l(next);
  }

  private clearTimers(): void {
    if (this.retryTimer) clearTimeout(this.retryTimer);
    if (this.pingTimer) clearInterval(this.pingTimer);
    if (this.pongTimer) clearTimeout(this.pongTimer);
    this.retryTimer = this.pingTimer = this.pongTimer = null;
  }

  private scheduleReconnect(): void {
    if (this.stopped) return;
    this.setStatus('reconnecting');
    const base = Math.min(MAX_BACKOFF_MS, 500 * 2 ** this.attempts);
    const delay = base / 2 + Math.random() * (base / 2);
    this.attempts += 1;
    this.retryTimer = setTimeout(() => void this.connect(), delay);
  }

  private async connect(): Promise<void> {
    if (this.stopped || this.ws) return;
    this.setStatus(this.attempts === 0 ? 'connecting' : 'reconnecting');
    let ticket: string;
    try {
      ticket = await this.options.getTicket();
    } catch (err) {
      if ((err as { status?: number }).status === 401) {
        this.stop();
        this.sessionEndedHandler?.();
        return;
      }
      this.scheduleReconnect();
      return;
    }
    if (this.stopped) return;
    const Impl = this.options.WebSocketImpl ?? WebSocket;
    const url = `${this.options.url}?org=${encodeURIComponent(this.options.org)}&ticket=${encodeURIComponent(ticket)}`;
    let ws: WebSocket;
    try {
      ws = new Impl(url);
    } catch {
      this.scheduleReconnect();
      return;
    }
    this.ws = ws;
    ws.onmessage = (e: MessageEvent) => {
      let msg: ServerMessage;
      try {
        msg = JSON.parse(String(e.data)) as ServerMessage;
      } catch {
        return;
      }
      this.onMessage(msg);
    };
    ws.onclose = (e: CloseEvent) => {
      if (this.ws !== ws) return;
      this.ws = null;
      this.connectionId = null;
      if (this.pingTimer) clearInterval(this.pingTimer);
      if (this.pongTimer) clearTimeout(this.pongTimer);
      this.pingTimer = this.pongTimer = null;
      for (const entry of this.topics.values()) entry.active = false;
      this.pendingSubscribes.clear();
      if (e.code === REALTIME.closeCodes.sessionRevoked) {
        this.stop();
        this.sessionEndedHandler?.();
        return;
      }
      this.scheduleReconnect();
    };
  }

  private onMessage(msg: ServerMessage): void {
    switch (msg.type) {
      case 'hello':
        this.attempts = 0;
        this.connectionId = msg.connectionId;
        this.userId = msg.userId;
        this.setStatus('open');
        for (const topic of this.topics.keys()) this.sendSubscribe(topic);
        this.startPing();
        break;
      case 'event': {
        const entry = this.topics.get(msg.topic);
        if (entry) for (const l of entry.listeners) l(msg.event, msg.topic);
        break;
      }
      case 'ack': {
        const topic = msg.id ? this.pendingSubscribes.get(msg.id) : undefined;
        if (topic && msg.id) {
          this.pendingSubscribes.delete(msg.id);
          const entry = this.topics.get(topic);
          if (entry) {
            entry.active = true;
            for (const l of entry.ackListeners) l();
          }
        }
        break;
      }
      case 'error': {
        const topic = msg.id ? this.pendingSubscribes.get(msg.id) : undefined;
        if (topic && msg.id) {
          this.pendingSubscribes.delete(msg.id);
          const entry = this.topics.get(topic);
          if (entry) for (const l of entry.errorListeners) l(msg.code);
        }
        break;
      }
      case 'pong':
        if (this.pongTimer) clearTimeout(this.pongTimer);
        this.pongTimer = null;
        break;
      case 'subscription.revoked': {
        const entry = this.topics.get(msg.topic);
        if (entry) {
          entry.active = false;
          for (const l of entry.errorListeners) l('REVOKED');
        }
        break;
      }
      case 'session.revoked':
        this.stop();
        this.sessionEndedHandler?.();
        break;
      default:
        break;
    }
    const handlers = this.handlers.get(msg.type);
    if (handlers) for (const h of handlers) (h as (m: ServerMessage) => void)(msg);
  }

  private startPing(): void {
    if (this.pingTimer) clearInterval(this.pingTimer);
    this.pingTimer = setInterval(() => {
      if (!this.send({ type: 'ping' })) return;
      if (this.pongTimer) return;
      this.pongTimer = setTimeout(() => {
        // No pong: the connection is dead even if the browser has not noticed.
        this.pongTimer = null;
        this.ws?.close(4000, 'ping timeout');
      }, PONG_TIMEOUT_MS);
    }, PING_INTERVAL_MS);
  }

  send(message: ClientMessage): boolean {
    if (!this.ws || this.ws.readyState !== 1 || this.status !== 'open') return false;
    this.ws.send(JSON.stringify(message));
    return true;
  }

  private sendSubscribe(topic: string): void {
    const id = `s${this.nextRequestId++}`;
    if (this.send({ type: 'subscribe', id, topic })) this.pendingSubscribes.set(id, topic);
  }

  /**
   * Listens to a topic. `onActive` runs every time the subscription becomes active
   * (initially and after each reconnect); `onError` when the server refuses it.
   */
  subscribe(
    topic: string,
    listener: TopicListener,
    hooks: { onActive?: () => void; onError?: (code: string) => void } = {},
  ): () => void {
    let entry = this.topics.get(topic);
    const isNew = !entry;
    if (!entry) {
      entry = {
        listeners: new Set(),
        ackListeners: new Set(),
        errorListeners: new Set(),
        active: false,
      };
      this.topics.set(topic, entry);
    }
    entry.listeners.add(listener);
    if (hooks.onActive) entry.ackListeners.add(hooks.onActive);
    if (hooks.onError) entry.errorListeners.add(hooks.onError);
    if (isNew) this.sendSubscribe(topic);
    else if (entry.active) hooks.onActive?.();
    return () => {
      const e = this.topics.get(topic);
      if (!e) return;
      e.listeners.delete(listener);
      if (hooks.onActive) e.ackListeners.delete(hooks.onActive);
      if (hooks.onError) e.errorListeners.delete(hooks.onError);
      if (e.listeners.size === 0) {
        this.topics.delete(topic);
        this.send({ type: 'unsubscribe', topic });
      }
    };
  }

  on<K extends ServerMessage['type']>(
    type: K,
    handler: (msg: Extract<ServerMessage, { type: K }>) => void,
  ): () => void {
    let set = this.handlers.get(type) as HandlerMap[K] | undefined;
    if (!set) {
      set = new Set() as HandlerMap[K];
      this.handlers.set(type, set as Set<(msg: never) => void>);
    }
    set.add(handler);
    return () => {
      set.delete(handler);
    };
  }
}

/** WebSocket endpoint: explicit in development (API on another port), same origin otherwise. */
export function realtimeUrl(): string {
  // Dot access: Next.js inlines NEXT_PUBLIC_* only in this form.
  const configured = process.env.NEXT_PUBLIC_WS_URL;
  if (configured) return configured;
  const { protocol, host } = window.location;
  return `${protocol === 'https:' ? 'wss:' : 'ws:'}//${host}/ws`;
}
