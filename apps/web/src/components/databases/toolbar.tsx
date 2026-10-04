'use client';

import {
  FILTER_OPS_BY_TYPE,
  SORTABLE_TYPES,
  validateFilter,
  type DatabaseFilter,
  type DatabaseSort,
  type DatabaseViewConfig,
} from '@nexus/shared';
import type { DatabaseDto, DatabasePropertyDto } from '@nexus/shared/schemas';
import { ArrowUpDown, Eye, EyeOff, Filter, Plus, Trash2, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useI18n, type MessageKey } from '@/lib/i18n';
import { Button, IconButton } from '../ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover';
import { optionsOf, type MemberLite } from './cells';

const SELECT_CLASS = 'h-8 min-w-0 rounded-md border border-border bg-canvas px-2 text-[13px]';

export function defaultFilter(property: DatabasePropertyDto): DatabaseFilter {
  const op = FILTER_OPS_BY_TYPE[property.type][0] as DatabaseFilter['op'];
  const value: DatabaseFilter['value'] =
    property.type === 'CHECKBOX'
      ? true
      : property.type === 'SELECT' || property.type === 'MULTI_SELECT'
        ? (optionsOf(property)[0]?.id ?? '')
        : property.type === 'NUMBER'
          ? 0
          : '';
  return { propertyId: property.id, op, value };
}

/** Filters that the API accepts (incomplete drafts stay local until finished). */
export function validFilters(
  filters: readonly DatabaseFilter[],
  properties: readonly DatabasePropertyDto[],
): DatabaseFilter[] {
  const byId = new Map(properties.map((p) => [p.id, p]));
  return filters.filter((f) => validateFilter(f, byId.get(f.propertyId)).ok);
}

function FilterValueInput({
  filter,
  property,
  members,
  onChange,
}: {
  filter: DatabaseFilter;
  property: DatabasePropertyDto;
  members: MemberLite[];
  onChange: (value: DatabaseFilter['value']) => void;
}) {
  const { t } = useI18n();
  if (filter.op === 'is_empty' || filter.op === 'is_not_empty') return null;
  const label = t('db.filterValue', { property: property.name });
  switch (property.type) {
    case 'NUMBER':
      return (
        <input
          type="number"
          aria-label={label}
          value={typeof filter.value === 'number' ? filter.value : ''}
          onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))}
          className={cn(SELECT_CLASS, 'w-28')}
        />
      );
    case 'CHECKBOX':
      return (
        <select
          aria-label={label}
          value={filter.value === true ? 'true' : 'false'}
          onChange={(e) => onChange(e.target.value === 'true')}
          className={SELECT_CLASS}
        >
          <option value="true">{t('db.checked')}</option>
          <option value="false">{t('db.unchecked')}</option>
        </select>
      );
    case 'DATE':
      return (
        <input
          type="date"
          aria-label={label}
          value={typeof filter.value === 'string' ? filter.value.slice(0, 10) : ''}
          onChange={(e) => onChange(e.target.value)}
          className={SELECT_CLASS}
        />
      );
    case 'SELECT':
    case 'MULTI_SELECT': {
      const options = optionsOf(property);
      if (filter.op === 'in') {
        const chosen = new Set(Array.isArray(filter.value) ? filter.value : []);
        return (
          <fieldset className="flex max-w-56 flex-wrap gap-x-3 gap-y-1">
            <legend className="sr-only">{label}</legend>
            {options.map((o) => (
              <label key={o.id} className="flex items-center gap-1 text-[13px]">
                <input
                  type="checkbox"
                  checked={chosen.has(o.id)}
                  onChange={(e) => {
                    const next = new Set(chosen);
                    if (e.target.checked) next.add(o.id);
                    else next.delete(o.id);
                    onChange([...next]);
                  }}
                  className="accent-accent"
                />
                {o.name}
              </label>
            ))}
          </fieldset>
        );
      }
      return (
        <select
          aria-label={label}
          value={typeof filter.value === 'string' ? filter.value : ''}
          onChange={(e) => onChange(e.target.value)}
          className={SELECT_CLASS}
        >
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
      );
    }
    case 'PERSON':
      return (
        <select
          aria-label={label}
          value={typeof filter.value === 'string' ? filter.value : ''}
          onChange={(e) => onChange(e.target.value)}
          className={SELECT_CLASS}
        >
          <option value="" disabled>
            {t('common.none')}
          </option>
          {members.map((m) => (
            <option key={m.userId} value={m.userId}>
              {m.name}
            </option>
          ))}
        </select>
      );
    default:
      return (
        <input
          type="text"
          aria-label={label}
          value={typeof filter.value === 'string' ? filter.value : ''}
          onChange={(e) => onChange(e.target.value)}
          className={cn(SELECT_CLASS, 'w-36')}
        />
      );
  }
}

