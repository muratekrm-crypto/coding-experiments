'use client';

import { Archive, CircleDot, FolderKanban, SignalHigh, Tag, UserRound, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button, IconButton } from '@/components/ui/button';
import type { IssueSummary } from '@/lib/api/issues';
import { useT } from '@/lib/i18n/provider';
import {
  useIssueActionsController,
  useIssuePermissions,
  type PickerKind,
} from '../actions/issue-actions';

/**
 * Toolbar for the current multi-selection: bulk status/assignee/priority/labels/project and
 * archive (POST /issues/bulk, each issue authorized individually; archiving offers an undo and
 * asks first for large selections). Write actions are hidden when the user cannot update any
 * selected issue (e.g. viewers). Per-issue failures of the last bulk run are listed below.
 */
export function BulkActionBar({
  issues,
  total,
  onSelectAll,
  onClear,
}: {
  issues: readonly IssueSummary[];
  total: number;
  onSelectAll: () => void;
  onClear: () => void;
}) {
  const t = useT();
  const controller = useIssueActionsController();
  const permissions = useIssuePermissions();
  const canWrite = issues.some((i) => permissions(i).canUpdate);
  const failures = controller.lastBulk?.failed ?? [];

  const action = (kind: PickerKind, label: string, icon: ReactNode) => (
    <Button
      size="sm"
      variant="ghost"
      leftIcon={<span aria-hidden="true">{icon}</span>}
      onClick={() => controller.openPicker(kind, issues)}
    >
      {label}
    </Button>
  );

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex justify-center px-2">
      <div className="pointer-events-auto flex max-w-full flex-col gap-1 rounded-xl border border-border bg-surface p-1.5 shadow-card">
        <div
          role="toolbar"
          aria-label={t('issues.bulk.toolbar')}
          className="flex flex-wrap items-center gap-1"
        >
          <span className="px-2 text-sm font-medium" aria-live="polite">
            {t('issues.bulk.selected', { count: issues.length })}
          </span>
          {issues.length < total ? (
            <Button size="sm" variant="ghost" onClick={onSelectAll}>
              {t('issues.bulk.selectAll')}
            </Button>
          ) : null}
          {canWrite ? (
            <>
              {action('status', t('issues.bulk.status'), <CircleDot className="h-3.5 w-3.5" />)}
              {action('assignee', t('issues.bulk.assignee'), <UserRound className="h-3.5 w-3.5" />)}
              {action(
                'priority',
                t('issues.bulk.priority'),
                <SignalHigh className="h-3.5 w-3.5" />,
              )}
              {action('labels', t('issues.bulk.labels'), <Tag className="h-3.5 w-3.5" />)}
              {action(
                'project',
                t('issues.bulk.project'),
                <FolderKanban className="h-3.5 w-3.5" />,
              )}
              <Button
                size="sm"
                variant="ghost"
                leftIcon={<Archive className="h-3.5 w-3.5" aria-hidden="true" />}
                onClick={() => controller.archive(issues)}
              >
                {t('issues.bulk.archive')}
              </Button>
            </>
          ) : null}
          <IconButton
            label={t('issues.bulk.clear')}
            icon={<X className="h-4 w-4" />}
            size="icon-sm"
            onClick={onClear}
          />
        </div>
        {failures.length ? (
          <ul
            className="max-h-28 overflow-y-auto border-t border-border px-2 pt-1 text-xs text-danger"
            aria-label={t('issues.bulk.partial', {
              updated: controller.lastBulk?.updated.length ?? 0,
              failed: failures.length,
            })}
          >
            {failures.map((f) => (
              <li key={f.id}>
                {t('issues.bulk.failedItem', {
                  identifier: controller.lastBulk?.identifiers.get(f.id) ?? f.id,
                  reason: t(`issues.bulk.failures.${f.code}`),
                })}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
