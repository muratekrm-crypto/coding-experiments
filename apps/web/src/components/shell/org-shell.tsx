'use client';

import { Menu as MenuIcon } from 'lucide-react';
import { Dialog as D } from 'radix-ui';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect } from 'react';
import { ApiError, onSessionEnded } from '@/lib/api/client';
import { useOrg } from '@/lib/api/hooks/org';
import { useMe } from '@/lib/api/hooks/session';
import { useHotkeys } from '@/lib/hotkeys';
import { useI18n } from '@/lib/i18n';
import { OrgContextProvider, useOrgPath } from '@/lib/org-context';
import { LAST_ORG_KEY } from '@/lib/preferences';
import { RealtimeProvider } from '@/lib/realtime/react';
import { useTheme } from '@/lib/theme';
import { setUi, useUi } from '@/lib/ui-store';
import { CommandPalette } from '../command/command-palette';
import { CreateIssueDialog } from '../issues/create-issue-dialog';
import { ShortcutsDialog } from '../command/shortcuts-dialog';
import { ConfirmProvider } from '../ui/confirm';
import { EmptyState, Spinner } from '../ui/misc';
import { Button } from '../ui/button';
import { ConnectionBanner } from './connection-banner';
import { RealtimeBridge } from './realtime-bridge';
import { Sidebar } from './sidebar';

function FullPageSpinner() {
  const { t } = useI18n();
  return (
    <div className="flex h-dvh items-center justify-center text-muted">
      <Spinner className="h-6 w-6" label={t('app.loading')} />
    </div>
  );
}

function GlobalShortcuts() {
  const router = useRouter();
  const { resolved, setPreference } = useTheme();
  const orgPath = useOrgPath();
  const go = (path: string) => () => router.push(orgPath(path));
  useHotkeys({
    'mod+k': () => setUi({ commandOpen: true, commandMode: 'commands' }),
    '/': () => setUi({ commandOpen: true, commandMode: 'search' }),
    c: () => setUi({ createIssue: {} }),
    '?': () => setUi({ shortcutsOpen: true }),
    'g i': go('/inbox'),
    'g m': go('/my-issues'),
    'g p': go('/projects'),
    'g d': go('/docs'),
    'g c': go('/chat'),
    'g s': go('/settings'),
    'mod+shift+l': () => setPreference(resolved === 'dark' ? 'light' : 'dark'),
  });
  return null;
}

/** Mirrors the signed-in user's saved preferences (locale, theme) into the UI once loaded. */
function SyncPreferences({
  locale,
  theme,
}: {
  locale: 'en' | 'tr';
  theme: 'system' | 'light' | 'dark';
}) {
  const i18n = useI18n();
  const themeCtx = useTheme();
  useEffect(() => {
    if (i18n.locale !== locale) i18n.setLocale(locale);
    if (themeCtx.preference !== theme) themeCtx.setPreference(theme);
    // Only when the profile values change, not when the user toggles locally.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locale, theme]);
  return null;
}

export function OrgShell({ slug, children }: { slug: string; children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { t } = useI18n();
  const me = useMe();
  const org = useOrg(slug);
  const mobileNavOpen = useUi((s) => s.mobileNavOpen);

  const toLogin = useCallback(() => {
    const next = encodeURIComponent(window.location.pathname + window.location.search);
    router.replace(`/login?next=${next}`);
  }, [router]);

  useEffect(() => onSessionEnded(toLogin), [toLogin]);

  useEffect(() => {
    if (me.error instanceof ApiError && me.error.status === 401) toLogin();
  }, [me.error, toLogin]);

  useEffect(() => {
    if (org.data) {
      try {
        localStorage.setItem(LAST_ORG_KEY, org.data.slug);
      } catch {
        /* storage unavailable */
      }
    }
  }, [org.data]);

  // Close the mobile drawer on navigation.
  useEffect(() => {
    setUi({ mobileNavOpen: false });
  }, [pathname]);

  if (me.isPending || org.isPending) return <FullPageSpinner />;
  if (me.isError) return <FullPageSpinner />;
  if (org.isError || !org.data) {
    return (
      <div className="flex h-dvh items-center justify-center">
        <EmptyState
          title={t('common.notFound')}
          description={t('common.notFoundDescription')}
          action={
            <Button variant="primary" onClick={() => router.replace('/')}>
              {t('common.back')}
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <OrgContextProvider value={{ slug, org: org.data, me: me.data }}>
      <RealtimeProvider org={org.data.slug} onSessionEnded={toLogin}>
        <ConfirmProvider>
          <SyncPreferences locale={me.data.locale} theme={me.data.theme} />
          <RealtimeBridge org={slug} />
          <GlobalShortcuts />
          <div className="flex h-dvh overflow-hidden bg-canvas">
            <a
              href="#main"
              className="sr-only z-[100] rounded-md bg-accent px-3 py-2 text-accent-fg focus:not-sr-only focus:fixed focus:left-2 focus:top-2"
            >
              {t('app.skipToContent')}
            </a>
            <aside className="hidden w-60 shrink-0 border-r border-border bg-surface md:block">
              <Sidebar />
            </aside>
            <D.Root open={mobileNavOpen} onOpenChange={(open) => setUi({ mobileNavOpen: open })}>
              <D.Portal>
                <D.Overlay className="fixed inset-0 z-40 bg-overlay md:hidden" />
                <D.Content
                  className="fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] border-r border-border bg-surface shadow-pop focus:outline-none md:hidden"
                  aria-describedby={undefined}
                >
                  <D.Title className="sr-only">{t('nav.mainNavigation')}</D.Title>
                  <Sidebar onNavigate={() => setUi({ mobileNavOpen: false })} />
                </D.Content>
              </D.Portal>
            </D.Root>
            <div className="flex min-w-0 flex-1 flex-col">
              <ConnectionBanner />
              <main
                id="main"
                tabIndex={-1}
                className="min-h-0 flex-1 overflow-y-auto focus:outline-none"
              >
                {children}
              </main>
            </div>
          </div>
          <CommandPalette />
          <CreateIssueDialog />
          <ShortcutsDialog />
        </ConfirmProvider>
      </RealtimeProvider>
    </OrgContextProvider>
  );
}

/** Button that opens the navigation drawer on small screens. */
export function MobileNavButton() {
  const { t } = useI18n();
  return (
    <button
      type="button"
      className="-ml-1 rounded-md p-1.5 text-muted hover:bg-surface-2 hover:text-fg md:hidden"
      aria-label={t('nav.openSidebar')}
      onClick={() => setUi({ mobileNavOpen: true })}
    >
      <MenuIcon className="h-5 w-5" aria-hidden="true" />
    </button>
  );
}
