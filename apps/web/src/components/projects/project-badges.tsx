'use client';

import {
  AlertTriangle,
  Check,
  CircleDashed,
  FolderKanban,
  Pause,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import { Badge } from '@/components/ui/misc';
import type { ProjectHealth, ProjectStatus } from '@/lib/api/projects';
import { useT } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils/cn';
import {
  HEALTH_KEY,
  HEALTH_META,
  STATUS_META,
  type HealthGlyph,
  type StatusGlyph,
} from './model/status';

/** Half-filled circle ("in progress"), drawn like the issue status icon. */
function CircleHalf({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 14 14" fill="none" className={className} aria-hidden="true">
      <circle cx="7" cy="7" r="5.5" stroke="currentColor" strokeWidth="1.5" />
      <path d="M7 3.5 A3.5 3.5 0 0 1 7 10.5 Z" fill="currentColor" />
    </svg>
  );
}

const STATUS_GLYPHS: Record<StatusGlyph, (cls: string) => ReactNode> = {
  'circle-dashed': (cls) => <CircleDashed className={cls} aria-hidden="true" />,
  'circle-half': (cls) => <CircleHalf className={cls} />,
  pause: (cls) => <Pause className={cls} aria-hidden="true" />,
  check: (cls) => <Check className={cls} aria-hidden="true" />,
  x: (cls) => <X className={cls} aria-hidden="true" />,
};

const HEALTH_GLYPHS: Record<HealthGlyph, (cls: string) => ReactNode> = {
  'trend-up': (cls) => <TrendingUp className={cls} aria-hidden="true" />,
  alert: (cls) => <AlertTriangle className={cls} aria-hidden="true" />,
  'trend-down': (cls) => <TrendingDown className={cls} aria-hidden="true" />,
};

export function StatusIconGlyph({
  status,
  className,
}: {
  status: ProjectStatus;
  className?: string;
}) {
  return <>{STATUS_GLYPHS[STATUS_META[status].icon](cn('h-3.5 w-3.5 shrink-0', className))}</>;
}

export function HealthIconGlyph({
  health,
  className,
}: {
  health: ProjectHealth;
  className?: string;
}) {
  return <>{HEALTH_GLYPHS[HEALTH_META[health].icon](cn('h-3.5 w-3.5 shrink-0', className))}</>;
}

/** Project status: icon + label (never color alone). */
export function ProjectStatusBadge({
  status,
  className,
}: {
  status: ProjectStatus;
  className?: string;
}) {
  const t = useT();
  return (
    <Badge tone={STATUS_META[status].tone} className={className}>
      <StatusIconGlyph status={status} className="h-3 w-3" />
      {t(`projects.status.${status}`)}
    </Badge>
  );
}

/** Project health from the latest update: icon + label; `null` renders "No update yet". */
export function HealthBadge({
  health,
  className,
  showNone = true,
}: {
  health: ProjectHealth | null;
  className?: string;
  showNone?: boolean;
}) {
  const t = useT();
  if (!health) {
    return showNone ? (
      <Badge className={className}>
        <span className="sr-only">{t('projects.health.label')}: </span>
        {t('projects.health.none')}
      </Badge>
    ) : null;
  }
  return (
    <Badge tone={HEALTH_META[health].tone} className={className}>
      <HealthIconGlyph health={health} className="h-3 w-3" />
      <span className="sr-only">{t('projects.health.label')}: </span>
      {t(`projects.health.${HEALTH_KEY[health]}`)}
    </Badge>
  );
}

/** Emoji icon, or a folder tinted with the project color. Decorative (the name is next to it). */
export function ProjectIcon({
  icon,
  color,
  className,
  size = 16,
}: {
  icon: string | null;
  color: string | null;
  className?: string;
  size?: number;
}) {
  if (icon) {
    return (
      <span
        aria-hidden="true"
        className={cn('inline-flex shrink-0 items-center justify-center leading-none', className)}
        style={{ fontSize: size, width: size + 4 }}
      >
        {icon}
      </span>
    );
  }
  return (
    <FolderKanban
      aria-hidden="true"
      className={cn('shrink-0', !color && 'text-fg-muted', className)}
      style={{ width: size, height: size, ...(color ? { color } : {}) }}
    />
  );
}

/**
 * Accessible progress bar (role="progressbar" with a text value). The completed share uses the
 * accent color; the bar always sits next to a visible percentage.
 */
export function ProgressBar({
  percent,
  label,
  valueText,
  className,
  color,
}: {
  percent: number;
  label: string;
  valueText: string;
  className?: string;
  color?: string | null;
}) {
  const value = Math.max(0, Math.min(100, Math.round(percent)));
  return (
    <span
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
      aria-valuetext={valueText}
      className={cn('block h-1.5 w-full overflow-hidden rounded-full bg-surface-2', className)}
    >
      <span
        className="block h-full rounded-full bg-accent"
        style={{ width: `${value}%`, ...(color ? ({ background: color } as CSSProperties) : {}) }}
      />
    </span>
  );
}
