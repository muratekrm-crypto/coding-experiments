'use client';

import { INTEGRATION_PROVIDERS, type IntegrationProvider } from '@nexus/shared';
import type { integrationsContract } from '@nexus/shared/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ChevronDown,
  GitPullRequest,
  Hash,
  History,
  Mail,
  Pencil,
  Plus,
  RotateCw,
  Trash2,
  Webhook,
} from 'lucide-react';
import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { FormError } from '@/components/ui/field';
import { Badge, Skeleton, Switch } from '@/components/ui/misc';
import { toast } from '@/components/ui/toast';
import { http, orgPath } from '@/lib/api/client';
import { useTeams } from '@/lib/api/org-data';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { adminKeys, useIntegrationEvents, useIntegrations } from '../queries';
import {
  CopyField,
  errorMessage,
  ForbiddenState,
  isForbidden,
  SecretRevealDialog,
  SettingsHeader,
  Timestamp,
  useSettingsTitle,
} from '../shared';
import { IntegrationDialog } from './integration-dialog';

type Integration = integrationsContract.Integration;
type IntegrationWithSecret = integrationsContract.IntegrationWithSecret;

const PROVIDER_ICON: Record<IntegrationProvider, typeof Mail> = {
  github: GitPullRequest,
  slack: Hash,
  email: Mail,
  webhook: Webhook,
};

export function IntegrationsSettings() {
  const t = useT();
  const { can } = useOrg();
  useSettingsTitle(t('settings.integrations'));
  const allowed = can('read', { kind: 'integration' });
  const integrations = useIntegrations(allowed);
  const [dialog, setDialog] = useState<{
    provider: IntegrationProvider;
    integration: Integration | null;
  } | null>(null);
  /** One-time generated secret / token (component state only). */
  const [revealed, setRevealed] = useState<IntegrationWithSecret | null>(null);
  if (!allowed || (integrations.isError && isForbidden(integrations.error)))
    return <ForbiddenState title={t('settings.integrations')} />;
  const all = integrations.data ?? [];
  return (
    <>
      <SettingsHeader
        title={t('settings.integrations')}
        description={t('admin.integrations.pageDescription')}
      />
      {integrations.isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : integrations.isError ? (
        <p role="alert" className="text-sm text-danger">
          {errorMessage(integrations.error, t)}
        </p>
      ) : (
        <div className="grid gap-4">
          {INTEGRATION_PROVIDERS.map((provider) => (
            <ProviderCard
              key={provider}
              provider={provider}
              items={all.filter((i) => i.provider === provider)}
              onConnect={() => setDialog({ provider, integration: null })}
              onConfigure={(integration) => setDialog({ provider, integration })}
              onRotated={setRevealed}
            />
          ))}
        </div>
      )}
      <IntegrationDialog
        key={dialog ? `${dialog.provider}-${dialog.integration?.id ?? 'new'}` : 'closed'}
        provider={dialog?.provider ?? null}
        integration={dialog?.integration ?? null}
        onClose={() => setDialog(null)}
        onCreated={(created) => {
          setDialog(null);
          if (created.secret || created.inboundUrl) setRevealed(created);
        }}
      />
      <SecretRevealDialog
        secret={revealed ? (revealed.secret ?? '') : null}
        title={t('admin.integrations.secretTitle', { name: revealed?.name ?? '' })}
        label={
          revealed?.provider === 'email'
            ? t('admin.integrations.inboundToken')
            : t('admin.integrations.signingSecret')
        }
        description={
          revealed?.secret
            ? t(`admin.integrations.providers.${revealed.provider}.secretUsage`)
            : t('admin.integrations.secretUserSupplied')
        }
        onClose={() => setRevealed(null)}
      >
        {revealed?.inboundUrl ? (
          <CopyField label={t('admin.integrations.inboundUrl')} value={revealed.inboundUrl} />
        ) : null}
      </SecretRevealDialog>
    </>
  );
}

