'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { formatRoom } from '@nexus/shared/realtime';
import { applyChatEvent, chatKeys, useMyChannels } from '@/lib/api/chat';
import { useOrgId } from '@/lib/org/org-provider';
import { useRealtime, useRealtimeMessages, useRealtimeRoom } from '@/lib/realtime/provider';
import { presenceStore, typingStore } from './stores';

/** Live unread counters are kept for this many most recently active conversations. */
const MAX_LIVE_CHANNELS = 80;
/** No input for this long (or a hidden tab) reports the user as idle. */
const IDLE_AFTER_MS = 5 * 60_000;

/** A conversation that appears later (new DM, joined channel) may get messages before its room
 *  subscription is live; re-read the counters once the subscription had time to settle. */
const LATE_JOIN_REFRESH_MS = 2_000;

function ChannelRoom({
  channelId,
  myUserId,
  late,
}: {
  channelId: string;
  myUserId: string;
  late: boolean;
}) {
  const orgId = useOrgId();
  const qc = useQueryClient();
  const room = formatRoom('channel', channelId);
  useRealtimeRoom(room, (event) => applyChatEvent(qc, orgId, myUserId, event, room));
  useEffect(() => {
    if (!late) return;
    const timer = setTimeout(
      () => void qc.invalidateQueries({ queryKey: chatKeys.channels(orgId) }),
      LATE_JOIN_REFRESH_MS,
    );
    return () => clearTimeout(timer);
  }, [late, qc, orgId]);
  return null;
}

/** Subscribe to one channel room and apply its events to the chat caches (open channel view). */
export function useChannelRoom(channelId: string | null, myUserId: string): void {
  const orgId = useOrgId();
  const qc = useQueryClient();
  const room = channelId ? formatRoom('channel', channelId) : null;
  useRealtimeRoom(room, (event) => applyChatEvent(qc, orgId, myUserId, event, room!));
}

/** Report this tab as active / idle for the org (presence dots of other people). */
function usePresenceReporter(orgId: string): void {
  const client = useRealtime();
  useEffect(() => {
    let status: 'active' | 'idle' | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const report = (next: 'active' | 'idle', force = false) => {
      if (next === status && !force) return;
      if (client.send({ type: 'presence', orgId, status: next })) status = next;
    };
    const activity = () => {
      if (document.visibilityState !== 'visible') return;
      report('active');
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => report('idle'), IDLE_AFTER_MS);
    };
    const visibility = () => (document.visibilityState === 'visible' ? activity() : report('idle'));
    const offState = client.onState((s) => {
      if (s === 'open') {
        status = null;
        if (document.visibilityState === 'visible') activity();
        else report('idle', true);
      }
    });
    if (client.getState() === 'open') activity();
    const events = ['pointerdown', 'keydown', 'focus'] as const;
    events.forEach((e) => window.addEventListener(e, activity, { passive: true }));
    document.addEventListener('visibilitychange', visibility);
    return () => {
      offState();
      if (timer) clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, activity));
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [client, orgId]);
}

/**
 * Chat realtime for the whole org shell: the user room (membership, read markers, new
 * conversations), the rooms of my most active conversations (live unread / mention badges and
 * cache updates), typing signals and org presence. Mounted by the sidebar's channels section.
 */
export function ChatRealtime({ myUserId }: { myUserId: string }) {
  const orgId = useOrgId();
  const qc = useQueryClient();
  const channels = useMyChannels();
  const userRoom = formatRoom('user', myUserId);
  useRealtimeRoom(userRoom, (event) => applyChatEvent(qc, orgId, myUserId, event, userRoom));
  useRealtimeMessages((msg) => {
    if (msg.type === 'typing') typingStore.started(msg.room, msg.userId);
    else if (msg.type === 'presence' && msg.orgId === orgId)
      presenceStore.apply(orgId, msg.online, msg.idle);
  });
  usePresenceReporter(orgId);
  // Channels present in the first loaded list are "initial"; later ones were joined meanwhile.
  const [initial, setInitial] = useState<ReadonlySet<string> | null>(null);
  if (initial === null && channels.data) setInitial(new Set(channels.data.map((c) => c.id)));
  const live = (channels.data ?? [])
    .filter((c) => c.archivedAt === null)
    .slice(0, MAX_LIVE_CHANNELS);
  return (
    <>
      {live.map((c) => (
        <ChannelRoom
          key={c.id}
          channelId={c.id}
          myUserId={myUserId}
          late={initial !== null && !initial.has(c.id)}
        />
      ))}
    </>
  );
}
