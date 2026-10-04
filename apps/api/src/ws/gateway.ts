import type { IncomingMessage } from 'node:http';
import type { Duplex } from 'node:stream';
import { randomUUID } from 'node:crypto';
import {
  accessibleSpaceIds,
  accessibleTeamIds,
  createRedis,
  loadPrincipal,
  RATE_LIMITS,
  realtimeEvent,
  unsignValue,
  type ControlMessage,
  type CoreRuntime,
  type OrgContext,
  type services,
} from '@nexus/core';
import {
  clientMessageSchema,
  parseTopic,
  REALTIME,
  type RealtimeEvent,
  type ServerMessage,
} from '@nexus/shared';
import type { FastifyInstance } from 'fastify';
import { WebSocketServer, type WebSocket } from 'ws';
import { z } from 'zod';
import { COOKIE_ACCESS } from '../http/auth.js';
import type { ControlBus } from '../realtime/bus.js';
import { PresenceStore } from '../realtime/presence.js';
import { RedisBus } from '../realtime/redis-bus.js';
import { authorizeTopic } from '../realtime/topics.js';
import { CollabHub, type CollabConn } from './collab.js';

/*
 * WebSocket gateway (`/ws?org=<slug|id>`).
 *
 * Connection security:
 *  - Origin must be the app origin (or an allowed CORS origin): blocks cross-site
 *    WebSocket hijacking with ambient cookies.
 *  - Authenticated by the session cookie, or by a short-lived signed ticket for clients
 *    without cookies; the session is re-validated periodically and on revocation.
 *  - Bound to one organization the user belongs to.
 *
 * Every subscription is authorized (see topics.ts) and re-authorized when permissions
 * change; every event is additionally filtered by the team/space it concerns, so an
 * event about a private team never reaches a socket that cannot read that team, even
 * on broader topics (project, org).
 */

interface Subscription {
  canWrite: boolean;
}

interface Conn extends CollabConn {
  ws: WebSocket;
  sessionId: string;
  ctx: OrgContext;
  subscriptions: Map<string, Subscription>;
  readableTeams: Set<string>;
  readableSpaces: Set<string>;
  alive: boolean;
  window: { start: number; count: number };
  typingAt: Map<string, number>;
  reauthorizing: Promise<void> | null;
}

export interface RealtimeAttachment {
  close(): Promise<void>;
  stats(): { connections: number; topics: number; documents: number };
}

const SESSION_RECHECK_MS = 60_000;
const ACCESS_REFRESH_MS = 60_000;

