'use client';

import { Keyboard, LogOut, Monitor, Moon, Sun, UserRound } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Avatar } from '@/components/ui/avatar';
import {
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuItem,
  MenuLabel,
  MenuSeparator,
  MenuTrigger,
} from '@/components/ui/menu';
import { useAuth } from '@/lib/auth/auth-provider';
import { useI18n } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { useSavePreferences } from '@/lib/preferences/preferences';
import { useTheme } from '@/lib/theme/theme';

export function UserMenu({ onShowShortcuts }: { onShowShortcuts: () => void }) {
  const { user, logout } = useAuth();
  const { t, locale } = useI18n();
  const { preference } = useTheme();
  const { org } = useOrg();
  const router = useRouter();
  // The profile is authoritative: saving updates it optimistically and PreferencesSync applies it.
  const savePreferences = useSavePreferences();
  if (!user) return null;
  return (
    <Menu>
      <MenuTrigger
        className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-surface-hover"
        aria-label={t('nav.account')}
      >
        <Avatar name={user.name} src={user.avatarUrl} id={user.id} size={22} decorative />
        <span className="min-w-0 flex-1 truncate text-sm">{user.name}</span>
      </MenuTrigger>
      <MenuContent className="w-60">
        <MenuLabel>{user.email}</MenuLabel>
        <MenuItem
          icon={<UserRound className="h-3.5 w-3.5" />}
          onSelect={() => router.push(`/${org.slug}/settings/account`)}
        >
          {t('nav.account')}
        </MenuItem>
        <MenuItem
          icon={<Keyboard className="h-3.5 w-3.5" />}
          shortcut="?"
          onSelect={onShowShortcuts}
        >
          {t('nav.shortcuts')}
        </MenuItem>
        <MenuSeparator />
        <MenuLabel>{t('nav.theme')}</MenuLabel>
        {(
          [
            ['system', t('nav.themeSystem'), <Monitor key="s" className="h-3.5 w-3.5" />],
            ['light', t('nav.themeLight'), <Sun key="l" className="h-3.5 w-3.5" />],
            ['dark', t('nav.themeDark'), <Moon key="d" className="h-3.5 w-3.5" />],
          ] as const
        ).map(([value, label]) => (
          <MenuCheckboxItem
            key={value}
            checked={preference === value}
            onCheckedChange={() => savePreferences.mutate({ theme: value })}
          >
            {label}
          </MenuCheckboxItem>
        ))}
        <MenuSeparator />
        <MenuLabel>{t('nav.language')}</MenuLabel>
        <MenuCheckboxItem
          checked={locale === 'en'}
          onCheckedChange={() => savePreferences.mutate({ locale: 'en' })}
        >
          English
        </MenuCheckboxItem>
        <MenuCheckboxItem
          checked={locale === 'tr'}
          onCheckedChange={() => savePreferences.mutate({ locale: 'tr' })}
        >
          Türkçe
        </MenuCheckboxItem>
        <MenuSeparator />
        <MenuItem icon={<LogOut className="h-3.5 w-3.5" />} onSelect={() => void logout()}>
          {t('auth.signOut')}
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}
