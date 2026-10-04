'use client';

import { API_KEY_SCOPES, type ApiKeyScope } from '@nexus/shared';
import type { apiKeysContract } from '@nexus/shared/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { KeyRound, Pencil, Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog } from '@/components/ui/dialog';
import { Field, FormError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Badge, Checkbox, EmptyState, Skeleton, Switch } from '@/components/ui/misc';
import { toast } from '@/components/ui/toast';
import { http, orgPath } from '@/lib/api/client';
import { useAuth } from '@/lib/auth/auth-provider';
import { useI18n, useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import {
  EXPIRY_CHOICES,
  expiryLastDay,
  expiryProblem,
  expiryToIso,
  type ExpiryChoice,
} from '../lib/api-key-expiry';
import { adminKeys, useApiKeys } from '../queries';
import {
  errorMessage,
  ForbiddenState,
  formErrors,
  isForbidden,
  nativeSelectClass,
  SecretRevealDialog,
  SettingsHeader,
  Timestamp,
  useSettingsTitle,
  useUserTimeZone,
} from '../shared';

type ApiKey = apiKeysContract.ApiKey;
type CreatedApiKey = apiKeysContract.CreatedApiKey;

const STATUS_TONE = { active: 'success', expired: 'warning', revoked: 'danger' } as const;

export function ApiKeysSettings() {
  const t = useT();
  const { org, can } = useOrg();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const orgId = org.organizationId;
  useSettingsTitle(t('settings.apiKeys'));
  const isAdmin = can('read', { kind: 'apiKey', isOwner: false });
  const canCreate = can('create', { kind: 'apiKey', isOwner: true });
  const [onlyMine, setOnlyMine] = useState(false);
  const [showRevoked, setShowRevoked] = useState(false);
  const keys = useApiKeys({ mine: !isAdmin || onlyMine, includeRevoked: showRevoked });
  const [createOpen, setCreateOpen] = useState(false);
  /** The one-time secret: component state only, cleared when its dialog closes. */
  const [revealed, setRevealed] = useState<{ name: string; key: string } | null>(null);
  const [renaming, setRenaming] = useState<ApiKey | null>(null);
  const [revoking, setRevoking] = useState<ApiKey | null>(null);
  const rows = keys.data?.pages.flatMap((p) => p.data) ?? [];

  const revoke = useMutation({
    mutationFn: (key: ApiKey) => http.delete(orgPath(orgId, 'api-keys', key.id)),
    onSuccess: async (_d, key) => {
      setRevoking(null);
      toast.success(t('admin.apiKeys.revoked', { name: key.name }));
      await queryClient.invalidateQueries({ queryKey: adminKeys.apiKeys(orgId) });
    },
  });

  if (!canCreate && !isAdmin && keys.isError && isForbidden(keys.error))
    return <ForbiddenState title={t('settings.apiKeys')} />;

  return (
    <>
      <SettingsHeader
        title={t('settings.apiKeys')}
        description={t('admin.apiKeys.pageDescription')}
        actions={
          canCreate ? (
            <Button
              variant="primary"
              leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
              onClick={() => setCreateOpen(true)}
            >
              {t('admin.apiKeys.create')}
            </Button>
          ) : null
        }
      />
      <div className="flex flex-wrap gap-4">
        {isAdmin ? (
          <label className="flex items-center gap-2 text-sm">
            <Switch
              checked={onlyMine}
              onCheckedChange={setOnlyMine}
              label={t('admin.apiKeys.onlyMine')}
            />
            {t('admin.apiKeys.onlyMine')}
          </label>
        ) : null}
        <label className="flex items-center gap-2 text-sm">
          <Switch
            checked={showRevoked}
            onCheckedChange={setShowRevoked}
            label={t('admin.apiKeys.showRevoked')}
          />
          {t('admin.apiKeys.showRevoked')}
        </label>
      </div>
      {keys.isLoading ? (
        <Skeleton className="h-40 w-full" />
      ) : keys.isError ? (
        <p role="alert" className="text-sm text-danger">
          {errorMessage(keys.error, t)}
        </p>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={<KeyRound className="h-8 w-8" />}
          title={t('admin.apiKeys.empty')}
          body={t('admin.apiKeys.emptyBody')}
        />
      ) : (
        <ul
          aria-label={t('settings.apiKeys')}
          className="divide-y divide-border rounded-xl border border-border bg-surface"
        >
          {rows.map((key) => {
            const isOwner = key.createdBy?.id === user?.id;
            return (
              <li key={key.id} className="flex flex-col gap-2 px-3 py-3 sm:px-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="min-w-0 flex-1 truncate font-medium">{key.name}</span>
                  <Badge tone={STATUS_TONE[key.status]}>
                    {t(`admin.apiKeys.status.${key.status}`)}
                  </Badge>
                  {isOwner && key.status !== 'revoked' ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      leftIcon={<Pencil className="h-3.5 w-3.5" aria-hidden="true" />}
                      aria-label={t('admin.apiKeys.renameNamed', { name: key.name })}
                      onClick={() => setRenaming(key)}
                    >
                      {t('admin.apiKeys.rename')}
                    </Button>
                  ) : null}
                  {key.status !== 'revoked' && (isOwner || isAdmin) ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-danger"
                      aria-label={t('admin.apiKeys.revokeNamed', { name: key.name })}
                      onClick={() => setRevoking(key)}
                    >
                      {t('admin.apiKeys.revoke')}
                    </Button>
                  ) : null}
                </div>
                <code className="w-fit rounded bg-surface-2 px-1.5 py-0.5 font-mono text-xs">
                  nxk_{key.prefix}_…
                </code>
                <div className="flex flex-wrap gap-1" aria-label={t('admin.apiKeys.scopes')}>
                  {key.scopes.map((s) => (
                    <Badge key={s}>{t(`admin.apiKeys.scopeNames.${scopeKey(s)}`)}</Badge>
                  ))}
                </div>
                <dl className="grid grid-cols-1 gap-x-6 gap-y-1 text-xs text-fg-muted sm:grid-cols-2 lg:grid-cols-4">
                  {isAdmin && key.createdBy ? (
                    <div className="flex items-center gap-1.5">
                      <dt className="sr-only">{t('admin.apiKeys.owner')}</dt>
                      <dd className="flex items-center gap-1.5">
                        <Avatar
                          name={key.createdBy.name}
                          src={key.createdBy.avatarUrl}
                          id={key.createdBy.id}
                          size={16}
                          decorative
                        />
                        {t('admin.apiKeys.ownedBy', { name: key.createdBy.name })}
                      </dd>
                    </div>
                  ) : null}
                  <div className="flex gap-1">
                    <dt>{t('admin.apiKeys.createdAt')}</dt>
                    <dd>
                      <Timestamp value={key.createdAt} inline />
                    </dd>
                  </div>
                  <div className="flex gap-1">
                    <dt>{t('admin.apiKeys.lastUsed')}</dt>
                    <dd>
                      {key.lastUsedAt ? (
                        <Timestamp value={key.lastUsedAt} inline />
                      ) : (
                        t('admin.apiKeys.neverUsed')
                      )}
                    </dd>
                  </div>
                  <div className="flex gap-1">
                    <dt>
                      {key.revokedAt ? t('admin.apiKeys.revokedAt') : t('admin.apiKeys.expiresAt')}
                    </dt>
                    <dd>
                      {key.revokedAt ? (
                        <Timestamp value={key.revokedAt} inline />
                      ) : key.expiresAt ? (
                        <Timestamp value={key.expiresAt} inline />
                      ) : (
                        t('admin.apiKeys.noExpiry')
                      )}
                    </dd>
                  </div>
                </dl>
              </li>
            );
          })}
        </ul>
      )}
      {keys.hasNextPage ? (
        <Button
          variant="secondary"
          className="w-fit"
          loading={keys.isFetchingNextPage}
          onClick={() => void keys.fetchNextPage()}
        >
          {t('admin.common.loadMore')}
        </Button>
      ) : null}
      <CreateApiKeyDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreated={(created) => {
          setCreateOpen(false);
          setRevealed({ name: created.name, key: created.key });
        }}
      />
      <SecretRevealDialog
        secret={revealed?.key ?? null}
        title={t('admin.apiKeys.createdTitle', { name: revealed?.name ?? '' })}
        label={t('admin.apiKeys.secretLabel')}
        description={t('admin.apiKeys.secretUsage')}
        onClose={() => setRevealed(null)}
      />
      <RenameDialog
        key={renaming?.id ?? 'none'}
        apiKey={renaming}
        onClose={() => setRenaming(null)}
      />
      <ConfirmDialog
        open={revoking !== null}
        onOpenChange={(o) => {
          if (!o) {
            setRevoking(null);
            revoke.reset();
          }
        }}
        title={t('admin.apiKeys.revokeTitle', { name: revoking?.name ?? '' })}
        body={t('admin.apiKeys.revokeBody')}
        confirmLabel={t('admin.apiKeys.revoke')}
        pending={revoke.isPending}
        onConfirm={() => revoking && revoke.mutate(revoking)}
      >
        <FormError message={revoke.error ? errorMessage(revoke.error, t) : null} />
      </ConfirmDialog>
    </>
  );
}

