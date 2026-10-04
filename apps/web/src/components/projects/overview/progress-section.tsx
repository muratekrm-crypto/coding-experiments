'use client';

import { StatusIcon } from '@/components/issues';
import type { Progress } from '@/lib/api/projects';
import { useT } from '@/lib/i18n/provider';
import { progressSegments, STATE_TYPE_COLOR, type ScopeType } from '../model/progress';
import { ProgressBar } from '../project-badges';

/** Segment fills: tokens with ≥ 3:1 contrast against the track; the legend carries the names. */
const SEGMENT_CLASS: Record<ScopeType, string> = {
  completed: 'bg-success',
  started: 'bg-accent',
  unstarted: 'bg-border-strong',
  backlog: 'bg-surface-hover',
};

/** Issue counts by status type: completion bar, stacked breakdown and a text legend. */
export function ProgressSection({ progress }: { progress: Progress }) {
  const t = useT();
  const segments = progressSegments(progress);
  return (
    <section aria-labelledby="project-progress" className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="project-progress" className="text-sm font-semibold">
          {t('projects.overview.progress')}
        </h2>
        <span className="text-sm tabular-nums text-fg-muted">
          {t('projects.progressLabel', { percent: progress.percent })}
        </span>
      </div>
      {progress.total === 0 ? (
        <p className="text-sm text-fg-muted">{t('projects.overview.noIssues')}</p>
      ) : (
        <>
          <ProgressBar
            percent={progress.percent}
            label={t('projects.overview.progressBarLabel')}
            valueText={t('projects.progressDetail', {
              completed: progress.completed,
              total: progress.total,
            })}
            className="h-2"
          />
          <div
            aria-hidden="true"
            className="flex h-2 w-full overflow-hidden rounded-full bg-surface-2"
          >
            {segments.map((s) =>
              s.percent > 0 ? (
                <span
                  key={s.type}
                  className={SEGMENT_CLASS[s.type]}
                  style={{ width: `${s.percent}%` }}
                />
              ) : null,
            )}
          </div>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-fg-muted">
            {segments.map((s) => (
              <li key={s.type} className="flex items-center gap-1.5">
                <StatusIcon type={s.type} color={STATE_TYPE_COLOR[s.type]} decorative size={12} />
                {t('projects.overview.stateCount', {
                  state: t(`issues.stateTypes.${s.type}`),
                  count: s.count,
                })}
              </li>
            ))}
          </ul>
          <p className="text-xs text-fg-subtle">
            {t('projects.progressDetail', { completed: progress.completed, total: progress.total })}
            {progress.canceled > 0
              ? ` · ${t('projects.overview.canceledNote', { count: progress.canceled })}`
              : ''}
          </p>
        </>
      )}
    </section>
  );
}
