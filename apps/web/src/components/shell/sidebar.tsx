'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Search } from 'lucide-react';
import { InboxBadge } from '@/components/inbox/inbox-badge';
import { Kbd } from '@/components/ui/misc';
import { useCommandRegistry } from '@/lib/hooks/use-commands';
import { formatHotkey, useIsApplePlatform } from '@/lib/hooks/use-hotkeys';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { cn } from '@/lib/utils/cn';
import { PRIMARY_NAV } from './nav-config';
import { OrgSwitcher } from './org-switcher';
import { SIDEBAR_SECTIONS } from './sections/registry';
import { UserMenu } from './user-menu';

export function Sidebar({
  onNavigate,
  onShowShortcuts,
}: {
  onNavigate?: () => void;
  onShowShortcuts: () => void;
}) {
  const t = useT();
  const pathname = usePathname();
  const { org } = useOrg();
  const { setOpen } = useCommandRegistry();
  const apple = useIsApplePlatform();
  return (
    <div className="flex h-full flex-col gap-2 bg-bg-subtle p-2">
      <OrgSwitcher />
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 rounded-md border border-border bg-surface px-2 py-1.5 text-sm text-fg-muted hover:bg-surface-hover"
      >
        <Search className="h-4 w-4" aria-hidden="true" />
        <span className="flex-1 text-left">{t('nav.search')}…</span>
        {apple === null ? null : <Kbd>{formatHotkey('mod+k', apple).join(' ')}</Kbd>}
      </button>
      <nav
        aria-label={t('nav.primary')}
        className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto"
      >
        <ul className="flex flex-col gap-0.5">
          {PRIMARY_NAV.filter((i) => i.key !== 'search').map((item) => {
            const href = item.href(org.slug);
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <li key={item.key}>
                <Link
                  href={href}
                  onClick={onNavigate}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex items-center gap-2 rounded-md px-2 py-1.5 text-sm',
                    active
                      ? 'bg-surface-hover font-medium text-fg'
                      : 'text-fg-muted hover:bg-surface-hover hover:text-fg',
                  )}
                >
                  <span aria-hidden="true" className="inline-flex">
                    {item.icon}
                  </span>
                  {t(item.labelKey)}
                  {item.key === 'inbox' ? <InboxBadge /> : null}
                </Link>
              </li>
            );
          })}
        </ul>
        {SIDEBAR_SECTIONS.map(({ key, Component }) => (
          <Component key={key} />
        ))}
      </nav>
      <UserMenu onShowShortcuts={onShowShortcuts} />
    </div>
  );
}
