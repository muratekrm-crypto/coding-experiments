'use client';

import { Check, ChevronsUpDown, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuLabel,
  MenuSeparator,
  MenuTrigger,
} from '@/components/ui/menu';
import { useAuth } from '@/lib/auth/auth-provider';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { rememberOrg } from '@/lib/utils/navigation';

export function OrgSwitcher() {
  const t = useT();
  const router = useRouter();
  const { org } = useOrg();
  const { memberships } = useAuth();
  return (
    <Menu>
      <MenuTrigger
        className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-surface-hover"
        aria-label={t('nav.switchOrg')}
      >
        <span
          aria-hidden="true"
          className="flex h-6 w-6 items-center justify-center rounded-md bg-accent-soft text-sm"
        >
          {org.icon ?? org.name.slice(0, 1).toUpperCase()}
        </span>
        <span className="min-w-0 flex-1 truncate text-sm font-semibold">{org.name}</span>
        <ChevronsUpDown className="h-3.5 w-3.5 text-fg-subtle" aria-hidden="true" />
      </MenuTrigger>
      <MenuContent className="w-64">
        <MenuLabel>{t('nav.switchOrg')}</MenuLabel>
        {memberships.map((m) => (
          <MenuItem
            key={m.organizationId}
            icon={
              m.organizationId === org.organizationId ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <span className="inline-block h-3.5 w-3.5" />
              )
            }
            onSelect={() => {
              rememberOrg(m.slug);
              router.push(`/${m.slug}`);
            }}
          >
            <span className="truncate">
              {m.icon ? `${m.icon} ` : ''}
              {m.name}
            </span>
          </MenuItem>
        ))}
        <MenuSeparator />
        <MenuItem
          icon={<Plus className="h-3.5 w-3.5" />}
          onSelect={() => router.push('/onboarding')}
        >
          {t('nav.createOrg')}
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}
