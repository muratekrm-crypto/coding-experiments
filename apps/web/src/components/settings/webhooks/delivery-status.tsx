'use client';

import type { WebhookDeliveryStatus } from '@nexus/shared';
import type { webhooksContract } from '@nexus/shared/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CircleCheck, CircleX, Clock, OctagonX, RefreshCw, RotateCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { FormError } from '@/components/ui/field';
import { Badge, Skeleton } from '@/components/ui/misc';
import { toast } from '@/components/ui/toast';
import { ApiError, http, orgPath } from '@/lib/api/client';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import {
  canRetryDelivery,
  DELIVERY_STATUS_TONE,
  formatLatency,
  prettyJson,
  responseTone,
} from '../lib/delivery-status';
import { adminKeys, useDeliveryDetail } from '../queries';
import { errorMessage, ScrollRegion, Timestamp } from '../shared';

type DeliveryDetail = webhooksContract.WebhookDeliveryDetail;

const STATUS_ICON: Record<WebhookDeliveryStatus, typeof Clock> = {
  pending: Clock,
  retrying: RefreshCw,
  succeeded: CircleCheck,
  failed: CircleX,
  dead: OctagonX,
};

/** Delivery status: icon + text label + tone (color is never the only cue). */
export function DeliveryStatusBadge({ status }: { status: WebhookDeliveryStatus }) {
  const t = useT();
  const Icon = STATUS_ICON[status];
  return (
    <Badge tone={DELIVERY_STATUS_TONE[status]}>
      <Icon className="h-3 w-3" aria-hidden="true" />
      {t(`admin.webhooks.status.${status}`)}
    </Badge>
  );
}

export function ResponseCode({ status }: { status: number | null }) {
  const t = useT();
  if (status === null)
    return <span className="text-fg-muted">{t('admin.webhooks.noResponse')}</span>;
  return (
    <Badge tone={responseTone(status)} className="font-mono">
      {t('admin.webhooks.httpStatus', { status })}
    </Badge>
  );
}

/**
 * Delivery detail: payload, every attempt (status code, latency, error, response excerpt) and a
 * manual retry. `initial` shows a detail already in hand (e.g. a test ping result) without
 * refetching it.
 */
