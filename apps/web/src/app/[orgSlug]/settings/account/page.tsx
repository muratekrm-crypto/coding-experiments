'use client';

import type { Locale, ThemePreference } from '@nexus/shared';
import type { Session, User } from '@nexus/shared/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Laptop } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { SettingsSection } from '@/components/settings/settings-nav';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Field, FormError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Badge, Checkbox, Skeleton } from '@/components/ui/misc';
import { toast } from '@/components/ui/toast';
import { ApiError, http } from '@/lib/api/client';
import { meQueryKey, useAuth } from '@/lib/auth/auth-provider';
import { useI18n } from '@/lib/i18n/provider';
import { useTheme } from '@/lib/theme/theme';

const nativeSelect =
  'h-9 w-full rounded-md border border-border bg-surface px-2 text-sm text-fg focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25';

function ProfileForm({ user }: { user: User }) {
  const { t, setLocale } = useI18n();
  const { setPreference } = useTheme();
  const queryClient = useQueryClient();
  const [name, setName] = useState(user.name);
  const [avatarUrl, setAvatarUrl] = useState(user.avatarUrl ?? '');
  const [locale, setLoc] = useState<Locale>(user.locale);
  const [timezone, setTimezone] = useState(user.timezone);
  const [theme, setTheme] = useState<ThemePreference>(user.theme);
  const zones = useMemo(() => {
    try {
      return Intl.supportedValuesOf('timeZone');
    } catch {
      return [user.timezone, 'UTC'];
    }
  }, [user.timezone]);
  const save = useMutation({
    mutationFn: () =>
      http.patch<{ user: User }>('/api/v1/account/profile', {
        name,
        avatarUrl: avatarUrl || null,
        locale,
        timezone,
        theme,
      }),
    onSuccess: (res) => {
      queryClient.setQueryData(meQueryKey, (prev: unknown) =>
        prev ? { ...(prev as object), user: res.user } : prev,
      );
      setLocale(res.user.locale);
      setPreference(res.user.theme);
      toast.success(t('settings.saved'));
    },
  });
  const err = save.error instanceof ApiError ? save.error : null;
  const fields = err?.fieldErrors() ?? {};
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate();
  };
  return (
    <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2" noValidate>
      <FormError message={err && !Object.keys(fields).length ? err.message : null} />
      <Field label={t('settings.name')} required error={fields.name} className="sm:col-span-2">
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={120}
          autoComplete="name"
        />
      </Field>
      <Field label={t('settings.avatarUrl')} error={fields.avatarUrl} className="sm:col-span-2">
        <Input
          value={avatarUrl}
          onChange={(e) => setAvatarUrl(e.target.value)}
          type="url"
          placeholder="https://…"
        />
      </Field>
      <Field label={t('settings.language')}>
        <select
          className={nativeSelect}
          value={locale}
          onChange={(e) => setLoc(e.target.value as Locale)}
        >
          <option value="en">English</option>
          <option value="tr">Türkçe</option>
        </select>
      </Field>
      <Field label={t('settings.theme')}>
        <select
          className={nativeSelect}
          value={theme}
          onChange={(e) => setTheme(e.target.value as ThemePreference)}
        >
          <option value="system">{t('nav.themeSystem')}</option>
          <option value="light">{t('nav.themeLight')}</option>
          <option value="dark">{t('nav.themeDark')}</option>
        </select>
      </Field>
      <Field label={t('settings.timezone')} error={fields.timezone} className="sm:col-span-2">
        <select
          className={nativeSelect}
          value={timezone}
          onChange={(e) => setTimezone(e.target.value)}
        >
          {zones.map((z) => (
            <option key={z} value={z}>
              {z}
            </option>
          ))}
        </select>
      </Field>
      <div className="sm:col-span-2">
        <Button type="submit" variant="primary" loading={save.isPending}>
          {t('common.save')}
        </Button>
      </div>
    </form>
  );
}

