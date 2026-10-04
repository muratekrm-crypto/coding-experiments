'use client';

import { orgRoutes, orgUrl } from '@nexus/shared';
import type { webhooksContract } from '@nexus/shared/contracts';
import { ChevronRight, Plus, Webhook } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge, EmptyState, Skeleton } from '@/components/ui/misc';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { isWildcard, summarizeEvents } from '../lib/webhook-events';
import { useWebhooks } from '../queries';
import {
  errorMessage,
  ForbiddenState,
  isForbidden,
  SecretRevealDialog,
  SettingsHeader,
  useSettingsTitle,
} from '../shared';
import { WebhookFormDialog } from './webhook-form-dialog';

type Endpoint = webhooksContract.WebhookEndpoint;

export function webhookPath(slug: string, id: string): string {
  return orgUrl(slug, orgRoutes.settings(`webhooks/${id}`));
}

export function EndpointStatus({ endpoint }: { endpoint: Endpoint }) {
  const t = useT();
  if (endpoint.enabled) {
    return endpoint.consecutiveFailures > 0 ? (
      <Badge tone="warning">
        {t('admin.webhooks.failing', { count: endpoint.consecutiveFailures })}
      </Badge>
    ) : (
      <Badge tone="success">{t('admin.webhooks.enabledBadge')}</Badge>
    );
  }
  return (
    <Badge tone={endpoint.disabledReason ? 'danger' : 'neutral'}>
      {endpoint.disabledReason
        ? t('admin.webhooks.autoDisabled')
        : t('admin.webhooks.disabledBadge')}
    </Badge>
  );
}

export function WebhooksSettings() {
  const t = useT();
  const { org, can } = useOrg();
  const router = useRouter();
  useSettingsTitle(t('settings.webhooks'));
  const allowed = can('read', { kind: 'webhook' });
  const webhooks = useWebhooks(allowed);
  const [createOpen, setCreateOpen] = useState(false);
  const [revealed, setRevealed] = useState<{ id: string; secret: string } | null>(null);
  if (!allowed || (webhooks.isError && isForbidden(webhooks.error)))
    return <ForbiddenState title={t('settings.webhooks')} />;
  const rows = webhooks.data?.pages.flatMap((p) => p.data) ?? [];
  return (
    <>
      <SettingsHeader
        title={t('settings.webhooks')}
        description={t('admin.webhooks.pageDescription')}
        actions={
          <Button
            variant="primary"
            leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
            onClick={() => setCreateOpen(true)}
          >
            {t('admin.webhooks.create')}
          </Button>
        }
      />
      {webhooks.isLoading ? (
        <Skeleton className="h-40 w-full" />
      ) : webhooks.isError ? (
        <p role="alert" className="text-sm text-danger">
          {errorMessage(webhooks.error, t)}
        </p>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={<Webhook className="h-8 w-8" />}
          title={t('admin.webhooks.empty')}
          body={t('admin.webhooks.emptyBody')}
        />
      ) : (
        <ul
          aria-label={t('settings.webhooks')}
          className="divide-y divide-border rounded-xl border border-border bg-surface"
        >
          {rows.map((w) => {
            const summary = summarizeEvents(w.events);
            return (
              <li key={w.id}>
                <Link
                  href={webhookPath(org.slug, w.id)}
                  className="flex items-center gap-3 px-3 py-3 hover:bg-surface-hover sm:px-4"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-mono text-sm">{w.url}</span>
                    {w.description ? (
                      <span className="block truncate text-xs text-fg-muted">{w.description}</span>
                    ) : null}
                    <span className="mt-1 flex flex-wrap items-center gap-1">
                      <EndpointStatus endpoint={w} />
                      {isWildcard(w.events) ? (
                        <Badge>{t('admin.events.allEvents')}</Badge>
                      ) : (
                        <>
                          {summary.shown.map((e) => (
                            <Badge key={e} className="font-mono">
                              {e}
                            </Badge>
                          ))}
                          {summary.more > 0 ? (
                            <Badge>{t('admin.events.more', { count: summary.more })}</Badge>
                          ) : null}
                        </>
                      )}
                    </span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-fg-subtle" aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {webhooks.hasNextPage ? (
        <Button
          variant="secondary"
          className="w-fit"
          loading={webhooks.isFetchingNextPage}
          onClick={() => void webhooks.fetchNextPage()}
        >
          {t('admin.common.loadMore')}
        </Button>
      ) : null}
      <WebhookFormDialog
        open={createOpen}
        endpoint={null}
        onClose={() => setCreateOpen(false)}
        onCreated={(created) => {
          setCreateOpen(false);
          setRevealed({ id: created.id, secret: created.secret });
        }}
      />
      <SecretRevealDialog
        secret={revealed?.secret ?? null}
        title={t('admin.webhooks.secretTitle')}
        label={t('admin.webhooks.signingSecret')}
        description={t('admin.webhooks.secretUsage')}
        onClose={() => {
          const id = revealed?.id;
          setRevealed(null);
          if (id) router.push(webhookPath(org.slug, id));
        }}
      />
    </>
  );
}
