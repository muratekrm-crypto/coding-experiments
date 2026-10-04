'use client';

import type { WorkflowStateDto } from '@nexus/shared/schemas';
import { cn } from '@/lib/cn';
import { useT, type MessageKey } from '@/lib/i18n';

type StateType = WorkflowStateDto['type'];

/** Workflow state glyph: shape encodes the state type (not color alone, WCAG 1.4.1). */
export function StatusIcon({
  type,
  color,
  className,
}: {
  type: StateType;
  color: string;
  className?: string;
}) {
  const common = cn('h-3.5 w-3.5 shrink-0', className);
  switch (type) {
    case 'BACKLOG':
      return (
        <svg viewBox="0 0 14 14" className={common} aria-hidden="true">
          <circle
            cx="7"
            cy="7"
            r="5.5"
            fill="none"
            stroke={color}
            strokeWidth="1.5"
            strokeDasharray="2.2 1.6"
          />
        </svg>
      );
    case 'UNSTARTED':
      return (
        <svg viewBox="0 0 14 14" className={common} aria-hidden="true">
          <circle cx="7" cy="7" r="5.5" fill="none" stroke={color} strokeWidth="1.5" />
        </svg>
      );
    case 'STARTED':
      return (
        <svg viewBox="0 0 14 14" className={common} aria-hidden="true">
          <circle cx="7" cy="7" r="5.5" fill="none" stroke={color} strokeWidth="1.5" />
          <path d="M7 3.5 A3.5 3.5 0 0 1 7 10.5 Z" fill={color} />
        </svg>
      );
    case 'COMPLETED':
      return (
        <svg viewBox="0 0 14 14" className={common} aria-hidden="true">
          <circle cx="7" cy="7" r="6.25" fill={color} />
          <path
            d="M4.2 7.2 6.1 9 9.8 5.2"
            fill="none"
            stroke="#fff"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'CANCELED':
      return (
        <svg viewBox="0 0 14 14" className={common} aria-hidden="true">
          <circle cx="7" cy="7" r="6.25" fill={color} />
          <path
            d="M4.8 4.8 9.2 9.2M9.2 4.8 4.8 9.2"
            stroke="#fff"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      );
  }
}

export const PRIORITY_KEYS: Record<number, MessageKey> = {
  0: 'priority.none',
  1: 'priority.urgent',
  2: 'priority.high',
  3: 'priority.medium',
  4: 'priority.low',
};

/** Priority glyph: urgent is a filled alert square; others are signal bars. */
export function PriorityIcon({ priority, className }: { priority: number; className?: string }) {
  const common = cn('h-3.5 w-3.5 shrink-0', className);
  if (priority === 1) {
    return (
      <svg viewBox="0 0 14 14" className={cn(common, 'text-danger')} aria-hidden="true">
        <rect x="1" y="1" width="12" height="12" rx="3" fill="currentColor" />
        <path d="M7 3.8v4" stroke="var(--canvas)" strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="7" cy="10.1" r="0.95" fill="var(--canvas)" />
      </svg>
    );
  }
  if (priority === 0) {
    return (
      <svg viewBox="0 0 14 14" className={cn(common, 'text-subtle')} aria-hidden="true">
        <path
          d="M3 7h1.5M6.25 7h1.5M9.5 7H11"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  const filled = priority === 2 ? 3 : priority === 3 ? 2 : 1;
  return (
    <svg viewBox="0 0 14 14" className={cn(common, 'text-muted')} aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <rect
          key={i}
          x={2 + i * 4}
          y={9 - i * 3}
          width="2.5"
          height={3 + i * 3}
          rx="0.8"
          fill="currentColor"
          opacity={i < filled ? 1 : 0.25}
        />
      ))}
    </svg>
  );
}

export function PriorityLabel({ priority }: { priority: number }) {
  const t = useT();
  return (
    <span className="inline-flex items-center gap-1.5">
      <PriorityIcon priority={priority} />
      {t(PRIORITY_KEYS[priority] ?? 'priority.none')}
    </span>
  );
}

/** A label chip: color dot + name. */
export function LabelChip({ name, color }: { name: string; color: string }) {
  return (
    <span className="inline-flex max-w-40 items-center gap-1 rounded-full border border-border px-1.5 py-px text-[11px] text-muted">
      <span
        className="h-2 w-2 shrink-0 rounded-full"
        style={{ backgroundColor: color }}
        aria-hidden="true"
      />
      <span className="truncate">{name}</span>
    </span>
  );
}
