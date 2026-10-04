'use client';

import { orgRoutes, orgUrl } from '@nexus/shared';
import { Plus, ShieldAlert, TriangleAlert, Workflow } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useId, useState } from 'react';
import { PageHeader } from '@/components/shell/page-header';
import { Button } from '@/components/ui/button';
import { Badge, EmptyState, Skeleton, Switch } from '@/components/ui/misc';
import { toast } from '@/components/ui/toast';
import { errorMessage } from '@/components/settings/shared';
import { useAutomations, useToggleAutomation, type Automation } from '@/lib/api/automations';
import { useRegisterCommands } from '@/lib/hooks/use-commands';
import { useI18n } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { OptionSelect } from './controls';
import { actionTypeLabel, listFormat, triggerLabel } from './describe';
import {
  EMPTY_FILTERS,
  filtersFromSearchParams,
  filtersToQuery,
  filtersToSearchParams,
  hasActiveFilters,
  type ListFilters,
} from './list-filters';
import { AUTOMATION_TRIGGERS, TEMPLATE_IDS, type TemplateId } from './rule-model';
import { useAutomationPermissions, useTeamIndex } from './use-rule-data';

/** A link styled as a small primary button (navigation, so not a <button>). */
export const linkButtonClass =
  'inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md bg-accent px-2.5 text-xs font-medium text-accent-fg shadow-sm hover:bg-accent-hover';

export const TEMPLATE_KEYS = {
  'status-done': 'statusDone',
  'urgent-lead': 'urgentLead',
  'label-project': 'labelProject',
} as const satisfies Record<TemplateId, string>;

/**
 * Filters as state mirrored to the URL (shareable, survives reloads). State is the source of
 * truth while editing, so a quick second change is not undone by a URL update that has not
 * landed yet; any other URL change (a link, back/forward) resets the state from the URL.
 */
function useUrlFilters(): [ListFilters, (next: ListFilters) => void] {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const fromUrl = filtersFromSearchParams(searchParams);
  const urlKey = filtersToSearchParams(fromUrl).toString();
  const [filters, setState] = useState(fromUrl);
  const [seenUrlKey, setSeenUrlKey] = useState(urlKey);
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  if (urlKey !== seenUrlKey) {
    setSeenUrlKey(urlKey);
    if (urlKey === pendingKey) setPendingKey(null);
    else setState(fromUrl);
  }
  const update = (next: ListFilters) => {
    const q = filtersToSearchParams(next).toString();
    setState(next);
    setPendingKey(q === urlKey ? null : q);
    router.replace(q ? `${pathname}?${q}` : pathname, { scroll: false });
  };
  return [filters, update];
}

