'use client';

import type { IntegrationProvider } from '@nexus/shared';
import type { integrationsContract } from '@nexus/shared/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, FormError } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Checkbox, Switch } from '@/components/ui/misc';
import { toast } from '@/components/ui/toast';
import { http, orgPath } from '@/lib/api/client';
import { useTeams } from '@/lib/api/org-data';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { adminKeys } from '../queries';
import { formErrors, nativeSelectClass } from '../shared';
import { EventsPicker } from '../webhooks/events-picker';

type Integration = integrationsContract.Integration;
type IntegrationWithSecret = integrationsContract.IntegrationWithSecret;

interface Draft {
  name: string;
  enabled: boolean;
  repositories: string;
  teamIds: string[];
  moveOnMerge: boolean;
  events: string[];
  teamId: string;
  url: string;
  /** Write-only credentials: never prefilled. */
  secret: string;
  webhookUrl: string;
}

function asStrings(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
}

export function draftFrom(integration: Integration | null): Draft {
  const c = integration?.config ?? {};
  return {
    name: integration?.name ?? '',
    enabled: integration?.enabled ?? true,
    repositories: asStrings(c.repositories).join('\n'),
    teamIds: asStrings(c.teamIds),
    moveOnMerge: typeof c.moveOnMerge === 'boolean' ? c.moveOnMerge : true,
    events: asStrings(c.events),
    teamId: typeof c.teamId === 'string' ? c.teamId : '',
    url: typeof c.url === 'string' ? c.url : '',
    secret: '',
    webhookUrl: '',
  };
}

/** Provider configuration object for the API (see the *ConfigSchema contracts). */
export function configFrom(provider: IntegrationProvider, d: Draft): Record<string, unknown> {
  switch (provider) {
    case 'github':
      return {
        repositories: d.repositories
          .split(/[\s,]+/)
          .map((r) => r.trim())
          .filter(Boolean),
        teamIds: d.teamIds,
        moveOnMerge: d.moveOnMerge,
      };
    case 'slack':
      return { events: d.events, teamIds: d.teamIds };
    case 'email':
      return { teamId: d.teamId };
    case 'webhook':
      return { url: d.url.trim(), events: d.events, teamIds: d.teamIds };
  }
}

export function IntegrationDialog({
  provider,
  integration,
  onClose,
  onCreated,
}: {
  provider: IntegrationProvider | null;
  integration: Integration | null;
  onClose: () => void;
  onCreated: (created: IntegrationWithSecret) => void;
}) {
  return provider ? (
    <IntegrationForm
      provider={provider}
      integration={integration}
      onClose={onClose}
      onCreated={onCreated}
    />
  ) : null;
}

