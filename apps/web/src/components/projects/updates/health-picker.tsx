'use client';

import { useId, type KeyboardEvent } from 'react';
import { PROJECT_HEALTH } from '@nexus/shared';
import type { ProjectHealth } from '@/lib/api/projects';
import { useT } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils/cn';
import { HEALTH_KEY, HEALTH_META } from '../model/status';
import { HealthIconGlyph } from '../project-badges';

const TONE_CLASS = {
  success: 'aria-checked:border-success aria-checked:bg-success-soft aria-checked:text-success',
  warning: 'aria-checked:border-warning aria-checked:bg-warning-soft aria-checked:text-warning',
  danger: 'aria-checked:border-danger aria-checked:bg-danger-soft aria-checked:text-danger',
  neutral: '',
  accent: '',
} as const;

/** Health choice as a radio group (roving focus, arrow keys), icon + label per option. */
export function HealthPicker({
  value,
  onChange,
  label,
}: {
  value: ProjectHealth;
  onChange: (health: ProjectHealth) => void;
  label?: string;
}) {
  const t = useT();
  const labelId = useId();
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = PROJECT_HEALTH.indexOf(value);
    const step =
      e.key === 'ArrowRight' || e.key === 'ArrowDown'
        ? 1
        : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
          ? -1
          : 0;
    if (!step) return;
    e.preventDefault();
    const group = e.currentTarget;
    const next = PROJECT_HEALTH[(i + step + PROJECT_HEALTH.length) % PROJECT_HEALTH.length]!;
    onChange(next);
    requestAnimationFrame(() =>
      group.querySelector<HTMLElement>(`[data-health="${next}"]`)?.focus(),
    );
  };
  return (
    <div className="flex flex-col gap-1.5">
      <span id={labelId} className="text-sm font-medium">
        {label ?? t('projects.updates.healthLabel')}
      </span>
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        onKeyDown={onKeyDown}
        className="flex flex-wrap gap-1.5"
      >
        {PROJECT_HEALTH.map((h) => (
          <button
            key={h}
            type="button"
            role="radio"
            data-health={h}
            aria-checked={value === h}
            tabIndex={value === h ? 0 : -1}
            onClick={() => onChange(h)}
            className={cn(
              'inline-flex h-8 items-center gap-1.5 rounded-md border border-border px-2.5 text-sm text-fg-muted hover:bg-surface-hover',
              TONE_CLASS[HEALTH_META[h].tone],
            )}
          >
            <HealthIconGlyph health={h} />
            {t(`projects.health.${HEALTH_KEY[h]}`)}
          </button>
        ))}
      </div>
    </div>
  );
}
