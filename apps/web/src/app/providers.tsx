'use client';

import { QueryClientProvider } from '@tanstack/react-query';
import { Tooltip } from 'radix-ui';
import { useState } from 'react';
import { Toaster } from 'sonner';
import { createQueryClient } from '@/lib/api/query';
import { I18nProvider } from '@/lib/i18n';
import { ThemeProvider, useTheme } from '@/lib/theme';

function ThemedToaster() {
  const { resolved } = useTheme();
  return <Toaster theme={resolved} position="bottom-right" closeButton richColors />;
}

export function Providers({
  locale,
  theme,
  children,
}: {
  locale: string;
  theme: string | undefined;
  children: React.ReactNode;
}) {
  const [queryClient] = useState(createQueryClient);
  return (
    <QueryClientProvider client={queryClient}>
      <I18nProvider initialLocale={locale}>
        <ThemeProvider initialPreference={theme}>
          <Tooltip.Provider delayDuration={400}>
            {children}
            <ThemedToaster />
          </Tooltip.Provider>
        </ThemeProvider>
      </I18nProvider>
    </QueryClientProvider>
  );
}
