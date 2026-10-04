'use client';

import type { auditContract } from '@nexus/shared/contracts';
import { ChevronRight, History } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Fragment, useState } from 'react';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { EmptyState, Skeleton } from '@/components/ui/misc';
import { useMembers } from '@/lib/api/org-data';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { cn } from '@/lib/utils/cn';
import {
  actionsInCategory,
  AUDIT_CATEGORIES,
  filtersFromSearchParams,
  filtersToQuery,
  filtersToSearchParams,
  hasActiveFilters,
  rangeProblem,
  splitAction,
  type AuditFilters,
} from '../lib/audit-filters';
import { prettyJson } from '../lib/delivery-status';
import { useAuditLog } from '../queries';
import {
  errorMessage,
  ForbiddenState,
  isForbidden,
  nativeSelectClass,
  ScrollRegion,
  SettingsHeader,
  Timestamp,
  useSettingsTitle,
  useUserTimeZone,
} from '../shared';

type Entry = auditContract.AuditLogEntry;

/**
 * Filters as component state mirrored to the URL (shareable, survives reloads). State is the
 * source of truth while editing, so quick successive edits are not lost to a URL update that has
 * not landed yet; URL changes we did not make ourselves (back/forward, links) reset the state.
 */
function useUrlFilters(): [AuditFilters, (next: AuditFilters) => void] {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const fromUrl = filtersFromSearchParams(searchParams);
  const urlKey = filtersToSearchParams(fromUrl).toString();
  const [filters, setState] = useState(fromUrl);
  const [seenUrlKey, setSeenUrlKey] = useState(urlKey);
  const [pushedKeys, setPushedKeys] = useState<string[]>([]);
  if (urlKey !== seenUrlKey) {
    setSeenUrlKey(urlKey);
    if (!pushedKeys.includes(urlKey) && urlKey !== filtersToSearchParams(filters).toString())
      setState(fromUrl);
  }
  const update = (next: AuditFilters) => {
    const q = filtersToSearchParams(next).toString();
    setState(next);
    setPushedKeys((prev) => [...prev.slice(-9), q]);
    router.replace(q ? `${pathname}?${q}` : pathname, { scroll: false });
  };
  return [filters, update];
}

export function AuditLogSettings() {
  const t = useT();
  const { can } = useOrg();
  useSettingsTitle(t('settings.auditLog'));
  const allowed = can('read', { kind: 'auditLog' });
  const timeZone = useUserTimeZone();
  const [filters, setFilters] = useUrlFilters();
  const problem = rangeProblem(filters);
  const query = filtersToQuery(filters, timeZone);
  const log = useAuditLog(query, allowed && !problem);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  if (!allowed || (log.isError && isForbidden(log.error)))
    return <ForbiddenState title={t('settings.auditLog')} />;
  const rows = log.data?.pages.flatMap((p) => p.data) ?? [];
  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <>
      <SettingsHeader
        title={t('settings.auditLog')}
        description={t('admin.audit.pageDescription', { timeZone })}
      />
      <AuditFiltersBar filters={filters} onChange={setFilters} problem={problem} />
      {problem ? null : log.isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : log.isError ? (
        <p role="alert" className="text-sm text-danger">
          {errorMessage(log.error, t)}
        </p>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={<History className="h-8 w-8" />}
          title={hasActiveFilters(filters) ? t('admin.audit.noMatches') : t('admin.audit.empty')}
        />
      ) : (
        <ScrollRegion label={t('settings.auditLog')}>
          <table className="w-full min-w-[720px] text-left text-sm">
            <caption className="sr-only">{t('settings.auditLog')}</caption>
            <thead className="border-b border-border text-xs text-fg-muted">
              <tr>
                <th scope="col" className="w-8 px-2 py-2">
                  <span className="sr-only">{t('admin.audit.details')}</span>
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  {t('admin.audit.time')}
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  {t('admin.audit.actor')}
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  {t('admin.audit.action')}
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  {t('admin.audit.target')}
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  {t('admin.audit.ip')}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((entry) => (
                <AuditRow
                  key={entry.id}
                  entry={entry}
                  open={expanded.has(entry.id)}
                  onToggle={() => toggle(entry.id)}
                />
              ))}
            </tbody>
          </table>
        </ScrollRegion>
      )}
      {log.hasNextPage && !problem ? (
        <Button
          variant="secondary"
          className="w-fit"
          loading={log.isFetchingNextPage}
          onClick={() => void log.fetchNextPage()}
        >
          {t('admin.common.loadMore')}
        </Button>
      ) : null}
    </>
  );
}

