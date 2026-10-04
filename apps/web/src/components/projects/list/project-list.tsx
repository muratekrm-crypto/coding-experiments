'use client';

import { useVirtualizer } from '@tanstack/react-virtual';
import { ChevronDown, ChevronRight, FolderKanban, Plus } from 'lucide-react';
import Link from 'next/link';
import { memo, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { orgRoutes, orgUrl, todayInTimeZone } from '@nexus/shared';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Badge, EmptyState, Skeleton } from '@/components/ui/misc';
import { useTeams } from '@/lib/api/org-data';
import type { Project, ProjectStatus } from '@/lib/api/projects';
import { useI18n } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { cn } from '@/lib/utils/cn';
import { groupByStatus } from '../model/list-state';
import { isOverdue } from '../model/status';
import {
  HealthBadge,
  ProgressBar,
  ProjectIcon,
  ProjectStatusBadge,
  StatusIconGlyph,
} from '../project-badges';

const HEADER_HEIGHT = 36;
const ROW_HEIGHT = 56;

type Row =
  | { type: 'header'; key: string; status: ProjectStatus; count: number; collapsed: boolean }
  | { type: 'project'; key: string; project: Project };

export function flattenProjectGroups(
  projects: readonly Project[],
  collapsed: ReadonlySet<ProjectStatus>,
): Row[] {
  const rows: Row[] = [];
  for (const [status, list] of groupByStatus(projects)) {
    const isCollapsed = collapsed.has(status);
    rows.push({
      type: 'header',
      key: `h:${status}`,
      status,
      count: list.length,
      collapsed: isCollapsed,
    });
    if (!isCollapsed) for (const p of list) rows.push({ type: 'project', key: p.id, project: p });
  }
  return rows;
}

/**
 * Projects grouped by status (planned, in progress, paused, completed, canceled). Virtualized;
 * the list has a single tab stop (↑/↓, Home/End move between projects, Enter opens).
 */
export function ProjectList({
  projects,
  isLoading,
  error,
  onRetry,
  filtered,
  onClearFilters,
  onCreate,
}: {
  projects: readonly Project[];
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
  filtered: boolean;
  onClearFilters: () => void;
  onCreate?: () => void;
}) {
  const { t, timeZone } = useI18n();
  const { org } = useOrg();
  const teams = useTeams();
  const teamNames = useMemo(
    () => new Map((teams.data ?? []).map((x) => [x.id, x.name])),
    [teams.data],
  );
  const [collapsed, setCollapsed] = useState<Set<ProjectStatus>>(new Set());
  const rows = useMemo(() => flattenProjectGroups(projects, collapsed), [projects, collapsed]);
  const projectRows = rows.filter((r) => r.type === 'project');
  const [active, setActive] = useState<string | null>(null);
  const tabKey =
    active && projectRows.some((r) => r.key === active) ? active : (projectRows[0]?.key ?? null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const today = useMemo(() => todayInTimeZone(timeZone), [timeZone]);

  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: (i) => (rows[i]?.type === 'header' ? HEADER_HEIGHT : ROW_HEIGHT),
    overscan: 10,
    getItemKey: (i) => rows[i]?.key ?? i,
  });

  if (isLoading) {
    return (
      <div className="flex flex-col gap-2 p-4 sm:px-6" aria-busy="true">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    );
  }
  if (error) {
    return (
      <div role="alert" className="flex flex-col items-center gap-3 px-6 py-16 text-sm">
        <p className="text-danger">{t('projects.loadError')}</p>
        <Button size="sm" onClick={onRetry}>
          {t('common.retry')}
        </Button>
      </div>
    );
  }
  if (projects.length === 0) {
    return filtered ? (
      <EmptyState
        icon={<FolderKanban className="h-8 w-8" />}
        title={t('projects.emptyFiltered')}
        action={
          <Button size="sm" onClick={onClearFilters}>
            {t('projects.clearFilters')}
          </Button>
        }
      />
    ) : (
      <EmptyState
        icon={<FolderKanban className="h-8 w-8" />}
        title={t('projects.empty')}
        body={t('projects.emptyBody')}
        action={
          onCreate ? (
            <Button
              size="sm"
              variant="primary"
              leftIcon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
              onClick={onCreate}
            >
              {t('projects.newProject')}
            </Button>
          ) : undefined
        }
      />
    );
  }

  const focusRow = (key: string) => {
    setActive(key);
    const index = rows.findIndex((r) => r.key === key);
    if (index >= 0) virtualizer.scrollToIndex(index, { align: 'auto' });
    let tries = 0;
    const attempt = () => {
      const el = scrollRef.current?.querySelector<HTMLElement>(
        `[data-project-row="${CSS.escape(key)}"]`,
      );
      if (el) el.focus();
      else if (tries++ < 6) requestAnimationFrame(attempt);
    };
    requestAnimationFrame(attempt);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    const key = target.getAttribute('data-project-row');
    if (!key) return;
    const keys = projectRows.map((r) => r.key);
    const i = keys.indexOf(key);
    const next =
      e.key === 'ArrowDown'
        ? keys[Math.min(keys.length - 1, i + 1)]
        : e.key === 'ArrowUp'
          ? keys[Math.max(0, i - 1)]
          : e.key === 'Home'
            ? keys[0]
            : e.key === 'End'
              ? keys[keys.length - 1]
              : undefined;
    if (!next) return;
    e.preventDefault();
    focusRow(next);
  };

  let position = 0;
  const positions = new Map<string, number>();
  for (const r of projectRows) positions.set(r.key, ++position);

  return (
    <div ref={scrollRef} className="min-h-0 flex-1 overflow-auto" onKeyDown={onKeyDown}>
      <div
        role="list"
        aria-label={t('projects.list.label')}
        className="relative w-full"
        style={{ height: virtualizer.getTotalSize() }}
      >
        {virtualizer.getVirtualItems().map((item) => {
          const row = rows[item.index]!;
          const style: CSSProperties = {
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: item.size,
            transform: `translateY(${item.start}px)`,
          };
          if (row.type === 'header') {
            return (
              <div
                key={row.key}
                role="listitem"
                style={style}
                className="border-b border-border bg-bg-subtle"
              >
                <h2 className="h-full">
                  <button
                    type="button"
                    aria-expanded={!row.collapsed}
                    onClick={() =>
                      setCollapsed((c) => {
                        const next = new Set(c);
                        if (next.has(row.status)) next.delete(row.status);
                        else next.add(row.status);
                        return next;
                      })
                    }
                    className="flex h-full w-full items-center gap-2 px-4 text-left text-sm font-medium sm:px-6"
                  >
                    {row.collapsed ? (
                      <ChevronRight className="h-3.5 w-3.5 text-fg-muted" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5 text-fg-muted" aria-hidden="true" />
                    )}
                    <StatusIconGlyph status={row.status} className="text-fg-muted" />
                    {t('projects.list.groupLabel', {
                      status: t(`projects.status.${row.status}`),
                      count: row.count,
                    })}
                  </button>
                </h2>
              </div>
            );
          }
          return (
            <ProjectRow
              key={row.key}
              project={row.project}
              style={style}
              href={orgUrl(org.slug, orgRoutes.project(row.project.id))}
              tabbable={tabKey === row.key}
              posInSet={positions.get(row.key) ?? 0}
              setSize={projectRows.length}
              teamNames={
                row.project.teamIds.map((id) => teamNames.get(id)).filter(Boolean) as string[]
              }
              today={today}
              onFocus={() => setActive(row.key)}
            />
          );
        })}
      </div>
    </div>
  );
}

