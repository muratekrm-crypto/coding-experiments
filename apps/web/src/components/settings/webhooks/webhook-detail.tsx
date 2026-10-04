'use client';

import {
  orgRoutes,
  orgUrl,
  WEBHOOK_AUTO_DISABLE_AFTER_FAILED_ATTEMPTS,
  WEBHOOK_DELIVERY_STATUSES,
  type WebhookDeliveryStatus,
} from '@nexus/shared';
import type { webhooksContract } from '@nexus/shared/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Pencil, RotateCw, Send, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { SettingsSection } from '@/components/settings/settings-nav';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Field, FormError } from '@/components/ui/field';
import { Badge, EmptyState, Skeleton, Switch } from '@/components/ui/misc';
import { toast } from '@/components/ui/toast';
import { http, orgPath } from '@/lib/api/client';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { isWildcard } from '../lib/webhook-events';
import { adminKeys, useDeliveries, useWebhook } from '../queries';
import {
  errorMessage,
  ForbiddenState,
  isForbidden,
  nativeSelectClass,
  ScrollRegion,
  SecretRevealDialog,
  SettingsHeader,
  Timestamp,
  useSettingsTitle,
} from '../shared';
import { DeliveryDetailDialog, DeliveryStatusBadge, ResponseCode } from './delivery-status';
import { WebhookFormDialog } from './webhook-form-dialog';
import { EndpointStatus } from './webhooks-settings';

type Endpoint = webhooksContract.WebhookEndpoint;
type DeliveryDetail = webhooksContract.WebhookDeliveryDetail;

function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

export function WebhookDetail({ webhookId }: { webhookId: string }) {
  const t = useT();
  const { org, can } = useOrg();
  const allowed = can('read', { kind: 'webhook' });
  const webhook = useWebhook(webhookId, allowed);
  useSettingsTitle(t('settings.webhooks'));
  const back = (
    <Link
      href={orgUrl(org.slug, orgRoutes.settings('webhooks'))}
      className="inline-flex w-fit items-center gap-1 text-sm text-fg-muted hover:text-fg"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      {t('admin.webhooks.back')}
    </Link>
  );
  if (!allowed) return <ForbiddenState title={t('settings.webhooks')} />;
  if (webhook.isLoading) return <Skeleton className="h-64 w-full" />;
  if (webhook.isError || !webhook.data)
    return (
      <>
        {back}
        {isForbidden(webhook.error) ? (
          <EmptyState title={t('common.notFoundTitle')} body={t('common.notFoundBody')} />
        ) : (
          <p role="alert" className="text-sm text-danger">
            {errorMessage(webhook.error, t)}
          </p>
        )}
      </>
    );
  return (
    <>
      {back}
      <EndpointView endpoint={webhook.data} />
    </>
  );
}

