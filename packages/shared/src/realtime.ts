import { z } from 'zod';

/*
 * Real-time protocol (JSON text frames over a single authenticated WebSocket).
 *
 * Topics name the resource whose events a client wants:
 *   org:<orgId>          organization-wide events (members, teams, presence)
 *   team:<teamId>        issue events for a team (list/board live updates)
 *   project:<projectId>  project events
 *   issue:<issueId>      a single issue (detail view: comments, activity)
 *   channel:<channelId>  chat messages, reactions, typing
 *   document:<docId>     document metadata + CRDT sync/awareness
 *   user:<userId>        the viewer's personal stream (notifications) — implicit
 *
 * The server never trusts a topic string: every subscribe is parsed, the resource is
 * loaded scoped to the connection's organization, and the shared authorization policy
 * must allow `read`. Authorization is re-evaluated when memberships change.
 */

export const TOPIC_KINDS = [
  'org',
  'team',
  'project',
  'issue',
  'channel',
  'document',
  'user',
] as const;
export type TopicKind = (typeof TOPIC_KINDS)[number];

const UUID_RE = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const TOPIC_RE = new RegExp(`^(${TOPIC_KINDS.join('|')}):(${UUID_RE})$`);

export interface ParsedTopic {
  kind: TopicKind;
  id: string;
}

export function parseTopic(topic: string): ParsedTopic | null {
  if (topic.length > 64) return null;
  const m = TOPIC_RE.exec(topic.toLowerCase());
  if (!m) return null;
  return { kind: m[1] as TopicKind, id: m[2] as string };
}

export function topic(kind: TopicKind, id: string): string {
  return `${kind}:${id}`;
}

const requestId = z.string().max(64).optional();
const base64 = z
  .string()
  .max(2_000_000)
  .regex(/^[A-Za-z0-9+/]*={0,2}$/);

export const clientMessageSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('subscribe'), id: requestId, topic: z.string().max(64) }),
  z.strictObject({ type: z.literal('unsubscribe'), id: requestId, topic: z.string().max(64) }),
  z.strictObject({ type: z.literal('ping'), id: requestId }),
  z.strictObject({ type: z.literal('typing'), channelId: z.uuid(), threadId: z.uuid().optional() }),
  z.strictObject({ type: z.literal('presence'), status: z.enum(['active', 'away']) }),
  z.strictObject({ type: z.literal('doc.sync'), documentId: z.uuid(), data: base64 }),
  z.strictObject({ type: z.literal('doc.awareness'), documentId: z.uuid(), data: base64 }),
]);
export type ClientMessage = z.infer<typeof clientMessageSchema>;

/** Domain events pushed to subscribers. `data` is the resource DTO or a minimal patch. */
export interface RealtimeEvent {
  type: string;
  orgId: string;
  actorId: string | null;
  at: string;
  data: Record<string, unknown>;
}

export type ServerMessage =
  | {
      type: 'hello';
      connectionId: string;
      userId: string;
      orgId: string;
      heartbeatIntervalMs: number;
    }
  | { type: 'ack'; id?: string; topic?: string }
  | { type: 'error'; id?: string; code: string; message: string }
  | { type: 'event'; topic: string; event: RealtimeEvent }
  | {
      type: 'presence';
      orgId: string;
      online: string[];
      changed?: { userId: string; status: 'online' | 'away' | 'offline' };
    }
  | { type: 'typing'; channelId: string; threadId?: string; userId: string; expiresInMs: number }
  | { type: 'pong'; id?: string; serverTime: string }
  | { type: 'doc.sync'; documentId: string; data: string }
  | { type: 'doc.awareness'; documentId: string; data: string }
  | { type: 'subscription.revoked'; topic: string; reason: string }
  | { type: 'session.revoked' };

export const REALTIME = {
  heartbeatIntervalMs: 25_000,
  /** A connection that misses two heartbeats is considered stale and terminated. */
  staleAfterMs: 60_000,
  typingTtlMs: 6_000,
  presenceTtlSeconds: 90,
  maxSubscriptionsPerConnection: 200,
  maxMessageBytes: 2 * 1024 * 1024,
  /** Close codes (4000-4999 are application-defined). */
  closeCodes: {
    unauthenticated: 4401,
    forbiddenOrigin: 4403,
    sessionRevoked: 4410,
    rateLimited: 4429,
    serverShutdown: 4503,
  },
} as const;
