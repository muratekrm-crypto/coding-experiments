'use client';

import type { SearchHit } from '@nexus/shared/schemas';
import { useQuery } from '@tanstack/react-query';
import { Command } from 'cmdk';
import {
  BarChart3,
  CircleDot,
  FileText,
  FolderKanban,
  Hash,
  Inbox,
  Keyboard,
  Languages,
  Layers,
  MessageSquare,
  Moon,
  Plus,
  Search,
  Settings,
  User,
  Users,
} from 'lucide-react';
import { Dialog as D } from 'radix-ui';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/lib/api/client';
import { useTeams } from '@/lib/api/hooks/org';
import { qk } from '@/lib/api/keys';
import { useI18n, type MessageKey } from '@/lib/i18n';
import { useOrgPath, useOrgSlug } from '@/lib/org-context';
import { useTheme } from '@/lib/theme';
import { setUi, useUi } from '@/lib/ui-store';
import { useDebounced } from '@/lib/use-debounced';
import { Spinner } from '../ui/misc';

const HIT_ICONS: Record<SearchHit['type'], React.ReactNode> = {
  ISSUE: <CircleDot className="h-4 w-4" />,
  PROJECT: <FolderKanban className="h-4 w-4" />,
  DOCUMENT: <FileText className="h-4 w-4" />,
  TEAM: <Users className="h-4 w-4" />,
  CHANNEL: <Hash className="h-4 w-4" />,
  MESSAGE: <MessageSquare className="h-4 w-4" />,
  MEMBER: <User className="h-4 w-4" />,
};

const ITEM =
  'flex cursor-default items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-fg data-[selected=true]:bg-surface-2';
const GROUP =
  '[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-2 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-subtle';