function AuditRow({
  entry,
  open,
  onToggle,
}: {
  entry: Entry;
  open: boolean;
  onToggle: () => void;
}) {
  const t = useT();
  const detailsId = `audit-${entry.id}`;
  const hasMeta = Object.keys(entry.metadata).length > 0 || !!entry.userAgent || !!entry.requestId;
  return (
    <Fragment>
      <tr className={cn('border-t border-border align-top', open && 'bg-surface-2/50')}>
        <td className="px-2 py-2">
          {hasMeta ? (
            <button
              type="button"
              aria-expanded={open}
              aria-controls={detailsId}
              aria-label={t('admin.audit.toggleDetails', { action: entry.action })}
              onClick={onToggle}
              className="inline-flex h-6 w-6 items-center justify-center rounded hover:bg-surface-hover"
            >
              <ChevronRight
                className={cn('h-4 w-4 transition-transform', open && 'rotate-90')}
                aria-hidden="true"
              />
            </button>
          ) : null}
        </td>
        <td className="px-3 py-2 text-xs">
          <Timestamp value={entry.createdAt} />
        </td>
        <td className="px-3 py-2">
          {entry.actor ? (
            <span className="flex items-center gap-1.5">
              <Avatar
                name={entry.actor.name}
                src={entry.actor.avatarUrl}
                id={entry.actor.id}
                size={20}
                decorative
              />
              <span className="truncate">{entry.actor.name}</span>
            </span>
          ) : null}
          {entry.actorType !== 'user' ? (
            <span className="block text-xs text-fg-muted">
              {t(`admin.audit.actorTypes.${actorTypeKey(entry.actorType)}`)}
            </span>
          ) : null}
        </td>
        <td className="px-3 py-2">
          <code className="font-mono text-xs">{entry.action}</code>
        </td>
        <td className="px-3 py-2 text-xs">
          {entry.targetType ? (
            <>
              <span>{entry.targetType}</span>
              {entry.targetId ? (
                <span className="block font-mono text-fg-muted" title={entry.targetId}>
                  {entry.targetId.slice(0, 8)}…
                </span>
              ) : null}
            </>
          ) : (
            <span className="text-fg-muted">—</span>
          )}
        </td>
        <td className="px-3 py-2 font-mono text-xs">{entry.ipAddress ?? '—'}</td>
      </tr>
      {open ? (
        <tr id={detailsId}>
          <td />
          <td colSpan={5} className="px-3 pb-3">
            <dl className="grid gap-x-4 gap-y-1 text-xs sm:grid-cols-[auto_1fr]">
              {entry.requestId ? (
                <>
                  <dt className="text-fg-muted">{t('admin.audit.requestId')}</dt>
                  <dd className="font-mono">{entry.requestId}</dd>
                </>
              ) : null}
              {entry.userAgent ? (
                <>
                  <dt className="text-fg-muted">{t('admin.audit.userAgent')}</dt>
                  <dd className="break-all">{entry.userAgent}</dd>
                </>
              ) : null}
              {entry.targetId ? (
                <>
                  <dt className="text-fg-muted">{t('admin.audit.targetId')}</dt>
                  <dd className="break-all font-mono">{entry.targetId}</dd>
                </>
              ) : null}
            </dl>
            {Object.keys(entry.metadata).length ? (
              <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-all rounded bg-surface-2 p-2 font-mono text-xs">
                {prettyJson(entry.metadata)}
              </pre>
            ) : null}
          </td>
        </tr>
      ) : null}
    </Fragment>
  );
}

function actorTypeKey(type: Entry['actorType']) {
  return type === 'api_key' ? 'apiKey' : type;
}

function AuditFiltersBar({
  filters,
  onChange,
  problem,
}: {
  filters: AuditFilters;
  onChange: (f: AuditFilters) => void;
  problem: ReturnType<typeof rangeProblem>;
}) {
  const t = useT();
  const members = useMembers();
  const { category, exact } = splitAction(filters.action);
  return (
    <form
      role="search"
      aria-label={t('admin.audit.filters')}
      onSubmit={(e) => e.preventDefault()}
      className="grid gap-3 rounded-xl border border-border bg-surface p-3 sm:grid-cols-2 lg:grid-cols-5 sm:p-4"
    >
      <Field label={t('admin.audit.category')}>
        <select
          className={nativeSelectClass}
          value={category}
          onChange={(e) =>
            onChange({ ...filters, action: e.target.value ? `${e.target.value}.` : '' })
          }
        >
          <option value="">{t('admin.audit.anyAction')}</option>
          {AUDIT_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {t(`admin.audit.categories.${categoryKey(c)}`)}
            </option>
          ))}
        </select>
      </Field>
      <Field label={t('admin.audit.action')}>
        <select
          className={nativeSelectClass}
          value={exact}
          disabled={!category}
          onChange={(e) =>
            onChange({ ...filters, action: e.target.value || (category ? `${category}.` : '') })
          }
        >
          <option value="">{t('admin.audit.anyInCategory')}</option>
          {category
            ? actionsInCategory(category).map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))
            : null}
        </select>
      </Field>
      <Field label={t('admin.audit.actor')}>
        <select
          className={nativeSelectClass}
          value={filters.actorId}
          onChange={(e) => onChange({ ...filters, actorId: e.target.value })}
        >
          <option value="">{t('admin.audit.anyone')}</option>
          {(members.data ?? []).map((m) => (
            <option key={m.userId} value={m.userId}>
              {m.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label={t('admin.audit.from')}>
        <Input
          type="date"
          value={filters.from}
          max={filters.to || undefined}
          onChange={(e) => onChange({ ...filters, from: e.target.value })}
        />
      </Field>
      <Field
        label={t('admin.audit.to')}
        error={problem === 'from_after_to' ? t('admin.audit.rangeProblem') : null}
      >
        <Input
          type="date"
          value={filters.to}
          min={filters.from || undefined}
          onChange={(e) => onChange({ ...filters, to: e.target.value })}
        />
      </Field>
      {hasActiveFilters(filters) ? (
        <div className="sm:col-span-2 lg:col-span-5">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => onChange({ action: '', actorId: '', from: '', to: '' })}
          >
            {t('admin.audit.clearFilters')}
          </Button>
        </div>
      ) : null}
    </form>
  );
}

function categoryKey(c: string) {
  return (c === 'api_key' ? 'apiKey' : c) as
    | 'auth'
    | 'org'
    | 'member'
    | 'invitation'
    | 'team'
    | 'apiKey'
    | 'webhook'
    | 'integration'
    | 'automation'
    | 'project'
    | 'issue'
    | 'channel'
    | 'message'
    | 'document'
    | 'comment'
    | 'space';
}