const ProjectRow = memo(function ProjectRow({
  project: p,
  style,
  href,
  tabbable,
  posInSet,
  setSize,
  teamNames,
  today,
  onFocus,
}: {
  project: Project;
  style: CSSProperties;
  href: string;
  tabbable: boolean;
  posInSet: number;
  setSize: number;
  teamNames: string[];
  today: string;
  onFocus: () => void;
}) {
  const { t, formatCalendarDate } = useI18n();
  const overdue = isOverdue(p, today);
  return (
    <div role="listitem" aria-posinset={posInSet} aria-setsize={setSize} style={style}>
      <Link
        href={href}
        data-project-row={p.id}
        tabIndex={tabbable ? 0 : -1}
        onFocus={onFocus}
        className="flex h-full items-center gap-3 border-b border-border px-4 hover:bg-surface-hover focus-visible:-outline-offset-2 sm:px-6"
      >
        <ProjectIcon icon={p.icon} color={p.color} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="flex min-w-0 items-center gap-2">
            <span className="truncate text-sm font-medium">{p.name}</span>
            {p.archivedAt ? <Badge tone="warning">{t('projects.archivedBadge')}</Badge> : null}
          </span>
          <span className="flex min-w-0 items-center gap-2 text-xs text-fg-muted">
            <span className="sr-only">
              <ProjectStatusBadge status={p.status} />
            </span>
            {teamNames.length ? (
              <span className="truncate">
                <span className="sr-only">
                  {t('projects.list.teamsLabel', { teams: teamNames.join(', ') })}
                </span>
                <span aria-hidden="true">
                  {teamNames.slice(0, 2).join(', ')}
                  {teamNames.length > 2
                    ? ` ${t('projects.list.moreTeams', { count: teamNames.length - 2 })}`
                    : ''}
                </span>
              </span>
            ) : null}
          </span>
        </span>
        {p.health ? (
          <span className="hidden shrink-0 sm:inline">
            <HealthBadge health={p.health} />
          </span>
        ) : null}
        {p.lead ? (
          <span className="hidden shrink-0 md:inline-flex" title={p.lead.name}>
            <Avatar name={p.lead.name} src={p.lead.avatarUrl} id={p.lead.id} size={20} decorative />
            <span className="sr-only">{t('projects.list.leadLabel', { name: p.lead.name })}</span>
          </span>
        ) : null}
        <span className="flex w-16 shrink-0 flex-col items-end gap-1 sm:w-28">
          <span className="text-xs tabular-nums text-fg-muted">
            <span className="sm:hidden">
              {t('projects.progressShort', { percent: p.progress.percent })}
            </span>
            <span className="hidden sm:inline">
              {t('projects.progressLabel', { percent: p.progress.percent })}
            </span>
          </span>
          <span className="hidden w-full sm:block">
            <ProgressBar
              percent={p.progress.percent}
              label={t('projects.fields.progress')}
              valueText={t('projects.progressDetail', {
                completed: p.progress.completed,
                total: p.progress.total,
              })}
            />
          </span>
        </span>
        <span
          className={cn(
            'hidden w-28 shrink-0 text-right text-xs sm:inline',
            overdue ? 'font-medium text-danger' : 'text-fg-muted',
          )}
        >
          {p.targetDate ? (
            <>
              {t('projects.targetOn', { date: formatCalendarDate(p.targetDate) })}
              {overdue ? <span className="block">{t('projects.overdue')}</span> : null}
            </>
          ) : null}
        </span>
      </Link>
    </div>
  );
});
