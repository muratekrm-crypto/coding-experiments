import { AUTOMATION_TRIGGERS } from '@nexus/shared/automation';
import { automationsContract } from '@nexus/shared/contracts';
import { isUuid } from '@nexus/shared';
import type { AutomationTrigger } from './rule-model';

/**
 * Automation list filters ↔ URL search params (shareable) ↔ API query. Unknown or malformed
 * values in the URL are ignored rather than sent to the API.
 *
 *   ?team=<teamId>|none   scope (`none` = org-wide rules only)
 *   ?enabled=true|false
 *   ?trigger=issue.updated
 */
export interface ListFilters {
  team: string;
  enabled: '' | 'true' | 'false';
  trigger: '' | AutomationTrigger;
}

export const EMPTY_FILTERS: ListFilters = { team: '', enabled: '', trigger: '' };

export function filtersFromSearchParams(params: {
  get: (name: string) => string | null;
}): ListFilters {
  const team = params.get('team') ?? '';
  const enabled = params.get('enabled') ?? '';
  const trigger = params.get('trigger') ?? '';
  return {
    team: team === 'none' || isUuid(team) ? team : '',
    enabled: enabled === 'true' || enabled === 'false' ? enabled : '',
    trigger: (AUTOMATION_TRIGGERS as readonly string[]).includes(trigger)
      ? (trigger as AutomationTrigger)
      : '',
  };
}

export function filtersToSearchParams(filters: ListFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.team) params.set('team', filters.team);
  if (filters.enabled) params.set('enabled', filters.enabled);
  if (filters.trigger) params.set('trigger', filters.trigger);
  return params;
}

export type ListQuery = Pick<
  automationsContract.ListAutomationsQuery,
  'teamId' | 'enabled' | 'trigger'
>;

/** API query (`GET /automations`) for the filters. */
export function filtersToQuery(filters: ListFilters): ListQuery {
  return {
    ...(filters.team ? { teamId: filters.team } : {}),
    ...(filters.enabled ? { enabled: filters.enabled === 'true' } : {}),
    ...(filters.trigger ? { trigger: filters.trigger } : {}),
  };
}

export function hasActiveFilters(filters: ListFilters): boolean {
  return Boolean(filters.team || filters.enabled || filters.trigger);
}

/** Run history status filter (`?status=failed`). */
export const RUN_STATUSES = automationsContract.AUTOMATION_RUN_STATUSES;
export type RunStatus = (typeof RUN_STATUSES)[number];

export function runStatusFromParam(value: string | null): RunStatus | '' {
  return value && (RUN_STATUSES as readonly string[]).includes(value) ? (value as RunStatus) : '';
}

export const DETAIL_TABS = ['rule', 'test', 'history'] as const;
export type DetailTab = (typeof DETAIL_TABS)[number];

export function detailTabFromParam(value: string | null): DetailTab {
  return value && (DETAIL_TABS as readonly string[]).includes(value)
    ? (value as DetailTab)
    : 'rule';
}
