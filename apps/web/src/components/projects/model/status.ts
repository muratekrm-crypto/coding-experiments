import type { ProjectHealth, ProjectStatus } from '@/lib/api/projects';

/**
 * Display metadata for project status and health. Color is never the only indicator: every
 * badge carries a distinct icon shape and a text label (see project-badges.tsx).
 */
export type Tone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger';

export const STATUS_META: Record<ProjectStatus, { tone: Tone; icon: StatusGlyph }> = {
  planned: { tone: 'neutral', icon: 'circle-dashed' },
  started: { tone: 'accent', icon: 'circle-half' },
  paused: { tone: 'warning', icon: 'pause' },
  completed: { tone: 'success', icon: 'check' },
  canceled: { tone: 'neutral', icon: 'x' },
};

export type StatusGlyph = 'circle-dashed' | 'circle-half' | 'pause' | 'check' | 'x';

export const HEALTH_META: Record<ProjectHealth, { tone: Tone; icon: HealthGlyph }> = {
  on_track: { tone: 'success', icon: 'trend-up' },
  at_risk: { tone: 'warning', icon: 'alert' },
  off_track: { tone: 'danger', icon: 'trend-down' },
};

export type HealthGlyph = 'trend-up' | 'alert' | 'trend-down';

/** i18n key segment for health values (`projects.health.onTrack` …). */
export const HEALTH_KEY = {
  on_track: 'onTrack',
  at_risk: 'atRisk',
  off_track: 'offTrack',
} as const satisfies Record<ProjectHealth, string>;

/** Statuses a project counts as finished in (no target-date warnings). */
export const isClosed = (status: ProjectStatus) => status === 'completed' || status === 'canceled';

/** A project whose target date passed while it is still open. */
export function isOverdue(
  p: { status: ProjectStatus; targetDate: string | null },
  today: string,
): boolean {
  return !!p.targetDate && !isClosed(p.status) && p.targetDate < today;
}
