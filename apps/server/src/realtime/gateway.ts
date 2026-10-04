import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { Redis } from 'ioredis';
import type { RawData, WebSocket } from 'ws';
import { and, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import type { Locale } from '@nexus/shared';
import {
  clientMessageSchema,
  formatRoom,
  parseRoom,
  TYPING_TTL_MS,
  WS_CLOSE,
  type ClientMessage,
  type Room,
} from '@nexus/shared/realtime';
import { schema, uuidv7 } from '@nexus/db';
import type { Principal } from '../auth/principal';
import type { AppContext } from '../context';
import { RATE_LIMITS } from '../lib/rate-limit';
import { createCollabService } from '../modules/documents/collab';
import { Connection, type Subscription } from './connection';
import type { DocPeer, DocSyncHandler } from './doc-sync';
import {
  controlChannel,
  encodeRoomEnvelope,
  parseRoomEnvelope,
  roomChannel,
  roomOfChannel,
  type PresenceSnapshot,
  type RoomEnvelope,
} from './envelope';
import { RoomHub } from './hub';
import { FixedWindow, KeyedThrottle } from './limits';
import { PRESENCE_TTL_MS, PresenceStore, samePresence, type PresenceStatus } from './presence';
import { parseControlMessage, type ControlMessage } from './publisher';
import { authorizeRoom, orgContextFor, TYPING_ROOM_KINDS, type OrgContextCache } from './rooms';

/**
 * WebSocket gateway (/ws).
 *
 *  - Authentication: a single-use ticket (POST /api/v1/auth/ws-ticket, Redis `wsticket:<t>`,
 *    consumed with GETDEL) whose session must still be active. Failures close with 4401.
 *  - Rooms: every subscription is authorized against the database with the shared policy;
 *    denials are indistinguishable from unknown rooms. Fan-out goes through one Redis
 *    subscriber per process, subscribed only to rooms local sockets joined.
 *  - Revocation: the control channel re-authorizes / drops subscriptions and closes sockets of
 *    revoked sessions; every subscription is also re-checked periodically.
 *  - Ephemeral signals: typing indicators and org presence travel over the same room channels
 *    with their own envelopes and are never persisted beyond short-lived Redis entries.
 *  - Liveness: protocol ping frames every heartbeat; two missed pongs close the socket (4408).
 *  - Collaborative documents: y-protocols frames are delegated to the DocSyncHandler.
 */

const MAX_SUBSCRIPTIONS_PER_CONNECTION = 200;
const MAX_CONNECTIONS_PER_USER = 32;
/** Orgs a single connection may report presence for. */
const MAX_PRESENCE_ORGS = 50;
/** Messages accepted while the ticket is being verified (the client may send early). */
const PRE_AUTH_BUFFER = 64;
/** Malformed messages tolerated per minute before the socket is closed with 4400. */
const INVALID_MESSAGE_LIMIT = 10;
const INVALID_MESSAGE_WINDOW_MS = 60_000;
/** Startup waits this long for the Redis control subscription (ioredis retries on its own). */
const REDIS_SUBSCRIBE_WAIT_MS = 5_000;
const PRESENCE_THROTTLE_MS = 500;
const PRESENCE_SWEEP_MS = PRESENCE_TTL_MS / 2;
/** A typing signal lasts TYPING_TTL_MS; refreshes within this window are coalesced. */
const TYPING_THROTTLE_MS = Math.floor(TYPING_TTL_MS / 3);
/** Time a closing socket gets to finish the close handshake before it is destroyed. */
const CLOSE_GRACE_MS = 2_000;
/** How long session revocations are remembered for connections still authenticating. */
const REVOCATION_MEMORY_MS = 60_000;
/** Authorization retries when a revocation raced with an in-flight check. */
const MAX_AUTH_ATTEMPTS = 3;

const ticketQuery = z.object({
  ticket: z
    .string()
    .min(16)
    .max(128)
    .regex(/^[A-Za-z0-9_-]+$/),
});
const ticketPayload = z.object({ userId: z.uuid(), sessionId: z.uuid().nullable() });

type AuthOutcome =
  | { ok: true; principal: Principal; sessionId: string }
  | { ok: false; code: number; reason: string };

export interface RealtimeGatewayOptions {
  heartbeatMs: number;
  revalidateMs: number;
  docSync: DocSyncHandler;
}

export class RealtimeGateway {
  private readonly connections = new Set<Connection>();
  private readonly byUser = new Map<string, Set<Connection>>();
  private readonly bySession = new Map<string, Set<Connection>>();
  private readonly cleanups = new Set<Promise<void>>();
  /** Last presence snapshot delivered to local org-room subscribers. */
  private readonly lastPresence = new Map<string, PresenceSnapshot>();
  private readonly namespace: string;
  private readonly controlChannelName: string;
  private readonly presenceStore: PresenceStore;
  private readonly presenceThrottle: KeyedThrottle;
  private subscriber: Redis | null = null;
  private hub: RoomHub<Connection> | null = null;
  private timers: Array<ReturnType<typeof setInterval>> = [];
  private stopping = false;
  private revalidating = false;
  /**
   * Sessions revoked in the last minute. A revocation can arrive while a connection is still
   * authenticating (after its session check, before it is registered); registration consults
   * this so such a socket never outlives its session. (Revoked sessions never become valid
   * again, so remembering them cannot reject a legitimate connection.)
   */
  private readonly recentlyRevoked = new Map<string, number>();

  constructor(
    private readonly ctx: AppContext,
    private readonly options: RealtimeGatewayOptions,
  ) {
    this.namespace = ctx.redis.options.keyPrefix ?? '';
    this.controlChannelName = controlChannel(this.namespace);
    this.presenceStore = new PresenceStore(ctx.redis);
    this.presenceThrottle = new KeyedThrottle(PRESENCE_THROTTLE_MS, (orgId) =>
      this.broadcastPresence(orgId),
    );
  }

  get connectionCount(): number {
    return this.connections.size;
  }

  // ------------------------------------------------------------------------------ lifecycle

  /** Open the subscriber connection and start the periodic jobs (called once the app is ready). */
  async start(): Promise<void> {
    const subscriber = this.ctx.redis.duplicate({ connectionName: 'nexus-api-realtime' });
    subscriber.on('error', (err: Error) =>
      this.ctx.logger.warn({ err: { message: err.message } }, 'redis(realtime) error'),
    );
    subscriber.on('message', (channel: string, payload: string) =>
      this.onRedisMessage(channel, payload),
    );
    this.subscriber = subscriber;
    this.hub = new RoomHub<Connection>(subscriber, this.namespace, this.ctx.logger);
    const subscribed = subscriber.subscribe(this.controlChannelName);
    // Do not block startup forever on Redis; ioredis re-subscribes once it (re)connects.
    const timeout = new Promise<'timeout'>((resolve) =>
      setTimeout(() => resolve('timeout'), REDIS_SUBSCRIBE_WAIT_MS).unref(),
    );
    const result = await Promise.race([subscribed.then(() => 'ok' as const), timeout]).catch(
      (err: unknown) => {
        this.ctx.logger.warn({ err }, 'realtime control subscription failed');
        return 'error' as const;
      },
    );
    if (result === 'timeout') this.ctx.logger.warn('realtime control subscription pending');

    const every = (ms: number, fn: () => void) => {
      const timer = setInterval(fn, ms);
      timer.unref();
      this.timers.push(timer);
    };
    every(this.options.heartbeatMs, () => this.heartbeat());
    every(this.options.revalidateMs, () => {
      this.revalidateAll().catch((err: unknown) =>
        this.ctx.logger.warn({ err }, 'realtime periodic revalidation failed'),
      );
    });
    every(PRESENCE_SWEEP_MS, () => {
      this.sweepPresence().catch((err: unknown) =>
        this.ctx.logger.debug({ err }, 'realtime presence sweep failed'),
      );
    });
  }

  /** Close every socket with 1001 (server going away). */
  closeAll(reason = 'server shutting down'): void {
    this.stopping = true;
    for (const conn of this.connections) conn.close(WS_CLOSE.goingAway, reason);
  }

  async stop(): Promise<void> {
    this.closeAll();
    for (const timer of this.timers) clearInterval(timer);
    this.timers = [];
    this.presenceThrottle.cancelAll();
    // Let clients complete the close handshake, then destroy whatever is left.
    const deadline = Date.now() + CLOSE_GRACE_MS;
    while (this.connections.size > 0 && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    for (const conn of [...this.connections]) {
      conn.socket.terminate();
      this.trackCleanup(conn);
    }
    await Promise.allSettled([...this.cleanups]);
    try {
      await this.options.docSync.close();
    } catch (err) {
      this.ctx.logger.warn({ err }, 'doc sync close failed');
    }
    const subscriber = this.subscriber;
    this.subscriber = null;
    if (subscriber) {
      try {
        await subscriber.quit();
      } catch {
        subscriber.disconnect();
      }
    }
  }

  // ----------------------------------------------------------------------- connection setup

  accept(socket: WebSocket, req: FastifyRequest): void {
    if (this.stopping) {
      socket.close(WS_CLOSE.goingAway, 'server shutting down');
      return;
    }
    let conn: Connection | null = null;
    let closed = false;
    const early: Array<{ data: RawData; isBinary: boolean }> = [];
    socket.on('message', (data: RawData, isBinary: boolean) => {
      if (conn) this.onMessage(conn, data, isBinary);
      else if (early.length < PRE_AUTH_BUFFER) early.push({ data, isBinary });
    });
    socket.on('pong', () => {
      if (!conn) return;
      conn.awaitingPong = false;
      conn.missedPongs = 0;
    });
    socket.once('close', () => {
      closed = true;
      if (conn) this.trackCleanup(conn);
    });

    this.authenticate(req)
      .then((outcome) => {
        if (closed) return;
        if (!outcome.ok) {
          socket.close(outcome.code, outcome.reason);
          return;
        }
        if (this.stopping) {
          socket.close(WS_CLOSE.goingAway, 'server shutting down');
          return;
        }
        if (this.wasRevoked(outcome.sessionId)) {
          socket.close(WS_CLOSE.sessionRevoked, 'session revoked');
          return;
        }
        const established = this.register(socket, outcome.principal, outcome.sessionId);
        conn = established;
        established.send({
          type: 'ready',
          connectionId: established.id,
          userId: established.userId,
          heartbeatMs: this.options.heartbeatMs,
        });
        for (const m of early.splice(0)) this.onMessage(established, m.data, m.isBinary);
      })
      .catch((err: unknown) => {
        this.ctx.logger.error({ err }, 'websocket authentication failed');
        if (!closed) socket.close(1011, 'internal error');
      });
  }

  private async authenticate(req: FastifyRequest): Promise<AuthOutcome> {
    const unauthenticated = (reason: string): AuthOutcome => ({
      ok: false,
      code: WS_CLOSE.unauthenticated,
      reason,
    });
    // Defense in depth against cross-site WebSocket hijacking: browsers always send Origin.
    const origin = req.headers.origin;
    if (typeof origin === 'string' && !this.ctx.env.corsOrigins.includes(origin))
      return { ok: false, code: WS_CLOSE.forbidden, reason: 'origin not allowed' };

    const query = ticketQuery.safeParse(req.query);
    if (!query.success) return unauthenticated('missing or malformed ticket');
    // GETDEL: single use, atomically — a replayed ticket finds nothing.
    const raw = await this.ctx.redis.getdel(`wsticket:${query.data.ticket}`);
    if (!raw) return unauthenticated('invalid or expired ticket');
    let payload: z.infer<typeof ticketPayload>;
    try {
      const parsed = ticketPayload.safeParse(JSON.parse(raw));
      if (!parsed.success) return unauthenticated('invalid ticket');
      payload = parsed.data;
    } catch {
      return unauthenticated('invalid ticket');
    }
    if (!payload.sessionId) return unauthenticated('ticket is not bound to a session');

    const [row] = await this.ctx.db
      .select({
        revokedAt: schema.sessions.revokedAt,
        expiresAt: schema.sessions.expiresAt,
        userId: schema.users.id,
        email: schema.users.email,
        name: schema.users.name,
        emailVerifiedAt: schema.users.emailVerifiedAt,
        locale: schema.users.locale,
        timezone: schema.users.timezone,
        deletedAt: schema.users.deletedAt,
      })
      .from(schema.sessions)
      .innerJoin(schema.users, eq(schema.users.id, schema.sessions.userId))
      .where(
        and(eq(schema.sessions.id, payload.sessionId), eq(schema.sessions.userId, payload.userId)),
      )
      .limit(1);
    if (!row || row.deletedAt || row.revokedAt) return unauthenticated('session is not active');
    if (row.expiresAt <= this.ctx.clock.now()) return unauthenticated('session expired');

    const limited = await this.ctx.rateLimiter.consume(RATE_LIMITS.wsConnectUser, row.userId);
    const open = this.byUser.get(row.userId)?.size ?? 0;
    if (!limited.allowed || open >= MAX_CONNECTIONS_PER_USER) {
      this.ctx.metrics.rateLimitedTotal.inc({ rule: RATE_LIMITS.wsConnectUser.name });
      return { ok: false, code: WS_CLOSE.rateLimited, reason: 'too many connections' };
    }
    return {
      ok: true,
      sessionId: payload.sessionId,
      principal: {
        userId: row.userId,
        email: row.email,
        name: row.name,
        emailVerified: row.emailVerifiedAt !== null,
        locale: row.locale as Locale,
        timezone: row.timezone,
        sessionId: payload.sessionId,
        apiKey: null,
        via: 'bearer',
      },
    };
  }

  private register(socket: WebSocket, principal: Principal, sessionId: string): Connection {
    const conn = new Connection(
      uuidv7(),
      socket,
      principal,
      sessionId,
      new FixedWindow(RATE_LIMITS.wsMessage.limit, RATE_LIMITS.wsMessage.windowMs),
      new FixedWindow(INVALID_MESSAGE_LIMIT, INVALID_MESSAGE_WINDOW_MS),
      this.ctx.metrics,
    );
    this.connections.add(conn);
    addTo(this.byUser, conn.userId, conn);
    addTo(this.bySession, sessionId, conn);
    this.ctx.metrics.wsConnections.inc();
    return conn;
  }

  private trackCleanup(conn: Connection): void {
    if (!this.connections.has(conn)) return;
    const done = this.cleanup(conn).catch((err: unknown) =>
      this.ctx.logger.warn({ err }, 'realtime connection cleanup failed'),
    );
    this.cleanups.add(done);
    void done.finally(() => this.cleanups.delete(done));
  }

  private async cleanup(conn: Connection): Promise<void> {
    if (!this.connections.delete(conn)) return;
    conn.closed = true;
    removeFrom(this.byUser, conn.userId, conn);
    removeFrom(this.bySession, conn.sessionId, conn);
    this.ctx.metrics.wsConnections.dec();
    const leaving: Array<Promise<void>> = [];
    for (const sub of conn.subscriptions.values()) {
      this.hub?.leave(sub.room, conn);
      if (sub.peer) leaving.push(this.leaveDoc(sub.id, conn.id));
    }
    conn.subscriptions.clear();
    const orgs = [...conn.presence.keys()];
    conn.presence.clear();
    await Promise.allSettled([
      ...leaving,
      ...orgs.map(async (orgId) => {
        await this.presenceStore.remove(orgId, conn.userId, conn.id);
        if (!this.stopping) this.presenceThrottle.schedule(orgId);
      }),
    ]);
  }

  // -------------------------------------------------------------------------- inbound frames

  private onMessage(conn: Connection, data: RawData, isBinary: boolean): void {
    if (conn.closed) return;
    const now = Date.now();
    if (this.ctx.env.RATE_LIMIT_ENABLED && !conn.messageWindow.hit(now)) {
      this.ctx.metrics.rateLimitedTotal.inc({ rule: RATE_LIMITS.wsMessage.name });
      conn.close(WS_CLOSE.rateLimited, 'rate limited');
      return;
    }
    if (isBinary) {
      this.rejectMessage(conn, undefined, 'Binary frames are not supported');
      return;
    }
    let json: unknown;
    try {
      json = JSON.parse(rawToString(data));
    } catch {
      this.rejectMessage(conn, undefined, 'Malformed JSON');
      return;
    }
    const parsed = clientMessageSchema.safeParse(json);
    if (!parsed.success) {
      this.rejectMessage(conn, correlationIdOf(json), 'Invalid message');
      return;
    }
    const msg = parsed.data;
    this.ctx.metrics.wsMessagesTotal.inc({ direction: 'in', type: msg.type });
    if (msg.type === 'ping') {
      conn.send(msg.t !== undefined ? { type: 'pong', t: msg.t } : { type: 'pong' });
      return;
    }
    const accepted = conn.enqueue(
      () => this.handle(conn, msg),
      (err) => this.onHandlerError(conn, msg, err),
    );
    if (!accepted) conn.close(WS_CLOSE.rateLimited, 'too many pending messages');
  }

  private rejectMessage(conn: Connection, id: string | undefined, message: string): void {
    this.ctx.metrics.wsMessagesTotal.inc({ direction: 'in', type: 'invalid' });
    conn.send({ type: 'error', ...(id ? { id } : {}), code: 'bad_request', message });
    if (!conn.invalidWindow.hit(Date.now()))
      conn.close(WS_CLOSE.badMessage, 'too many invalid messages');
  }

  private onHandlerError(conn: Connection, msg: ClientMessage, err: unknown): void {
    this.ctx.logger.error({ err, type: msg.type }, 'realtime message handling failed');
    const id = msg.type === 'subscribe' || msg.type === 'unsubscribe' ? msg.id : undefined;
    conn.send({
      type: 'error',
      ...(id ? { id } : {}),
      code: 'internal_error',
      message: 'Internal error',
    });
  }

  private async handle(conn: Connection, msg: ClientMessage): Promise<void> {
    switch (msg.type) {
      case 'subscribe':
        return this.subscribe(conn, msg.id, msg.room);
      case 'unsubscribe':
        return this.unsubscribe(conn, msg.room);
      case 'typing':
        return this.typing(conn, msg.room);
      case 'presence':
        return this.reportPresence(conn, msg.orgId.toLowerCase(), msg.status);
      case 'doc.sync':
      case 'doc.awareness':
        return this.docMessage(conn, msg.type, msg.docId.toLowerCase(), msg.data);
      case 'ping':
        return;
    }
  }

  /** Run `check` until no revocation pass started while it was running (bounded). */
  private async stable<T>(conn: Connection, check: () => Promise<T>): Promise<T> {
    let result: T;
    let attempts = 0;
    for (;;) {
      const generation = conn.generation;
      result = await check();
      attempts += 1;
      if (generation === conn.generation || attempts >= MAX_AUTH_ATTEMPTS) return result;
    }
  }

  private async subscribe(conn: Connection, id: string, rawRoom: string): Promise<void> {
    const room = parseRoom(rawRoom);
    if (!room) {
      conn.send({ type: 'error', id, code: 'bad_request', message: 'Invalid room' });
      return;
    }
    const key = formatRoom(room.kind, room.id);
    if (conn.subscriptions.has(key)) {
      conn.send({ type: 'subscribed', id, room: key });
      return;
    }
    if (conn.subscriptions.size >= MAX_SUBSCRIPTIONS_PER_CONNECTION) {
      conn.send({
        type: 'error',
        id,
        code: 'unprocessable',
        message: `At most ${MAX_SUBSCRIPTIONS_PER_CONNECTION} subscriptions per connection`,
      });
      return;
    }
    const grant = await this.stable(conn, () => authorizeRoom(this.ctx.db, conn.principal, room));
    if (conn.closed) return;
    if (!grant) {
      conn.send({ type: 'error', id, code: 'not_found', message: 'Room not found' });
      return;
    }
    const sub: Subscription = {
      room: key,
      kind: room.kind,
      id: room.id,
      orgId: grant.orgId,
      canType: grant.canType,
      peer: null,
      lastTypingAt: 0,
    };
    if (room.kind === 'doc' && grant.org)
      sub.peer = this.docPeer(conn, room.id, grant.org, grant.canEdit);
    // Registered before the (async) Redis join so a concurrent revocation or disconnect sees it.
    const hub = this.hub;
    if (!hub) throw new Error('realtime gateway is not started');
    conn.subscriptions.set(key, sub);
    try {
      await hub.join(key, conn);
    } catch (err) {
      if (conn.subscriptions.get(key) === sub) conn.subscriptions.delete(key);
      throw err;
    }
    if (conn.closed || conn.subscriptions.get(key) !== sub) return;
    conn.send({ type: 'subscribed', id, room: key });

    if (sub.peer) {
      await this.options.docSync.join(room.id, sub.peer);
      // Revoked or disconnected while joining: make sure the engine forgets this peer.
      if (conn.closed || conn.subscriptions.get(key) !== sub) await this.leaveDoc(room.id, conn.id);
    } else if (room.kind === 'org') {
      const snapshot = await this.presenceStore.snapshot(room.id, this.now());
      if (conn.subscriptions.get(key) === sub) conn.send({ type: 'presence', ...snapshot });
    }
  }

  private docPeer(conn: Connection, docId: string, org: DocPeer['org'], canEdit: boolean): DocPeer {
    const key = formatRoom('doc', docId);
    const peer: DocPeer = {
      connectionId: conn.id,
      userId: conn.userId,
      org,
      canEdit,
      send: (message) => {
        // Only while this exact subscription is live: never after revocation or a resubscribe.
        if (conn.subscriptions.get(key)?.peer === peer) conn.send(message);
      },
    };
    return peer;
  }

  private async unsubscribe(conn: Connection, rawRoom: string): Promise<void> {
    const room = parseRoom(rawRoom);
    if (!room) return;
    const key = formatRoom(room.kind, room.id);
    const sub = conn.subscriptions.get(key);
    if (sub) this.removeSubscription(conn, sub);
    conn.send({ type: 'unsubscribed', room: key, reason: 'client' });
  }

  private removeSubscription(conn: Connection, sub: Subscription): void {
    if (conn.subscriptions.get(sub.room) !== sub) return;
    conn.subscriptions.delete(sub.room);
    this.hub?.leave(sub.room, conn);
    if (sub.peer) void this.leaveDoc(sub.id, conn.id);
  }

  private dropSubscription(conn: Connection, sub: Subscription): void {
    if (conn.subscriptions.get(sub.room) !== sub) return;
    this.removeSubscription(conn, sub);
    conn.send({ type: 'unsubscribed', room: sub.room, reason: 'revoked' });
  }

  private async leaveDoc(docId: string, connectionId: string): Promise<void> {
    try {
      await this.options.docSync.leave(docId, connectionId);
    } catch (err) {
      this.ctx.logger.warn({ err, docId }, 'doc sync leave failed');
    }
  }

  private async typing(conn: Connection, rawRoom: string): Promise<void> {
    const room = parseRoom(rawRoom);
    if (!room) return;
    const key = formatRoom(room.kind, room.id);
    if (!TYPING_ROOM_KINDS.has(room.kind)) {
      conn.send({
        type: 'error',
        code: 'bad_request',
        message: 'Typing indicators are only supported in channel, issue and doc rooms',
      });
      return;
    }
    const sub = conn.subscriptions.get(key);
    if (!sub) {
      conn.send({ type: 'error', code: 'not_found', message: 'Not subscribed to this room' });
      return;
    }
    if (!sub.canType) {
      conn.send({ type: 'error', code: 'forbidden', message: 'You cannot post in this room' });
      return;
    }
    const now = this.now();
    if (now - sub.lastTypingAt < TYPING_THROTTLE_MS) return;
    sub.lastTypingAt = now;
    await this.publishEnvelope({
      room: key,
      typing: { userId: conn.userId, expiresAt: now + TYPING_TTL_MS, origin: conn.id },
    });
  }

  private async reportPresence(
    conn: Connection,
    orgId: string,
    status: PresenceStatus,
  ): Promise<void> {
    const previous = conn.presence.get(orgId);
    if (previous === undefined) {
      if (conn.presence.size >= MAX_PRESENCE_ORGS) {
        conn.send({ type: 'error', code: 'unprocessable', message: 'Too many organizations' });
        return;
      }
      const org = await this.stable(conn, () => orgContextFor(this.ctx.db, conn.principal, orgId));
      if (conn.closed) return;
      if (!org) {
        conn.send({ type: 'error', code: 'not_found', message: 'Organization not found' });
        return;
      }
    }
    conn.presence.set(orgId, status);
    await this.presenceStore.set(orgId, conn.userId, conn.id, status, this.now());
    if (previous !== status) this.presenceThrottle.schedule(orgId);
  }

  private removePresence(conn: Connection, orgId: string): void {
    if (!conn.presence.delete(orgId)) return;
    this.presenceStore
      .remove(orgId, conn.userId, conn.id)
      .then(() => this.presenceThrottle.schedule(orgId))
      .catch((err: unknown) => this.ctx.logger.warn({ err }, 'presence removal failed'));
  }

  private async docMessage(
    conn: Connection,
    type: 'doc.sync' | 'doc.awareness',
    docId: string,
    data: string,
  ): Promise<void> {
    const sub = conn.subscriptions.get(formatRoom('doc', docId));
    if (!sub?.peer) {
      conn.send({ type: 'error', code: 'not_found', message: 'Not subscribed to this document' });
      return;
    }
    if (type === 'doc.sync') await this.options.docSync.handleSync(docId, sub.peer, data);
    else await this.options.docSync.handleAwareness(docId, sub.peer, data);
  }

  // ------------------------------------------------------------------------- Redis fan-out

  private async publishEnvelope(envelope: RoomEnvelope): Promise<void> {
    await this.ctx.redis.publish(
      roomChannel(this.namespace, envelope.room),
      encodeRoomEnvelope(envelope),
    );
  }

  private onRedisMessage(channel: string, payload: string): void {
    if (channel === this.controlChannelName) {
      const message = parseControlMessage(payload);
      if (message) this.handleControl(message);
      return;
    }
    const room = roomOfChannel(this.namespace, channel);
    if (!room) return;
    const members = this.hub?.get(room);
    if (!members || members.size === 0) return;
    const envelope = parseRoomEnvelope(payload, room);
    if (!envelope) {
      this.ctx.logger.debug({ room }, 'dropped malformed realtime envelope');
      return;
    }
    if ('event' in envelope) {
      const data = JSON.stringify({ type: 'event', room, event: envelope.event });
      for (const conn of [...members]) conn.sendRaw('event', data);
    } else if ('typing' in envelope) {
      const { userId, expiresAt } = envelope.typing;
      if (expiresAt <= this.now()) return;
      const data = JSON.stringify({ type: 'typing', room, userId, expiresAt });
      for (const conn of [...members]) if (conn.userId !== userId) conn.sendRaw('typing', data);
    } else {
      this.deliverPresence(envelope.presence, members);
    }
  }

  private deliverPresence(snapshot: PresenceSnapshot, members: ReadonlySet<Connection>): void {
    if (samePresence(this.lastPresence.get(snapshot.orgId), snapshot)) return;
    this.lastPresence.set(snapshot.orgId, snapshot);
    const data = JSON.stringify({ type: 'presence', ...snapshot });
    for (const conn of [...members]) conn.sendRaw('presence', data);
  }

  private broadcastPresence(orgId: string): void {
    this.presenceStore
      .snapshot(orgId, this.now())
      .then((snapshot) =>
        this.publishEnvelope({ room: formatRoom('org', orgId), presence: snapshot }),
      )
      .catch((err: unknown) => this.ctx.logger.warn({ err, orgId }, 'presence broadcast failed'));
  }

  /** Expire presence of vanished connections (crashed instances) for locally watched orgs. */
  private async sweepPresence(): Promise<void> {
    if (!this.hub) return;
    for (const room of [...this.hub.rooms()]) {
      const parsed = parseRoom(room);
      if (parsed?.kind !== 'org') continue;
      const snapshot = await this.presenceStore.snapshot(parsed.id, this.now());
      const members = this.hub.get(room);
      if (members) this.deliverPresence(snapshot, members);
    }
    for (const orgId of this.lastPresence.keys())
      if (!this.hub.get(formatRoom('org', orgId))) this.lastPresence.delete(orgId);
  }

  // ---------------------------------------------------------------------------- revocation

  handleControl(message: ControlMessage): void {
    switch (message.type) {
      case 'revalidate':
        for (const conn of [...(this.byUser.get(message.userId) ?? [])]) {
          this.revalidate(conn, message.orgId).catch((err: unknown) =>
            this.ctx.logger.warn({ err }, 'realtime revalidation failed'),
          );
        }
        return;
      case 'revalidate_room':
        for (const conn of [...(this.hub?.get(message.room) ?? [])]) {
          this.revalidate(conn, message.orgId).catch((err: unknown) =>
            this.ctx.logger.warn({ err }, 'realtime revalidation failed'),
          );
        }
        return;
      case 'session_revoked':
        this.markRevoked(message.sessionId);
        for (const conn of [...(this.bySession.get(message.sessionId) ?? [])])
          conn.close(WS_CLOSE.sessionRevoked, 'session revoked');
        return;
      case 'user_revoked':
        for (const conn of [...(this.byUser.get(message.userId) ?? [])])
          conn.close(WS_CLOSE.sessionRevoked, 'user revoked');
        return;
      case 'org_revoked':
        for (const conn of this.connections) {
          conn.generation += 1;
          for (const sub of [...conn.subscriptions.values()])
            if (sub.orgId === message.orgId) this.dropSubscription(conn, sub);
          this.removePresence(conn, message.orgId);
        }
        this.lastPresence.delete(message.orgId);
        this.presenceStore
          .clear(message.orgId)
          .catch((err: unknown) => this.ctx.logger.debug({ err }, 'presence clear failed'));
        return;
    }
  }

  /**
   * Re-authorize the subscriptions (and presence) of one connection — all orgs, or only `orgId`.
   * Failing subscriptions are dropped with `unsubscribed` / `revoked`; passing ones get their
   * capabilities (typing, document editing) refreshed. Transient errors keep the subscription.
   */
  async revalidate(conn: Connection, orgId?: string): Promise<void> {
    conn.generation += 1;
    const cache: OrgContextCache = new Map();
    const subs = [...conn.subscriptions.values()].filter(
      (s) => s.orgId !== null && (orgId === undefined || s.orgId === orgId),
    );
    for (const sub of subs) {
      if (conn.closed) return;
      const room: Room = { kind: sub.kind, id: sub.id };
      let grant;
      try {
        grant = await authorizeRoom(this.ctx.db, conn.principal, room, cache);
      } catch (err) {
        this.ctx.logger.warn({ err, room: sub.room }, 'realtime revalidation check failed');
        continue;
      }
      if (conn.subscriptions.get(sub.room) !== sub) continue;
      if (!grant) {
        this.dropSubscription(conn, sub);
        continue;
      }
      sub.canType = grant.canType;
      if (sub.peer && grant.org) {
        sub.peer.canEdit = grant.canEdit;
        sub.peer.org = grant.org;
      }
    }
    for (const presenceOrg of [...conn.presence.keys()]) {
      if (orgId !== undefined && presenceOrg !== orgId) continue;
      try {
        const org = await orgContextFor(this.ctx.db, conn.principal, presenceOrg, cache);
        if (!org) this.removePresence(conn, presenceOrg);
      } catch (err) {
        this.ctx.logger.warn({ err }, 'realtime presence revalidation failed');
      }
    }
  }

  /**
   * Periodic safety net (missed control messages, expired sessions): close sockets whose session
   * ended and re-authorize every subscription. Connections are processed one at a time to keep
   * the database load flat.
   */
  async revalidateAll(): Promise<void> {
    if (this.revalidating) return;
    this.revalidating = true;
    try {
      const conns = [...this.connections];
      const status = await this.sessionStatus([...new Set(conns.map((c) => c.sessionId))]);
      for (const conn of conns) {
        if (conn.closed) continue;
        const state = status.get(conn.sessionId) ?? 'revoked';
        if (state === 'revoked') {
          conn.close(WS_CLOSE.sessionRevoked, 'session revoked');
          continue;
        }
        if (state === 'expired') {
          conn.close(WS_CLOSE.unauthenticated, 'session expired');
          continue;
        }
        await this.revalidate(conn);
      }
    } finally {
      this.revalidating = false;
    }
  }

  private async sessionStatus(
    sessionIds: string[],
  ): Promise<Map<string, 'active' | 'expired' | 'revoked'>> {
    const result = new Map<string, 'active' | 'expired' | 'revoked'>();
    const now = this.ctx.clock.now();
    for (let i = 0; i < sessionIds.length; i += 500) {
      const chunk = sessionIds.slice(i, i + 500);
      const rows = await this.ctx.db
        .select({
          id: schema.sessions.id,
          revokedAt: schema.sessions.revokedAt,
          expiresAt: schema.sessions.expiresAt,
          deletedAt: schema.users.deletedAt,
        })
        .from(schema.sessions)
        .innerJoin(schema.users, eq(schema.users.id, schema.sessions.userId))
        .where(inArray(schema.sessions.id, chunk));
      for (const r of rows) {
        result.set(
          r.id,
          r.revokedAt || r.deletedAt ? 'revoked' : r.expiresAt <= now ? 'expired' : 'active',
        );
      }
    }
    return result;
  }

  private markRevoked(sessionId: string): void {
    const now = Date.now();
    for (const [id, at] of this.recentlyRevoked)
      if (now - at > REVOCATION_MEMORY_MS) this.recentlyRevoked.delete(id);
    this.recentlyRevoked.set(sessionId, now);
  }

  private wasRevoked(sessionId: string): boolean {
    const at = this.recentlyRevoked.get(sessionId);
    return at !== undefined && Date.now() - at <= REVOCATION_MEMORY_MS;
  }

  // ------------------------------------------------------------------------------ heartbeat

  private heartbeat(): void {
    const touches: Array<{
      orgId: string;
      userId: string;
      connectionId: string;
      status: PresenceStatus;
    }> = [];
    for (const conn of this.connections) {
      if (!conn.isOpen) continue;
      if (conn.awaitingPong) {
        conn.missedPongs += 1;
        if (conn.missedPongs >= 2) {
          conn.close(WS_CLOSE.heartbeatTimeout, 'heartbeat timeout');
          // A dead peer never completes the close handshake.
          setTimeout(() => conn.socket.terminate(), CLOSE_GRACE_MS).unref();
          continue;
        }
      }
      conn.awaitingPong = true;
      try {
        conn.socket.ping();
      } catch {
        conn.socket.terminate();
        continue;
      }
      for (const [orgId, status] of conn.presence)
        touches.push({ orgId, userId: conn.userId, connectionId: conn.id, status });
    }
    this.presenceStore
      .touch(touches, this.now())
      .catch((err: unknown) => this.ctx.logger.debug({ err }, 'presence refresh failed'));
  }

  private now(): number {
    return this.ctx.clock.now().getTime();
  }
}

function addTo<K, V>(map: Map<K, Set<V>>, key: K, value: V): void {
  let set = map.get(key);
  if (!set) {
    set = new Set();
    map.set(key, set);
  }
  set.add(value);
}

function removeFrom<K, V>(map: Map<K, Set<V>>, key: K, value: V): void {
  const set = map.get(key);
  if (!set) return;
  set.delete(value);
  if (set.size === 0) map.delete(key);
}

function rawToString(data: RawData): string {
  if (Buffer.isBuffer(data)) return data.toString('utf8');
  if (Array.isArray(data)) return Buffer.concat(data).toString('utf8');
  return Buffer.from(data).toString('utf8');
}

/** Echo a client correlation id on validation errors when it looks like one. */
function correlationIdOf(value: unknown): string | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const id = (value as { id?: unknown }).id;
  return typeof id === 'string' && id.length > 0 && id.length <= 64 ? id : undefined;
}

declare module 'fastify' {
  interface FastifyInstance {
    realtimeGateway: RealtimeGateway;
  }
}

/**
 * `preClose` for @fastify/websocket (app.ts): close every socket with 1001 "going away" before
 * the HTTP server stops, so clients reconnect (to another instance) instead of treating the
 * disconnect as an error.
 */
export function closeWebSocketsGoingAway(this: FastifyInstance, done: () => void): void {
  if (this.hasDecorator('realtimeGateway')) this.realtimeGateway.closeAll();
  for (const client of this.websocketServer.clients)
    client.close(WS_CLOSE.goingAway, 'server shutting down');
  this.websocketServer.close();
  done();
}

/** WebSocket gateway mounted at /ws. */
export async function registerRealtimeGateway(
  app: FastifyInstance,
  ctx: AppContext,
): Promise<void> {
  const gateway = new RealtimeGateway(ctx, {
    heartbeatMs: ctx.env.WS_HEARTBEAT_INTERVAL_MS,
    revalidateMs: ctx.env.WS_REVALIDATE_INTERVAL_MS,
    docSync: createCollabService(ctx),
  });
  app.decorate('realtimeGateway', gateway);
  app.get('/ws', { websocket: true }, (socket, req) => gateway.accept(socket, req));
  app.addHook('onReady', () => gateway.start());
  app.addHook('onClose', () => gateway.stop());
}
