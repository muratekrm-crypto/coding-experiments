import type { ChannelCtx } from '@nexus/shared/authz';
import { chatContract } from '@nexus/shared/contracts';
import type { Message } from './messages';

export type Channel = chatContract.Channel;
export type ReadState = chatContract.ReadState;

const UNREAD_CAP = chatContract.UNREAD_COUNT_CAP;

export const isDirect = (c: Pick<Channel, 'type'>): boolean =>
  c.type === 'dm' || c.type === 'group_dm';

/** Counter text: the server caps counters at 100, rendered as "99+". */
export function formatCount(n: number): string {
  return n >= UNREAD_CAP ? '99+' : String(n);
}

/** The other participants of a DM / group DM (excluding the caller). */
export function otherParticipants(channel: Channel, myUserId: string) {
  return (channel.participants ?? []).filter((p) => p.id !== myUserId);
}

/**
 * Display name: "general" for channels, the other person for a DM, the group name or the
 * participants' names for a group DM ("Ada, Bo"). Never includes the "#" prefix.
 */
export function channelDisplayName(channel: Channel, myUserId: string, selfLabel = 'you'): string {
  if (!isDirect(channel)) return channel.name ?? '';
  if (channel.type === 'group_dm' && channel.name) return channel.name;
  const others = otherParticipants(channel, myUserId);
  if (others.length === 0) return selfLabel;
  return others.map((p) => p.name).join(', ');
}

/** Policy context of a channel for UI permission hints (the API stays authoritative). */
export function channelCtx(channel: Channel, myUserId: string): ChannelCtx {
  return {
    channelType: channel.type,
    isChannelMember: channel.membership !== null,
    channelRole: channel.membership?.role ?? null,
    isCreator: channel.createdById === myUserId,
    archived: channel.archivedAt !== null,
  };
}

const activityOf = (c: Channel): number => Date.parse(c.lastMessageAt ?? c.createdAt);

/**
 * Sidebar order: channels alphabetically (stable, easy to scan), conversations by most recent
 * activity (like an inbox).
 */
export function partitionChannels(
  channels: readonly Channel[],
  myUserId: string,
): { channels: Channel[]; directs: Channel[] } {
  const named = channels
    .filter((c) => !isDirect(c))
    .sort((a, b) => (a.name ?? '').localeCompare(b.name ?? '') || a.id.localeCompare(b.id));
  const directs = channels
    .filter(isDirect)
    .sort(
      (a, b) =>
        activityOf(b) - activityOf(a) ||
        channelDisplayName(a, myUserId).localeCompare(channelDisplayName(b, myUserId)),
    );
  return { channels: named, directs };
}

/**
 * A root message arrived in a channel the caller belongs to. Unless the caller is looking at
 * it (`viewing`), it bumps the unread / mention counters exactly like the server computes
 * them: root messages by others after the read marker, capped.
 */
export function applyIncomingMessage(
  channel: Channel,
  message: Pick<Message, 'seq' | 'authorId' | 'threadRootId' | 'mentionedUserIds' | 'createdAt'>,
  myUserId: string,
  viewing: boolean,
): Channel {
  const lastMessageSeq = Math.max(channel.lastMessageSeq, message.seq);
  if (message.threadRootId) return { ...channel, lastMessageSeq };
  const base = { ...channel, lastMessageSeq, lastMessageAt: message.createdAt };
  const membership = channel.membership;
  if (!membership) return base;
  if (message.authorId === myUserId) {
    // Posting at the bottom of a channel marks it read (server does the same).
    return {
      ...base,
      membership: { ...membership, lastReadSeq: Math.max(membership.lastReadSeq, message.seq) },
      unreadCount: 0,
      mentionCount: 0,
    };
  }
  if (viewing || message.seq <= membership.lastReadSeq) return base;
  return {
    ...base,
    unreadCount: Math.min(UNREAD_CAP, channel.unreadCount + 1),
    mentionCount: message.mentionedUserIds.includes(myUserId)
      ? Math.min(UNREAD_CAP, channel.mentionCount + 1)
      : channel.mentionCount,
  };
}

/** Apply a read state (from POST /read or a `channel.read` event) — never moves backwards. */
export function applyReadState(channel: Channel, state: ReadState): Channel {
  if (!channel.membership || state.channelId !== channel.id) return channel;
  if (state.lastReadSeq < channel.membership.lastReadSeq) return channel;
  return {
    ...channel,
    membership: {
      ...channel.membership,
      lastReadSeq: state.lastReadSeq,
      lastReadAt: state.lastReadAt,
    },
    unreadCount: state.unreadCount,
    mentionCount: state.mentionCount,
  };
}

/** Everything read (mark-all-read). */
export function markChannelRead(channel: Channel): Channel {
  if (!channel.membership) return channel;
  return {
    ...channel,
    membership: { ...channel.membership, lastReadSeq: channel.lastMessageSeq },
    unreadCount: 0,
    mentionCount: 0,
  };
}

/** Pick where /chat lands: the last visited channel if still joined, else #general, else first. */
export function pickLandingChannel(
  channels: readonly Channel[],
  lastVisitedId: string | null,
): Channel | null {
  const live = channels.filter((c) => c.archivedAt === null);
  return (
    (lastVisitedId ? live.find((c) => c.id === lastVisitedId) : undefined) ??
    live.find((c) => c.type === 'public' && c.name === 'general') ??
    live.find((c) => !isDirect(c)) ??
    live[0] ??
    null
  );
}
