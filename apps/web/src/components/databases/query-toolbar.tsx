'use client';

import { ArrowUpDown, Eye, Filter, Plus, X } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { Button, IconButton } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@/components/ui/menu';
import { Popover, PopoverContent, PopoverTrigger, Switch } from '@/components/ui/misc';
import { Select } from '@/components/ui/select';
import { useMembers } from '@/lib/api/org-data';
import { useT } from '@/lib/i18n/provider';
import {
  filterTypeOf,
  isListOp,
  isValueless,
  newFilter,
  opsFor,
  withOp,
  type DatabaseProperty,
  type FilterOp,
  type QueryState,
  type ViewFilter,
} from './model';
import { PropertyTypeIcon } from './property-type-icon';

export function QueryToolbar({
  properties,
  state,
  onChange,
  hiddenIds,
  onToggleHidden,
  canEdit,
  children,
}: {
  properties: DatabaseProperty[];
  state: QueryState;
  onChange: (state: QueryState) => void;
  hiddenIds: string[];
  onToggleHidden: (propertyId: string, hidden: boolean) => void;
  canEdit: boolean;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1">
      <FilterPopover properties={properties} state={state} onChange={onChange} />
      <SortPopover properties={properties} state={state} onChange={onChange} />
      <PropertiesPopover
        properties={properties}
        hiddenIds={hiddenIds}
        onToggle={onToggleHidden}
        canEdit={canEdit}
      />
      {children}
    </div>
  );
}

