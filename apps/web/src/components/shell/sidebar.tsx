'use client';

import type { OrgMembershipSummary } from '@nexus/shared/schemas';
import {
  BarChart3,
  Bell,
  Check,
  ChevronDown,
  CircleDot,
  FileText,
  FolderKanban,
  Hash,
  Inbox,
  KanbanSquare,
  Layers,
  LogOut,
  Monitor,
  Moon,
  Plus,
  Search,
  Settings,
  Star,
  Sun,
  UserRound,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useMyOrgs, useLogout } from '@/lib/api/hooks/session';
import { useTeams } from '@/lib/api/hooks/org';
import { useUnreadNotificationCount } from '@/lib/api/hooks/notifications';
import { useChatUnread, useFavorites } from '@/lib/api/hooks/shell';
import { cn } from '@/lib/cn';
import { formatHotkey } from '@/lib/hotkeys';
import { useI18n } from '@/lib/i18n';
import { useOrgContext, useOrgPath } from '@/lib/org-context';
import { useTheme, type ThemePreference } from '@/lib/theme';
import { setUi } from '@/lib/ui-store';
import { Avatar } from '../ui/avatar';
import { Kbd } from '../ui/misc';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuLabel,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuSub,
  MenuSubContent,
  MenuSubTrigger,
  MenuTrigger,
} from '../ui/menu';

function NavLink({
  href,
  icon,
  label,
  badge,
  exact = false,
  onNavigate,
}: {
  href: string;
  icon: React.ReactNode;
  label: string;
  badge?: number;
  exact?: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const active = exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex h-8 items-center gap-2.5 rounded-md px-2 text-[13px] font-medium',
        active ? 'bg-surface-3 text-fg' : 'text-muted hover:bg-surface-2 hover:text-fg',
      )}
    >
      <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center" aria-hidden="true">
        {icon}
      </span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {badge ? (
        <span className="rounded-full bg-accent px-1.5 text-[11px] font-semibold text-accent-fg">
          {badge > 99 ? '99+' : badge}
        </span>
      ) : null}
    </Link>
  );
}

function Section({
  title,
  children,
  action,
}: {
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="mt-4">
      <div className="mb-1 flex items-center justify-between px-2">
        <h2 className="text-[11px] font-semibold uppercase tracking-wide text-subtle">{title}</h2>
        {action}
      </div>
      <div className="flex flex-col gap-px">{children}</div>
    </div>
  );
}

