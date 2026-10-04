'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Dialog as D } from 'radix-ui';
import { Menu as MenuIcon } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { formatRoom } from '@nexus/shared/realtime';
import { LogoMark } from '@/components/brand/logo';
import { IconButton } from '@/components/ui/button';
import { OrgDataRealtime } from '@/lib/api/org-data';
import { useAuth } from '@/lib/auth/auth-provider';
import { CommandProvider, useCommandRegistry } from '@/lib/hooks/use-commands';
import { useHotkeys } from '@/lib/hooks/use-hotkeys';
import { useT } from '@/lib/i18n/provider';
import { orgKeys, useOrg } from '@/lib/org/org-provider';
import { useRealtimeRoom } from '@/lib/realtime/provider';
import { CommandPalette } from './command-palette';
import { PRIMARY_NAV } from './nav-config';
import { GLOBAL_OVERLAYS } from './overlays';
import { ShortcutsDialog } from './shortcuts-dialog';
import { Sidebar } from './sidebar';
import { ConnectionIndicator, VerifyEmailBanner } from './status-banners';

function ShellInner({ children }: { children: ReactNode }) {
  const t = useT();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { org } = useOrg();
  const { refetch: refetchMe, user } = useAuth();
  const { setOpen, open, openWith } = useCommandRegistry();
  const [drawer, setDrawer] = useState(false);
  // Close the mobile navigation drawer on any route change (sidebar sections, command palette,
  // in-page links) — adjusting state during render instead of in an effect.
  const pathname = usePathname();
  const [drawerPath, setDrawerPath] = useState(pathname);
  if (pathname !== drawerPath) {
    setDrawerPath(pathname);
    if (drawer) setDrawer(false);
  }
  const [shortcuts, setShortcuts] = useState(false);

  // Org-wide realtime: membership changes refresh member lists and (for us) our own role.
  useRealtimeRoom(formatRoom('org', org.organizationId), (event) => {
    if (event.type.startsWith('member.')) {
      void queryClient.invalidateQueries({ queryKey: orgKeys.members(org.organizationId) });
      void refetchMe();
    }
  });

  useHotkeys([
    { keys: 'mod+k', handler: () => setOpen(!open), allowInInputs: true },
    { keys: '/', handler: () => openWith('') },
    { keys: 'shift+?', handler: () => setShortcuts(true) },
    ...PRIMARY_NAV.filter((n) => n.shortcut).map((n) => ({
      keys: n.shortcut!,
      handler: () => router.push(n.href(org.slug)),
    })),
  ]);

  return (
    <div className="flex h-dvh flex-col">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-accent px-3 py-2 text-accent-fg focus:not-sr-only focus:fixed focus:left-2 focus:top-2"
      >
        {t('common.skipToContent')}
      </a>
      <VerifyEmailBanner />
      <div className="flex min-h-0 flex-1">
        <aside
          className="hidden w-60 shrink-0 border-r border-border md:block"
          aria-label={t('nav.primary')}
        >
          <Sidebar onShowShortcuts={() => setShortcuts(true)} />
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex items-center gap-2 border-b border-border px-2 py-1.5 md:hidden">
            <D.Root open={drawer} onOpenChange={setDrawer}>
              <D.Trigger asChild>
                <IconButton label={t('nav.openMenu')} icon={<MenuIcon className="h-5 w-5" />} />
              </D.Trigger>
              <D.Portal>
                <D.Overlay className="fixed inset-0 z-40 bg-black/40" />
                <D.Content className="fixed inset-y-0 left-0 z-50 w-[min(18rem,85vw)] border-r border-border shadow-card">
                  <D.Title className="sr-only">{t('nav.primary')}</D.Title>
                  <D.Description className="sr-only">{t('nav.primary')}</D.Description>
                  <Sidebar
                    onNavigate={() => setDrawer(false)}
                    onShowShortcuts={() => setShortcuts(true)}
                  />
                </D.Content>
              </D.Portal>
            </D.Root>
            <LogoMark className="h-5 w-5" />
            <span className="truncate text-sm font-semibold">{org.name}</span>
          </header>
          <main id="main" tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto outline-none">
            {children}
          </main>
        </div>
      </div>
      <CommandPalette onShowShortcuts={() => setShortcuts(true)} />
      <ShortcutsDialog open={shortcuts} onOpenChange={setShortcuts} />
      <ConnectionIndicator />
      {user ? <OrgDataRealtime userId={user.id} /> : null}
      {GLOBAL_OVERLAYS.map(({ key, Component }) => (
        <Component key={key} />
      ))}
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <CommandProvider>
      <ShellInner>{children}</ShellInner>
    </CommandProvider>
  );
}
