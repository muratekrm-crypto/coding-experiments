'use client';

import type { RealtimeEvent, ServerMessage } from '@nexus/shared/realtime';
import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { useAuth } from '../auth/auth-provider';
import { RealtimeClient, type ConnectionState } from './client';

const RealtimeContext = createContext<RealtimeClient | null>(null);

/**
 * One WebSocket per tab while signed in. After a reconnect every active query is invalidated
 * (events may have been missed while offline) — cheap because TanStack Query only refetches
 * queries that are currently rendered.
 */
export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const queryClient = useQueryClient();
  const [client] = useState(() => new RealtimeClient());

  useEffect(() => {
    if (!user) return;
    client.start();
    const offResync = client.onResync(() => void queryClient.invalidateQueries({ type: 'active' }));
    const offEnded = client.onSessionEnded(() => void logout());
    return () => {
      offResync();
      offEnded();
      client.stop();
    };
  }, [client, user, queryClient, logout]);

  return <RealtimeContext.Provider value={client}>{children}</RealtimeContext.Provider>;
}

export function useRealtime(): RealtimeClient {
  const ctx = useContext(RealtimeContext);
  if (!ctx) throw new Error('useRealtime must be used inside RealtimeProvider');
  return ctx;
}

export function useConnectionState(): ConnectionState {
  const client = useRealtime();
  return useSyncExternalStore(
    (cb) => client.onState(cb),
    () => client.getState(),
    () => 'idle',
  );
}

/** Subscribe to a room for the lifetime of the component. `room` null = no subscription. */
export function useRealtimeRoom(
  room: string | null,
  handler: (event: RealtimeEvent) => void,
): void {
  const client = useRealtime();
  const ref = useRef(handler);
  useEffect(() => {
    ref.current = handler;
  });
  useEffect(() => {
    if (!room) return;
    return client.subscribe(room, (e) => ref.current(e));
  }, [client, room]);
}

/** Listen to raw server messages (typing, presence, doc sync). */
export function useRealtimeMessages(handler: (msg: ServerMessage) => void): void {
  const client = useRealtime();
  const ref = useRef(handler);
  useEffect(() => {
    ref.current = handler;
  });
  useEffect(() => client.onMessage((m) => ref.current(m)), [client]);
}

/**
 * Called when the server revokes `room`: the user just lost read access to what it carries
 * (removed from a private space, an issue moved into a team they cannot see, …). Pages use it to
 * drop what they show instead of leaving the last copy on screen.
 */
export function useRoomRevoked(room: string | null, onRevoked: () => void): void {
  useRealtimeMessages((msg) => {
    if (room && msg.type === 'unsubscribed' && msg.reason === 'revoked' && msg.room === room)
      onRevoked();
  });
}

/**
 * Invalidate query key prefixes whenever an event of the given types arrives in `room`.
 * The default strategy for keeping lists fresh; feature code can patch caches directly
 * for hot paths instead.
 */
export function useInvalidateOn(
  room: string | null,
  types: readonly string[] | '*',
  keys: ReadonlyArray<readonly unknown[]>,
): void {
  const queryClient = useQueryClient();
  useRealtimeRoom(room, (event) => {
    if (types !== '*' && !types.includes(event.type)) return;
    for (const key of keys) void queryClient.invalidateQueries({ queryKey: key });
  });
}
