'use client';

import { useSyncExternalStore } from 'react';
import {
  activeTypers,
  nextExpiry,
  pruneTyping,
  typingStarted,
  typingStopped,
  type TypingState,
} from './logic/typing';

/**
 * Small external stores for ephemeral realtime state (never cached in TanStack Query):
 * typing indicators per room, org presence, and which channel is currently on screen.
 */

type Listener = () => void;

class Emitter {
  private readonly listeners = new Set<Listener>();
  subscribe = (l: Listener): (() => void) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };
  emit(): void {
    this.listeners.forEach((l) => l());
  }
}

// ---------------------------------------------------------------------------------- typing

class TypingStore extends Emitter {
  private rooms = new Map<string, TypingState>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private snapshots = new Map<string, string[]>();

  started(room: string, userId: string, now = Date.now()): void {
    this.rooms.set(room, typingStarted(this.rooms.get(room) ?? new Map(), userId, now));
    this.changed();
  }

  stopped(room: string, userId: string): void {
    const state = this.rooms.get(room);
    if (!state?.has(userId)) return;
    this.rooms.set(room, typingStopped(state, userId));
    this.changed();
  }

  typers(room: string): string[] {
    const now = Date.now();
    const list = activeTypers(this.rooms.get(room) ?? new Map(), now);
    const prev = this.snapshots.get(room);
    // Stable snapshot identity while the list is unchanged (useSyncExternalStore contract).
    if (prev && prev.length === list.length && prev.every((id, i) => id === list[i])) return prev;
    this.snapshots.set(room, list);
    return list;
  }

  private changed(): void {
    this.schedule();
    this.emit();
  }

  private schedule(): void {
    if (this.timer) clearTimeout(this.timer);
    let earliest: number | null = null;
    for (const state of this.rooms.values()) {
      const e = nextExpiry(state);
      if (e !== null && (earliest === null || e < earliest)) earliest = e;
    }
    if (earliest === null) return;
    this.timer = setTimeout(
      () => {
        const now = Date.now();
        for (const [room, state] of this.rooms) {
          const next = pruneTyping(state, now);
          if (next.size === 0) this.rooms.delete(room);
          else this.rooms.set(room, next);
        }
        this.changed();
      },
      Math.max(50, earliest - Date.now() + 10),
    );
  }
}

export const typingStore = new TypingStore();

const NO_TYPERS: string[] = [];

/** User ids currently typing in `room` (excluding nobody — filter yourself out at render). */
export function useTypers(room: string | null): string[] {
  return useSyncExternalStore(
    typingStore.subscribe,
    () => (room ? typingStore.typers(room) : NO_TYPERS),
    () => NO_TYPERS,
  );
}

// -------------------------------------------------------------------------------- presence

export type PresenceStatus = 'online' | 'idle' | 'offline';

class PresenceStore extends Emitter {
  private online = new Set<string>();
  private idle = new Set<string>();
  private orgId: string | null = null;

  apply(orgId: string, online: readonly string[], idle: readonly string[]): void {
    this.orgId = orgId;
    this.online = new Set(online);
    this.idle = new Set(idle);
    this.emit();
  }

  status(orgId: string, userId: string): PresenceStatus {
    if (this.orgId !== orgId) return 'offline';
    if (this.online.has(userId)) return 'online';
    if (this.idle.has(userId)) return 'idle';
    return 'offline';
  }
}

export const presenceStore = new PresenceStore();

export function usePresence(orgId: string, userId: string | null | undefined): PresenceStatus {
  return useSyncExternalStore(
    presenceStore.subscribe,
    () => (userId ? presenceStore.status(orgId, userId) : 'offline'),
    () => 'offline',
  );
}

// ---------------------------------------------------------------------------- active view

interface ActiveView {
  channelId: string;
  /** Scrolled to the present (latest messages visible). */
  atPresent: boolean;
}

let activeView: ActiveView | null = null;

/** The channel view reports what is on screen so unread counters skip messages being read. */
export function setActiveView(view: ActiveView | null): void {
  activeView = view;
}

export function isViewing(channelId: string): boolean {
  return (
    activeView !== null &&
    activeView.channelId === channelId &&
    activeView.atPresent &&
    typeof document !== 'undefined' &&
    document.visibilityState === 'visible'
  );
}