export function FilterPopover({
  config,
  properties,
  members,
  onChange,
}: {
  config: DatabaseViewConfig;
  properties: DatabasePropertyDto[];
  members: MemberLite[];
  onChange: (patch: Partial<DatabaseViewConfig>) => void;
}) {
  const { t } = useI18n();
  const byId = new Map(properties.map((p) => [p.id, p]));
  const filters = config.filters.filter((f) => byId.has(f.propertyId));
  const setFilter = (i: number, next: DatabaseFilter) =>
    onChange({ filters: filters.map((f, j) => (j === i ? next : f)) });
  const active = validFilters(filters, properties).length;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button size="sm" variant={active ? 'secondary' : 'ghost'}>
          <Filter className="h-3.5 w-3.5" aria-hidden="true" />
          {t('common.filter')}
          {active ? (
            <span className="rounded-full bg-accent px-1.5 text-[11px] text-accent-fg">
              {active}
            </span>
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[min(560px,calc(100vw-2rem))] p-3">
        {filters.length === 0 ? (
          <p className="mb-2 text-[13px] text-subtle">{t('db.noFilters')}</p>
        ) : (
          <ul className="mb-2 flex flex-col gap-2">
            {filters.map((f, i) => {
              const property = byId.get(f.propertyId) as DatabasePropertyDto;
              return (
                <li key={i} className="flex flex-wrap items-center gap-2">
                  {i === 0 ? (
                    <span className="w-14 text-[13px] text-subtle">{t('db.where')}</span>
                  ) : i === 1 ? (
                    <select
                      aria-label={t('db.conjunction')}
                      value={config.conjunction}
                      onChange={(e) => onChange({ conjunction: e.target.value as 'and' | 'or' })}
                      className={cn(SELECT_CLASS, 'w-14')}
                    >
                      <option value="and">{t('db.and')}</option>
                      <option value="or">{t('db.or')}</option>
                    </select>
                  ) : (
                    <span className="w-14 text-[13px] text-subtle">
                      {config.conjunction === 'and' ? t('db.and') : t('db.or')}
                    </span>
                  )}
                  <select
                    aria-label={t('db.filterProperty')}
                    value={f.propertyId}
                    onChange={(e) => {
                      const p = byId.get(e.target.value);
                      if (p) setFilter(i, defaultFilter(p));
                    }}
                    className={SELECT_CLASS}
                  >
                    {properties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label={t('db.filterOperator')}
                    value={f.op}
                    onChange={(e) => {
                      const op = e.target.value as DatabaseFilter['op'];
                      const value =
                        op === 'in' ? [] : f.op === 'in' ? defaultFilter(property).value : f.value;
                      setFilter(i, { ...f, op, value });
                    }}
                    className={SELECT_CLASS}
                  >
                    {FILTER_OPS_BY_TYPE[property.type].map((op) => (
                      <option key={op} value={op}>
                        {t(`db.ops.${op}` as MessageKey)}
                      </option>
                    ))}
                  </select>
                  <FilterValueInput
                    filter={f}
                    property={property}
                    members={members}
                    onChange={(value) => setFilter(i, { ...f, value })}
                  />
                  <IconButton
                    label={t('db.removeFilter')}
                    size="icon-sm"
                    variant="ghost"
                    className="ml-auto"
                    onClick={() => onChange({ filters: filters.filter((_, j) => j !== i) })}
                  >
                    <X className="h-3.5 w-3.5" />
                  </IconButton>
                </li>
              );
            })}
          </ul>
        )}
        <Button
          size="sm"
          variant="ghost"
          disabled={filters.length >= 20 || properties.length === 0}
          onClick={() => {
            const first = properties[0];
            if (first) onChange({ filters: [...filters, defaultFilter(first)] });
          }}
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          {t('db.addFilter')}
        </Button>
      </PopoverContent>
    </Popover>
  );
}

export function SortPopover({
  config,
  properties,
  onChange,
}: {
  config: DatabaseViewConfig;
  properties: DatabasePropertyDto[];
  onChange: (patch: Partial<DatabaseViewConfig>) => void;
}) {
  const { t } = useI18n();
  const sortable = properties.filter((p) => SORTABLE_TYPES.has(p.type));
  const sorts = config.sorts.filter((s) => sortable.some((p) => p.id === s.propertyId));
  const setSort = (i: number, next: DatabaseSort) =>
    onChange({ sorts: sorts.map((s, j) => (j === i ? next : s)) });
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button size="sm" variant={sorts.length ? 'secondary' : 'ghost'}>
          <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
          {t('common.sort')}
          {sorts.length ? (
            <span className="rounded-full bg-accent px-1.5 text-[11px] text-accent-fg">
              {sorts.length}
            </span>
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[min(420px,calc(100vw-2rem))] p-3">
        {sorts.length === 0 ? (
          <p className="mb-2 text-[13px] text-subtle">{t('db.noSorts')}</p>
        ) : (
          <ol className="mb-2 flex flex-col gap-2">
            {sorts.map((s, i) => (
              <li key={i} className="flex items-center gap-2">
                <select
                  aria-label={t('db.sortProperty')}
                  value={s.propertyId}
                  onChange={(e) => setSort(i, { ...s, propertyId: e.target.value })}
                  className={cn(SELECT_CLASS, 'flex-1')}
                >
                  {sortable.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label={t('db.sortDirection')}
                  value={s.direction}
                  onChange={(e) =>
                    setSort(i, { ...s, direction: e.target.value as 'asc' | 'desc' })
                  }
                  className={SELECT_CLASS}
                >
                  <option value="asc">{t('db.ascending')}</option>
                  <option value="desc">{t('db.descending')}</option>
                </select>
                <IconButton
                  label={t('db.removeSort')}
                  size="icon-sm"
                  variant="ghost"
                  onClick={() => onChange({ sorts: sorts.filter((_, j) => j !== i) })}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </IconButton>
              </li>
            ))}
          </ol>
        )}
        <Button
          size="sm"
          variant="ghost"
          disabled={sorts.length >= 5 || sortable.length === 0}
          onClick={() => {
            const unused = sortable.find((p) => !sorts.some((s) => s.propertyId === p.id));
            if (unused)
              onChange({ sorts: [...sorts, { propertyId: unused.id, direction: 'asc' }] });
          }}
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          {t('db.addSort')}
        </Button>
      </PopoverContent>
    </Popover>
  );
}

/** Ordered property list for a view: saved order first, then the rest by position. */
export function orderedProperties(
  database: DatabaseDto,
  config: DatabaseViewConfig,
): DatabasePropertyDto[] {
  const byId = new Map(database.properties.map((p) => [p.id, p]));
  const ordered: DatabasePropertyDto[] = [];
  for (const id of config.propertyOrder) {
    const p = byId.get(id);
    if (p) {
      ordered.push(p);
      byId.delete(id);
    }
  }
  const rest = [...byId.values()].sort((a, b) =>
    a.position < b.position ? -1 : a.position > b.position ? 1 : 0,
  );
  const all = [...ordered, ...rest];
  // The primary (title) property always leads.
  const primary = all.find((p) => p.isPrimary);
  return primary ? [primary, ...all.filter((p) => p !== primary)] : all;
}

export function PropertiesPopover({
  properties,
  config,
  onChange,
}: {
  properties: DatabasePropertyDto[];
  config: DatabaseViewConfig;
  onChange: (patch: Partial<DatabaseViewConfig>) => void;
}) {
  const { t } = useI18n();
  const hidden = new Set(config.hiddenPropertyIds);
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button size="sm" variant="ghost">
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          {t('db.properties')}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-1.5">
        <ul className="flex flex-col">
          {properties.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                disabled={p.isPrimary}
                aria-pressed={!hidden.has(p.id)}
                onClick={() => {
                  const next = new Set(hidden);
                  if (next.has(p.id)) next.delete(p.id);
                  else next.add(p.id);
                  onChange({ hiddenPropertyIds: [...next] });
                }}
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] hover:bg-surface-2 disabled:opacity-60"
              >
                {hidden.has(p.id) ? (
                  <EyeOff className="h-3.5 w-3.5 text-subtle" aria-hidden="true" />
                ) : (
                  <Eye className="h-3.5 w-3.5 text-subtle" aria-hidden="true" />
                )}
                <span className="min-w-0 flex-1 truncate">{p.name}</span>
                <span className="text-xs text-subtle">{t(`db.types.${p.type}`)}</span>
              </button>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