function IntegrationForm({
  provider,
  integration,
  onClose,
  onCreated,
}: {
  provider: IntegrationProvider;
  integration: Integration | null;
  onClose: () => void;
  onCreated: (created: IntegrationWithSecret) => void;
}) {
  const t = useT();
  const { org } = useOrg();
  const orgId = org.organizationId;
  const queryClient = useQueryClient();
  const teams = useTeams();
  const [draft, setDraft] = useState<Draft>(() => draftFrom(integration));
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));
  const save = useMutation({
    // Creation may return a generated secret: never keep it in the mutation cache.
    gcTime: 0,
    mutationFn: () => {
      const config = configFrom(provider, draft);
      const secret = draft.secret.trim() ? draft.secret : undefined;
      const webhookUrl = draft.webhookUrl.trim() || undefined;
      if (integration) {
        return http.patch<{ data: Integration }>(orgPath(orgId, 'integrations', integration.id), {
          name: draft.name.trim(),
          enabled: draft.enabled,
          config,
          ...(secret && (provider === 'github' || provider === 'webhook') ? { secret } : {}),
          ...(webhookUrl && provider === 'slack' ? { webhookUrl } : {}),
        });
      }
      return http.post<{ data: IntegrationWithSecret }>(orgPath(orgId, 'integrations'), {
        provider,
        name: draft.name.trim(),
        enabled: draft.enabled,
        config,
        ...(secret && (provider === 'github' || provider === 'webhook') ? { secret } : {}),
        ...(provider === 'slack' ? { webhookUrl: draft.webhookUrl.trim() } : {}),
      });
    },
  });
  const { fields, form } = formErrors(save.error, t);
  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const res = await save.mutateAsync();
      save.reset();
      // Clear the write-only credential inputs right away.
      setDraft((d) => ({ ...d, secret: '', webhookUrl: '' }));
      await queryClient.invalidateQueries({ queryKey: adminKeys.integrations(orgId) });
      if (integration) {
        toast.success(t('settings.saved'));
        onClose();
      } else {
        toast.success(t('admin.integrations.connected', { name: res.data.name }));
        onCreated(res.data as IntegrationWithSecret);
      }
    } catch {
      /* rendered from save.error */
    }
  };
  const teamOptions = (teams.data ?? []).filter((x) => !x.archivedAt);
  const providerName = t(`admin.integrations.providers.${provider}.name`);

  const teamsFilter = (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium">{t('admin.integrations.teamsFilter')}</legend>
      <p className="mb-2 text-xs text-fg-muted">{t('admin.integrations.teamsFilterHint')}</p>
      <ul className="flex max-h-40 flex-wrap gap-2 overflow-y-auto">
        {teamOptions.map((team) => (
          <li key={team.id}>
            <label className="flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-sm">
              <Checkbox
                checked={draft.teamIds.includes(team.id)}
                onCheckedChange={(on) =>
                  set(
                    'teamIds',
                    on ? [...draft.teamIds, team.id] : draft.teamIds.filter((id) => id !== team.id),
                  )
                }
                label={team.name}
              />
              {team.name} <span className="font-mono text-xs text-fg-muted">{team.key}</span>
            </label>
          </li>
        ))}
      </ul>
      {fields['config.teamIds'] ? (
        <p role="alert" className="mt-1 text-xs font-medium text-danger">
          {fields['config.teamIds']}
        </p>
      ) : null}
    </fieldset>
  );

  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={
        integration
          ? t('admin.integrations.configureTitle', { name: integration.name })
          : t('admin.integrations.connectTitle', { provider: providerName })
      }
      description={t(`admin.integrations.providers.${provider}.description`)}
      className="sm:w-[min(720px,calc(100vw-2rem))]"
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <FormError message={form} />
        <Field label={t('admin.integrations.name')} required error={fields.name}>
          <Input
            value={draft.name}
            onChange={(e) => set('name', e.target.value)}
            maxLength={120}
            autoFocus
            placeholder={providerName}
          />
        </Field>
        {provider === 'github' ? (
          <>
            <Field
              label={t('admin.integrations.repositories')}
              description={t('admin.integrations.repositoriesHint')}
              error={
                fields['config.repositories'] ??
                Object.entries(fields).find(([k]) => k.startsWith('config.repositories.'))?.[1]
              }
            >
              <Textarea
                value={draft.repositories}
                onChange={(e) => set('repositories', e.target.value)}
                rows={3}
                spellCheck={false}
                placeholder="acme/api"
              />
            </Field>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={draft.moveOnMerge}
                onCheckedChange={(v) => set('moveOnMerge', v)}
                label={t('admin.integrations.moveOnMerge')}
              />
              {t('admin.integrations.moveOnMerge')}
            </label>
            {teamsFilter}
          </>
        ) : null}
        {provider === 'slack' ? (
          <>
            <Field
              label={t('admin.integrations.slackWebhookUrl')}
              required={!integration}
              error={fields.webhookUrl}
              description={
                integration
                  ? t('admin.integrations.credentialKeep')
                  : t('admin.integrations.slackWebhookUrlHint')
              }
            >
              <Input
                type="url"
                value={draft.webhookUrl}
                onChange={(e) => set('webhookUrl', e.target.value)}
                autoComplete="off"
                spellCheck={false}
                placeholder="https://hooks.slack.com/services/…"
              />
            </Field>
            <EventsPicker
              legend={t('admin.integrations.events')}
              value={draft.events}
              onChange={(v) => set('events', v)}
              allowWildcard={false}
              error={fields['config.events']}
            />
            {teamsFilter}
          </>
        ) : null}
        {provider === 'email' ? (
          <Field
            label={t('admin.integrations.emailTeam')}
            required
            error={fields['config.teamId']}
            description={t('admin.integrations.emailTeamHint')}
          >
            <select
              className={nativeSelectClass}
              value={draft.teamId}
              onChange={(e) => set('teamId', e.target.value)}
            >
              <option value="">{t('admin.integrations.chooseTeam')}</option>
              {teamOptions.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name} ({team.key})
                </option>
              ))}
            </select>
          </Field>
        ) : null}
        {provider === 'webhook' ? (
          <>
            <Field label={t('admin.integrations.targetUrl')} required error={fields['config.url']}>
              <Input
                type="url"
                value={draft.url}
                onChange={(e) => set('url', e.target.value)}
                spellCheck={false}
                placeholder="https://example.com/hooks/nexus"
              />
            </Field>
            <EventsPicker
              legend={t('admin.integrations.events')}
              value={draft.events}
              onChange={(v) => set('events', v)}
              allowWildcard={false}
              error={fields['config.events']}
            />
            {teamsFilter}
          </>
        ) : null}
        {provider === 'github' || provider === 'webhook' ? (
          <Field
            label={t('admin.integrations.signingSecret')}
            error={fields.secret}
            description={
              integration
                ? t('admin.integrations.secretReplaceHint')
                : t('admin.integrations.secretGenerateHint')
            }
          >
            <Input
              type="password"
              value={draft.secret}
              onChange={(e) => set('secret', e.target.value)}
              autoComplete="new-password"
              spellCheck={false}
            />
          </Field>
        ) : null}
        <label className="flex items-center gap-2 text-sm">
          <Switch
            checked={draft.enabled}
            onCheckedChange={(v) => set('enabled', v)}
            label={t('admin.integrations.enabled')}
          />
          {t('admin.integrations.enabled')}
        </label>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            type="submit"
            variant="primary"
            loading={save.isPending}
            disabled={!draft.name.trim()}
          >
            {integration ? t('common.save') : t('admin.integrations.connect')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
