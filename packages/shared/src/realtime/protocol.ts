import { z } from 'zod';
import { UUID_RE } from '../utils/identifiers';

/**
 * WebSocket protocol shared by the gateway (apps/server/src/realtime) and the web client.
 * Every inbound message is validated with `clientMessageSchema`; room ids sent by clients are
 * never trusted — the gateway authorizes each subscription against the database.
 */

export const ROOM_KINDS = [
  'org',
  'team',
  'project',
  'issue',
  'channel',
  'doc',
  'space',
  'user',
] as const;
export type RoomKind = (typeof ROOM_KINDS)[number];

export interface Room {
  kind: RoomKind;
  id: string;
}

export function formatRoom(kind: RoomKind, id: string): string {
  return `${kind}:${id}`;
}

export function parseRoom(room: string): Room | null {
  if (typeof room !== 'string' || room.length > 64) return null;
  const idx = room.indexOf(':');
  if (idx <= 0) return null;
  const kind = room.slice(0, idx);
  const id = room.slice(idx + 1);
  if (!(ROOM_KINDS as readonly string[]).includes(kind)) return null;
  if (!UUID_RE.test(id)) return null;
  return { kind: kind as RoomKind, id: id.toLowerCase() };
}

const roomString = z
  .string()
  .max(64)
  .refine((r) => parseRoom(r) !== null, 'Invalid room');
const correlationId = z.string().min(1).max(64);
const base64 = (max: number) =>
  z
    .string()
    .max(max)
    .regex(/^[A-Za-z0-9+/]*={0,2}$/, 'Invalid base64');

export const MAX_WS_MESSAGE_BYTES = 2 * 1024 * 1024;

export const clientMessageSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('subscribe'), id: correlationId, room: roomString }).strict(),
  z.object({ type: z.literal('unsubscribe'), id: correlationId, room: roomString }).strict(),
  z.object({ type: z.literal('typing'), room: roomString }).strict(),
  z
    .object({ type: z.literal('presence'), orgId: z.uuid(), status: z.enum(['active', 'idle']) })
    .strict(),
  z.object({ type: z.literal('ping'), t: z.number().optional() }).strict(),
  z.object({ type: z.literal('doc.sync'), docId: z.uuid(), data: base64(1_500_000) }).strict(),
  z.object({ type: z.literal('doc.awareness'), docId: z.uuid(), data: base64(64_000) }).strict(),
]);
export type ClientMessage = z.infer<typeof clientMessageSchema>;

export interface RealtimeEvent<T = unknown> {
  /** Event id (uuid) — clients use it to deduplicate after reconnects. */
  id: string;
  type: string;
  orgId: string;
  actorId: string | null;
  data: T;
  ts: string;
}

export type ServerMessage =
  | { type: 'ready'; connectionId: string; userId: string; heartbeatMs: number }
  | { type: 'subscribed'; id: string; room: string }
  | { type: 'unsubscribed'; room: string; reason: 'client' | 'revoked' }
  | { type: 'error'; id?: string; code: string; message: string }
  | { type: 'event'; room: string; event: RealtimeEvent }
  | { type: 'typing'; room: string; userId: string; expiresAt: number }
  | { type: 'presence'; orgId: string; online: string[]; idle: string[] }
  | { type: 'pong'; t?: number }
  | { type: 'doc.sync'; docId: string; data: string }
  | { type: 'doc.awareness'; docId: string; data: string };

/** WebSocket close codes used by the gateway (4000–4999 are application-defined). */
export const WS_CLOSE = {
  normal: 1000,
  goingAway: 1001,
  unauthenticated: 4401,
  forbidden: 4403,
  sessionRevoked: 4409,
  rateLimited: 4429,
  heartbeatTimeout: 4408,
  badMessage: 4400,
} as const;

export const HEARTBEAT_INTERVAL_MS = 25_000;
export const TYPING_TTL_MS = 5_000;
