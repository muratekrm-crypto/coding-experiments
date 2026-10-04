import { addDays, diffInDays, isValidDateOnly, weekdayOf } from '@nexus/shared';
import type { ProjectAnalytics } from '@/lib/api/projects';

/**
 * Analytics series transforms (pure). The API returns weekly created/completed counts and the
 * current progress; the burn-up is reconstructed backwards from "now", which is exact, by
 * removing each later week's additions:
 *
 *   scope(i)     = total     − Σ created(j)   for j > i
 *   completed(i) = completed − Σ completed(j) for j > i
 *
 * Weekly counts include issues that were archived or canceled since (history is not rewritten)
 * while the current totals exclude them, so earlier points are clamped at 0 and `completed`
 * never exceeds `scope`. The last point always equals the current progress.
 */

export interface BurnupPoint {
  weekStart: string;
  scope: number;
  completed: number;
}

export function burnupSeries(
  weekly: ProjectAnalytics['weekly'],
  progress: Pick<ProjectAnalytics['progress'], 'total' | 'completed'>,
): BurnupPoint[] {
  const out: BurnupPoint[] = new Array(weekly.length);
  let scope = Math.max(0, progress.total);
  let done = Math.max(0, Math.min(progress.completed, scope));
  for (let i = weekly.length - 1; i >= 0; i--) {
    const w = weekly[i]!;
    out[i] = { weekStart: w.weekStart, scope, completed: Math.min(done, scope) };
    scope = Math.max(0, scope - Math.max(0, w.created));
    done = Math.max(0, done - Math.max(0, w.completed));
  }
  return out;
}

/** ISO-8601 week label ("2026-W40") of a calendar date. */
export function isoWeek(date: string): string {
  if (!isValidDateOnly(date)) return '';
  // Thursday of the date's ISO week decides the ISO year.
  const weekday = (weekdayOf(date) + 6) % 7; // Monday = 0
  const thursday = addDays(date, 3 - weekday);
  const year = Number(thursday.slice(0, 4));
  const week = Math.floor(diffInDays(thursday, `${year}-01-01`) / 7) + 1;
  return `${year}-W${String(week).padStart(2, '0')}`;
}

/** Weekly created/completed in the shape of the dashboards throughput chart. */
export function throughputWeeks(weekly: ProjectAnalytics['weekly']) {
  return weekly.map((w) => ({ ...w, isoWeek: isoWeek(w.weekStart) }));
}

export interface Breakdown {
  key: string;
  label: string;
  value: number;
  /** Secondary value (e.g. completed of the total), when meaningful. */
  completed?: number;
}

/** Sort by value (descending) then label, and fold everything past `max` rows into `other`. */
export function topBreakdown(
  rows: readonly Breakdown[],
  max: number,
  otherLabel: string,
): Breakdown[] {
  const sorted = [...rows].sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
  if (sorted.length <= max) return sorted;
  const head = sorted.slice(0, Math.max(1, max - 1));
  const tail = sorted.slice(head.length);
  const sum = (k: 'value' | 'completed') => tail.reduce((s, r) => s + (r[k] ?? 0), 0);
  return [
    ...head,
    { key: '__other', label: otherLabel, value: sum('value'), completed: sum('completed') },
  ];
}

export const WEEK_CHOICES = [4, 8, 12, 26] as const;
export const DEFAULT_WEEKS = 12;

export function parseWeeks(raw: string | null): number {
  const n = Number(raw);
  return (WEEK_CHOICES as readonly number[]).includes(n) ? n : DEFAULT_WEEKS;
}
