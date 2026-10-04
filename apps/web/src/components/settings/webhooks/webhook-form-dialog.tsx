'use client';

import type { webhooksContract } from '@nexus/shared/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, FormError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/misc';
import { toast } from '@/components/ui/toast';
import { http, orgPath } from '@/lib/api/client';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { isWildcard } from '../lib/webhook-events';
import { adminKeys } from '../queries';
import { formErrors } from '../shared';
import { EventsPicker } from './events-picker';

type Endpoint = webhooksContract.WebhookEndpoint;
type EndpointWithSecret = webhooksContract.WebhookEndpointWithSecret;

/**
 * Create or edit a webhook endpoint. On creation `onCreated` receives the response including
 * the one-time signing secret; the caller shows it and drops it when its dialog closes.
 */
export function WebhookFormDialog({
  open,
  endpoint,
  onClose,
  onCreated,
}: {
  open: boolean;
  endpoint: Endpoint | null;
  onClose: () => void;
  onCreated?: (created: EndpointWithSecret) => void;
}) {
  return open ? <WebhookForm endpoint={endpoint} onClose={onClose} onCreated={onCreated} /> : null;
}

function WebhookForm({
  endpoint,
  onClose,
  onCreated,
}: {
  endpoint: Endpoint | null;
  onClose: () => void;
  onCreated?: (created: EndpointWithSecret) => void;
}) {
  const t = useT();
  const { org } = useOrg();
  const orgId = org.organizationId;
  const queryClient = useQueryClient();
  const [url, setUrl] = useState(endpoint?.url ?? '');
  const [description, setDescription] = useState(endpoint?.description ?? '');
  const [events, setEvents] = useState<string[]>(endpoint?.events ?? []);
  const [enabled, setEnabled] = useState(endpoint?.enabled ?? true);
  const [submitted, setSubmitted] = useState(false);
  const save = useMutation({
    // A creation response carries the signing secret: do not retain it in the mutation cache.
    gcTime: 0,
    mutationFn: () => {
      const body = {
        url: url.trim(),
        events,
        description: description.trim() || null,
        enabled,
      };
      return endpoint
        ? http.patch<{ data: Endpoint }>(orgPath(orgId, 'webhooks', endpoint.id), body)
        : http.post<{ data: EndpointWithSecret }>(orgPath(orgId, 'webhooks'), body);
    },
  });
  const { fields, form } = formErrors(save.error, t);
  const eventsMissing = submitted && events.length === 0;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (!url.trim() || events.length === 0) return;
    try {
      const res = await save.mutateAsync();
      save.reset();
      await queryClient.invalidateQueries({ queryKey: adminKeys.webhooks(orgId) });
      if (endpoint) {
        queryClient.setQueryData(adminKeys.webhook(orgId, endpoint.id), res.data);
        toast.success(t('settings.saved'));
        onClose();
      } else {
        toast.success(t('admin.webhooks.created'));
        onCreated?.(res.data as EndpointWithSecret);
      }
    } catch {
      /* rendered from save.error */
    }
  };

  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={endpoint ? t('admin.webhooks.editTitle') : t('admin.webhooks.create')}
      className="sm:w-[min(720px,calc(100vw-2rem))]"
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <FormError message={form} />
        <Field
          label={t('admin.webhooks.url')}
          required
          error={fields.url}
          description={t('admin.webhooks.urlHint')}
        >
          <Input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example.com/webhooks/nexus"
            autoFocus
            spellCheck={false}
          />
        </Field>
        <Field label={t('admin.webhooks.descriptionLabel')} error={fields.description}>
          <Input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={500}
          />
        </Field>
        <EventsPicker
          legend={t('admin.webhooks.events')}
          value={events}
          onChange={setEvents}
          allowWildcard
          error={fields.events ?? (eventsMissing ? t('admin.events.required') : null)}
        />
        <label className="flex items-center gap-2 text-sm">
          <Switch
            checked={enabled}
            onCheckedChange={setEnabled}
            label={t('admin.webhooks.enabled')}
          />
          {t('admin.webhooks.enabled')}
        </label>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            type="submit"
            variant="primary"
            loading={save.isPending}
            disabled={!url.trim() || (!isWildcard(events) && events.length === 0 && submitted)}
          >
            {endpoint ? t('common.save') : t('admin.webhooks.create')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
