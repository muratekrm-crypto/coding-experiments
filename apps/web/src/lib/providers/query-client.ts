import { QueryClient } from '@tanstack/react-query';
import { ApiError } from '../api/client';

/**
 * Query defaults: data is considered fresh for 30s (real-time events invalidate precisely),
 * no retries for 4xx (they will not succeed), at most 2 retries for network/5xx.
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 5 * 60_000,
        refetchOnWindowFocus: true,
        retry: (count, error) => {
          if (error instanceof ApiError && error.status >= 400 && error.status < 500) return false;
          return count < 2;
        },
      },
      mutations: { retry: false },
    },
  });
}