function EndpointView({ endpoint }: { endpoint: Endpoint }) {
  const t = useT();
  const { org } = useOrg();
  const orgId = org.organizationId;
  const router = useRouter();
  const queryClient = useQueryClient();
  const [editOpen, setEditOpen] = useState(false);
  const [confirmRotate, setConfirmRotate] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  /** One-time rotated secret (component state only). */
  const [secret, setSecret] = useState<string | null>(null);
  const [pingResult, setPingResult] = useState<DeliveryDetail | null>(null);

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: adminKeys.webhook(orgId, endpoint.id) });
    await queryClient.invalidateQueries({ queryKey: adminKeys.webhooks(orgId) });
  };
  const toggle = useMutation({
    mutationFn: (enabled: boolean) =>
      http.patch<{ data: Endpoint }>(orgPath(orgId, 'webhooks', endpoint.id), { enabled }),
    onSuccess: async (res) => {
      queryClient.setQueryData(adminKeys.webhook(orgId, endpoint.id), res.data);
      toast.success(
        res.data.enabled ? t('admin.webhooks.enabledToast') : t('admin.webhooks.disabledToast'),
      );
      await refresh();
    },
    onError: (err) => toast.error(errorMessage(err, t)),
  });
  const ping = useMutation({
    mutationFn: () =>
      http.post<{ data: DeliveryDetail }>(orgPath(orgId, 'webhooks', endpoint.id, 'test')),
    onSuccess: async (res) => {
      setPingResult(res.data);
      await queryClient.invalidateQueries({ queryKey: adminKeys.deliveries(orgId, endpoint.id) });
      await refresh();
    },
    onError: (err) => toast.error(errorMessage(err, t)),
  });
  const rotate = useMutation({
    gcTime: 0,
    mutationFn: () =>
      http.post<{ data: webhooksContract.WebhookEndpointWithSecret }>(
        orgPath(orgId, 'webhooks', endpoint.id, 'rotate-secret'),
      ),
  });
  const remove = useMutation({
    mutationFn: () => http.delete(orgPath(orgId, 'webhooks', endpoint.id)),
    onSuccess: async () => {
      toast.success(t('admin.webhooks.deleted'));
      queryClient.removeQueries({ queryKey: adminKeys.webhook(orgId, endpoint.id) });
      await queryClient.invalidateQueries({ queryKey: adminKeys.webhooks(orgId) });
      router.push(orgUrl(org.slug, orgRoutes.settings('webhooks')));
    },
  });

  const doRotate = async () => {
    try {
      const res = await rotate.mutateAsync();
      rotate.reset();
      setConfirmRotate(false);
      setSecret(res.data.secret);
      await refresh();
    } catch {
      /* shown in the dialog */
    }
  };

  return (
    <>
      <SettingsHeader
        title={<span className="break-all font-mono text-lg">{endpoint.url}</span>}
        description={endpoint.description ?? undefined}
        actions={
          <>
            <Button
              variant="primary"
              loading={ping.isPending}
              leftIcon={<Send className="h-4 w-4" aria-hidden="true" />}
              onClick={() => ping.mutate()}
            >
              {t('admin.webhooks.sendTest')}
            </Button>
            <Button
              variant="secondary"
              leftIcon={<Pencil className="h-4 w-4" aria-hidden="true" />}
              onClick={() => setEditOpen(true)}
            >
              {t('common.edit')}
            </Button>
          </>
        }
      />
      <SettingsSection title={t('admin.webhooks.overview')}>
        <div className="flex flex-col gap-4">
          <label className="flex items-center gap-2 text-sm">
            <Switch
              checked={endpoint.enabled}
              disabled={toggle.isPending}
              onCheckedChange={(v) => toggle.mutate(v)}
              label={t('admin.webhooks.enabled')}
            />
            {t('admin.webhooks.enabled')}
            <EndpointStatus endpoint={endpoint} />
          </label>
          {endpoint.disabledReason ? (
            <p role="status" className="text-sm text-danger">
              {t('admin.webhooks.disabledReason', { reason: endpoint.disabledReason })}
            </p>
          ) : null}
          <p className="text-xs text-fg-muted">
            {t('admin.webhooks.autoDisableHint', {
              count: WEBHOOK_AUTO_DISABLE_AFTER_FAILED_ATTEMPTS,
            })}
          </p>
          <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
            <dt className="text-fg-muted">{t('admin.webhooks.events')}</dt>
            <dd className="flex flex-wrap gap-1">
              {isWildcard(endpoint.events) ? (
                <Badge>{t('admin.events.allEvents')}</Badge>
              ) : (
                endpoint.events.map((e) => (
                  <Badge key={e} className="font-mono">
                    {e}
                  </Badge>
                ))
              )}
            </dd>
            <dt className="text-fg-muted">{t('admin.webhooks.signingSecret')}</dt>
            <dd>
              <code className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-xs">
                {endpoint.secretPrefix}…
              </code>
            </dd>
            <dt className="text-fg-muted">{t('admin.webhooks.createdAt')}</dt>
            <dd className="flex flex-wrap items-center gap-1.5">
              <Timestamp value={endpoint.createdAt} inline />
              {endpoint.createdBy ? (
                <>
                  <Avatar
                    name={endpoint.createdBy.name}
                    src={endpoint.createdBy.avatarUrl}
                    id={endpoint.createdBy.id}
                    size={16}
                    decorative
                  />
                  {endpoint.createdBy.name}
                </>
              ) : null}
            </dd>
          </dl>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              leftIcon={<RotateCw className="h-4 w-4" aria-hidden="true" />}
              onClick={() => setConfirmRotate(true)}
            >
              {t('admin.webhooks.rotateSecret')}
            </Button>
            <Button
              variant="outline"
              className="text-danger"
              leftIcon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
              onClick={() => setConfirmDelete(true)}
            >
              {t('admin.webhooks.delete')}
            </Button>
          </div>
        </div>
      </SettingsSection>
      <Deliveries webhookId={endpoint.id} />
      <WebhookFormDialog open={editOpen} endpoint={endpoint} onClose={() => setEditOpen(false)} />
      <ConfirmDialog
        open={confirmRotate}
        onOpenChange={(o) => {
          setConfirmRotate(o);
          if (!o) rotate.reset();
        }}
        title={t('admin.webhooks.rotateSecret')}
        body={t('admin.webhooks.rotateBody')}
        confirmLabel={t('admin.webhooks.rotate')}
        pending={rotate.isPending}
        onConfirm={() => void doRotate()}
      >
        <FormError message={rotate.error ? errorMessage(rotate.error, t) : null} />
      </ConfirmDialog>
      <SecretRevealDialog
        secret={secret}
        title={t('admin.webhooks.newSecretTitle')}
        label={t('admin.webhooks.signingSecret')}
        description={t('admin.webhooks.secretUsage')}
        onClose={() => setSecret(null)}
      />
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={t('admin.webhooks.delete')}
        body={t('admin.webhooks.deleteBody')}
        confirmLabel={t('admin.webhooks.delete')}
        confirmText={hostOf(endpoint.url)}
        pending={remove.isPending}
        onConfirm={() => remove.mutate()}
      >
        <FormError message={remove.error ? errorMessage(remove.error, t) : null} />
      </ConfirmDialog>
      <DeliveryDetailDialog
        key={pingResult?.id ?? 'none'}
        webhookId={endpoint.id}
        deliveryId={null}
        initial={pingResult}
        onClose={() => setPingResult(null)}
      />
    </>
  );
}