function FilterPopover({
  properties,
  state,
  onChange,
}: {
  properties: DatabaseProperty[];
  state: QueryState;
  onChange: (state: QueryState) => void;
}) {
  const t = useT();
  const byId = new Map(properties.map((p) => [p.id, p]));
  const setFilters = (filters: ViewFilter[]) => onChange({ ...state, filters });
  const count = state.filters.length;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          size="sm"
          variant={count ? 'secondary' : 'ghost'}
          leftIcon={<Filter aria-hidden="true" className="h-4 w-4" />}
        >
          {count ? t('docs.db.filtersCount', { count }) : t('docs.db.filter')}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[min(40rem,calc(100vw-1.5rem))]">
        <div role="group" aria-label={t('docs.db.filters')} className="flex flex-col gap-2">
          {count === 0 ? (
            <p className="px-1 text-sm text-fg-muted">{t('docs.db.noFilters')}</p>
          ) : null}
          {count > 1 ? (
            <div className="flex items-center gap-2 text-sm">
              <span aria-hidden="true">{t('docs.db.matchLabel')}</span>
              <div className="w-40">
                <Select
                  aria-label={t('docs.db.matchLabel')}
                  value={state.filterMatch}
                  onValueChange={(filterMatch) => onChange({ ...state, filterMatch })}
                  options={[
                    { value: 'all', label: t('docs.db.matchAll') },
                    { value: 'any', label: t('docs.db.matchAny') },
                  ]}
                />
              </div>
            </div>
          ) : null}
          <ul className="flex flex-col gap-2">
            {state.filters.map((f, i) => {
              const prop = byId.get(f.propertyId);
              if (!prop) return null;
              return (
                <FilterRow
                  key={i}
                  index={i}
                  filter={f}
                  prop={prop}
                  properties={properties}
                  onChange={(next) => setFilters(state.filters.map((x, j) => (j === i ? next : x)))}
                  onRemove={() => setFilters(state.filters.filter((_, j) => j !== i))}
                />
              );
            })}
          </ul>
          <Menu modal={false}>
            <MenuTrigger asChild>
              <Button
                size="sm"
                variant="ghost"
                className="self-start"
                leftIcon={<Plus aria-hidden="true" className="h-4 w-4" />}
              >
                {t('docs.db.addFilter')}
              </Button>
            </MenuTrigger>
            <MenuContent>
              {properties.map((p) => (
                <MenuItem
                  key={p.id}
                  icon={<PropertyTypeIcon prop={p} />}
                  onSelect={() => setFilters([...state.filters, newFilter(p)])}
                >
                  {p.name}
                </MenuItem>
              ))}
            </MenuContent>
          </Menu>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function FilterRow({
  index,
  filter,
  prop,
  properties,
  onChange,
  onRemove,
}: {
  index: number;
  filter: ViewFilter;
  prop: DatabaseProperty;
  properties: DatabaseProperty[];
  onChange: (f: ViewFilter) => void;
  onRemove: () => void;
}) {
  const t = useT();
  const n = index + 1;
  return (
    <li className="flex flex-wrap items-center gap-2 rounded-md border border-border p-2 sm:flex-nowrap">
      <div className="w-full sm:w-36">
        <Select
          aria-label={t('docs.db.filterProperty', { n })}
          value={prop.id}
          onValueChange={(id) => {
            const p = properties.find((x) => x.id === id);
            if (p) onChange(newFilter(p));
          }}
          options={properties.map((p) => ({ value: p.id, label: p.name }))}
        />
      </div>
      <div className="w-full sm:w-40">
        <Select
          aria-label={t('docs.db.filterOperator', { n })}
          value={filter.op}
          onValueChange={(op: FilterOp) => onChange(withOp(filter, prop, op))}
          options={opsFor(prop).map((op) => ({ value: op, label: t(`docs.db.ops.${op}`) }))}
        />
      </div>
      <div className="min-w-0 flex-1">
        {isValueless(filter.op) ? null : (
          <FilterValue filter={filter} prop={prop} n={n} onChange={onChange} />
        )}
      </div>
      <IconButton
        label={t('docs.db.removeFilter', { n })}
        icon={<X className="h-4 w-4" />}
        size="icon-sm"
        onClick={onRemove}
      />
    </li>
  );
}

function FilterValue({
  filter,
  prop,
  n,
  onChange,
}: {
  filter: ViewFilter;
  prop: DatabaseProperty;
  n: number;
  onChange: (f: ViewFilter) => void;
}) {
  const t = useT();
  const members = useMembers();
  const groupId = useId();
  const label = t('docs.db.filterValue', { n });
  const type = filterTypeOf(prop);
  const set = (value: ViewFilter['value']) => onChange({ ...filter, value });
  switch (type) {
    case 'text':
    case 'url':
      return (
        <Input
          aria-label={label}
          value={typeof filter.value === 'string' ? filter.value : ''}
          onChange={(e) => set(e.target.value)}
          className="h-9"
        />
      );
    case 'number':
      return (
        <Input
          aria-label={label}
          type="number"
          inputMode="decimal"
          value={typeof filter.value === 'number' ? String(filter.value) : ''}
          onChange={(e) => set(e.target.value === '' ? null : Number(e.target.value))}
          className="h-9"
        />
      );
    case 'date':
      return (
        <Input
          aria-label={label}
          type="date"
          value={typeof filter.value === 'string' ? filter.value : ''}
          onChange={(e) => set(e.target.value || null)}
          className="h-9"
        />
      );
    case 'checkbox':
      return (
        <Select
          aria-label={label}
          value={filter.value === false ? 'false' : 'true'}
          onValueChange={(v) => set(v === 'true')}
          options={[
            { value: 'true', label: t('docs.db.checked') },
            { value: 'false', label: t('docs.db.unchecked') },
          ]}
        />
      );
    default: {
      const choices =
        type === 'person'
          ? (members.data ?? []).map((m) => ({ value: m.userId, label: m.name }))
          : (prop.config.options ?? []).map((o) => ({ value: o.id, label: o.name }));
      if (isListOp(filter.op)) {
        const selected = new Set(Array.isArray(filter.value) ? filter.value : []);
        return (
          <fieldset className="max-h-36 overflow-y-auto rounded-md border border-border p-1">
            <legend className="sr-only">{label}</legend>
            {choices.map((ch) => (
              <label
                key={ch.value}
                className="flex items-center gap-2 rounded px-1.5 py-1 text-sm hover:bg-surface-hover"
              >
                <input
                  type="checkbox"
                  name={groupId}
                  checked={selected.has(ch.value)}
                  onChange={(e) => {
                    const next = new Set(selected);
                    if (e.target.checked) next.add(ch.value);
                    else next.delete(ch.value);
                    set([...next]);
                  }}
                />
                {ch.label}
              </label>
            ))}
          </fieldset>
        );
      }
      return (
        <Select
          aria-label={label}
          value={typeof filter.value === 'string' && filter.value ? filter.value : undefined}
          placeholder={t('docs.db.chooseValue')}
          onValueChange={(v) => set(v)}
          options={choices}
        />
      );
    }
  }
}

function SortPopover({
  properties,
  state,
  onChange,
}: {
  properties: DatabaseProperty[];
  state: QueryState;
  onChange: (state: QueryState) => void;
}) {
  const t = useT();
  const used = new Set(state.sorts.map((s) => s.propertyId));
  const count = state.sorts.length;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          size="sm"
          variant={count ? 'secondary' : 'ghost'}
          leftIcon={<ArrowUpDown aria-hidden="true" className="h-4 w-4" />}
        >
          {count ? t('docs.db.sortsCount', { count }) : t('docs.db.sort')}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[min(28rem,calc(100vw-1.5rem))]">
        <div role="group" aria-label={t('docs.db.sorts')} className="flex flex-col gap-2">
          {count === 0 ? (
            <p className="px-1 text-sm text-fg-muted">{t('docs.db.noSorts')}</p>
          ) : null}
          <ul className="flex flex-col gap-2">
            {state.sorts.map((s, i) => (
              <li key={s.propertyId} className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <Select
                    aria-label={t('docs.db.sortProperty', { n: i + 1 })}
                    value={s.propertyId}
                    onValueChange={(propertyId) =>
                      onChange({
                        ...state,
                        sorts: state.sorts.map((x, j) => (j === i ? { ...x, propertyId } : x)),
                      })
                    }
                    options={properties
                      .filter((p) => p.id === s.propertyId || !used.has(p.id))
                      .map((p) => ({ value: p.id, label: p.name }))}
                  />
                </div>
                <div className="w-36">
                  <Select
                    aria-label={t('docs.db.sortDirection', { n: i + 1 })}
                    value={s.direction}
                    onValueChange={(direction) =>
                      onChange({
                        ...state,
                        sorts: state.sorts.map((x, j) => (j === i ? { ...x, direction } : x)),
                      })
                    }
                    options={[
                      { value: 'asc', label: t('docs.db.ascending') },
                      { value: 'desc', label: t('docs.db.descending') },
                    ]}
                  />
                </div>
                <IconButton
                  label={t('docs.db.removeSort', { n: i + 1 })}
                  icon={<X className="h-4 w-4" />}
                  size="icon-sm"
                  onClick={() =>
                    onChange({ ...state, sorts: state.sorts.filter((_, j) => j !== i) })
                  }
                />
              </li>
            ))}
          </ul>
          {count < 5 ? (
            <Menu modal={false}>
              <MenuTrigger asChild>
                <Button
                  size="sm"
                  variant="ghost"
                  className="self-start"
                  leftIcon={<Plus aria-hidden="true" className="h-4 w-4" />}
                >
                  {t('docs.db.addSort')}
                </Button>
              </MenuTrigger>
              <MenuContent>
                {properties
                  .filter((p) => !used.has(p.id))
                  .map((p) => (
                    <MenuItem
                      key={p.id}
                      icon={<PropertyTypeIcon prop={p} />}
                      onSelect={() =>
                        onChange({
                          ...state,
                          sorts: [...state.sorts, { propertyId: p.id, direction: 'asc' }],
                        })
                      }
                    >
                      {p.name}
                    </MenuItem>
                  ))}
              </MenuContent>
            </Menu>
          ) : null}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function PropertiesPopover({
  properties,
  hiddenIds,
  onToggle,
  canEdit,
}: {
  properties: DatabaseProperty[];
  hiddenIds: string[];
  onToggle: (propertyId: string, hidden: boolean) => void;
  canEdit: boolean;
}) {
  const t = useT();
  const hidden = new Set(hiddenIds);
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button size="sm" variant="ghost" leftIcon={<Eye aria-hidden="true" className="h-4 w-4" />}>
          {t('docs.db.properties')}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72">
        <ul aria-label={t('docs.db.properties')} className="flex flex-col gap-1">
          {properties
            .filter((p) => !p.isTitle)
            .map((p) => {
              const id = `prop-visible-${p.id}`;
              return (
                <li key={p.id} className="flex items-center gap-2 rounded px-1.5 py-1 text-sm">
                  <PropertyTypeIcon prop={p} />
                  <label htmlFor={id} className="min-w-0 flex-1 truncate">
                    {p.name}
                  </label>
                  <Switch
                    id={id}
                    checked={!hidden.has(p.id)}
                    disabled={!canEdit}
                    onCheckedChange={(visible) => onToggle(p.id, !visible)}
                  />
                </li>
              );
            })}
        </ul>
        {!canEdit ? (
          <p className="mt-2 text-xs text-fg-muted">{t('docs.db.viewReadOnly')}</p>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}
