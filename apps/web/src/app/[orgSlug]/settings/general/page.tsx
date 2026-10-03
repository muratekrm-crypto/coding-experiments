'use client';

import type { Member, Organization } from '@nexus/shared/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { SettingsSection } from '@/components/settings/settings-nav';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Field, FormError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/misc';
import { PageSpinner } from '@/components/ui/spinner';
import { toast } from '@/components/ui/toast';
import { ApiError, http, orgPath } from '@/lib/api/client';
import { meQueryKey } from '@/lib/auth/auth-provider';
import { useI18n } from '@/lib/i18n/provider';
import { orgKeys, useOrg } from '@/lib/org/org-provider';
import { rememberOrg } from '@/lib/utils/navigation';

function GeneralForm({ org }: { org: Organization }) {
  const { t } = useI18n();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { can } = useOrg();
  const editable = can('update', { kind: 'organization' });
  const [name, setName] = useState(org.name);
  const [slug, setSlug] = useState(org.slug);
  const [icon, setIcon] = useState(org.icon ?? '');
  const [allowMemberInvites, setAllow] = useState(org.settings.allowMemberInvites);
  const [ttl, setTtl] = useState(String(org.settings.invitationTtlDays));
  const [domains, setDomains] = useState(org.settings.allowedEmailDomains.join(', '));
  const save = useMutation({
    mutationFn: () =>
      http.patch<{ data: Organization }>(orgPath(org.id), {
        name,
        slug,
        icon: icon.trim() || null,
        settings: {
          allowMemberInvites,
          invitationTtlDays: Number(ttl),
          allowedEmailDomains: domains
            .split(',')
            .map((d) => d.trim())
            .filter(Boolean),
        },
      }),
    onSuccess: async (res) => {
      queryClient.setQueryData(orgKeys.details(org.id), res.data);
      await queryClient.invalidateQueries({ queryKey: meQueryKey });
      toast.success(t('settings.saved'));
      if (res.data.slug !== org.slug) {
        rememberOrg(res.data.slug);
        router.replace(`/${res.data.slug}/settings/general`);
      }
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
      <Field label={t('settings.orgName')} required error={fields.name}>
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          disabled={!editable}
          maxLength={120}
        />
      </Field>
      <Field
        label={t('settings.orgSlug')}
        required
        error={fields.slug}
        description={t('onboarding.slugHint')}
      >
        <Input
          value={slug}
          onChange={(e) => setSlug(e.target.value.toLowerCase())}
          disabled={!editable}
          maxLength={48}
          spellCheck={false}
        />
      </Field>
      <Field label={t('settings.orgIcon')} error={fields.icon}>
        <Input
          value={icon}
          onChange={(e) => setIcon(e.target.value)}
          disabled={!editable}
          maxLength={16}
        />
      </Field>
      <Field label={t('settings.invitationTtl')} error={fields['settings.invitationTtlDays']}>
        <Input
          type="number"
          min={1}
          max={30}
          value={ttl}
          onChange={(e) => setTtl(e.target.value)}
          disabled={!editable}
        />
      </Field>
      <Field
        label={t('settings.allowedDomains')}
        error={fields['settings.allowedEmailDomains']}
        className="sm:col-span-2"
      >
        <Input
          value={domains}
          onChange={(e) => setDomains(e.target.value)}
          disabled={!editable}
          placeholder="example.com"
        />
      </Field>
      <label className="flex items-center gap-3 text-sm sm:col-span-2">
        <Switch
          checked={allowMemberInvites}
          onCheckedChange={setAllow}
          disabled={!editable}
          label={t('settings.allowMemberInvites')}
        />
        {t('settings.allowMemberInvites')}
      </label>
      {editable ? (
        <div className="sm:col-span-2">
          <Button type="submit" variant="primary" loading={save.isPending}>
            {t('common.save')}
          </Button>
        </div>
      ) : null}
    </form>
  );
}

function DangerZone({ org }: { org: Organization }) {
  const { t } = useI18n();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [newOwner, setNewOwner] = useState('');
  const [password, setPassword] = useState('');
  const members = useQuery({
    queryKey: [...orgKeys.members(org.id), 'transfer-candidates'],
    queryFn: () => http.get<{ data: Member[] }>(orgPath(org.id, 'members'), { limit: 100 }),
    enabled: transferOpen,
  });
  const remove = useMutation({
    mutationFn: () => http.delete(orgPath(org.id), { confirmSlug: org.slug }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: meQueryKey });
      router.replace('/');
    },
  });
  const transfer = useMutation({
    mutationFn: () =>
      http.post(orgPath(org.id, 'transfer-ownership'), { newOwnerUserId: newOwner, password }),
    onSuccess: async () => {
      setTransferOpen(false);
      await queryClient.invalidateQueries({ queryKey: meQueryKey });
      await queryClient.invalidateQueries({ queryKey: orgKeys.all(org.id) });
      toast.success(t('settings.saved'));
    },
  });
  const candidates = (members.data?.data ?? []).filter(
    (m) => m.role === 'admin' || m.role === 'member',
  );
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-medium">{t('settings.transferOwnership')}</p>
          <p className="text-sm text-fg-muted">{t('settings.transferOwnershipBody')}</p>
        </div>
        <Button variant="outline" onClick={() => setTransferOpen(true)}>
          {t('settings.transferOwnership')}
        </Button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-medium text-danger">{t('settings.deleteOrg')}</p>
          <p className="text-sm text-fg-muted">{t('settings.deleteOrgBody')}</p>
        </div>
        <Button variant="danger" onClick={() => setConfirmDelete(true)}>
          {t('settings.deleteOrg')}
        </Button>
      </div>
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={t('settings.deleteOrg')}
        body={t('settings.deleteOrgBody')}
        confirmLabel={t('settings.deleteOrg')}
        confirmText={org.slug}
        pending={remove.isPending}
        onConfirm={() => remove.mutate()}
      >
        <FormError message={remove.error instanceof ApiError ? remove.error.message : null} />
      </ConfirmDialog>
      <ConfirmDialog
        open={transferOpen}
        onOpenChange={setTransferOpen}
        title={t('settings.transferOwnership')}
        body={t('settings.transferOwnershipBody')}
        confirmLabel={t('settings.transferOwnership')}
        pending={transfer.isPending}
        onConfirm={() => transfer.mutate()}
      >
        <FormError message={transfer.error instanceof ApiError ? transfer.error.message : null} />
        <Field label={t('settings.newOwner')} required>
          <select
            className="h-9 w-full rounded-md border border-border bg-surface px-2 text-sm"
            value={newOwner}
            onChange={(e) => setNewOwner(e.target.value)}
          >
            <option value="">—</option>
            {candidates.map((m) => (
              <option key={m.userId} value={m.userId}>
                {m.name} ({t(`settings.roles.${m.role}`)})
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('settings.currentPassword')} required>
          <Input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
      </ConfirmDialog>
    </div>
  );
}

export default function GeneralSettingsPage() {
  const { t } = useI18n();
  const { org, details } = useOrg();
  useEffect(() => {
    document.title = `${t('settings.general')} · ${org.name}`;
  }, [t, org.name]);
  if (!details) return <PageSpinner />;
  return (
    <>
      <h1 className="text-xl font-semibold">{t('settings.general')}</h1>
      <SettingsSection title={t('settings.organization')}>
        <GeneralForm key={details.updatedAt} org={details} />
      </SettingsSection>
      {org.role === 'owner' ? (
        <SettingsSection title={t('settings.dangerZone')}>
          <DangerZone org={details} />
        </SettingsSection>
      ) : null}
    </>
  );
}
