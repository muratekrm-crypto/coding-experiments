'use client';

import type { OrgRole } from '@nexus/shared';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { MessageKey } from '@/lib/i18n';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { cn } from '@/lib/utils/cn';

export interface SettingsNavItem {
  segment: string;
  labelKey: MessageKey;
  group: 'account' | 'organization';
  /** Only shown to owners/admins. */
  adminOnly?: boolean;
  /** Only shown to these org roles (e.g. contributors for API keys). */
  roles?: readonly OrgRole[];
}

const CONTRIBUTORS: readonly OrgRole[] = ['owner', 'admin', 'member'];

/** Settings sections; features append theirs (api keys, webhooks, integrations, audit log, notifications…). */
export const SETTINGS_NAV: SettingsNavItem[] = [
  { segment: 'account', labelKey: 'settings.account', group: 'account' },
  { segment: 'general', labelKey: 'settings.general', group: 'organization' },
  { segment: 'members', labelKey: 'settings.members', group: 'organization' },
  { segment: 'invitations', labelKey: 'settings.invitations', group: 'organization' },
  { segment: 'notifications', labelKey: 'settings.notifications', group: 'account' },
  { segment: 'teams', labelKey: 'settings.teams', group: 'organization' },
  { segment: 'labels', labelKey: 'settings.labels', group: 'organization' },
  { segment: 'custom-fields', labelKey: 'settings.customFields', group: 'organization' },
  { segment: 'api-keys', labelKey: 'settings.apiKeys', group: 'organization', roles: CONTRIBUTORS },
  { segment: 'webhooks', labelKey: 'settings.webhooks', group: 'organization', adminOnly: true },
  {
    segment: 'integrations',
    labelKey: 'settings.integrations',
    group: 'organization',
    adminOnly: true,
  },
  { segment: 'audit-log', labelKey: 'settings.auditLog', group: 'organization', adminOnly: true },
];

export function SettingsNav() {
  const t = useT();
  const pathname = usePathname();
  const { org } = useOrg();
  const isAdmin = org.role === 'owner' || org.role === 'admin';
  const groups: Array<['account' | 'organization', MessageKey]> = [
    ['account', 'settings.account'],
    ['organization', 'settings.organization'],
  ];
  return (
    <nav aria-label={t('settings.title')} className="flex flex-col gap-4">
      {groups.map(([group, label]) => (
        <div key={group}>
          <h2 className="px-2 pb-1 text-xs font-semibold uppercase tracking-wide text-fg-subtle">
            {t(label)}
          </h2>
          <ul className="flex flex-row flex-wrap gap-0.5 md:flex-col">
            {SETTINGS_NAV.filter(
              (i) =>
                i.group === group &&
                (!i.adminOnly || isAdmin) &&
                (!i.roles || i.roles.includes(org.role)),
            ).map((item) => {
              const href = `/${org.slug}/settings/${item.segment}`;
              const active = pathname === href || pathname.startsWith(`${href}/`);
              return (
                <li key={item.segment}>
                  <Link
                    href={href}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'block rounded-md px-2 py-1.5 text-sm',
                      active
                        ? 'bg-surface-hover font-medium'
                        : 'text-fg-muted hover:bg-surface-hover hover:text-fg',
                    )}
                  >
                    {t(item.labelKey)}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function SettingsSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-border bg-surface p-4 sm:p-6" aria-label={title}>
      <h2 className="text-base font-semibold">{title}</h2>
      {description ? <p className="mt-1 text-sm text-fg-muted">{description}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}
