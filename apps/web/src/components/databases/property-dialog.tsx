'use client';

import { Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { DATABASE_PROPERTY_TYPES, type DatabasePropertyType } from '@nexus/shared';
import { databasesContract as c } from '@nexus/shared/contracts';
import { Button, IconButton } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, FormError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { ApiError } from '@/lib/api/client';
import { useT } from '@/lib/i18n/provider';
import type { DatabaseProperty } from './model';
import { OPTION_SWATCH } from './option-badge';

interface OptionDraft {
  key: string;
  id?: string;
  name: string;
  color: c.SelectOptionColor;
}

export interface PropertyInput {
  name: string;
  type: DatabasePropertyType;
  config?: {
    options?: Array<{ id?: string; name: string; color: c.SelectOptionColor }>;
    numberFormat?: (typeof c.NUMBER_FORMATS)[number];
    currency?: string;
  };
}

let seq = 0;
const nextKey = () => `opt-${++seq}`;

/** Validate the dialog's draft (pure; unit tested). Returns field errors keyed by field. */
export function validatePropertyDraft(draft: {
  name: string;
  type: DatabasePropertyType;
  options: Array<{ name: string }>;
  currency: string;
  numberFormat: string;
}): Record<string, 'required' | 'duplicate' | 'currency'> {
  const errors: Record<string, 'required' | 'duplicate' | 'currency'> = {};
  if (!draft.name.trim()) errors.name = 'required';
  if (draft.type === 'select' || draft.type === 'multi_select') {
    const seen = new Set<string>();
    draft.options.forEach((o, i) => {
      const key = o.name.trim().toLowerCase();
      if (!key) errors[`option.${i}`] = 'required';
      else if (seen.has(key)) errors[`option.${i}`] = 'duplicate';
      seen.add(key);
    });
  }
  if (
    draft.type === 'number' &&
    draft.numberFormat === 'currency' &&
    !/^[A-Z]{3}$/.test(draft.currency)
  )
    errors.currency = 'currency';
  return errors;
}

/** Create or edit a property: name, type (with a conversion warning), options, number format. */
export function PropertyDialog({
  prop,
  open,
  onOpenChange,
  onSubmit,
  pending,
}: {
  prop: DatabaseProperty | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (input: PropertyInput) => Promise<void>;
  pending: boolean;
}) {
  const t = useT();
  const [name, setName] = useState(prop?.name ?? '');
  const [type, setType] = useState<DatabasePropertyType>(prop?.type ?? 'text');
  const [options, setOptions] = useState<OptionDraft[]>(
    () =>
      prop?.config.options?.map((o) => ({
        key: nextKey(),
        id: o.id,
        name: o.name,
        color: o.color,
      })) ?? [],
  );
  const [numberFormat, setNumberFormat] = useState<(typeof c.NUMBER_FORMATS)[number]>(
    prop?.config.numberFormat ?? 'number',
  );
  const [currency, setCurrency] = useState(prop?.config.currency ?? 'USD');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const isSelect = type === 'select' || type === 'multi_select';
  const typeChanged = prop !== null && prop.type !== type;
  const palette = c.SELECT_OPTION_COLORS.filter((x) => x !== 'default');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const issues = validatePropertyDraft({ name, type, options, currency, numberFormat });
    if (Object.keys(issues).length > 0) {
      setErrors(
        Object.fromEntries(
          Object.entries(issues).map(([k, v]) => [k, t(`docs.db.propertyErrors.${v}`)]),
        ),
      );
      return;
    }
    const config: PropertyInput['config'] = {};
    if (isSelect)
      config.options = options.map((o) => ({
        ...(o.id ? { id: o.id } : {}),
        name: o.name.trim(),
        color: o.color,
      }));
    if (type === 'number') {
      config.numberFormat = numberFormat;
      if (numberFormat === 'currency') config.currency = currency;
    }
    try {
      await onSubmit({
        name: name.trim(),
        type,
        config: Object.keys(config).length > 0 ? config : undefined,
      });
      onOpenChange(false);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(err.fieldErrors());
        setFormError(err.message);
      } else setFormError(t('common.unknownError'));
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={prop ? t('docs.db.editPropertyTitle', { name: prop.name }) : t('docs.db.addProperty')}
    >
      <form className="flex flex-col gap-4" onSubmit={(e) => void submit(e)} noValidate>
        <FormError message={formError} />
        <Field label={t('docs.db.propertyName')} error={errors.name} required>
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoFocus />
        </Field>
        {!prop?.isTitle ? (
          <Field label={t('docs.db.propertyType')}>
            <Select
              value={type}
              onValueChange={(v) => setType(v)}
              options={DATABASE_PROPERTY_TYPES.map((x) => ({
                value: x,
                label: t(`docs.db.types.${x}`),
              }))}
            />
          </Field>
        ) : null}
        {typeChanged ? (
          <p
            role="alert"
            className="rounded-md border border-warning/40 bg-warning-soft px-3 py-2 text-sm"
          >
            {t('docs.db.typeChangeWarning')}
          </p>
        ) : null}
        {isSelect ? (
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-medium">{t('docs.db.options')}</legend>
            {options.length === 0 ? (
              <p className="text-xs text-fg-muted">{t('docs.db.noOptions')}</p>
            ) : null}
            <ul className="flex flex-col gap-2">
              {options.map((o, i) => (
                <li key={o.key} className="flex items-start gap-2">
                  <div className="w-32 shrink-0">
                    <Select
                      aria-label={t('docs.db.optionColor', { name: o.name || String(i + 1) })}
                      value={o.color}
                      onValueChange={(color) =>
                        setOptions(options.map((x) => (x.key === o.key ? { ...x, color } : x)))
                      }
                      options={c.SELECT_OPTION_COLORS.map((color) => ({
                        value: color,
                        label: t(`docs.db.colors.${color}`),
                        icon: (
                          <span
                            className={`inline-block h-3 w-3 rounded-full ${OPTION_SWATCH[color]}`}
                          />
                        ),
                      }))}
                    />
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <Input
                      aria-label={t('docs.db.optionName', { n: i + 1 })}
                      aria-invalid={errors[`option.${i}`] ? true : undefined}
                      value={o.name}
                      maxLength={100}
                      onChange={(e) =>
                        setOptions(
                          options.map((x) =>
                            x.key === o.key ? { ...x, name: e.target.value } : x,
                          ),
                        )
                      }
                    />
                    {errors[`option.${i}`] ? (
                      <span role="alert" className="text-xs text-danger">
                        {errors[`option.${i}`]}
                      </span>
                    ) : null}
                  </div>
                  <IconButton
                    label={t('docs.db.removeOption', { name: o.name || String(i + 1) })}
                    icon={<Trash2 className="h-4 w-4" />}
                    onClick={() => setOptions(options.filter((x) => x.key !== o.key))}
                  />
                </li>
              ))}
            </ul>
            <div>
              <Button
                size="sm"
                variant="ghost"
                leftIcon={<Plus aria-hidden="true" className="h-4 w-4" />}
                onClick={() =>
                  setOptions([
                    ...options,
                    { key: nextKey(), name: '', color: palette[options.length % palette.length]! },
                  ])
                }
              >
                {t('docs.db.addOption')}
              </Button>
            </div>
            {prop && options.length < (prop.config.options?.length ?? 0) ? (
              <p className="text-xs text-fg-muted">{t('docs.db.removeOptionWarning')}</p>
            ) : null}
          </fieldset>
        ) : null}
        {type === 'number' ? (
          <div className="flex flex-wrap gap-3">
            <Field label={t('docs.db.numberFormat')} className="w-40">
              <Select
                value={numberFormat}
                onValueChange={setNumberFormat}
                options={c.NUMBER_FORMATS.map((f) => ({
                  value: f,
                  label: t(`docs.db.numberFormats.${f}`),
                }))}
              />
            </Field>
            {numberFormat === 'currency' ? (
              <Field label={t('docs.db.currency')} error={errors.currency} className="w-28">
                <Input
                  value={currency}
                  maxLength={3}
                  onChange={(e) => setCurrency(e.target.value.toUpperCase())}
                />
              </Field>
            ) : null}
          </div>
        ) : null}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" variant="primary" loading={pending}>
            {prop ? t('common.save') : t('common.create')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
