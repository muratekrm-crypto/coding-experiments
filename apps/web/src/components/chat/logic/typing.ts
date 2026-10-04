import { TYPING_TTL_MS } from '@nexus/shared/realtime';

/**
 * Typing indicators. Sending is throttled (the server coalesces too); receiving keeps a map of
 * userId → local expiry. Expiry uses the local receive time plus the TTL rather than the
 * server's `expiresAt`, so clock skew between client and server cannot make indicators stick.
 */

/** Send at most one typing signal per interval while the user keeps typing. */
export const TYPING_SEND_INTERVAL_MS = 3_000;

export interface Throttle {
  /** True when a signal may be sent now (and records it). */
  take: () => boolean;
  reset: () => void;
}

export function createThrottle(intervalMs: number, now: () => number = Date.now): Throttle {
  let last = -Infinity;
  return {
    take: () => {
      const t = now();
      if (t - last < intervalMs) return false;
      last = t;
      return true;
    },
    reset: () => {
      last = -Infinity;
    },
  };
}

/** userId → local expiry (ms). Insertion order = order people started typing. */
export type TypingState = ReadonlyMap<string, number>;

export function typingStarted(
  state: TypingState,
  userId: string,
  now: number,
  ttlMs = TYPING_TTL_MS,
): TypingState {
  const next = new Map(state);
  next.set(userId, now + ttlMs);
  return next;
}

/** A message from the user ends their indicator immediately. */
export function typingStopped(state: TypingState, userId: string): TypingState {
  if (!state.has(userId)) return state;
  const next = new Map(state);
  next.delete(userId);
  return next;
}

export function pruneTyping(state: TypingState, now: number): TypingState {
  let changed = false;
  const next = new Map<string, number>();
  for (const [id, exp] of state) {
    if (exp > now) next.set(id, exp);
    else changed = true;
  }
  return changed ? next : state;
}

export function activeTypers(state: TypingState, now: number, excludeUserId?: string): string[] {
  const out: string[] = [];
  for (const [id, exp] of state) if (exp > now && id !== excludeUserId) out.push(id);
  return out;
}

/** Earliest expiry in the state (to schedule the next prune), or null. */
export function nextExpiry(state: TypingState): number | null {
  let min: number | null = null;
  for (const exp of state.values()) if (min === null || exp < min) min = exp;
  return min;
}

export type TypingLabel =
  | { kind: 'none' }
  | { kind: 'one'; a: string }
  | { kind: 'two'; a: string; b: string }
  | { kind: 'many'; count: number };

/** What the indicator says ("Ada is typing…", "Ada and Bo are typing…", "3 people …"). */
export function typingLabel(names: readonly string[]): TypingLabel {
  if (names.length === 0) return { kind: 'none' };
  if (names.length === 1) return { kind: 'one', a: names[0]! };
  if (names.length === 2) return { kind: 'two', a: names[0]!, b: names[1]! };
  return { kind: 'many', count: names.length };
}
