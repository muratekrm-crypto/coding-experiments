'use client';

import { Moon, Sun } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';

/** Centered card layout for sign-in flows, with language and theme switches. */
export function AuthFrame({ children }: { children: React.ReactNode }) {
  const { t, locale, setLocale } = useI18n();
  const { resolved, setPreference } = useTheme();
  return (
    <div className="flex min-h-dvh flex-col bg-surface">
      <div className="flex justify-end gap-1 p-3">
        <button
          type="button"
          onClick={() => setLocale(locale === 'en' ? 'tr' : 'en')}
          className="rounded-md px-2 py-1 text-xs font-medium text-muted hover:bg-surface-2 hover:text-fg"
          lang={locale === 'en' ? 'tr' : 'en'}
        >
          {locale === 'en' ? 'Türkçe' : 'English'}
        </button>
        <button
          type="button"
          onClick={() => setPreference(resolved === 'dark' ? 'light' : 'dark')}
          className="rounded-md p-1.5 text-muted hover:bg-surface-2 hover:text-fg"
          aria-label={t('theme.toggle')}
        >
          {resolved === 'dark' ? (
            <Sun className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Moon className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>
      <main className="flex flex-1 items-start justify-center px-4 pb-16 pt-[6vh]">
        <div className="w-full max-w-[400px]">
          <div className="mb-6 flex items-center justify-center gap-2" aria-hidden="true">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-sm font-black text-accent-fg">
              N
            </span>
            <span className="text-lg font-semibold tracking-tight">NEXUS</span>
          </div>
          <div className="rounded-xl border border-border bg-canvas p-6 shadow-pop">{children}</div>
        </div>
      </main>
    </div>
  );
}

export function AuthTitle({
  children,
  description,
}: {
  children: React.ReactNode;
  description?: string;
}) {
  return (
    <div className="mb-5">
      {typeof children === 'string' ? <title>{`${children} · NEXUS`}</title> : null}
      <h1 className="text-xl font-semibold tracking-tight">{children}</h1>
      {description ? <p className="mt-1 text-sm text-muted">{description}</p> : null}
    </div>
  );
}