function ProviderCard({
  provider,
  items,
  onConnect,
  onConfigure,
  onRotated,
}: {
  provider: IntegrationProvider;
  items: Integration[];
  onConnect: () => void;
  onConfigure: (i: Integration) => void;
  onRotated: (i: IntegrationWithSecret) => void;
}) {
  const t = useT();
  const headingId = useId();
  const Icon = PROVIDER_ICON[provider];
  const name = t(`admin.integrations.providers.${provider}.name`);
  return (
    <section
      aria-labelledby={headingId}
      className="rounded-xl border border-border bg-surface p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-start gap-3">
        <span
          aria-hidden="true"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-surface-2"
        >
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id={headingId} className="text-base font-semibold">
            {name}
          </h2>
          <p className="text-sm text-fg-muted">
            {t(`admin.integrations.providers.${provider}.description`)}
          </p>
        </div>
        <Button
          variant={items.length ? 'secondary' : 'primary'}
          leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
          onClick={onConnect}
          aria-label={t('admin.integrations.connectNamed', { provider: name })}
        >
          {t('admin.integrations.connect')}
        </Button>
      </div>
      {items.length ? (
        <ul className="mt-4 flex flex-col gap-3">
          {items.map((i) => (
            <IntegrationItem
              key={i.id}
              integration={i}
              onConfigure={() => onConfigure(i)}
              onRotated={onRotated}
            />
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function ConfigSummary({ integration }: { integration: Integration }) {
  const t = useT();
  const teams = useTeams({ includeArchived: true });
  const c = integration.config;
  const teamName = (id: string) => teams.data?.find((x) => x.id === id)?.name ?? id.slice(0, 8);
  const teamIds = Array.isArray(c.teamIds) ? (c.teamIds as string[]) : [];
  const events = Array.isArray(c.events) ? (c.events as string[]) : [];
  const repos = Array.isArray(c.repositories) ? (c.repositories as string[]) : [];
  return (
    <dl className="grid gap-x-4 gap-y-1 text-xs sm:grid-cols-[auto_1fr]">
      {integration.provider === 'github' ? (
        <>
          <dt className="text-fg-muted">{t('admin.integrations.repositories')}</dt>
          <dd>{repos.length ? repos.join(', ') : t('admin.integrations.anyRepository')}</dd>
          <dt className="text-fg-muted">{t('admin.integrations.moveOnMerge')}</dt>
          <dd>{c.moveOnMerge ? t('admin.common.yes') : t('admin.common.no')}</dd>
        </>
      ) : null}
      {integration.provider === 'email' && typeof c.teamId === 'string' ? (
        <>
          <dt className="text-fg-muted">{t('admin.integrations.emailTeam')}</dt>
          <dd>{teamName(c.teamId)}</dd>
        </>
      ) : null}
      {integration.provider === 'webhook' && typeof c.url === 'string' ? (
        <>
          <dt className="text-fg-muted">{t('admin.integrations.targetUrl')}</dt>
          <dd className="break-all font-mono">{c.url}</dd>
        </>
      ) : null}
      {events.length ? (
        <>
          <dt className="text-fg-muted">{t('admin.integrations.events')}</dt>
          <dd>{t('admin.events.selectedCount', { count: events.length })}</dd>
        </>
      ) : null}
      {integration.provider !== 'email' ? (
        <>
          <dt className="text-fg-muted">{t('admin.integrations.teamsFilter')}</dt>
          <dd>
            {teamIds.length ? teamIds.map(teamName).join(', ') : t('admin.integrations.allTeams')}
          </dd>
        </>
      ) : null}
    </dl>
  );
}

function IntegrationItem({
  integration,
  onConfigure,
  onRotated,
}: {
  integration: Integration;
  onConfigure: () => void;
  onRotated: (i: IntegrationWithSecret) => void;
}) {
  const t = useT();
  const { org } = useOrg();
  const orgId = org.organizationId;
  const queryClient = useQueryClient();
  const [showEvents, setShowEvents] = useState(false);
  const [confirmRotate, setConfirmRotate] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const eventsId = useId();
  const refresh = () => queryClient.invalidateQueries({ queryKey: adminKeys.integrations(orgId) });
  const toggle = useMutation({
    mutationFn: (enabled: boolean) =>
      http.patch(orgPath(orgId, 'integrations', integration.id), { enabled }),
    onSuccess: async (_d, enabled) => {
      toast.success(
        enabled ? t('admin.integrations.enabledToast') : t('admin.integrations.disabledToast'),
      );
      await refresh();
    },
    onError: (err) => toast.error(errorMessage(err, t)),
  });
  const rotate = useMutation({
    gcTime: 0,
    mutationFn: () =>
      http.post<{ data: IntegrationWithSecret }>(
        orgPath(orgId, 'integrations', integration.id, 'rotate-secret'),
      ),
  });
  const remove = useMutation({
    mutationFn: () => http.delete(orgPath(orgId, 'integrations', integration.id)),
    onSuccess: async () => {
      setConfirmDelete(false);
      toast.success(t('admin.integrations.deleted', { name: integration.name }));
      await refresh();
    },
  });
  const doRotate = async () => {
    try {
      const res = await rotate.mutateAsync();
      rotate.reset();
      setConfirmRotate(false);
      onRotated(res.data);
      await refresh();
    } catch {
      /* shown in the dialog */
    }
  };
  const canRotate = integration.provider !== 'slack';
  return (
    <li className="rounded-lg border border-border p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="min-w-0 flex-1 truncate font-medium">{integration.name}</span>
        <Badge tone={integration.enabled ? 'success' : 'neutral'}>
          {integration.enabled ? t('admin.integrations.enabled') : t('admin.integrations.disabled')}
        </Badge>
        <Badge tone={integration.hasSecret ? 'neutral' : 'warning'}>
          {integration.hasSecret
            ? t('admin.integrations.secretConfigured')
            : t('admin.integrations.noSecret')}
        </Badge>
      </div>
      {integration.lastError ? (
        <p role="status" className="mt-1 text-xs text-danger">
          {t('admin.integrations.lastError', { error: integration.lastError })}
        </p>
      ) : null}
      <div className="mt-2 flex flex-col gap-3">
        <ConfigSummary integration={integration} />
        {integration.inboundUrl ? (
          <CopyField
            label={t('admin.integrations.inboundUrl')}
            value={integration.inboundUrl}
            description={t(`admin.integrations.providers.${integration.provider}.inboundHint`)}
          />
        ) : null}
        <div className="flex flex-wrap items-center gap-2">
          <label className="mr-2 flex items-center gap-2 text-sm">
            <Switch
              checked={integration.enabled}
              disabled={toggle.isPending}
              onCheckedChange={(v) => toggle.mutate(v)}
              label={t('admin.integrations.enabledNamed', { name: integration.name })}
            />
            {t('admin.integrations.enabled')}
          </label>
          <Button
            size="sm"
            variant="secondary"
            leftIcon={<Pencil className="h-3.5 w-3.5" aria-hidden="true" />}
            onClick={onConfigure}
          >
            {t('admin.integrations.configure')}
          </Button>
          {canRotate ? (
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<RotateCw className="h-3.5 w-3.5" aria-hidden="true" />}
              onClick={() => setConfirmRotate(true)}
            >
              {integration.provider === 'email'
                ? t('admin.integrations.rotateToken')
                : t('admin.integrations.rotateSecret')}
            </Button>
          ) : null}
          <Button
            size="sm"
            variant="ghost"
            aria-expanded={showEvents}
            aria-controls={eventsId}
            leftIcon={<History className="h-3.5 w-3.5" aria-hidden="true" />}
            onClick={() => setShowEvents((v) => !v)}
          >
            {t('admin.integrations.recentEvents')}
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${showEvents ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="text-danger"
            leftIcon={<Trash2 className="h-3.5 w-3.5" aria-hidden="true" />}
            onClick={() => setConfirmDelete(true)}
          >
            {t('common.delete')}
          </Button>
        </div>
        <div id={eventsId} hidden={!showEvents}>
          {showEvents ? <IntegrationEvents integrationId={integration.id} /> : null}
        </div>
      </div>
      <ConfirmDialog
        open={confirmRotate}
        onOpenChange={(o) => {
          setConfirmRotate(o);
          if (!o) rotate.reset();
        }}
        title={
          integration.provider === 'email'
            ? t('admin.integrations.rotateToken')
            : t('admin.integrations.rotateSecret')
        }
        body={t('admin.integrations.rotateBody')}
        confirmLabel={t('admin.webhooks.rotate')}
        pending={rotate.isPending}
        onConfirm={() => void doRotate()}
      >
        <FormError message={rotate.error ? errorMessage(rotate.error, t) : null} />
      </ConfirmDialog>
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={(o) => {
          setConfirmDelete(o);
          if (!o) remove.reset();
        }}
        title={t('admin.integrations.deleteTitle', { name: integration.name })}
        body={t('admin.integrations.deleteBody')}
        confirmLabel={t('common.delete')}
        confirmText={integration.name}
        pending={remove.isPending}
        onConfirm={() => remove.mutate()}
      >
        <FormError message={remove.error ? errorMessage(remove.error, t) : null} />
      </ConfirmDialog>
    </li>
  );
}

function IntegrationEvents({ integrationId }: { integrationId: string }) {
  const t = useT();
  const events = useIntegrationEvents(integrationId, true);
  const rows = events.data?.pages.flatMap((p) => p.data) ?? [];
  if (events.isLoading) return <Skeleton className="h-20 w-full" />;
  if (events.isError)
    return (
      <p role="alert" className="text-sm text-danger">
        {errorMessage(events.error, t)}
      </p>
    );
  if (rows.length === 0)
    return <p className="text-sm text-fg-muted">{t('admin.integrations.noEvents')}</p>;
  return (
    <div className="flex flex-col gap-2">
      <ul
        aria-label={t('admin.integrations.recentEvents')}
        className="flex flex-col divide-y divide-border rounded-md border border-border"
      >
        {rows.map((e) => (
          <li key={e.id} className="flex flex-wrap items-center gap-2 px-2.5 py-2 text-xs">
            <code className="font-mono">{e.type}</code>
            <span className="truncate text-fg-muted">{e.externalId}</span>
            {e.error ? (
              <Badge tone="danger">{t('admin.integrations.eventFailed')}</Badge>
            ) : e.processedAt ? (
              <Badge tone="success">{t('admin.integrations.eventProcessed')}</Badge>
            ) : (
              <Badge>{t('admin.integrations.eventPending')}</Badge>
            )}
            <span className="ml-auto">
              <Timestamp value={e.createdAt} inline />
            </span>
            {e.error ? <p className="basis-full break-words text-danger">{e.error}</p> : null}
          </li>
        ))}
      </ul>
      {events.hasNextPage ? (
        <Button
          size="sm"
          variant="secondary"
          className="w-fit"
          loading={events.isFetchingNextPage}
          onClick={() => void events.fetchNextPage()}
        >
          {t('admin.common.loadMore')}
        </Button>
      ) : null}
    </div>
  );
}