export function AutomationList() {
  const { t } = useI18n();
  const { org } = useOrg();
  const router = useRouter();
  const perms = useAutomationPermissions();
  const [filters, setFilters] = useUrlFilters();
  const list = useAutomations(filtersToQuery(filters), perms.read);
  const newHref = orgUrl(org.slug, orgRoutes.newAutomation());

  useEffect(() => {
    document.title = `${t('automations.title')} · ${org.name}`;
  }, [t, org.name]);

  useRegisterCommands(
    perms.canCreateAny
      ? [
          {
            id: 'automations:new',
            title: t('automations.new'),
            group: t('automations.title'),
            icon: <Plus className="h-4 w-4" />,
            run: () => router.push(newHref),
          },
        ]
      : [],
  );

  const header = (
    <PageHeader
      title={t('automations.title')}
      icon={<Workflow className="h-4 w-4" />}
      actions={
        perms.read && perms.canCreateAny ? (
          <Link href={newHref} className={linkButtonClass}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t('automations.new')}
          </Link>
        ) : null
      }
    />
  );

  if (!perms.read)
    return (
      <div className="flex flex-col">
        {header}
        <EmptyState
          icon={<ShieldAlert className="h-8 w-8" />}
          title={t('automations.noAccessTitle')}
          body={t('automations.noAccessBody')}
        />
      </div>
    );

  const items = list.data ?? [];
  const filtered = hasActiveFilters(filters);
  return (
    <div className="flex flex-col">
      {header}
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 p-4 sm:p-6">
        <p className="text-sm text-fg-muted">{t('automations.description')}</p>
        <FiltersBar filters={filters} onChange={setFilters} />
        <section aria-labelledby="automations-heading" className="flex flex-col gap-3">
          <h2 id="automations-heading" className="sr-only">
            {t('automations.list.heading')}
          </h2>
          {list.isLoading ? (
            <div className="flex flex-col gap-2" aria-busy="true">
              <Skeleton className="h-20" />
              <Skeleton className="h-20" />
            </div>
          ) : list.isError ? (
            <EmptyState
              title={t('automations.loadError')}
              body={errorMessage(list.error, t)}
              action={
                <Button variant="secondary" onClick={() => void list.refetch()}>
                  {t('common.retry')}
                </Button>
              }
            />
          ) : items.length === 0 ? (
            filtered ? (
              <EmptyState
                title={t('automations.filters.noMatches')}
                action={
                  <Button variant="secondary" onClick={() => setFilters(EMPTY_FILTERS)}>
                    {t('automations.filters.clear')}
                  </Button>
                }
              />
            ) : (
              <EmptyList canCreate={perms.canCreateAny} />
            )
          ) : (
            <>
              <p className="text-xs text-fg-muted" role="status">
                {t('automations.list.count', { count: items.length })}
              </p>
              <ul className="flex flex-col gap-2">
                {items.map((a) => (
                  <AutomationRow key={a.id} automation={a} canManage={perms.manage(a.teamId)} />
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

function FiltersBar({
  filters,
  onChange,
}: {
  filters: ListFilters;
  onChange: (next: ListFilters) => void;
}) {
  const { t } = useI18n();
  const base = useId().replace(/:/g, '');
  const { teams } = useTeamIndex();
  return (
    <div
      role="group"
      aria-label={t('automations.filters.label')}
      className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[repeat(3,minmax(0,1fr))_auto]"
    >
      <div className="flex min-w-0 flex-col gap-1">
        <label htmlFor={`${base}-team`} className="text-xs font-medium text-fg-muted">
          {t('automations.filters.scope')}
        </label>
        <OptionSelect
          id={`${base}-team`}
          value={filters.team}
          onChange={(team) => onChange({ ...filters, team })}
          options={[
            { value: '', label: t('automations.filters.allScopes') },
            { value: 'none', label: t('automations.filters.orgWideOnly') },
            ...teams.map((tm) => ({ value: tm.id, label: `${tm.name} (${tm.key})` })),
          ]}
        />
      </div>
      <div className="flex min-w-0 flex-col gap-1">
        <label htmlFor={`${base}-enabled`} className="text-xs font-medium text-fg-muted">
          {t('automations.filters.status')}
        </label>
        <OptionSelect
          id={`${base}-enabled`}
          value={filters.enabled}
          onChange={(v) => onChange({ ...filters, enabled: v as ListFilters['enabled'] })}
          options={[
            { value: '', label: t('automations.filters.allStatuses') },
            { value: 'true', label: t('automations.filters.enabledOnly') },
            { value: 'false', label: t('automations.filters.disabledOnly') },
          ]}
        />
      </div>
      <div className="flex min-w-0 flex-col gap-1">
        <label htmlFor={`${base}-trigger`} className="text-xs font-medium text-fg-muted">
          {t('automations.filters.trigger')}
        </label>
        <OptionSelect
          id={`${base}-trigger`}
          value={filters.trigger}
          onChange={(v) => onChange({ ...filters, trigger: v as ListFilters['trigger'] })}
          options={[
            { value: '', label: t('automations.filters.allTriggers') },
            ...AUTOMATION_TRIGGERS.map((tr) => ({ value: tr, label: triggerLabel(tr, t) })),
          ]}
        />
      </div>
      {hasActiveFilters(filters) ? (
        <Button variant="ghost" onClick={() => onChange(EMPTY_FILTERS)}>
          {t('automations.filters.clear')}
        </Button>
      ) : null}
    </div>
  );
}

function EmptyList({ canCreate }: { canCreate: boolean }) {
  const { t } = useI18n();
  const { org } = useOrg();
  return (
    <div className="flex flex-col gap-4">
      <EmptyState
        icon={<Workflow className="h-8 w-8" />}
        title={t('automations.empty.title')}
        body={canCreate ? t('automations.empty.body') : t('automations.empty.readOnlyBody')}
      />
      {canCreate ? (
        <section aria-labelledby="automation-templates" className="flex flex-col gap-3">
          <h2 id="automation-templates" className="text-sm font-semibold">
            {t('automations.empty.templatesHeading')}
          </h2>
          <ul className="grid gap-3 sm:grid-cols-3">
            {TEMPLATE_IDS.map((id) => {
              const k = TEMPLATE_KEYS[id];
              return (
                <li
                  key={id}
                  className="relative flex flex-col gap-2 rounded-xl border border-border bg-surface p-4 hover:border-border-strong"
                >
                  <Link
                    href={orgUrl(org.slug, orgRoutes.newAutomation(id))}
                    className="font-medium after:absolute after:inset-0 after:rounded-xl hover:underline"
                  >
                    {t(`automations.templates.${k}.name`)}
                  </Link>
                  <p className="text-sm text-fg-muted">
                    {t(`automations.templates.${k}.description`)}
                  </p>
                  <span className="mt-auto text-xs font-medium text-accent" aria-hidden="true">
                    {t('automations.empty.useTemplate')} →
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function AutomationRow({
  automation: a,
  canManage,
}: {
  automation: Automation;
  canManage: boolean;
}) {
  const { t, locale, formatRelative, formatDate } = useI18n();
  const { org } = useOrg();
  const { byId } = useTeamIndex();
  const toggle = useToggleAutomation();
  const switchId = useId();
  const team = a.teamId ? byId.get(a.teamId) : undefined;
  const scope = a.teamId
    ? t('automations.scope.team', { name: team ? team.name : t('automations.scope.unknownTeam') })
    : t('automations.scope.orgWide');
  const actions = listFormat(
    a.rule.actions.map((x) => actionTypeLabel(x.type, t)),
    locale,
  );
  const archived = !!team?.archivedAt;

  const onToggle = (enabled: boolean) =>
    toggle.mutate(
      { id: a.id, enabled },
      {
        onSuccess: (saved) =>
          toast.success(
            t(saved.enabled ? 'automations.enabledToast' : 'automations.disabledToast', {
              name: saved.name,
            }),
          ),
        onError: (err) =>
          toast.error(
            t('automations.toggleFailed', { name: a.name, message: errorMessage(err, t) }),
          ),
      },
    );

  return (
    <li className="flex flex-col gap-2 rounded-xl border border-border bg-surface p-4">
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <Link
            href={orgUrl(org.slug, orgRoutes.automation(a.id))}
            className="break-words font-medium hover:underline"
          >
            {a.name}
          </Link>
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <Badge tone={a.teamId ? 'accent' : 'neutral'}>{scope}</Badge>
            <Badge>{triggerLabel(a.rule.trigger, t)}</Badge>
            <span className="text-fg-muted">{actions}</span>
          </div>
        </div>
        {canManage && !archived ? (
          <div className="flex items-center gap-2">
            <Switch
              id={switchId}
              checked={a.enabled}
              onCheckedChange={onToggle}
              label={t('automations.enableToggle', { name: a.name })}
            />
            <span className="w-7 text-xs text-fg-muted" aria-hidden="true">
              {a.enabled ? t('automations.on') : t('automations.off')}
            </span>
          </div>
        ) : (
          <Badge tone={a.enabled ? 'success' : 'neutral'}>
            {a.enabled ? t('automations.enabled') : t('automations.disabled')}
          </Badge>
        )}
      </div>
      {a.description ? <p className="line-clamp-2 text-sm text-fg-muted">{a.description}</p> : null}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-fg-muted">
        {a.lastRunAt ? (
          <time
            dateTime={a.lastRunAt}
            title={formatDate(a.lastRunAt, { dateStyle: 'medium', timeStyle: 'medium' })}
          >
            {t('automations.list.lastRun', { when: formatRelative(a.lastRunAt) })}
          </time>
        ) : (
          <span>{t('automations.list.neverRun')}</span>
        )}
        <span>{t('automations.list.stats', { count: a.runCount, failures: a.failureCount })}</span>
      </div>
      {a.disabledReason ? <AutoDisabledBanner reason={a.disabledReason} /> : null}
    </li>
  );
}

export function AutoDisabledBanner({ reason }: { reason: string }) {
  const { t } = useI18n();
  return (
    <div
      role="note"
      className="flex items-start gap-2 rounded-md border border-warning/40 bg-warning-soft px-3 py-2 text-sm text-warning"
    >
      <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div>
        <p className="font-medium">{t('automations.autoDisabled', { reason })}</p>
        <p className="text-xs">{t('automations.autoDisabledHint')}</p>
      </div>
    </div>
  );
}
