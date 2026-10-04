'use client';

import Link from 'next/link';
import { memo } from 'react';
import { orgRoutes, orgUrl, type WorkflowStateType } from '@nexus/shared';
import { Avatar } from '@/components/ui/avatar';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { cn } from '@/lib/utils/cn';
import { priorityKey } from './issue-model';

/**
 * Small, reusable issue display primitives. Icons carry an accessible name (role="img") unless
 * `decorative` — use decorative when the same information is rendered as text next to it.
 * Shape (not only color) distinguishes every status type and priority.
 */

export interface StatusIconProps {
  type: WorkflowStateType;
  color?: string | null;
  /** Accessible name (usually the state name). Omit together with `decorative`. */
  label?: string;
  decorative?: boolean;
  size?: number;
  className?: string;
}

export const StatusIcon = memo(function StatusIcon({
  type,
  color,
  label,
  decorative = false,
  size = 14,
  className,
}: StatusIconProps) {
  const c = color ?? 'currentColor';
  const a11y =
    decorative || !label ? { 'aria-hidden': true } : { role: 'img', 'aria-label': label };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 14 14"
      fill="none"
      className={cn('shrink-0', className)}
      {...a11y}
    >
      {type === 'backlog' ? (
        <circle cx="7" cy="7" r="5.5" stroke={c} strokeWidth="1.5" strokeDasharray="2 2" />
      ) : type === 'unstarted' ? (
        <circle cx="7" cy="7" r="5.5" stroke={c} strokeWidth="1.5" />
      ) : type === 'started' ? (
        <>
          <circle cx="7" cy="7" r="5.5" stroke={c} strokeWidth="1.5" />
          <path d="M7 3.5 A3.5 3.5 0 0 1 7 10.5 Z" fill={c} />
        </>
      ) : type === 'completed' ? (
        <>
          <circle cx="7" cy="7" r="6.25" fill={c} />
          <path
            d="M4.3 7.2 6.2 9 9.8 5.2"
            stroke="white"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      ) : (
        <>
          <circle cx="7" cy="7" r="6.25" fill={c} />
          <path
            d="M4.9 4.9 9.1 9.1M9.1 4.9 4.9 9.1"
            stroke="white"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  );
});

export interface PriorityIconProps {
  priority: number;
  /** Adds an accessible name ("High"); otherwise the icon is decorative. */
  labelled?: boolean;
  size?: number;
  className?: string;
}

export const PriorityIcon = memo(function PriorityIcon({
  priority,
  labelled = false,
  size = 14,
  className,
}: PriorityIconProps) {
  const t = useT();
  const key = priorityKey(priority);
  const a11y = labelled
    ? { role: 'img', 'aria-label': t(`issues.priorities.${key}`) }
    : { 'aria-hidden': true };
  if (key === 'urgent') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 14 14"
        className={cn('shrink-0 text-danger', className)}
        {...a11y}
      >
        <rect x="1" y="1" width="12" height="12" rx="3" fill="currentColor" />
        <path d="M7 3.5v4.2" stroke="white" strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="7" cy="10.2" r="0.95" fill="white" />
      </svg>
    );
  }
  if (key === 'none') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 14 14"
        className={cn('shrink-0 text-fg-subtle', className)}
        {...a11y}
      >
        <path
          d="M2.5 7h1.5M6.25 7h1.5M10 7h1.5"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  const bars = key === 'high' ? 3 : key === 'medium' ? 2 : 1;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 14 14"
      className={cn('shrink-0 text-fg-muted', className)}
      {...a11y}
    >
      {[0, 1, 2].map((i) => (
        <rect
          key={i}
          x={1.5 + i * 4}
          y={9 - i * 3}
          width="3"
          height={3 + i * 3}
          rx="1"
          fill="currentColor"
          opacity={i < bars ? 1 : 0.25}
        />
      ))}
    </svg>
  );
});

/** Issue identifier (ENG-42); a link to the issue page when `link` is set. */
export function IssueIdentifier({
  identifier,
  link = false,
  className,
}: {
  identifier: string;
  link?: boolean;
  className?: string;
}) {
  const { org } = useOrg();
  const cls = cn('shrink-0 font-mono text-xs tabular-nums text-fg-muted', className);
  if (!link) return <span className={cls}>{identifier}</span>;
  return (
    <Link href={orgUrl(org.slug, orgRoutes.issue(identifier))} className={cn(cls, 'hover:text-fg')}>
      {identifier}
    </Link>
  );
}

export interface LabelChip {
  id: string;
  name: string;
  color: string;
}

/** Colored label chips; beyond `max`, a "+N" chip lists the rest in its title. */
export const LabelChips = memo(function LabelChips({
  labels,
  max = 3,
  className,
}: {
  labels: readonly LabelChip[];
  max?: number;
  className?: string;
}) {
  if (labels.length === 0) return null;
  const shown = labels.slice(0, max);
  const rest = labels.slice(max);
  return (
    <span className={cn('inline-flex min-w-0 items-center gap-1', className)}>
      {shown.map((l) => (
        <span
          key={l.id}
          className="inline-flex max-w-[10rem] items-center gap-1 rounded-full border border-border px-1.5 py-px text-xs text-fg-muted"
        >
          <span
            aria-hidden="true"
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ background: l.color }}
          />
          <span className="truncate">{l.name}</span>
        </span>
      ))}
      {rest.length ? (
        <span
          className="rounded-full border border-border px-1.5 py-px text-xs text-fg-muted"
          title={rest.map((l) => l.name).join(', ')}
        >
          <span aria-hidden="true">+{rest.length}</span>
          <span className="sr-only">{rest.map((l) => l.name).join(', ')}</span>
        </span>
      ) : null}
    </span>
  );
});

/** Assignee avatar; a dashed placeholder (labelled "Unassigned") when there is none. */
export const AssigneeAvatar = memo(function AssigneeAvatar({
  user,
  size = 20,
  decorative = false,
  className,
}: {
  user: { id: string; name: string; avatarUrl: string | null } | null;
  size?: number;
  decorative?: boolean;
  className?: string;
}) {
  const t = useT();
  if (!user) {
    return (
      <span
        {...(decorative
          ? { 'aria-hidden': true }
          : { role: 'img', 'aria-label': t('issues.none.assignee') })}
        style={{ width: size, height: size }}
        className={cn(
          'inline-block shrink-0 rounded-full border border-dashed border-border-strong',
          className,
        )}
      />
    );
  }
  return (
    <Avatar
      name={user.name}
      src={user.avatarUrl}
      id={user.id}
      size={size}
      decorative={decorative}
      className={className}
    />
  );
});