function PasswordForm() {
  const { t } = useI18n();
  const [currentPassword, setCurrent] = useState('');
  const [newPassword, setNew] = useState('');
  const [signOutOtherSessions, setSignOut] = useState(true);
  const queryClient = useQueryClient();
  const change = useMutation({
    mutationFn: () =>
      http.post('/api/v1/account/password', { currentPassword, newPassword, signOutOtherSessions }),
    onSuccess: () => {
      setCurrent('');
      setNew('');
      toast.success(t('settings.passwordChanged'));
      void queryClient.invalidateQueries({ queryKey: ['account', 'sessions'] });
    },
  });
  const err = change.error instanceof ApiError ? change.error : null;
  const fields = err?.fieldErrors() ?? {};
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        change.mutate();
      }}
      className="flex max-w-md flex-col gap-4"
      noValidate
    >
      <FormError message={err && !Object.keys(fields).length ? err.message : null} />
      <Field label={t('settings.currentPassword')} required error={fields.currentPassword}>
        <Input
          type="password"
          autoComplete="current-password"
          value={currentPassword}
          onChange={(e) => setCurrent(e.target.value)}
        />
      </Field>
      <Field
        label={t('settings.newPassword')}
        required
        description={t('auth.passwordHint')}
        error={fields.newPassword}
      >
        <Input
          type="password"
          autoComplete="new-password"
          value={newPassword}
          onChange={(e) => setNew(e.target.value)}
        />
      </Field>
      <label className="flex items-center gap-2 text-sm">
        <Checkbox checked={signOutOtherSessions} onCheckedChange={setSignOut} />
        {t('settings.signOutOthers')}
      </label>
      <div>
        <Button
          type="submit"
          variant="primary"
          loading={change.isPending}
          disabled={!currentPassword || !newPassword}
        >
          {t('settings.changePassword')}
        </Button>
      </div>
    </form>
  );
}

function EmailForm({ user }: { user: User }) {
  const { t } = useI18n();
  const [newEmail, setNewEmail] = useState('');
  const [password, setPassword] = useState('');
  const change = useMutation({
    mutationFn: () => http.post('/api/v1/account/email', { newEmail, password }),
    onSuccess: () => {
      setNewEmail('');
      setPassword('');
      toast.success(t('settings.emailChangeSent'));
    },
  });
  const err = change.error instanceof ApiError ? change.error : null;
  const fields = err?.fieldErrors() ?? {};
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        change.mutate();
      }}
      className="flex max-w-md flex-col gap-4"
      noValidate
    >
      <p className="text-sm text-fg-muted">
        {t('settings.email')}: <strong className="text-fg">{user.email}</strong>{' '}
        {user.emailVerified ? <Badge tone="success">✓</Badge> : <Badge tone="warning">!</Badge>}
      </p>
      <FormError message={err && !Object.keys(fields).length ? err.message : null} />
      <Field label={t('settings.newEmail')} required error={fields.newEmail}>
        <Input
          type="email"
          autoComplete="email"
          value={newEmail}
          onChange={(e) => setNewEmail(e.target.value)}
        />
      </Field>
      {user.hasPassword ? (
        <Field label={t('settings.currentPassword')} required error={fields.password}>
          <Input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
      ) : null}
      <div>
        <Button type="submit" variant="secondary" loading={change.isPending} disabled={!newEmail}>
          {t('settings.changeEmail')}
        </Button>
      </div>
    </form>
  );
}

