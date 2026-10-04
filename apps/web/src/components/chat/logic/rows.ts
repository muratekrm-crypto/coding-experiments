import { isOptimistic, messageKey, type ChatMessage } from './messages';

/**
 * Row model of a message list: one row per message, carrying the decorations rendered above
 * it (date separator, "New" unread marker) and whether the author header is shown or the
 * message is grouped with the previous one.
 */
export interface MessageRow {
  key: string;
  message: ChatMessage;
  /** Show avatar + name + time (false = compact continuation of the previous message). */
  showHeader: boolean;
  /** Local calendar day (YYYY-MM-DD) when this message starts a new day. */
  dayBreak: string | null;
  /** The unread marker line goes above this message. */
  unreadBreak: boolean;
}

/** Consecutive messages by the same author within this window are grouped. */
const GROUP_WINDOW_MS = 5 * 60 * 1000;

/** YYYY-MM-DD of an instant in a time zone (en-CA formats dates as ISO). */
export function dayKeyIn(timeZone: string): (iso: string) => string {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return (iso) => fmt.format(new Date(iso));
}

/**
 * Seq after which the "New" marker is drawn: the read marker, but only when some confirmed
 * message by someone else lies beyond it. Null = no marker.
 */
export function unreadMarkerSeq(
  items: readonly ChatMessage[],
  lastReadSeq: number | null | undefined,
  myUserId: string,
): number | null {
  if (lastReadSeq === null || lastReadSeq === undefined) return null;
  const hasUnread = items.some(
    (m) => !isOptimistic(m) && m.seq > lastReadSeq && m.authorId !== myUserId,
  );
  return hasUnread ? lastReadSeq : null;
}

/** Number of confirmed messages by others after `seq`. */
export function countUnread(
  items: readonly ChatMessage[],
  seq: number | null,
  myUserId: string,
): number {
  if (seq === null) return 0;
  return items.filter((m) => !isOptimistic(m) && m.seq > seq && m.authorId !== myUserId).length;
}

export function buildRows(
  items: readonly ChatMessage[],
  options: {
    dayKey: (iso: string) => string;
    /** From `unreadMarkerSeq`; null = no unread marker. */
    unreadAfterSeq: number | null;
    myUserId: string;
    groupWindowMs?: number;
  },
): MessageRow[] {
  const windowMs = options.groupWindowMs ?? GROUP_WINDOW_MS;
  const rows: MessageRow[] = [];
  let prev: ChatMessage | null = null;
  let prevDay: string | null = null;
  let markerPlaced = options.unreadAfterSeq === null;
  for (const m of items) {
    const day = options.dayKey(m.createdAt);
    const dayBreak = day !== prevDay ? day : null;
    let unreadBreak = false;
    if (
      !markerPlaced &&
      !isOptimistic(m) &&
      m.seq > options.unreadAfterSeq! &&
      m.authorId !== options.myUserId
    ) {
      unreadBreak = true;
      markerPlaced = true;
    }
    const grouped =
      prev !== null &&
      dayBreak === null &&
      !unreadBreak &&
      prev.authorId !== null &&
      prev.authorId === m.authorId &&
      prev.deletedAt === null &&
      m.deletedAt === null &&
      Date.parse(m.createdAt) - Date.parse(prev.createdAt) < windowMs &&
      Date.parse(m.createdAt) >= Date.parse(prev.createdAt);
    rows.push({ key: messageKey(m), message: m, showHeader: !grouped, dayBreak, unreadBreak });
    prev = m;
    prevDay = day;
  }
  return rows;
}
