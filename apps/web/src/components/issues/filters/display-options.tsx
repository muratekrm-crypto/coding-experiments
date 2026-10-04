'use client';

import { Kanban, List, SlidersHorizontal } from 'lucide-react';
import { Popover as P } from 'radix-ui';
import { useId } from 'react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/misc';
import { Select } from '@/components/ui/select';
import { useT } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils/cn';
import type { GroupBy, ViewColumn } from '../issue-model';
import {
  COLUMNS,
  LIST_GROUPS,
  SORT_FIELDS,
  SWIMLANES,
  type IssueViewState,
  type Layout,
} from '../view-state';

/** Segmented list/board switch (radio semantics). */
export function LayoutToggle({
  value,
  onChange,
}: {
  value: Layout;
  onChange: (layout: Layout) => void;
}) {
  const t = useT();
  const item = (layout: Layout, label: string, Icon: typeof List) => (
    <button
      type="button"
      role="radio"
      aria-checked={value === layout}
      onClick={() => onChange(layout)}
      className={cn(
        'inline-flex h-7 items-center gap-1.5 rounded px-2 text-xs font-medium',
        value === layout ? 'bg-surface text-fg shadow-sm' : 'text-fg-muted hover:text-fg',
      )}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      <span className="hidden sm:inline">{label}</span>
      <span className="sr-only sm:hidden">{label}</span>
    </button>
  );
  return (
    <div
      role="radiogroup"
      aria-label={t('issues.display.layout')}
      className="inline-flex items-center gap-0.5 rounded-md border border-border bg-surface-2 p-0.5"
    >
      {item('list', t('issues.display.list'), List)}
      {item('board', t('issues.display.board'), Kanban)}
    </div>
  );
}

/** Display options popover: grouping, ordering, swimlanes, columns/properties. */
export function DisplayOptions({
  state,
  onChange,
  onReset,
  groupOptions = LIST_GROUPS,
}: {
  state: IssueViewState;
  onChange: (patch: Partial<IssueViewState>) => void;
  onReset?: () => void;
  groupOptions?: readonly GroupBy[];
}) {
  const t = useT();
  const ids = { group: useId(), sort: useId(), order: useId(), lanes: useId(), hide: useId() };
  const board = state.layout === 'board';
  const toggleColumn = (c: ViewColumn) =>
    onChange({
      columns: state.columns.includes(c)
        ? state.columns.filter((x) => x !== c)
        : COLUMNS.filter((x) => x === c || state.columns.includes(x)),
    });
  return (
    <P.Root>
      <P.Trigger asChild>
        <Button
          size="sm"
          variant="outline"
          leftIcon={<SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />}
        >
          {t('issues.display.button')}
        </Button>
      </P.Trigger>
      <P.Portal>
        <P.Content
          align="end"
          sideOffset={4}
          collisionPadding={8}
          aria-label={t('issues.display.title')}
          className="z-50 flex w-[min(20rem,calc(100vw-1rem))] flex-col gap-3 rounded-lg border border-border bg-surface p-3 shadow-card"
        >
          {!board ? (
            <div className="flex items-center justify-between gap-3">
              <label htmlFor={ids.group} className="text-sm text-fg-muted">
                {t('issues.display.grouping')}
              </label>
              <div className="w-40">
                <Select
                  id={ids.group}
                  value={state.group}
                  onValueChange={(group) => onChange({ group })}
                  options={groupOptions.map((g) => ({
                    value: g,
                    label: t(`issues.display.groups.${g}`),
                  }))}
                />
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3">
                <label htmlFor={ids.lanes} className="text-sm text-fg-muted">
                  {t('issues.display.swimlanes')}
                </label>
                <div className="w-40">
                  <Select
                    id={ids.lanes}
                    value={state.swimlane}
                    onValueChange={(swimlane) => onChange({ swimlane })}
                    options={SWIMLANES.map((g) => ({
                      value: g,
                      label: t(`issues.display.groups.${g}`),
                    }))}
                  />
                </div>
              </div>
              <div className="flex items-center justify-between gap-3">
                <label htmlFor={ids.hide} className="text-sm text-fg-muted">
                  {t('issues.display.hideEmpty')}
                </label>
                <Switch
                  id={ids.hide}
                  checked={state.hideEmpty}
                  onCheckedChange={(hideEmpty) => onChange({ hideEmpty })}
                />
              </div>
            </>
          )}
          {!board ? (
            <>
              <div className="flex items-center justify-between gap-3">
                <label htmlFor={ids.sort} className="text-sm text-fg-muted">
                  {t('issues.display.ordering')}
                </label>
                <div className="w-40">
                  <Select
                    id={ids.sort}
                    value={state.sort}
                    onValueChange={(sort) => onChange({ sort })}
                    options={SORT_FIELDS.map((f) => ({ value: f, label: t(`issues.fields.${f}`) }))}
                  />
                </div>
              </div>
              <div className="flex items-center justify-between gap-3">
                <label htmlFor={ids.order} className="text-sm text-fg-muted">
                  {t('issues.display.direction')}
                </label>
                <div className="w-40">
                  <Select
                    id={ids.order}
                    value={state.order}
                    onValueChange={(order) => onChange({ order })}
                    options={[
                      { value: 'asc', label: t('issues.display.asc') },
                      { value: 'desc', label: t('issues.display.desc') },
                    ]}
                  />
                </div>
              </div>
            </>
          ) : null}
          <fieldset className="flex flex-col gap-1.5">
            <legend className="mb-1.5 text-sm text-fg-muted">
              {t('issues.display.properties')}
            </legend>
            <div className="flex flex-wrap gap-1">
              {COLUMNS.filter((c) => c !== 'title').map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={state.columns.includes(c)}
                  onClick={() => toggleColumn(c)}
                  className={cn(
                    'rounded-md border px-1.5 py-0.5 text-xs',
                    state.columns.includes(c)
                      ? 'border-accent bg-accent-soft text-fg'
                      : 'border-border text-fg-muted hover:bg-surface-hover',
                  )}
                >
                  {t(`issues.fields.${c}`)}
                </button>
              ))}
            </div>
          </fieldset>
          {onReset ? (
            <Button size="sm" variant="ghost" className="self-start" onClick={onReset}>
              {t('issues.display.reset')}
            </Button>
          ) : null}
        </P.Content>
      </P.Portal>
    </P.Root>
  );
}