function deny(socket: Duplex, status: number, reason: string): void {
  socket.write(`HTTP/1.1 ${status} ${reason}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
  socket.destroy();
}

function cookieValue(header: string | undefined, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return null;
}

const ticketSchema = z.object({
  u: z.uuid(),
  s: z.uuid(),
  n: z.string().min(8).max(64),
  exp: z.number(),
});

export async function attachRealtime(opts: {
  app: FastifyInstance;
  runtime: CoreRuntime;
  validator: services.sessions.SessionValidator;
  bus: ControlBus;
}): Promise<RealtimeAttachment> {
  const { app, runtime, validator, bus } = opts;
  const deps = runtime.deps;
  const config = deps.config;
  const logger = deps.logger.child({ component: 'realtime' });
  const allowedOrigins = new Set([config.appUrl, ...config.cors.origins]);
  const redisBus = new RedisBus(
    createRedis(config.redisUrl, 'subscriber', logger),
    createRedis(config.redisUrl, 'publisher', logger),
    bus,
    logger,
  );
  const presence = new PresenceStore(deps.redis);
  const collab = new CollabHub(deps, redisBus);
  const connections = new Set<Conn>();
  const byTopic = new Map<string, Set<Conn>>();
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: REALTIME.maxMessageBytes,
    perMessageDeflate: false,
  });

  const send = (conn: Conn, message: ServerMessage) => {
    if (conn.ws.readyState === conn.ws.OPEN) {
      conn.ws.send(JSON.stringify(message));
      deps.metrics.increment('ws_messages_total', { direction: 'out', type: message.type });
    }
  };

  // ------------------------------------------------------------------ fan-out
  function visible(conn: Conn, event: RealtimeEvent): boolean {
    const d = event.data as { teamId?: unknown; spaceId?: unknown; issue?: { teamId?: unknown } };
    const teamId =
      typeof d.teamId === 'string'
        ? d.teamId
        : typeof d.issue?.teamId === 'string'
          ? d.issue.teamId
          : null;
    if (teamId && !conn.readableTeams.has(teamId)) return false;
    if (typeof d.spaceId === 'string' && !conn.readableSpaces.has(d.spaceId)) return false;
    return true;
  }

  async function onTopicEvent(topic: string, event: RealtimeEvent): Promise<void> {
    const subscribers = byTopic.get(topic);
    if (!subscribers?.size) return;
    if (event.type === 'typing') {
      const d = event.data as { channelId: string; threadId?: string; userId: string };
      for (const conn of subscribers) {
        if (conn.userId !== d.userId)
          send(conn, {
            type: 'typing',
            channelId: d.channelId,
            ...(d.threadId ? { threadId: d.threadId } : {}),
            userId: d.userId,
            expiresInMs: REALTIME.typingTtlMs,
          });
      }
      return;
    }
    if (event.type === 'presence.changed') {
      const d = event.data as { userId: string; status: 'online' | 'away' | 'offline' };
      const online = await presence.online(event.orgId);
      for (const conn of subscribers)
        send(conn, {
          type: 'presence',
          orgId: event.orgId,
          online,
          changed: { userId: d.userId, status: d.status },
        });
      return;
    }
    if (event.type === 'doc.update' && topic.startsWith('document:')) {
      const d = event.data as { documentId: string; update: string };
      collab.applyServerUpdate(d.documentId, d.update);
    }
    for (const conn of subscribers) {
      if (visible(conn, event)) send(conn, { type: 'event', topic, event });
    }
  }

  // ------------------------------------------------------------------ subscriptions
  async function subscribe(conn: Conn, topic: string, requestId?: string): Promise<void> {
    const parsed = parseTopic(topic);
    if (!parsed)
      return send(conn, {
        type: 'error',
        ...(requestId ? { id: requestId } : {}),
        code: 'INVALID_TOPIC',
        message: 'Unknown topic',
      });
    const normalized = `${parsed.kind}:${parsed.id}`;
    if (
      !conn.subscriptions.has(normalized) &&
      conn.subscriptions.size >= REALTIME.maxSubscriptionsPerConnection
    ) {
      return send(conn, {
        type: 'error',
        ...(requestId ? { id: requestId } : {}),
        code: 'TOO_MANY_SUBSCRIPTIONS',
        message: 'Subscription limit reached',
      });
    }
    const decision = await authorizeTopic(deps, conn.ctx, parsed);
    if (!decision.ok)
      return send(conn, {
        type: 'error',
        ...(requestId ? { id: requestId } : {}),
        code: decision.code,
        message: decision.code === 'NOT_FOUND' ? 'Not found' : 'Not allowed',
      });
    const fresh = !conn.subscriptions.has(normalized);
    conn.subscriptions.set(normalized, { canWrite: decision.canWrite });
    if (fresh) {
      let set = byTopic.get(normalized);
      if (!set) {
        set = new Set();
        byTopic.set(normalized, set);
      }
      set.add(conn);
      await redisBus.subscribeTopic(normalized);
    }
    if (parsed.kind === 'document') await collab.join(conn, parsed.id, decision.canWrite);
    send(conn, { type: 'ack', ...(requestId ? { id: requestId } : {}), topic: normalized });
    if (parsed.kind === 'org')
      send(conn, {
        type: 'presence',
        orgId: conn.orgId,
        online: await presence.online(conn.orgId),
      });
  }

  async function unsubscribe(conn: Conn, topic: string): Promise<void> {
    if (!conn.subscriptions.delete(topic)) return;
    const set = byTopic.get(topic);
    set?.delete(conn);
    if (set && set.size === 0) byTopic.delete(topic);
    await redisBus.unsubscribeTopic(topic);
    const parsed = parseTopic(topic);
    if (parsed?.kind === 'document') collab.leave(conn, parsed.id);
  }

  async function refreshAccess(conn: Conn): Promise<void> {
    const [teams, spaces] = await Promise.all([
      accessibleTeamIds(deps.db, conn.ctx.principal),
      accessibleSpaceIds(deps.db, conn.ctx.principal),
    ]);
    conn.readableTeams = new Set(teams);
    conn.readableSpaces = new Set(spaces);
  }

  /** Re-checks membership, visibility caches and every subscription after a permission change. */
  function reauthorize(conn: Conn): Promise<void> {
    if (conn.reauthorizing) return conn.reauthorizing;
    conn.reauthorizing = (async () => {
      const loaded = await loadPrincipal(deps.db, conn.userId, conn.orgId);
      if (!loaded) {
        for (const topic of [...conn.subscriptions.keys()])
          send(conn, { type: 'subscription.revoked', topic, reason: 'membership_removed' });
        conn.ws.close(REALTIME.closeCodes.forbiddenOrigin, 'membership removed');
        return;
      }
      conn.ctx = { ...conn.ctx, principal: loaded.principal };
      await refreshAccess(conn);
      for (const topic of [...conn.subscriptions.keys()]) {
        const parsed = parseTopic(topic);
        const decision = parsed
          ? await authorizeTopic(deps, conn.ctx, parsed)
          : ({ ok: false, code: 'NOT_FOUND' } as const);
        if (!decision.ok) {
          await unsubscribe(conn, topic);
          send(conn, { type: 'subscription.revoked', topic, reason: 'permission_changed' });
        } else {
          const sub = conn.subscriptions.get(topic);
          if (sub) sub.canWrite = decision.canWrite;
          if (parsed?.kind === 'document') collab.setWritable(conn, parsed.id, decision.canWrite);
        }
      }
    })()
      .catch((err: unknown) =>
        logger.warn({ err, connectionId: conn.id }, 'reauthorization failed'),
      )
      .finally(() => {
        conn.reauthorizing = null;
      });
    return conn.reauthorizing;
  }

  function closeConn(conn: Conn, code: number, reason: string, notify?: ServerMessage): void {
    if (notify) send(conn, notify);
    conn.ws.close(code, reason);
  }

  bus.on('control', (m: ControlMessage) => {
    for (const conn of connections) {
      if (m.type === 'session.revoked' && m.sessionIds.includes(conn.sessionId))
        closeConn(conn, REALTIME.closeCodes.sessionRevoked, 'session revoked', {
          type: 'session.revoked',
        });
      else if (
        m.type === 'user.sessions_revoked' &&
        m.userId === conn.userId &&
        conn.sessionId !== m.exceptSessionId
      )
        closeConn(conn, REALTIME.closeCodes.sessionRevoked, 'session revoked', {
          type: 'session.revoked',
        });
      else if (
        m.type === 'authz.changed' &&
        m.orgId === conn.orgId &&
        (m.userIds === 'all' || m.userIds.includes(conn.userId))
      )
        void reauthorize(conn);
    }
  });

  // ------------------------------------------------------------------ messages
  function overBudget(conn: Conn): boolean {
    const now = Date.now();
    const windowMs = RATE_LIMITS.wsMessages.windowSeconds * 1000;
    if (now - conn.window.start >= windowMs) conn.window = { start: now, count: 0 };
    conn.window.count += 1;
    return conn.window.count > RATE_LIMITS.wsMessages.limit;
  }

  async function onMessage(conn: Conn, raw: string): Promise<void> {
    if (overBudget(conn)) {
      send(conn, { type: 'error', code: 'RATE_LIMITED', message: 'Too many messages' });
      if (conn.window.count > RATE_LIMITS.wsMessages.limit * 2)
        conn.ws.close(REALTIME.closeCodes.rateLimited, 'rate limited');
      return;
    }
    let json: unknown;
    try {
      json = JSON.parse(raw);
    } catch {
      return send(conn, { type: 'error', code: 'BAD_MESSAGE', message: 'Invalid JSON' });
    }
    const parsed = clientMessageSchema.safeParse(json);
    if (!parsed.success)
      return send(conn, { type: 'error', code: 'BAD_MESSAGE', message: 'Unsupported message' });
    const msg = parsed.data;
    deps.metrics.increment('ws_messages_total', { direction: 'in', type: msg.type });
    switch (msg.type) {
      case 'ping':
        return send(conn, {
          type: 'pong',
          ...(msg.id ? { id: msg.id } : {}),
          serverTime: new Date().toISOString(),
        });
      case 'subscribe':
        return subscribe(conn, msg.topic, msg.id);
      case 'unsubscribe': {
        const t = parseTopic(msg.topic);
        if (t) await unsubscribe(conn, `${t.kind}:${t.id}`);
        return send(conn, { type: 'ack', ...(msg.id ? { id: msg.id } : {}), topic: msg.topic });
      }
      case 'typing': {
        const topic = `channel:${msg.channelId}`;
        const sub = conn.subscriptions.get(topic);
        // Only people who could post may announce typing (and only while subscribed).
        if (!sub?.canWrite)
          return send(conn, { type: 'error', code: 'FORBIDDEN', message: 'Not allowed' });
        const key = `${msg.channelId}:${msg.threadId ?? ''}`;
        const last = conn.typingAt.get(key) ?? 0;
        if (Date.now() - last < 2_000) return;
        conn.typingAt.set(key, Date.now());
        await redisBus.publishTopic(
          topic,
          realtimeEvent(
            'typing',
            conn.orgId,
            conn.userId,
            {
              channelId: msg.channelId,
              ...(msg.threadId ? { threadId: msg.threadId } : {}),
              userId: conn.userId,
            },
            new Date(),
          ),
        );
        return;
      }
      case 'presence':
        await presence.touch(conn.orgId, conn.userId);
        await redisBus.publishTopic(
          `org:${conn.orgId}`,
          realtimeEvent(
            'presence.changed',
            conn.orgId,
            conn.userId,
            { userId: conn.userId, status: msg.status === 'away' ? 'away' : 'online' },
            new Date(),
          ),
        );
        return;
      case 'doc.sync':
      case 'doc.awareness': {
        if (!conn.subscriptions.has(`document:${msg.documentId}`))
          return send(conn, {
            type: 'error',
            code: 'NOT_SUBSCRIBED',
            message: 'Subscribe to the document first',
          });
        const result =
          msg.type === 'doc.sync'
            ? collab.handleSync(conn, msg.documentId, msg.data)
            : collab.handleAwareness(conn, msg.documentId, msg.data);
        if (result.error)
          send(conn, {
            type: 'error',
            code: result.error,
            message:
              result.error === 'READ_ONLY'
                ? 'You can view but not edit this document'
                : 'Collaboration message rejected',
          });
        return;
      }
    }
  }

  // ------------------------------------------------------------------ connections
  async function authenticate(
    req: IncomingMessage,
    url: URL,
  ): Promise<{ userId: string; sessionId: string } | null> {
    const ticket = url.searchParams.get('ticket');
    if (ticket) {
      const raw = unsignValue(ticket, config.auth.secret, 'ws-ticket');
      const parsed = raw ? ticketSchema.safeParse(JSON.parse(raw)) : null;
      if (!parsed?.success || parsed.data.exp < Date.now()) return null;
      // Tickets travel in URLs (and may be logged by proxies): each works exactly once.
      const claimed = await deps.redis.set(`ws-ticket:${parsed.data.n}`, '1', 'PX', 120_000, 'NX');
      if (claimed !== 'OK') return null;
      return (await validator.checkSession(parsed.data.u, parsed.data.s))
        ? { userId: parsed.data.u, sessionId: parsed.data.s }
        : null;
    }
    const token = cookieValue(req.headers.cookie, COOKIE_ACCESS);
    if (!token) return null;
    try {
      return await validator.validate(token);
    } catch {
      return null;
    }
  }

  async function onUpgrade(req: IncomingMessage, socket: Duplex, head: Buffer): Promise<void> {
    const url = new URL(req.url ?? '/', 'http://localhost');
    if (url.pathname !== '/ws') return deny(socket, 404, 'Not Found');
    const origin = req.headers.origin;
    const usesTicket = url.searchParams.has('ticket');
    // Browsers always send Origin; cookie-authenticated sockets require an allowed one.
    if (origin ? !allowedOrigins.has(origin) : !usesTicket) return deny(socket, 403, 'Forbidden');
    const ip = req.socket.remoteAddress ?? 'unknown';
    const rl = await deps.rateLimiter.consume(RATE_LIMITS.wsConnect, ip);
    if (!rl.allowed) return deny(socket, 429, 'Too Many Requests');
    const identity = await authenticate(req, url);
    if (!identity) return deny(socket, 401, 'Unauthorized');
    const orgRef = (url.searchParams.get('org') ?? '').toLowerCase();
    const org = /^[0-9a-f-]{36}$/.test(orgRef)
      ? await deps.db.organization.findFirst({
          where: { id: orgRef, deletedAt: null },
          select: { id: true },
        })
      : await deps.db.organization.findFirst({
          where: { slug: orgRef, deletedAt: null },
          select: { id: true },
        });
    const loaded = org ? await loadPrincipal(deps.db, identity.userId, org.id) : null;
    if (!org || !loaded) return deny(socket, 404, 'Not Found');
    wss.handleUpgrade(req, socket, head, (ws) => {
      const conn: Conn = {
        id: randomUUID(),
        ws,
        userId: identity.userId,
        sessionId: identity.sessionId,
        orgId: org.id,
        ctx: {
          orgId: org.id,
          principal: loaded.principal,
          actor: { type: 'USER', userId: identity.userId },
        },
        subscriptions: new Map(),
        readableTeams: new Set(),
        readableSpaces: new Set(),
        alive: true,
        window: { start: Date.now(), count: 0 },
        typingAt: new Map(),
        reauthorizing: null,
        send: (m) => send(conn, m),
      };
      void onConnection(conn).catch((err: unknown) => {
        logger.error({ err }, 'connection setup failed');
        ws.close(1011, 'setup failed');
      });
    });
  }

  async function onConnection(conn: Conn): Promise<void> {
    connections.add(conn);
    deps.metrics.gauge('ws_connections', connections.size);
    conn.ws.on('pong', () => {
      conn.alive = true;
    });
    // Messages are processed one at a time per connection, preserving client order.
    let chain = Promise.resolve();
    conn.ws.on('message', (data, isBinary) => {
      if (isBinary)
        return send(conn, {
          type: 'error',
          code: 'BAD_MESSAGE',
          message: 'Binary frames are not supported',
        });
      const text = data.toString();
      chain = chain
        .then(() => onMessage(conn, text))
        .catch((err: unknown) => {
          logger.warn({ err, connectionId: conn.id }, 'message handling failed');
          send(conn, {
            type: 'error',
            code: 'INTERNAL',
            message: 'Message could not be processed',
          });
        });
    });
    conn.ws.on('close', () => void onClose(conn));
    conn.ws.on('error', (err) => logger.debug({ err: { message: err.message } }, 'socket error'));
    await refreshAccess(conn);
    send(conn, {
      type: 'hello',
      connectionId: conn.id,
      userId: conn.userId,
      orgId: conn.orgId,
      heartbeatIntervalMs: REALTIME.heartbeatIntervalMs,
    });
    await subscribe(conn, `user:${conn.userId}`);
    await subscribe(conn, `org:${conn.orgId}`);
    if (await presence.touch(conn.orgId, conn.userId)) {
      await redisBus.publishTopic(
        `org:${conn.orgId}`,
        realtimeEvent(
          'presence.changed',
          conn.orgId,
          conn.userId,
          { userId: conn.userId, status: 'online' },
          new Date(),
        ),
      );
    }
  }

  async function onClose(conn: Conn): Promise<void> {
    if (!connections.delete(conn)) return;
    deps.metrics.gauge('ws_connections', connections.size);
    collab.leaveAll(conn);
    for (const topic of [...conn.subscriptions.keys()])
      await unsubscribe(conn, topic).catch(() => undefined);
    const stillHere = [...connections].some(
      (c) => c.userId === conn.userId && c.orgId === conn.orgId,
    );
    if (!stillHere) {
      await presence.markOffline(conn.orgId, conn.userId).catch(() => undefined);
      await redisBus
        .publishTopic(
          `org:${conn.orgId}`,
          realtimeEvent(
            'presence.changed',
            conn.orgId,
            conn.userId,
            { userId: conn.userId, status: 'offline' },
            new Date(),
          ),
        )
        .catch(() => undefined);
    }
  }

  // ------------------------------------------------------------------ timers
  const heartbeat = setInterval(() => {
    for (const conn of connections) {
      if (!conn.alive) {
        conn.ws.terminate();
        continue;
      }
      conn.alive = false;
      conn.ws.ping();
      void presence.touch(conn.orgId, conn.userId).catch(() => undefined);
    }
  }, REALTIME.heartbeatIntervalMs);
  heartbeat.unref();

  // Safety nets for missed control messages: sessions and visibility are re-checked.
  const sessionCheck = setInterval(() => {
    for (const conn of connections) {
      void validator.checkSession(conn.userId, conn.sessionId).then((live) => {
        if (!live)
          closeConn(conn, REALTIME.closeCodes.sessionRevoked, 'session revoked', {
            type: 'session.revoked',
          });
      });
    }
  }, SESSION_RECHECK_MS);
  sessionCheck.unref();
  const accessRefresh = setInterval(() => {
    for (const conn of connections) void refreshAccess(conn).catch(() => undefined);
  }, ACCESS_REFRESH_MS);
  accessRefresh.unref();

  await redisBus.start(
    (topic, event) =>
      void onTopicEvent(topic, event).catch((err: unknown) =>
        logger.warn({ err, topic }, 'fan-out failed'),
      ),
  );
  const upgradeListener = (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    void onUpgrade(req, socket, head).catch((err: unknown) => {
      logger.error({ err }, 'upgrade failed');
      deny(socket, 500, 'Internal Server Error');
    });
  };
  app.server.on('upgrade', upgradeListener);

  return {
    stats: () => ({
      connections: connections.size,
      topics: redisBus.subscribedTopics(),
      documents: collab.openDocuments(),
    }),
    close: async () => {
      clearInterval(heartbeat);
      clearInterval(sessionCheck);
      clearInterval(accessRefresh);
      app.server.off('upgrade', upgradeListener);
      for (const conn of connections)
        conn.ws.close(REALTIME.closeCodes.serverShutdown, 'server shutdown');
      await collab.shutdown();
      wss.close();
      await redisBus.close();
    },
  };
}