function Sessions() {
  const { t, formatRelative } = useI18n();
  const { logout } = useAuth();
  const queryClient = useQueryClient();
  const [confirmAll, setConfirmAll] = useState(false);
  const [confirmOthers, setConfirmOthers] = useState(false);
  const sessions = useQuery({
    queryKey: ['account', 'sessions'],
    queryFn: () => http.get<{ data: Session[] }>('/api/v1/account/sessions'),
  });
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ['account', 'sessions'] });
  /** A failed sign-out must be visible: the device would otherwise stay signed in unnoticed. */
  const failed = (err: unknown) =>
    toast.error(
      t('settings.signOutFailed', {
        message: err instanceof ApiError ? err.message : t('common.unknownError'),
      }),
    );
  const revoke = useMutation({
    mutationFn: (id: string) => http.delete(`/api/v1/account/sessions/${id}`),
    onSuccess: () => {
      toast.success(t('settings.deviceSignedOut'));
      refresh();
    },
    onError: (err) => {
      failed(err);
      refresh();
    },
  });
  const revokeOthers = useMutation({
    mutationFn: () => http.post<{ revoked: number }>('/api/v1/account/sessions/revoke-others'),
    onSuccess: (res) => {
      setConfirmOthers(false);
      toast.success(t('settings.otherDevicesSignedOut', { count: res.revoked }));
      refresh();
    },
    onError: failed,
  });
  const logoutAll = useMutation({
    mutationFn: () => http.post('/api/v1/auth/logout-all'),
    onSuccess: () => void logout(),
    onError: failed,
  });
  if (sessions.isLoading) return <Skeleton className="h-24 w-full" />;
  const list = sessions.data?.data ?? [];
  return (
    <div className="flex flex-col gap-4">
      <ul className="divide-y divide-border rounded-lg border border-border">
        {list.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5">
            <Laptop className="h-4 w-4 text-fg-muted" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">
                {s.deviceLabel ?? s.userAgent ?? 'Unknown device'}{' '}
                {s.current ? <Badge tone="accent">{t('settings.currentSession')}</Badge> : null}
              </p>
              <p className="text-xs text-fg-muted">
                {s.ipAddress ?? '—'} ·{' '}
                {t('settings.lastActive', { when: formatRelative(s.lastUsedAt) })}
              </p>
            </div>
            {!s.current ? (
              <Button
                size="sm"
                variant="ghost"
                loading={revoke.isPending && revoke.variables === s.id}
                onClick={() => revoke.mutate(s.id)}
              >
                {t('settings.signOutDevice')}
              </Button>
            ) : null}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          loading={revokeOthers.isPending}
          disabled={list.length <= 1}
          onClick={() => setConfirmOthers(true)}
        >
          {t('settings.signOutOtherDevices')}
        </Button>
        <Button variant="danger" onClick={() => setConfirmAll(true)}>
          {t('settings.signOutAll')}
        </Button>
      </div>
      <ConfirmDialog
        open={confirmOthers}
        onOpenChange={setConfirmOthers}
        title={t('settings.signOutOtherDevicesTitle')}
        body={t('settings.signOutOtherDevicesBody')}
        confirmLabel={t('settings.signOutOtherDevices')}
        destructive={false}
        pending={revokeOthers.isPending}
        onConfirm={() => revokeOthers.mutate()}
      />
      <ConfirmDialog
        open={confirmAll}
        onOpenChange={setConfirmAll}
        title={t('settings.signOutAll')}
        confirmLabel={t('settings.signOutAll')}
        destructive={false}
        pending={logoutAll.isPending}
        onConfirm={() => logoutAll.mutate()}
      />
    </div>
  );
}

export default function AccountSettingsPage() {
  const { t } = useI18n();
  const { user } = useAuth();
  useEffect(() => {
    document.title = `${t('settings.account')} · NEXUS`;
  }, [t]);
  if (!user) return null;
  return (
    <>
      <h1 className="text-xl font-semibold">{t('settings.account')}</h1>
      <SettingsSection title={t('settings.profile')}>
        <ProfileForm user={user} />
      </SettingsSection>
      <SettingsSection title={t('settings.changeEmail')}>
        <EmailForm user={user} />
      </SettingsSection>
      {user.hasPassword ? (
        <SettingsSection title={t('settings.changePassword')}>
          <PasswordForm />
        </SettingsSection>
      ) : null}
      <SettingsSection title={t('settings.sessions')}>
        <Sessions />
      </SettingsSection>
    </>
  );
}
