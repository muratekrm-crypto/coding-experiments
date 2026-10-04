'use client';

import {
  COLOR_TOKENS,
  DATABASE_PROPERTY_TYPES,
  type DatabasePropertyType,
  type SelectOption,
} from '@nexus/shared';
import type { DatabasePropertyDto } from '@nexus/shared/schemas';
import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { errorMessage } from '@/lib/errors';
import { useI18n } from '@/lib/i18n';
import { Button, IconButton } from '../ui/button';
import { Dialog, DialogContent, DialogFooter } from '../ui/dialog';
import { Field, FormError, Input } from '../ui/field';
import { optionsOf, optionStyle } from './cells';

export function newOptionId(): string {
  return Math.random().toString(36).slice(2, 12);
}

/** The next tag color in palette order (never random: colors follow creation order). */
export function nextOptionColor(options: readonly SelectOption[]): SelectOption['color'] {
  return COLOR_TOKENS[options.length % COLOR_TOKENS.length] as SelectOption['color'];
}

function OptionsEditorList({
  options,
  onChange,
}: {
  options: SelectOption[];
  onChange: (options: SelectOption[]) => void;
}) {
  const { t } = useI18n();
  const update = (i: number, patch: Partial<SelectOption>) =>
    onChange(options.map((o, j) => (j === i ? { ...o, ...patch } : o)));
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-[13px] font-medium">{t('db.options')}</legend>
      {options.map((o, i) => (
        <div key={o.id} className="flex items-center gap-2">
          <Input
            value={o.name}
            onChange={(e) => update(i, { name: e.target.value })}
            aria-label={t('db.optionName')}
            maxLength={100}
            className="h-8 flex-1"
          />
          <select
            value={o.color}
            onChange={(e) => update(i, { color: e.target.value as SelectOption['color'] })}
            aria-label={t('db.optionColor', { name: o.name || t('db.optionName') })}
            className="h-8 rounded-md border border-border bg-canvas px-2 text-[13px]"
            style={optionStyle(o.color)}
          >
            {COLOR_TOKENS.map((c) => (
              <option key={c} value={c}>
                {t(`db.colors.${c}`)}
              </option>
            ))}
          </select>
          <IconButton
            label={t('db.removeOption', { name: o.name || t('db.optionName') })}
            size="icon-sm"
            variant="ghost"
            onClick={() => onChange(options.filter((_, j) => j !== i))}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </IconButton>
        </div>
      ))}
      <Button
        size="sm"
        variant="ghost"
        className="self-start"
        onClick={() =>
          onChange([...options, { id: newOptionId(), name: '', color: nextOptionColor(options) }])
        }
      >
        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        {t('db.addOption')}
      </Button>
    </fieldset>
  );
}

/**
 * Create a property (name + type + type-specific settings) or edit an existing one.
 * The type of an existing property is fixed; its settings and name can change.
 */
export function PropertyDialog({
  property,
  open,
  onOpenChange,
  onSubmit,
  pending,
  error,
}: {
  property: DatabasePropertyDto | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (input: {
    name: string;
    type: DatabasePropertyType;
    config: Record<string, unknown>;
  }) => void;
  pending: boolean;
  error: unknown;
}) {
  const { t } = useI18n();
  const [name, setName] = useState(property?.name ?? '');
  const [type, setType] = useState<DatabasePropertyType>(property?.type ?? 'TEXT');
  const [options, setOptions] = useState<SelectOption[]>(property ? optionsOf(property) : []);
  const [format, setFormat] = useState<string>(
    (property?.config['format'] as string | undefined) ?? 'number',
  );
  const [includeTime, setIncludeTime] = useState(property?.config['includeTime'] === true);

  const config = (): Record<string, unknown> => {
    switch (type) {
      case 'SELECT':
      case 'MULTI_SELECT':
        return {
          options: options
            .map((o) => ({ ...o, name: o.name.trim() }))
            .filter((o) => o.name.length > 0),
        };
      case 'NUMBER':
        return { format };
      case 'DATE':
        return { includeTime };
      default:
        return {};
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={property ? t('db.editProperty') : t('db.addProperty')}>
        <form
          className="flex min-h-0 flex-col gap-4 overflow-y-auto"
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            onSubmit({ name: name.trim(), type, config: config() });
          }}
        >
          <FormError message={error ? errorMessage(error, t) : null} />
          <Field label={t('db.propertyName')} required>
            {(p) => (
              <Input
                {...p}
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={100}
                data-autofocus
              />
            )}
          </Field>
          <Field label={t('db.propertyType')}>
            {(p) => (
              <select
                {...p}
                value={type}
                disabled={property !== null}
                onChange={(e) => setType(e.target.value as DatabasePropertyType)}
                className="h-9 rounded-md border border-border bg-canvas px-2 text-sm disabled:opacity-60"
              >
                {DATABASE_PROPERTY_TYPES.map((x) => (
                  <option key={x} value={x}>
                    {t(`db.types.${x}`)}
                  </option>
                ))}
              </select>
            )}
          </Field>
          {type === 'SELECT' || type === 'MULTI_SELECT' ? (
            <OptionsEditorList options={options} onChange={setOptions} />
          ) : null}
          {type === 'NUMBER' ? (
            <Field label={t('db.numberFormat')}>
              {(p) => (
                <select
                  {...p}
                  value={format}
                  onChange={(e) => setFormat(e.target.value)}
                  className="h-9 rounded-md border border-border bg-canvas px-2 text-sm"
                >
                  {(['number', 'percent', 'currency'] as const).map((f) => (
                    <option key={f} value={f}>
                      {t(`db.formats.${f}`)}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          ) : null}
          {type === 'DATE' ? (
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={includeTime}
                onChange={(e) => setIncludeTime(e.target.checked)}
                className="h-4 w-4 accent-accent"
              />
              {t('db.includeTime')}
            </label>
          ) : null}
          <DialogFooter>
            <Button variant="ghost" onClick={() => onOpenChange(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" variant="primary" loading={pending} disabled={!name.trim()}>
              {property ? t('common.save') : t('common.create')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
