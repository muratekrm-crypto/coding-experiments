import type { Channel } from '../logic/channels';
import type { Message } from '../logic/messages';

export const ME = '00000000-0000-4000-8000-000000000001';
export const ADA = '00000000-0000-4000-8000-0000000000a1';
export const BO = '00000000-0000-4000-8000-0000000000b2';
export const CHANNEL = '00000000-0000-4000-8000-0000000000c1';

/** A server message with sensible defaults; `seq` drives `createdAt` (one minute apart). */
export function msg(seq: number, patch: Partial<Message> = {}): Message {
  const authorId = patch.authorId === undefined ? ADA : patch.authorId;
  return {
    id: patch.id ?? `10000000-0000-4000-8000-${String(seq).padStart(12, '0')}`,
    channelId: CHANNEL,
    seq,
    authorId,
    author: authorId
      ? { id: authorId, name: authorId === ME ? 'Me' : 'Ada', avatarUrl: null }
      : null,
    body: `message ${seq}`,
    mentionedUserIds: [],
    threadRootId: null,
    replyCount: 0,
    lastReplyAt: null,
    editedAt: null,
    deletedAt: null,
    pinnedAt: null,
    pinnedById: null,
    createdAt: new Date(Date.UTC(2026, 9, 4, 10, 0, 0) + seq * 60_000).toISOString(),
    reactions: [],
    attachments: [],
    ...patch,
  };
}

export function channel(patch: Partial<Channel> = {}): Channel {
  return {
    id: CHANNEL,
    type: 'public',
    name: 'general',
    topic: null,
    description: null,
    teamId: null,
    createdById: ADA,
    createdAt: '2026-10-01T09:00:00.000Z',
    updatedAt: '2026-10-01T09:00:00.000Z',
    archivedAt: null,
    lastMessageSeq: 10,
    lastMessageAt: '2026-10-04T10:10:00.000Z',
    memberCount: 3,
    participants: null,
    membership: {
      role: 'member',
      lastReadSeq: 10,
      lastReadAt: null,
      muted: false,
      joinedAt: '2026-10-01T09:00:00.000Z',
    },
    unreadCount: 0,
    mentionCount: 0,
    ...patch,
  };
}

/** Deterministic PRNG (mulberry32) for property-style tests without extra dependencies. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}