function Deliveries({ webhookId }: { webhookId: string }) {
  const t = useT();
  const [status, setStatus] = useState<WebhookDeliveryStatus | ''>('');
  const [selected, setSelected] = useState<string | null>(null);
  const deliveries = useDeliveries(webhookId, status);
  const rows = deliveries.data?.pages.flatMap((p) => p.data) ?? [];
  return (
    <SettingsSection title={t('admin.webhooks.deliveries')}>
      <div className="flex flex-col gap-3">
        <Field label={t('admin.webhooks.statusFilter')} className="max-w-xs">
          <select
            className={nativeSelectClass}
            value={status}
            onChange={(e) => setStatus(e.target.value as WebhookDeliveryStatus | '')}
          >
            <option value="">{t('admin.webhooks.allStatuses')}</option>
            {WEBHOOK_DELIVERY_STATUSES.map((s) => (
              <option key={s} value={s}>
                {t(`admin.webhooks.status.${s}`)}
              </option>
            ))}
          </select>
        </Field>
        {deliveries.isLoading ? (
          <Skeleton className="h-32 w-full" />
        ) : deliveries.isError ? (
          <p role="alert" className="text-sm text-danger">
            {errorMessage(deliveries.error, t)}
          </p>
        ) : rows.length === 0 ? (
          <p className="py-4 text-sm text-fg-muted">{t('admin.webhooks.noDeliveries')}</p>
        ) : (
          <ScrollRegion label={t('admin.webhooks.deliveryHistory')}>
            <table className="w-full min-w-[640px] text-left text-sm">
              <caption className="sr-only">{t('admin.webhooks.deliveries')}</caption>
              <thead className="border-b border-border text-xs text-fg-muted">
                <tr>
                  <th scope="col" className="px-3 py-2 font-medium">
                    {t('admin.webhooks.event')}
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    {t('admin.webhooks.statusLabel')}
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    {t('admin.webhooks.response')}
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    {t('admin.webhooks.attempts')}
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    {t('admin.webhooks.when')}
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    <span className="sr-only">{t('admin.webhooks.details')}</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((d) => (
                  <tr key={d.id}>
                    <td className="px-3 py-2 font-mono text-xs">{d.eventType}</td>
                    <td className="px-3 py-2">
                      <DeliveryStatusBadge status={d.status} />
                    </td>
                    <td className="px-3 py-2">
                      <ResponseCode status={d.lastResponseStatus} />
                    </td>
                    <td className="px-3 py-2">{d.attemptCount}</td>
                    <td className="px-3 py-2 text-xs">
                      <Timestamp value={d.lastAttemptAt ?? d.createdAt} />
                    </td>
                    <td className="px-3 py-2 text-right">
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={t('admin.webhooks.viewDelivery', { event: d.eventType })}
                        onClick={() => setSelected(d.id)}
                      >
                        {t('admin.webhooks.details')}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ScrollRegion>
        )}
        {deliveries.hasNextPage ? (
          <Button
            variant="secondary"
            className="w-fit"
            loading={deliveries.isFetchingNextPage}
            onClick={() => void deliveries.fetchNextPage()}
          >
            {t('admin.common.loadMore')}
          </Button>
        ) : null}
      </div>
      <DeliveryDetailDialog
        key={selected ?? 'none'}
        webhookId={webhookId}
        deliveryId={selected}
        onClose={() => setSelected(null)}
      />
    </SettingsSection>
  );
}
