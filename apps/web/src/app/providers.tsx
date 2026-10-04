'use client';

import type { Locale } from '@nexus/shared';
import { QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { TooltipProvider } from '@/components/ui/misc';
import { Toaster } from '@/components/ui/toast';
import { AuthProvider } from '@/lib/auth/auth-provider';
import { I18nProvider } from '@/lib/i18n/provider';
import { PreferencesSync } from '@/lib/preferences/preferences';
import { createQueryClient } from '@/lib/providers/query-client';
import { RealtimeProvider } from '@/lib/realtime/provider';
import { ThemeProvider } from '@/lib/theme/theme';

export function Providers({
  locale,
  timeZone,
  children,
}: {
  locale: Locale;
  /** Time zone of the last signed-in profile on this browser (cookie), if any. */
  timeZone?: string;
  children: ReactNode;
}) {
  const [queryClient] = useState(createQueryClient);
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <I18nProvider initialLocale={locale} timeZone={timeZone}>
          <TooltipProvider>
            <AuthProvider>
              <PreferencesSync />
              <RealtimeProvider>
                {children}
                <Toaster />
              </RealtimeProvider>
            </AuthProvider>
          </TooltipProvider>
        </I18nProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