/** "issues:write" → "issuesWrite" (message keys cannot contain ':'). */
export function scopeKey(scope: ApiKeyScope) {
  return scope.replace(/:(\w)/, (_m, c: string) => c.toUpperCase()) as
    | 'read'
    | 'issuesWrite'
    | 'projectsWrite'
    | 'documentsWrite'
    | 'chatWrite'
    | 'teamsWrite'
    | 'admin';
}

export function CreateApiKeyDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (key: CreatedApiKey) => void;
}) {
  return open ? <CreateApiKeyForm onOpenChange={onOpenChange} onCreated={onCreated} /> : null;
}

function CreateApiKeyForm({
  onOpenChange,
  onCreated,
}: {
  onOpenChange: (open: boolean) => void;
  onCreated: (key: CreatedApiKey) => void;
}) {
  const t = useT();
  const { formatCalendarDate } = useI18n();
  const { org } = useOrg();
  const queryClient = useQueryClient();
  const timeZone = useUserTimeZone();
  const [name, setName] = useState('');
  const [scopes, setScopes] = useState<ApiKeyScope[]>(['read']);
  const [expiry, setExpiry] = useState<ExpiryChoice>('90');
  const [customDate, setCustomDate] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const problem = expiryProblem(expiry, customDate, timeZone);
  const create = useMutation({
    // The response carries the full key: never keep the mutation (and its data) around.
    gcTime: 0,
    mutationFn: () =>
      http.post<{ data: CreatedApiKey }>(orgPath(org.organizationId, 'api-keys'), {
        name: name.trim(),
        scopes,
        expiresAt: expiryToIso(expiry, customDate, timeZone),
      }),
  });
  const { fields, form } = formErrors(create.error, t);
  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (!name.trim() || scopes.length === 0 || problem) return;
    try {
      const res = await create.mutateAsync();
      create.reset();
      await queryClient.invalidateQueries({ queryKey: adminKeys.apiKeys(org.organizationId) });
      onCreated(res.data);
    } catch {
      /* rendered from create.error */
    }
  };
  const expiryLabel = (c: ExpiryChoice) =>
    c === 'never'
      ? t('admin.apiKeys.expiry.never')
      : c === 'custom'
        ? t('admin.apiKeys.expiry.custom')
        : t('admin.apiKeys.expiry.days', { count: Number(c) });
  const lastDay = expiryLastDay(expiry, customDate, timeZone);
  return (
    <Dialog open onOpenChange={onOpenChange} title={t('admin.apiKeys.create')}>
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <FormError message={form} />
        <Field label={t('admin.apiKeys.name')} required error={fields.name}>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={120}
            autoFocus
            placeholder={t('admin.apiKeys.namePlaceholder')}
          />
        </Field>
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium">
            {t('admin.apiKeys.scopes')}
            <span className="text-danger" aria-hidden="true">
              {' '}
              *
            </span>
          </legend>
          <ul className="flex flex-col gap-2">
            {API_KEY_SCOPES.map((s) => (
              <li key={s}>
                <label className="flex items-start gap-2 text-sm">
                  <span className="pt-0.5">
                    <Checkbox
                      checked={scopes.includes(s)}
                      onCheckedChange={(on) =>
                        setScopes((prev) => (on ? [...prev, s] : prev.filter((x) => x !== s)))
                      }
                      label={t(`admin.apiKeys.scopeNames.${scopeKey(s)}`)}
                    />
                  </span>
                  <span>
                    <span className="font-medium">
                      {t(`admin.apiKeys.scopeNames.${scopeKey(s)}`)}
                    </span>{' '}
                    <code className="text-xs text-fg-subtle">{s}</code>
                    <span className="block text-xs text-fg-muted">
                      {t(`admin.apiKeys.scopeDescriptions.${scopeKey(s)}`)}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          {(submitted && scopes.length === 0) || fields.scopes ? (
            <p role="alert" className="mt-1 text-xs font-medium text-danger">
              {fields.scopes ?? t('admin.apiKeys.scopeRequired')}
            </p>
          ) : null}
        </fieldset>
        <Field label={t('admin.apiKeys.expiration')} error={fields.expiresAt}>
          <select
            className={nativeSelectClass}
            value={expiry}
            onChange={(e) => setExpiry(e.target.value as ExpiryChoice)}
          >
            {EXPIRY_CHOICES.map((c) => (
              <option key={c} value={c}>
                {expiryLabel(c)}
              </option>
            ))}
          </select>
        </Field>
        {expiry === 'custom' ? (
          <Field
            label={t('admin.apiKeys.expiryDate')}
            required
            error={
              problem
                ? t(`admin.apiKeys.expiryProblems.${problem === 'date_past' ? 'past' : 'required'}`)
                : null
            }
          >
            <Input
              type="date"
              value={customDate}
              onChange={(e) => setCustomDate(e.target.value)}
              className="w-48"
            />
          </Field>
        ) : null}
        <p className="text-xs text-fg-muted">
          {lastDay && !problem
            ? t('admin.apiKeys.expiresOn', { date: formatCalendarDate(lastDay) })
            : expiry === 'never'
              ? t('admin.apiKeys.neverExpiresWarning')
              : null}
        </p>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t('common.cancel')}
          </Button>
          <Button
            type="submit"
            variant="primary"
            loading={create.isPending}
            disabled={!name.trim()}
          >
            {t('admin.apiKeys.create')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function RenameDialog({ apiKey, onClose }: { apiKey: ApiKey | null; onClose: () => void }) {
  const t = useT();
  const { org } = useOrg();
  const queryClient = useQueryClient();
  const [name, setName] = useState(apiKey?.name ?? '');
  const rename = useMutation({
    mutationFn: () =>
      http.patch(orgPath(org.organizationId, 'api-keys', apiKey!.id), { name: name.trim() }),
    onSuccess: async () => {
      toast.success(t('settings.saved'));
      await queryClient.invalidateQueries({ queryKey: adminKeys.apiKeys(org.organizationId) });
      onClose();
    },
  });
  const { fields, form } = formErrors(rename.error, t);
  return (
    <Dialog
      open={apiKey !== null}
      onOpenChange={(o) => !o && onClose()}
      title={t('admin.apiKeys.renameTitle')}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) rename.mutate();
        }}
        className="flex flex-col gap-4"
        noValidate
      >
        <FormError message={form} />
        <Field label={t('admin.apiKeys.name')} required error={fields.name}>
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoFocus />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            type="submit"
            variant="primary"
            loading={rename.isPending}
            disabled={!name.trim()}
          >
            {t('common.save')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