function OrgMenu() {
  const { org, me } = useOrgContext();
  const { t, locale, setLocale } = useI18n();
  const { preference, setPreference } = useTheme();
  const orgs = useMyOrgs();
  const logout = useLogout();
  const router = useRouter();
  const orgPath = useOrgPath();

  const signOut = async () => {
    await logout.mutateAsync().catch(() => undefined);
    router.replace('/login');
  };

  return (
    <Menu>
      <MenuTrigger
        className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-surface-2"
        aria-label={t('nav.switchOrganization')}
      >
        <span
          className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-accent text-xs font-bold text-accent-fg"
          aria-hidden="true"
        >
          {org.icon ?? org.name.slice(0, 1).toLocaleUpperCase(locale)}
        </span>
        <span className="min-w-0 flex-1 truncate text-sm font-semibold">{org.name}</span>
        <ChevronDown className="h-3.5 w-3.5 text-subtle" aria-hidden="true" />
      </MenuTrigger>
      <MenuContent className="w-64">
        <MenuLabel>{me.email}</MenuLabel>
        {(orgs.data ?? []).map((o: OrgMembershipSummary) => (
          <MenuItem key={o.id} onSelect={() => router.push(`/${o.slug}`)}>
            <span className="min-w-0 flex-1 truncate">{o.name}</span>
            {o.slug === org.slug ? (
              <Check className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            ) : null}
          </MenuItem>
        ))}
        <MenuItem onSelect={() => router.push('/onboarding')}>
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          {t('nav.createOrganization')}
        </MenuItem>
        <MenuSeparator />
        <MenuItem onSelect={() => router.push(orgPath('/settings/account'))}>
          <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
          {t('nav.account')}
        </MenuItem>
        <MenuItem onSelect={() => router.push(orgPath('/settings'))}>
          <Settings className="h-3.5 w-3.5" aria-hidden="true" />
          {t('nav.settings')}
        </MenuItem>
        <MenuSub>
          <MenuSubTrigger>
            <Sun className="h-3.5 w-3.5" aria-hidden="true" />
            {t('nav.theme')}
          </MenuSubTrigger>
          <MenuSubContent>
            <MenuRadioGroup
              value={preference}
              onValueChange={(v) => setPreference(v as ThemePreference)}
            >
              <MenuRadioItem value="system">
                <Monitor className="h-3.5 w-3.5" aria-hidden="true" /> {t('theme.system')}
              </MenuRadioItem>
              <MenuRadioItem value="light">
                <Sun className="h-3.5 w-3.5" aria-hidden="true" /> {t('theme.light')}
              </MenuRadioItem>
              <MenuRadioItem value="dark">
                <Moon className="h-3.5 w-3.5" aria-hidden="true" /> {t('theme.dark')}
              </MenuRadioItem>
            </MenuRadioGroup>
          </MenuSubContent>
        </MenuSub>
        <MenuSub>
          <MenuSubTrigger>
            <span
              className="inline-flex h-3.5 w-3.5 items-center justify-center text-[10px] font-bold"
              aria-hidden="true"
            >
              A
            </span>
            {t('nav.language')}
          </MenuSubTrigger>
          <MenuSubContent>
            <MenuRadioGroup
              value={locale}
              onValueChange={(v) => setLocale(v === 'tr' ? 'tr' : 'en')}
            >
              <MenuRadioItem value="en" lang="en">
                English
              </MenuRadioItem>
              <MenuRadioItem value="tr" lang="tr">
                Türkçe
              </MenuRadioItem>
            </MenuRadioGroup>
          </MenuSubContent>
        </MenuSub>
        <MenuSeparator />
        <MenuItem onSelect={() => void signOut()}>
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          {t('nav.logout')}
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useI18n();
  const { me } = useOrgContext();
  const orgPath = useOrgPath();
  const teams = useTeams();
  const unread = useUnreadNotificationCount();
  const chatUnread = useChatUnread();
  const favorites = useFavorites();
  const nav = onNavigate ? { onNavigate } : {};

  const favoriteHref = (f: { targetType: string; targetId: string }) => {
    switch (f.targetType) {
      case 'DOCUMENT':
        return orgPath(`/docs/${f.targetId}`);
      case 'PROJECT':
        return orgPath(`/project/${f.targetId}`);
      case 'ISSUE':
        return orgPath(`/issue/${f.targetId}`);
      case 'VIEW':
        return orgPath(`/views/${f.targetId}`);
      default:
        return orgPath(`/chat/${f.targetId}`);
    }
  };

  return (
    <nav aria-label={t('nav.mainNavigation')} className="flex h-full flex-col">
      <div className="p-2">
        <OrgMenu />
      </div>
      <div className="flex gap-1 px-2 pb-1">
        <button
          type="button"
          onClick={() => setUi({ commandOpen: true, commandMode: 'search' })}
          className="flex h-8 flex-1 items-center gap-2 rounded-md border border-border bg-canvas px-2 text-[13px] text-muted hover:text-fg"
        >
          <Search className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="flex-1 text-left">{t('nav.search')}</span>
          <Kbd>{formatHotkey('mod+k')}</Kbd>
        </button>
        <button
          type="button"
          onClick={() => setUi({ createIssue: {} })}
          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-canvas text-muted hover:text-fg"
          aria-label={t('nav.newIssue')}
          title={`${t('nav.newIssue')} (C)`}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
        <div className="mt-2 flex flex-col gap-px">
          <NavLink
            href={orgPath('/inbox')}
            icon={<Inbox className="h-4 w-4" />}
            label={t('nav.inbox')}
            badge={unread}
            {...nav}
          />
          <NavLink
            href={orgPath('/my-issues')}
            icon={<CircleDot className="h-4 w-4" />}
            label={t('nav.myIssues')}
            {...nav}
          />
          <NavLink
            href={orgPath('/issues')}
            icon={<Layers className="h-4 w-4" />}
            label={t('nav.allIssues')}
            {...nav}
          />
          <NavLink
            href={orgPath('/views')}
            icon={<KanbanSquare className="h-4 w-4" />}
            label={t('nav.views')}
            {...nav}
          />
          <NavLink
            href={orgPath('/projects')}
            icon={<FolderKanban className="h-4 w-4" />}
            label={t('nav.projects')}
            {...nav}
          />
          <NavLink
            href={orgPath('/docs')}
            icon={<FileText className="h-4 w-4" />}
            label={t('nav.docs')}
            {...nav}
          />
          <NavLink
            href={orgPath('/chat')}
            icon={<Hash className="h-4 w-4" />}
            label={t('nav.chat')}
            badge={chatUnread.mentions || undefined}
            {...nav}
          />
          <NavLink
            href={orgPath('/dashboards')}
            icon={<BarChart3 className="h-4 w-4" />}
            label={t('nav.dashboards')}
            {...nav}
          />
        </div>

        {favorites.data && favorites.data.length > 0 ? (
          <Section title={t('nav.favorites')}>
            {favorites.data.map((f) => (
              <NavLink
                key={f.id}
                href={favoriteHref(f)}
                icon={
                  f.icon ? (
                    <span>{f.icon.startsWith('lucide:') ? '•' : f.icon}</span>
                  ) : (
                    <Star className="h-4 w-4" />
                  )
                }
                label={f.title}
                {...nav}
              />
            ))}
          </Section>
        ) : null}

        <Section title={t('nav.teams')}>
          {(teams.data ?? [])
            .filter(
              (team) =>
                !team.archivedAt && (team.viewerRole !== null || team.visibility === 'PUBLIC'),
            )
            .map((team) => (
              <NavLink
                key={team.id}
                href={orgPath(`/team/${team.key}/issues`)}
                icon={
                  <span
                    className="inline-flex h-4 w-4 items-center justify-center rounded text-[9px] font-bold text-white"
                    style={{ backgroundColor: team.color }}
                  >
                    {team.icon && !team.icon.startsWith('lucide:')
                      ? team.icon
                      : team.key.slice(0, 1)}
                  </span>
                }
                label={team.name}
                {...nav}
              />
            ))}
        </Section>
      </div>

      <div className="flex items-center gap-2 border-t border-border p-2">
        <Avatar user={{ id: me.id, name: me.name, avatarUrl: me.avatarUrl }} size="sm" decorative />
        <span className="min-w-0 flex-1 truncate text-[13px] text-muted">{me.name}</span>
        <Link
          href={orgPath('/inbox')}
          className="rounded-md p-1 text-muted hover:bg-surface-2 hover:text-fg"
          aria-label={t('nav.inbox')}
          onClick={onNavigate}
        >
          <Bell className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </nav>
  );
}
