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
    // key → exact; a prefix invalidation wins over an exact one for the same key.
    const pending = new Map<string, boolean>();
    let frame: number | null = null;
    const invalidate = (key: readonly unknown[], exact = false) => {
      const k = JSON.stringify(key);
      pending.set(k, exact && (pending.get(k) ?? true));
      frame ??= requestAnimationFrame(() => {
        frame = null;
        for (const [k, ex] of pending)
          void qc.invalidateQueries({ queryKey: JSON.parse(k) as unknown[], exact: ex });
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
      else if (type.startsWith('document.')) {
        const { spaceId, documentId } = event.data as { spaceId?: string; documentId?: string };
        invalidate(spaceId ? qk.documentTree(org, spaceId) : qk.documentTrees(org));
        invalidate([...qk.documents(org), 'recent']);
        if (type !== 'document.tree_changed') invalidate(qk.favorites(org));
        if (documentId && type === 'document.updated')
          invalidate(qk.document(org, documentId), true);
      } else if (type === 'message.created') invalidate(qk.unread(org));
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
