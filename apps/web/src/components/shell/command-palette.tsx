'use client';

import { Command as Cmdk } from 'cmdk';
import { Dialog as D } from 'radix-ui';
import { Building2, Keyboard, Monitor, Moon, Plus, Sun } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useMemo, useState, type ReactNode } from 'react';
import { fuzzyMatch } from '@nexus/shared';
import { SearchPaletteResults } from '@/components/search/palette-provider';
import { Kbd } from '@/components/ui/misc';
import { useAuth } from '@/lib/auth/auth-provider';
import { useCommandRegistry, type Command } from '@/lib/hooks/use-commands';
import { formatHotkey } from '@/lib/hooks/use-hotkeys';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { useSavePreferences } from '@/lib/preferences/preferences';
import { rememberOrg } from '@/lib/utils/navigation';
import { PRIMARY_NAV } from './nav-config';

/**
 * Search providers plug extra result groups into the palette (e.g. global search results).
 * Registered by feature code via `PALETTE_PROVIDERS`.
 */
export interface PaletteProvider {
  key: string;
  /** Rendered inside the cmdk list given the current query; must return Cmdk.Group elements. */
  Component: (props: { query: string; close: () => void }) => ReactNode;
}
export const PALETTE_PROVIDERS: PaletteProvider[] = [
  { key: 'search', Component: SearchPaletteResults },
];

function CommandPaletteInner({ onShowShortcuts }: { onShowShortcuts: () => void }) {
  const t = useT();
  const router = useRouter();
  const { org } = useOrg();
  const { memberships } = useAuth();
  const savePreferences = useSavePreferences();
  const setTheme = savePreferences.mutate;
  const { open, setOpen, commands, initialQuery } = useCommandRegistry();
  // Keyed remount resets the query each time the palette opens (no state syncing effect).
  const [query, setQuery] = useState(initialQuery);

  const close = () => setOpen(false);
  const go = (href: string) => {
    close();
    router.push(href);
  };

  const builtIn: Command[] = useMemo(
    () => [
      ...PRIMARY_NAV.map((n) => ({
        id: `nav:${n.key}`,
        title: t(n.labelKey),
        group: t('nav.palette.groups.navigate'),
        shortcut: n.shortcut,
        icon: n.icon,
        run: () => go(n.href(org.slug)),
      })),
      ...memberships
        .filter((m) => m.organizationId !== org.organizationId)
        .map((m) => ({
          id: `org:${m.slug}`,
          title: `${t('nav.switchOrg')}: ${m.name}`,
          group: t('nav.palette.groups.organizations'),
          icon: <Building2 className="h-4 w-4" />,
          run: () => {
            rememberOrg(m.slug);
            go(`/${m.slug}`);
          },
        })),
      {
        id: 'org:new',
        title: t('nav.createOrg'),
        group: t('nav.palette.groups.organizations'),
        icon: <Plus className="h-4 w-4" />,
        run: () => go('/onboarding'),
      },
      {
        id: 'theme:light',
        title: `${t('nav.theme')}: ${t('nav.themeLight')}`,
        group: t('nav.palette.groups.preferences'),
        icon: <Sun className="h-4 w-4" />,
        run: () => (setTheme({ theme: 'light' }), close()),
      },
      {
        id: 'theme:dark',
        title: `${t('nav.theme')}: ${t('nav.themeDark')}`,
        group: t('nav.palette.groups.preferences'),
        icon: <Moon className="h-4 w-4" />,
        run: () => (setTheme({ theme: 'dark' }), close()),
      },
      {
        id: 'theme:system',
        title: `${t('nav.theme')}: ${t('nav.themeSystem')}`,
        group: t('nav.palette.groups.preferences'),
        icon: <Monitor className="h-4 w-4" />,
        run: () => (setTheme({ theme: 'system' }), close()),
      },
      {
        id: 'help:shortcuts',
        title: t('nav.shortcuts'),
        group: t('nav.palette.groups.help'),
        shortcut: '?',
        icon: <Keyboard className="h-4 w-4" />,
        run: () => (close(), onShowShortcuts()),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `go`/`close` are stable enough per render
    [t, org, memberships, setTheme, onShowShortcuts],
  );

  const all = useMemo(() => [...commands, ...builtIn], [commands, builtIn]);
  const groups = useMemo(() => {
    const filtered = query.trim()
      ? all
          .map((c) => ({ c, m: fuzzyMatch(query, [c.title, ...(c.keywords ?? [])].join(' ')) }))
          .filter((x) => x.m)
          .sort((a, b) => b.m!.score - a.m!.score)
          .map((x) => x.c)
      : all;
    const map = new Map<string, Command[]>();
    for (const c of filtered.slice(0, 60)) map.set(c.group, [...(map.get(c.group) ?? []), c]);
    return [...map.entries()];
  }, [all, query]);

  return (
    <D.Root open={open} onOpenChange={setOpen}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 bg-black/40" />
        <D.Content className="fixed left-1/2 top-[10vh] z-50 w-[min(640px,calc(100vw-1.5rem))] -translate-x-1/2 overflow-hidden rounded-xl border border-border bg-surface shadow-card">
          <D.Title className="sr-only">{t('nav.commandPalette')}</D.Title>
          <D.Description className="sr-only">{t('nav.palette.description')}</D.Description>
          <Cmdk shouldFilter={false} loop label={t('nav.commandPalette')}>
            <Cmdk.Input
              value={query}
              onValueChange={setQuery}
              placeholder={`${t('nav.search')} / ${t('nav.commandPalette')}…`}
              className="h-12 w-full border-b border-border bg-transparent px-4 text-sm outline-none placeholder:text-fg-subtle"
            />
            <Cmdk.List className="max-h-[60vh] overflow-y-auto p-2">
              <Cmdk.Empty className="px-3 py-6 text-center text-sm text-fg-muted">
                {t('nav.palette.noResults')}
              </Cmdk.Empty>
              {PALETTE_PROVIDERS.map(({ key, Component }) => (
                <Component key={key} query={query} close={close} />
              ))}
              {groups.map(([group, cmds]) => (
                <Cmdk.Group
                  key={group}
                  heading={group}
                  className="mb-1 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-fg-subtle"
                >
                  {cmds.map((c) => (
                    <Cmdk.Item
                      key={c.id}
                      value={c.id}
                      onSelect={() => c.run()}
                      className="flex cursor-default items-center gap-2 rounded-md px-2 py-2 text-sm data-[selected=true]:bg-surface-hover"
                    >
                      <span aria-hidden="true" className="inline-flex text-fg-muted">
                        {c.icon}
                      </span>
                      <span className="flex-1 truncate">{c.title}</span>
                      {c.shortcut ? (
                        <span className="flex gap-1">
                          {formatHotkey(c.shortcut).map((k, i) => (
                            <Kbd key={i}>{k}</Kbd>
                          ))}
                        </span>
                      ) : null}
                    </Cmdk.Item>
                  ))}
                </Cmdk.Group>
              ))}
            </Cmdk.List>
          </Cmdk>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

export function CommandPalette({ onShowShortcuts }: { onShowShortcuts: () => void }) {
  const { open, initialQuery } = useCommandRegistry();
  return (
    <CommandPaletteInner
      key={open ? `open:${initialQuery}` : 'closed'}
      onShowShortcuts={onShowShortcuts}
    />
  );
}
