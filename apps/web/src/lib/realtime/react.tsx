'use client';

import type { RealtimeEvent } from '@nexus/shared';
import {
  createContext,
  useContext,
  useEffect,
  useEffectEvent,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import { api } from '../api/client';
import { RealtimeClient, realtimeUrl, type ConnectionStatus } from './client';

const RealtimeContext = createContext<RealtimeClient | null>(null);

/** Opens the organization's realtime connection for the lifetime of the app shell. */
export function RealtimeProvider({
  org,
  onSessionEnded,
  children,
}: {
  org: string;
  onSessionEnded: () => void;
  children: React.ReactNode;
}) {
  const sessionEnded = useEffectEvent(() => onSessionEnded());
  // Constructing the client has no side effects; the effect below starts and stops it
  // (StrictMode's mount/unmount/mount cycle is a stop and a restart).
  const client = useMemo(
    () =>
      new RealtimeClient({
        url: typeof window === 'undefined' ? '' : realtimeUrl(),
        org,
        getTicket: async () => (await api.post<{ ticket: string }>('/realtime/ticket')).ticket,
      }),
    [org],
  );

  useEffect(() => {
    client.setSessionEndedHandler(() => sessionEnded());
    client.start();
    const nudge = () => client.nudge();
    const onVisible = () => {
      if (document.visibilityState === 'visible') nudge();
    };
    window.addEventListener('online', nudge);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('online', nudge);
      document.removeEventListener('visibilitychange', onVisible);
      client.stop();
    };
  }, [client]);

  return <RealtimeContext.Provider value={client}>{children}</RealtimeContext.Provider>;
}

/** The organization's realtime client, or null outside the app shell (auth pages). */
export function useRealtime(): RealtimeClient | null {
  return useContext(RealtimeContext);
}

const noopSubscribe = () => () => undefined;

export function useConnectionStatus(): ConnectionStatus {
  const client = useRealtime();
  return useSyncExternalStore(
    client ? (cb) => client.onStatus(cb) : noopSubscribe,
    () => client?.getStatus() ?? 'idle',
    () => 'idle' as ConnectionStatus,
  );
}

/**
 * Subscribes to a topic while mounted. The handler may change between renders without
 * re-subscribing. `onActive` fires on every (re)activation — use it to refetch state
 * that may have changed while disconnected.
 */
export function useTopic(
  topic: string | null | undefined,
  handler: (event: RealtimeEvent) => void,
  onActive?: () => void,
): void {
  const client = useRealtime();
  const onEvent = useEffectEvent((event: RealtimeEvent) => handler(event));
  const onReactivated = useEffectEvent(() => onActive?.());
  useEffect(() => {
    if (!client || !topic) return;
    let first = true;
    return client.subscribe(topic, (event) => onEvent(event), {
      onActive: () => {
        // The initial activation needs no catch-up: the data was just fetched.
        if (first) first = false;
        else onReactivated();
      },
    });
  }, [client, topic]);
}

/** Online member ids for the organization (presence). */
export function usePresence(): Set<string> {
  const client = useRealtime();
  const [online, setOnline] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (!client) return;
    return client.on('presence', (msg) => {
      setOnline(new Set(msg.online));
    });
  }, [client]);
  return online;
}

/** Who is typing in a channel/thread (entries expire automatically). */
export function useTyping(channelId: string, threadId?: string): string[] {
  const client = useRealtime();
  const [typing, setTyping] = useState<Map<string, number>>(new Map());
  useEffect(() => {
    if (!client) return;
    const off = client.on('typing', (msg) => {
      if (msg.channelId !== channelId || (msg.threadId ?? null) !== (threadId ?? null)) return;
      setTyping((prev) => new Map(prev).set(msg.userId, Date.now() + msg.expiresInMs));
    });
    const timer = setInterval(() => {
      setTyping((prev) => {
        const now = Date.now();
        const next = new Map([...prev].filter(([, until]) => until > now));
        return next.size === prev.size ? prev : next;
      });
    }, 1_000);
    return () => {
      off();
      clearInterval(timer);
    };
  }, [client, channelId, threadId]);
  return [...typing.keys()];
}
