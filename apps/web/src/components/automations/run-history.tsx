'use client';

import { orgRoutes, orgUrl } from '@nexus/shared';
import { automationsContract } from '@nexus/shared/contracts';
import { CheckCircle2, ChevronRight, CircleSlash, History, RefreshCw, XCircle } from 'lucide-react';
import Link from 'next/link';
import { Fragment, useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge, EmptyState, Skeleton } from '@/components/ui/misc';
import { toast } from '@/components/ui/toast';
import { errorMessage, ScrollRegion, Timestamp } from '@/components/settings/shared';
import { useAutomationRuns, type AutomationRun, type RunStatus } from '@/lib/api/automations';
import { useI18n } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { cn } from '@/lib/utils/cn';
import { OptionSelect } from './controls';
import { actionTypeLabel, type Translate } from './describe';
import { RUN_STATUSES } from './list-filters';

const REASONS: readonly string[] = automationsContract.AUTOMATION_RUN_REASONS;

export function reasonLabel(reason: string | null, t: Translate): string | null {
  if (!reason) return null;
  return REASONS.includes(reason)
    ? t(`automations.runs.reasons.${reason as automationsContract.AutomationRunReason}`)
    : reason;
}

/** Counts of action outcomes in a run ("2 done · 1 failed"; noop counts as done). */
export function actionTally(run: Pick<AutomationRun, 'actions'>) {
  let succeeded = 0;
  let failed = 0;
  for (const a of run.actions) {
    if (a.status === 'succeeded' || a.status === 'noop') succeeded += 1;
    else if (a.status === 'failed' || a.status === 'rolled_back') failed += 1;
  }
  return { succeeded, failed };
}

export function RunStatusBadge({ status }: { status: RunStatus }) {
  const { t } = useI18n();
  const Icon = status === 'succeeded' ? CheckCircle2 : status === 'failed' ? XCircle : CircleSlash;
  const tone = status === 'succeeded' ? 'success' : status === 'failed' ? 'danger' : 'neutral';
  return (
    <Badge tone={tone}>
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {t(`automations.runs.statuses.${status}`)}
    </Badge>
  );
}

/**
 * Run history of a rule (keyset pages, newest first) with a status filter. There are no
 * realtime events for runs: the list refetches when the window regains focus and on Refresh.
 */
export function RunHistory({
  automationId,
  status,
  onStatusChange,
}: {
  automationId: string;
  status: RunStatus | '';
  onStatusChange: (status: RunStatus | '') => void;
}) {
  const { t } = useI18n();
  const base = useId().replace(/:/g, '');
  const runs = useAutomationRuns(automationId, status);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const rows = runs.data?.pages.flatMap((p) => p.data) ?? [];
  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex w-full max-w-[14rem] flex-col gap-1">
          <label htmlFor={`${base}-status`} className="text-xs font-medium text-fg-muted">
            {t('automations.runs.status')}
          </label>
          <OptionSelect
            id={`${base}-status`}
            options={[
              { value: '', label: t('automations.runs.allStatuses') },
              ...RUN_STATUSES.map((s) => ({
                value: s,
                label: t(`automations.runs.statuses.${s}`),
              })),
            ]}
            value={status}
            onChange={(v) => onStatusChange(v as RunStatus | '')}
          />
        </div>
        <Button
          variant="secondary"
          leftIcon={
            <RefreshCw
              className={cn('h-4 w-4', runs.isRefetching && 'motion-safe:animate-spin')}
              aria-hidden="true"
            />
          }
          aria-busy={runs.isRefetching || undefined}
          onClick={() =>
            void runs.refetch().then((r) => {
              if (!r.isError) toast.success(t('automations.runs.refreshed'));
            })
          }
        >
          {t('automations.runs.refresh')}
        </Button>
      </div>
      <p className="text-xs text-fg-muted">{t('automations.runs.hint')}</p>

      {runs.isLoading ? (
        <Skeleton className="h-40 w-full" />
      ) : runs.isError ? (
        <p role="alert" className="text-sm text-danger">
          {errorMessage(runs.error, t)}
        </p>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={<History className="h-8 w-8" />}
          title={status ? t('automations.runs.noMatches') : t('automations.runs.empty')}
        />
      ) : (
        <ScrollRegion label={t('automations.runs.heading')}>
          <table className="w-full min-w-[640px] text-left text-sm">
            <caption className="sr-only">{t('automations.runs.caption')}</caption>
            <thead className="border-b border-border text-xs text-fg-muted">
              <tr>
                <th scope="col" className="w-8 px-2 py-2">
                  <span className="sr-only">{t('automations.runs.details')}</span>
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  {t('automations.runs.time')}
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  {t('automations.runs.status')}
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  {t('automations.runs.issue')}
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  {t('automations.runs.reason')}
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  {t('automations.runs.actions')}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((run) => (
                <RunRow
                  key={run.id}
                  run={run}
                  open={expanded.has(run.id)}
                  onToggle={() => toggle(run.id)}
                />
              ))}
            </tbody>
          </table>
        </ScrollRegion>
      )}
      {runs.hasNextPage ? (
        <Button
          variant="secondary"
          className="w-fit"
          loading={runs.isFetchingNextPage}
          onClick={() => void runs.fetchNextPage()}
        >
          {t('automations.runs.loadMore')}
        </Button>
      ) : null}
    </div>
  );
}

