'use client';

import type { NotificationDto, NotificationSettings } from '@nexus/shared/schemas';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useOrgSlug } from '../../org-context';
import { api } from '../client';
import { qk } from '../keys';

interface NotificationPage {
  data: NotificationDto[];
  pageInfo: { hasNextPage: boolean; endCursor: string | null };
  unreadCount: number;
}

export function useNotifications(filter: { unread?: boolean; includeArchived?: boolean } = {}) {
  const org = useOrgSlug();
  return useInfiniteQuery({
    queryKey: [...qk.notifications(org), 'list', filter],
    queryFn: ({ pageParam }) =>
      api.get<NotificationPage>(`/orgs/${org}/notifications`, {
        limit: 50,
        unread: filter.unread,
        includeArchived: filter.includeArchived,
        cursor: pageParam,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) =>
      last.pageInfo.hasNextPage ? (last.pageInfo.endCursor ?? undefined) : undefined,
  });
}

/** Unread badge count (cheap: one row page, count comes with it). */
export function useUnreadNotificationCount(): number {
  const org = useOrgSlug();
  const { data } = useQuery({
    queryKey: [...qk.notifications(org), 'count'],
    queryFn: () =>
      api.get<NotificationPage>(`/orgs/${org}/notifications`, { limit: 1, unread: true }),
    refetchInterval: 120_000,
  });
  return data?.unreadCount ?? 0;
}

export function useNotificationActions() {
  const org = useOrgSlug();
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: qk.notifications(org) });
  return {
    markRead: useMutation({
      mutationFn: (body: { ids?: string[]; groupKey?: string; all?: boolean }) =>
        api.post<{ updated: number; unreadCount: number }>(`/orgs/${org}/notifications/read`, body),
      onSuccess: refresh,
    }),
    markUnread: useMutation({
      mutationFn: (id: string) => api.post(`/orgs/${org}/notifications/${id}/unread`),
      onSuccess: refresh,
    }),
    archive: useMutation({
      mutationFn: (id: string) => api.post(`/orgs/${org}/notifications/${id}/archive`),
      onSuccess: refresh,
    }),
  };
}

export function useNotificationSettings() {
  const org = useOrgSlug();
  return useQuery({
    queryKey: [...qk.notifications(org), 'settings'],
    queryFn: () =>
      api.get<
        NotificationSettings & {
          effective: Record<string, { inApp: boolean; email: 'INSTANT' | 'DIGEST' | 'OFF' }>;
        }
      >(`/orgs/${org}/notification-settings`),
  });
}
