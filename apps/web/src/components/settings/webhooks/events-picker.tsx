'use client';

import { useId } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/misc';
import { useT } from '@/lib/i18n/provider';
import {
  groupEventTypes,
  groupState,
  isWildcard,
  selectAllExplicit,
  toggleEvent,
  toggleGroup,
  WILDCARD,
} from '../lib/webhook-events';

/**
 * Event-type selection grouped by resource, with per-group and global select-all. With
 * `allowWildcard` the user can subscribe to every event (including future ones) via `['*']`.
 */
export function EventsPicker({
  value,
  onChange,
  allowWildcard,
  error,
  legend,
}: {
  value: string[];
  onChange: (events: string[]) => void;
  allowWildcard: boolean;
  error?: string | null;
  legend: string;
}) {
  const t = useT();
  const id = useId();
  const groups = groupEventTypes();
  const wildcard = isWildcard(value);
  const explicitCount = wildcard ? 0 : value.length;
  return (
    <fieldset
      className="flex flex-col gap-3"
      aria-describedby={error ? `${id}-err` : `${id}-count`}
    >
      <legend className="mb-1 text-sm font-medium">
        {legend}
        <span className="text-danger" aria-hidden="true">
          {' '}
          *
        </span>
      </legend>
      {allowWildcard ? (
        <div className="flex flex-col gap-1.5 text-sm" role="radiogroup" aria-label={legend}>
          <label className="flex items-center gap-2">
            <input
              type="radio"
              name={`${id}-mode`}
              checked={wildcard}
              onChange={() => onChange([WILDCARD])}
              className="accent-[var(--accent)]"
            />
            {t('admin.events.allEvents')}
          </label>
          <label className="flex items-center gap-2">
            <input
              type="radio"
              name={`${id}-mode`}
              checked={!wildcard}
              onChange={() => onChange([])}
              className="accent-[var(--accent)]"
            />
            {t('admin.events.selectedEvents')}
          </label>
        </div>
      ) : null}
      {!wildcard ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="secondary" onClick={() => onChange(selectAllExplicit())}>
              {t('admin.events.selectAll')}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => onChange([])}
              disabled={explicitCount === 0}
            >
              {t('admin.events.clear')}
            </Button>
            <span id={`${id}-count`} className="text-xs text-fg-muted" aria-live="polite">
              {t('admin.events.selectedCount', { count: explicitCount })}
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {groups.map((g) => {
              const state = groupState(value, g.events);
              return (
                <fieldset key={g.group} className="rounded-md border border-border p-2.5">
                  <legend className="sr-only">
                    {t(`admin.events.groups.${groupKey(g.group)}`)}
                  </legend>
                  <label className="flex min-h-7 items-center gap-2 text-sm font-medium">
                    <Checkbox
                      checked={state}
                      onCheckedChange={(on) => onChange(toggleGroup(value, g.events, on))}
                      label={t('admin.events.allInGroup', {
                        group: t(`admin.events.groups.${groupKey(g.group)}`),
                      })}
                    />
                    {t(`admin.events.groups.${groupKey(g.group)}`)}
                  </label>
                  <ul className="mt-1.5 flex flex-col gap-1 pl-6">
                    {g.events.map((ev) => (
                      <li key={ev}>
                        <label className="flex min-h-7 items-center gap-2 text-sm">
                          <Checkbox
                            checked={value.includes(ev)}
                            onCheckedChange={(on) => onChange(toggleEvent(value, ev, on))}
                            label={ev}
                          />
                          <code className="text-xs">{ev}</code>
                        </label>
                      </li>
                    ))}
                  </ul>
                </fieldset>
              );
            })}
          </div>
        </>
      ) : (
        <p id={`${id}-count`} className="text-xs text-fg-muted">
          {t('admin.events.wildcardHint')}
        </p>
      )}
      {error ? (
        <p id={`${id}-err`} role="alert" className="text-xs font-medium text-danger">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

/** Message keys for event groups ("project" → "project"; snake segments camel-cased). */
export function groupKey(group: string) {
  return group as
    'issue' | 'comment' | 'project' | 'document' | 'message' | 'member' | 'invitation' | 'team';
}