export function DeliveryDetailDialog({
  webhookId,
  deliveryId,
  initial,
  onClose,
}: {
  webhookId: string;
  deliveryId: string | null;
  initial?: DeliveryDetail | null;
  onClose: () => void;
}) {
  const t = useT();
  const { org } = useOrg();
  const orgId = org.organizationId;
  const queryClient = useQueryClient();
  const query = useDeliveryDetail(webhookId, initial ? null : deliveryId);
  const retry = useMutation({
    mutationFn: (id: string) =>
      http.post<{ data: DeliveryDetail }>(
        orgPath(orgId, 'webhooks', webhookId, 'deliveries', id, 'retry'),
      ),
    onSuccess: async (res) => {
      queryClient.setQueryData(adminKeys.delivery(orgId, webhookId, res.data.id), res.data);
      toast.success(
        res.data.status === 'succeeded'
          ? t('admin.webhooks.retrySucceeded')
          : t('admin.webhooks.retryFailed', {
              status: t(`admin.webhooks.status.${res.data.status}`),
            }),
      );
      await queryClient.invalidateQueries({ queryKey: adminKeys.deliveries(orgId, webhookId) });
      await queryClient.invalidateQueries({ queryKey: adminKeys.webhook(orgId, webhookId) });
    },
    onError: async (err) => {
      if (err instanceof ApiError && err.status === 409) {
        toast.info(err.message);
        await queryClient.invalidateQueries({
          queryKey: adminKeys.delivery(orgId, webhookId, deliveryId ?? initial?.id ?? ''),
        });
        await queryClient.invalidateQueries({ queryKey: adminKeys.deliveries(orgId, webhookId) });
      } else toast.error(errorMessage(err, t));
    },
  });
  const detail = retry.data?.data ?? initial ?? query.data;
  const open = deliveryId !== null || !!initial;
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={t('admin.webhooks.deliveryTitle')}
      description={detail ? <code className="text-xs">{detail.eventType}</code> : undefined}
      className="sm:w-[min(760px,calc(100vw-2rem))]"
      footer={
        <>
          {detail && canRetryDelivery(detail.status) ? (
            <Button
              variant="secondary"
              loading={retry.isPending}
              leftIcon={<RotateCw className="h-4 w-4" aria-hidden="true" />}
              onClick={() => retry.mutate(detail.id)}
            >
              {t('admin.webhooks.retry')}
            </Button>
          ) : null}
          <Button variant="primary" onClick={onClose}>
            {t('common.close')}
          </Button>
        </>
      }
    >
      {!detail ? (
        query.isError ? (
          <FormError message={errorMessage(query.error, t)} />
        ) : (
          <Skeleton className="h-48 w-full" />
        )
      ) : (
        <div className="flex flex-col gap-4 text-sm">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
            <dt className="text-fg-muted">{t('admin.webhooks.statusLabel')}</dt>
            <dd>
              <DeliveryStatusBadge status={detail.status} />
            </dd>
            <dt className="text-fg-muted">{t('admin.webhooks.attempts')}</dt>
            <dd>{detail.attemptCount}</dd>
            <dt className="text-fg-muted">{t('admin.webhooks.createdAt')}</dt>
            <dd>
              <Timestamp value={detail.createdAt} inline />
            </dd>
            {detail.nextAttemptAt && detail.status === 'retrying' ? (
              <>
                <dt className="text-fg-muted">{t('admin.webhooks.nextAttempt')}</dt>
                <dd>
                  <Timestamp value={detail.nextAttemptAt} inline />
                </dd>
              </>
            ) : null}
            <dt className="text-fg-muted">{t('admin.webhooks.eventId')}</dt>
            <dd className="break-all font-mono text-xs">{detail.eventId}</dd>
          </dl>
          <section aria-labelledby="delivery-attempts">
            <h3 id="delivery-attempts" className="mb-2 font-semibold">
              {t('admin.webhooks.attemptsTitle')}
            </h3>
            {detail.attempts.length === 0 ? (
              <p className="text-fg-muted">{t('admin.webhooks.noAttempts')}</p>
            ) : (
              <ol className="flex flex-col gap-2">
                {detail.attempts.map((a) => (
                  <li key={a.id} className="rounded-md border border-border p-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">
                        {t('admin.webhooks.attemptNumber', { n: a.attemptNumber })}
                      </span>
                      <ResponseCode status={a.responseStatus} />
                      {formatLatency(a.durationMs) ? (
                        <span className="text-xs text-fg-muted">
                          {t('admin.webhooks.latency', { value: formatLatency(a.durationMs)! })}
                        </span>
                      ) : null}
                      {a.manual ? <Badge>{t('admin.webhooks.manual')}</Badge> : null}
                      <span className="ml-auto text-xs text-fg-muted">
                        <Timestamp value={a.createdAt} inline />
                      </span>
                    </div>
                    {a.error ? (
                      <p className="mt-1 break-words text-xs text-danger">
                        {t('admin.webhooks.errorLabel')}: {a.error}
                      </p>
                    ) : null}
                    {a.responseBodyExcerpt ? (
                      <details className="mt-1.5">
                        <summary className="min-h-6 cursor-pointer py-1 text-xs text-fg-muted">
                          {t('admin.webhooks.responseBody')}
                        </summary>
                        <pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap break-all rounded bg-surface-2 p-2 font-mono text-xs">
                          {a.responseBodyExcerpt}
                        </pre>
                      </details>
                    ) : null}
                    <details className="mt-1">
                      <summary className="min-h-6 cursor-pointer py-1 text-xs text-fg-muted">
                        {t('admin.webhooks.requestHeaders')}
                      </summary>
                      <pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap break-all rounded bg-surface-2 p-2 font-mono text-xs">
                        {prettyJson(a.requestHeaders)}
                      </pre>
                    </details>
                  </li>
                ))}
              </ol>
            )}
          </section>
          <section aria-labelledby="delivery-payload">
            <h3 id="delivery-payload" className="mb-2 font-semibold">
              {t('admin.webhooks.payload')}
            </h3>
            <ScrollRegion label={t('admin.webhooks.payload')} className="max-h-72 overflow-y-auto">
              <pre className="whitespace-pre p-3 font-mono text-xs">
                {prettyJson(detail.payload)}
              </pre>
            </ScrollRegion>
          </section>
        </div>
      )}
    </Dialog>
  );
}