function RunRow({
  run,
  open,
  onToggle,
}: {
  run: AutomationRun;
  open: boolean;
  onToggle: () => void;
}) {
  const { t, formatDate } = useI18n();
  const { org } = useOrg();
  const detailsId = `run-${run.id}`;
  const tally = actionTally(run);
  const reason = reasonLabel(run.reason, t);
  const expandable = run.actions.length > 0 || !!run.error || run.depth > 0;
  return (
    <Fragment>
      <tr
        className={cn('border-t border-border align-top', open && 'bg-surface-2/50')}
        data-run-status={run.status}
      >
        <td className="px-2 py-2">
          {expandable ? (
            <button
              type="button"
              aria-expanded={open}
              aria-controls={detailsId}
              aria-label={t('automations.runs.toggle', {
                time: formatDate(run.createdAt, { dateStyle: 'medium', timeStyle: 'medium' }),
              })}
              onClick={onToggle}
              className="inline-flex h-6 w-6 items-center justify-center rounded hover:bg-surface-hover"
            >
              <ChevronRight
                className={cn('h-4 w-4 motion-safe:transition-transform', open && 'rotate-90')}
                aria-hidden="true"
              />
            </button>
          ) : null}
        </td>
        <td className="px-3 py-2 text-xs">
          <Timestamp value={run.createdAt} />
        </td>
        <td className="px-3 py-2">
          <RunStatusBadge status={run.status} />
        </td>
        <td className="px-3 py-2">
          {run.issue ? (
            <Link
              href={orgUrl(org.slug, orgRoutes.issue(run.issue.identifier))}
              className="hover:underline"
            >
              <span className="font-medium">{run.issue.identifier}</span>{' '}
              <span className="text-fg-muted">{run.issue.title}</span>
            </Link>
          ) : (
            <span className="italic text-fg-muted">
              {run.entityId
                ? t('automations.runs.deletedIssue')
                : t('automations.runs.hiddenIssue')}
            </span>
          )}
        </td>
        <td className="px-3 py-2 text-xs">{reason ?? '—'}</td>
        <td className="px-3 py-2 text-xs">
          {run.actions.length
            ? t('automations.runs.actionSummary', tally)
            : t('automations.runs.actionCount', { count: 0 })}
        </td>
      </tr>
      {open ? (
        <tr id={detailsId} className="bg-surface-2/50">
          <td />
          <td colSpan={5} className="px-3 pb-3">
            <div className="flex flex-col gap-2 text-xs">
              {run.depth > 0 ? <p>{t('automations.runs.depth', { depth: run.depth })}</p> : null}
              {run.error ? (
                <p className="text-danger">{t('automations.runs.error', { message: run.error })}</p>
              ) : null}
              {run.actions.length ? (
                <ol className="flex flex-col gap-1">
                  {run.actions.map((a) => (
                    <li key={a.index} className="flex flex-wrap items-center gap-2">
                      <span className="text-fg-muted">{a.index + 1}.</span>
                      <span>{actionTypeLabel(a.type, t)}</span>
                      <Badge
                        tone={
                          a.status === 'succeeded'
                            ? 'success'
                            : a.status === 'failed'
                              ? 'danger'
                              : a.status === 'rolled_back'
                                ? 'warning'
                                : 'neutral'
                        }
                      >
                        {t(`automations.runs.actionStatus.${a.status}`)}
                      </Badge>
                      {a.message ? <span className="text-fg-muted">{a.message}</span> : null}
                      {a.code ? <code className="text-fg-subtle">{a.code}</code> : null}
                    </li>
                  ))}
                </ol>
              ) : null}
            </div>
          </td>
        </tr>
      ) : null}
    </Fragment>
  );
}
