import type { WorkflowStateType } from '@nexus/shared';
import type { projectsContract } from '@nexus/shared/contracts';

type Progress = projectsContract.Progress;
type StateTypeCounts = projectsContract.StateTypeCounts;

export function emptyCounts(): StateTypeCounts {
  return { backlog: 0, unstarted: 0, started: 0, completed: 0, canceled: 0 };
}

/**
 * Progress from per-state-type counts. Canceled issues are out of scope: they are reported but
 * excluded from `total`, so canceling work never lowers the completion percentage.
 */
export function toProgress(counts: StateTypeCounts): Progress {
  const total = counts.backlog + counts.unstarted + counts.started + counts.completed;
  return {
    total,
    completed: counts.completed,
    started: counts.started,
    canceled: counts.canceled,
    percent: total === 0 ? 0 : Math.round((100 * counts.completed) / total),
    scopeByState: { ...counts },
  };
}

/** Fold `(key, stateType, n)` rows into per-key counts. */
export function countsByKey<K>(
  rows: ReadonlyArray<{ key: K; type: WorkflowStateType; n: number }>,
): Map<K, StateTypeCounts> {
  const out = new Map<K, StateTypeCounts>();
  for (const r of rows) {
    const c = out.get(r.key) ?? emptyCounts();
    c[r.type] += Number(r.n);
    out.set(r.key, c);
  }
  return out;
}
