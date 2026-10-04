'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { qk } from '@/lib/api/keys';
import { useRealtime } from '@/lib/realtime/react';

/*
 * Keeps cached queries fresh from the implicit `org:` and `user:` streams. Invalidation
 * is batched per animation frame so a burst of events triggers one refetch per query.
 * Views that need finer-grained updates (chat, issue lists) also subscribe themselves.
 */
export function RealtimeBridge({ org }: { org: string }) {
  const client = useRealtime();
  const qc = useQueryClient();

  useEffect(() => {
    if (!client) return;
    const pending = new Set<string>();
    let frame: number | null = null;
    const invalidate = (key: readonly unknown[]) => {
      pending.add(JSON.stringify(key));
      frame ??= requestAnimationFrame(() => {
        frame = null;
        for (const k of pending)
          void qc.invalidateQueries({ queryKey: JSON.parse(k) as unknown[] });
        pending.clear();
      });
    };
    const off = client.on('event', ({ topic, event }) => {
      if (!topic.startsWith('org:') && !topic.startsWith('user:')) return;
      const type = event.type;
      if (type.startsWith('notification')) invalidate(qk.notifications(org));
      else if (type.startsWith('member.') || type === 'authz.changed') {
        invalidate(qk.members(org));
        invalidate(qk.teams(org));
      } else if (type.startsWith('team.')) invalidate(qk.teams(org));
      else if (type.startsWith('channel.')) {
        invalidate(qk.channels(org));
        invalidate(qk.unread(org));
      } else if (type.startsWith('project.')) invalidate(qk.projects(org));
      else if (type.startsWith('document.')) invalidate(qk.documents(org));
      else if (type === 'message.created') invalidate(qk.unread(org));
    });
    const offReconnect = client.onStatus((status) => {
      // Anything may have changed while disconnected.
      if (status === 'open') void qc.invalidateQueries({ queryKey: qk.org(org) });
    });
    return () => {
      off();
      offReconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, [client, qc, org]);

  return null;
}
