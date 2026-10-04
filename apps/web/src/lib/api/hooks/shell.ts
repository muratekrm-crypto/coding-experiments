'use client';

import { useQuery } from '@tanstack/react-query';
import { useOrgSlug } from '../../org-context';
import { api } from '../client';
import { qk } from '../keys';

export interface FavoriteDto {
  id: string;
  targetType: 'DOCUMENT' | 'PROJECT' | 'ISSUE' | 'VIEW' | 'CHANNEL';
  targetId: string;
  title: string;
  icon: string | null;
  /** Canonical app path from the API, e.g. /acme/issue/ENG-12. */
  href: string;
}

export function useFavorites() {
  const org = useOrgSlug();
  return useQuery({
    queryKey: qk.favorites(org),
    queryFn: () => api.get<FavoriteDto[]>(`/orgs/${org}/favorites`),
    staleTime: 60_000,
  });
}

export function useChatUnread(): { unreadChannels: number; mentions: number } {
  const org = useOrgSlug();
  const { data } = useQuery({
    queryKey: qk.unread(org),
    queryFn: () =>
      api.get<{ unreadChannels: number; mentions: number }>(`/orgs/${org}/channels/unread`),
    refetchInterval: 120_000,
  });
  return data ?? { unreadChannels: 0, mentions: 0 };
}