export function CommandPalette() {
  const open = useUi((s) => s.commandOpen);
  const mode = useUi((s) => s.commandMode);
  return (
    <D.Root open={open} onOpenChange={(o) => setUi({ commandOpen: o })}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 bg-overlay" />
        <D.Content
          className="fixed left-1/2 top-[12vh] z-50 w-[min(640px,calc(100vw-2rem))] -translate-x-1/2 overflow-hidden rounded-xl border border-border bg-canvas shadow-pop focus:outline-none"
          aria-describedby={undefined}
        >
          {/* Keyed by mode so reopening starts fresh. */}
          {open ? <Palette key={mode} mode={mode} /> : null}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

function Palette({ mode }: { mode: 'commands' | 'search' }) {
  const { t, locale, setLocale } = useI18n();
  const router = useRouter();
  const org = useOrgSlug();
  const orgPath = useOrgPath();
  const teams = useTeams();
  const { resolved, setPreference } = useTheme();
  const [query, setQuery] = useState('');
  const debounced = useDebounced(query.trim(), 150);

  const search = useQuery({
    queryKey: qk.search(org, debounced, 'palette'),
    queryFn: ({ signal }) =>
      api.get<{ hits: SearchHit[] }>(`/orgs/${org}/search`, { q: debounced, limit: 20 }, signal),
    enabled: debounced.length > 0,
    staleTime: 10_000,
  });

  const run = (fn: () => void) => {
    setUi({ commandOpen: false });
    fn();
  };
  const go = (path: string) => run(() => router.push(orgPath(path)));

  const nav: { key: MessageKey; path: string; icon: React.ReactNode }[] = [
    { key: 'shortcuts.goInbox', path: '/inbox', icon: <Inbox className="h-4 w-4" /> },
    { key: 'shortcuts.goMyIssues', path: '/my-issues', icon: <CircleDot className="h-4 w-4" /> },
    { key: 'nav.allIssues', path: '/issues', icon: <Layers className="h-4 w-4" /> },
    { key: 'shortcuts.goProjects', path: '/projects', icon: <FolderKanban className="h-4 w-4" /> },
    { key: 'shortcuts.goDocs', path: '/docs', icon: <FileText className="h-4 w-4" /> },
    { key: 'shortcuts.goChat', path: '/chat', icon: <Hash className="h-4 w-4" /> },
    { key: 'nav.dashboards', path: '/dashboards', icon: <BarChart3 className="h-4 w-4" /> },
    { key: 'shortcuts.goSettings', path: '/settings', icon: <Settings className="h-4 w-4" /> },
  ];

  const hits = search.data?.hits ?? [];
  return (
    <Command label={t('nav.commandMenu')} loop>
      <D.Title className="sr-only">{t('nav.commandMenu')}</D.Title>
      <div className="flex items-center gap-2 border-b border-border px-3">
        <Search className="h-4 w-4 text-subtle" aria-hidden="true" />
        <Command.Input
          value={query}
          onValueChange={setQuery}
          placeholder={mode === 'search' ? t('search.placeholder') : t('command.placeholder')}
          className="h-12 flex-1 bg-transparent text-[15px] outline-none placeholder:text-subtle"
        />
        {search.isFetching ? <Spinner className="h-4 w-4 text-subtle" /> : null}
      </div>
      <Command.List className="max-h-[min(60vh,440px)] overflow-y-auto p-1.5">
        <Command.Empty className="px-3 py-8 text-center text-sm text-muted">
          {debounced ? t('search.noResults', { query: debounced }) : t('common.empty')}
        </Command.Empty>

        {hits.length > 0 ? (
          <Command.Group heading={t('search.results')} className={GROUP}>
            {hits.map((hit) => (
              <Command.Item
                key={`${hit.type}:${hit.id}`}
                value={`hit:${hit.type}:${hit.id} ${hit.title}`}
                // Server results already match the query; keep them through cmdk's filter.
                keywords={[query]}
                onSelect={() => run(() => router.push(hit.href))}
                className={ITEM}
              >
                <span className="text-subtle" aria-hidden="true">
                  {HIT_ICONS[hit.type]}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{hit.title}</span>
                  {hit.snippet ? (
                    <span className="block truncate text-xs text-muted">{hit.snippet}</span>
                  ) : null}
                </span>
                <span className="text-xs text-subtle">
                  {t(`search.types.${hit.type}` as MessageKey)}
                </span>
              </Command.Item>
            ))}
          </Command.Group>
        ) : null}

        <Command.Group heading={t('command.actions')} className={GROUP}>
          <Command.Item
            value="create issue"
            onSelect={() => run(() => setUi({ createIssue: {} }))}
            className={ITEM}
          >
            <Plus className="h-4 w-4 text-subtle" aria-hidden="true" />
            {t('shortcuts.createIssue')}
          </Command.Item>
          <Command.Item
            value="toggle theme dark light"
            onSelect={() => run(() => setPreference(resolved === 'dark' ? 'light' : 'dark'))}
            className={ITEM}
          >
            <Moon className="h-4 w-4 text-subtle" aria-hidden="true" />
            {t('shortcuts.toggleTheme')}
          </Command.Item>
          <Command.Item
            value="language dil english türkçe"
            onSelect={() => run(() => setLocale(locale === 'en' ? 'tr' : 'en'))}
            className={ITEM}
          >
            <Languages className="h-4 w-4 text-subtle" aria-hidden="true" />
            {locale === 'en' ? 'Türkçe' : 'English'}
          </Command.Item>
          <Command.Item
            value="keyboard shortcuts help"
            onSelect={() => run(() => setUi({ shortcutsOpen: true }))}
            className={ITEM}
          >
            <Keyboard className="h-4 w-4 text-subtle" aria-hidden="true" />
            {t('shortcuts.showShortcuts')}
          </Command.Item>
        </Command.Group>

        <Command.Group heading={t('shortcuts.navigation')} className={GROUP}>
          {nav.map((n) => (
            <Command.Item
              key={n.path}
              value={`go ${t(n.key)}`}
              onSelect={() => go(n.path)}
              className={ITEM}
            >
              <span className="text-subtle" aria-hidden="true">
                {n.icon}
              </span>
              {t(n.key)}
            </Command.Item>
          ))}
          {(teams.data ?? [])
            .filter((team) => !team.archivedAt)
            .map((team) => (
              <Command.Item
                key={team.id}
                value={`team ${team.name} ${team.key}`}
                onSelect={() => go(`/team/${team.key}/issues`)}
                className={ITEM}
              >
                <Users className="h-4 w-4 text-subtle" aria-hidden="true" />
                {team.name}
                <span className="ml-auto text-xs text-subtle">{team.key}</span>
              </Command.Item>
            ))}
        </Command.Group>
      </Command.List>
    </Command>
  );
}
