'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { useT } from '@/lib/i18n';
import { Button } from '../ui/button';

export function OAuthButtons({ returnTo }: { returnTo: string | null }) {
  const t = useT();
  const providers = useQuery({
    queryKey: ['oauth-providers'],
    queryFn: () => api.get<{ id: string; name: string }[]>('/auth/oauth/providers'),
    staleTime: Infinity,
  });
  if (!providers.data?.length) return null;
  return (
    <div className="mt-5">
      <div className="mb-3 flex items-center gap-3 text-xs text-subtle">
        <span className="h-px flex-1 bg-border" />
        {t('auth.orContinueWith')}
        <span className="h-px flex-1 bg-border" />
      </div>
      <div className="flex flex-col gap-2">
        {providers.data.map((p) => (
          <Button key={p.id} variant="outline" size="lg" asChild className="justify-center">
            {/* A full navigation: the API redirects to the provider and back. */}
            <a
              href={`/api/v1/auth/oauth/${encodeURIComponent(p.id)}/start${returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : ''}`}
            >
              {t('auth.continueWithProvider', { provider: p.name })}
            </a>
          </Button>
        ))}
      </div>
    </div>
  );
}
