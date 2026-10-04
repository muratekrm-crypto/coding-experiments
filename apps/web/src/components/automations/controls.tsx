'use client';

import { Plus, X } from 'lucide-react';
import { useState, type ReactNode, type SelectHTMLAttributes } from 'react';
import { nativeSelectClass } from '@/components/settings/shared';
import { Button, IconButton } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useT } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils/cn';
import type { Option } from './options';

/**
 * Small form controls of the rule builder. Labels are visible ("Operator") and carry a hidden
 * row prefix, so every control has a unique accessible name ("Condition 2 Operator"); errors
 * are linked with aria-describedby and marked with aria-invalid.
 */
export const errorId = (id: string) => `${id}-error`;
export const hintId = (id: string) => `${id}-hint`;

export function describedBy(id: string, opts: { error?: boolean; hint?: boolean }) {
  return (
    [opts.hint ? hintId(id) : null, opts.error ? errorId(id) : null].filter(Boolean).join(' ') ||
    undefined
  );
}

export function ControlLabel({
  htmlFor,
  prefix,
  children,
  required,
}: {
  htmlFor: string;
  prefix?: string;
  children: ReactNode;
  required?: boolean;
}) {
  return (
    <label htmlFor={htmlFor} className="text-xs font-medium text-fg-muted">
      {prefix ? <span className="sr-only">{prefix} </span> : null}
      {children}
      {required ? (
        <span className="text-danger" aria-hidden="true">
          {' '}
          *
        </span>
      ) : null}
    </label>
  );
}

export function ControlError({ id, message }: { id: string; message?: string | null }) {
  if (!message) return null;
  return (
    <p id={errorId(id)} className="text-xs font-medium text-danger">
      {message}
    </p>
  );
}

export function ControlHint({ id, children }: { id: string; children?: ReactNode }) {
  if (!children) return null;
  return (
    <p id={hintId(id)} className="text-xs text-fg-muted">
      {children}
    </p>
  );
}

/** Labelled control with hint and error (one column of a condition/action row). */
export function RowField({
  id,
  label,
  prefix,
  hint,
  error,
  required,
  className,
  children,
}: {
  id: string;
  label: ReactNode;
  prefix?: string;
  hint?: ReactNode;
  error?: string | null;
  required?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-1', className)}>
      <ControlLabel htmlFor={id} prefix={prefix} required={required}>
        {label}
      </ControlLabel>
      {children}
      <ControlHint id={id}>{hint}</ControlHint>
      <ControlError id={id} message={error} />
    </div>
  );
}

/** Native select (best keyboard/screen-reader support, works at any width) with a placeholder. */
export function OptionSelect({
  options,
  value,
  onChange,
  placeholder,
  invalid,
  className,
  ...props
}: Omit<SelectHTMLAttributes<HTMLSelectElement>, 'onChange' | 'value'> & {
  options: ReadonlyArray<Option & { disabled?: boolean }>;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  invalid?: boolean;
}) {
  return (
    <select
      {...props}
      value={value}
      aria-invalid={invalid || undefined}
      onChange={(e) => onChange(e.target.value)}
      className={cn(nativeSelectClass, className)}
    >
      {placeholder !== undefined ? (
        <option value="" disabled={value !== ''}>
          {placeholder}
        </option>
      ) : null}
      {options.map((o) => (
        <option key={o.value} value={o.value} disabled={o.disabled}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

/**
 * Multi-value editor: chosen values as removable chips plus an "add" picker (options) or an
 * input with an Add button (free values such as estimates). `invalidIndex` marks one chip.
 */
export function ChipsEditor({
  id,
  label,
  values,
  onChange,
  options,
  format,
  inputType = 'text',
  invalid,
  invalidIndex,
  describedById,
}: {
  id: string;
  /** Accessible name of the whole editor, e.g. "Condition 2 Values". */
  label: string;
  values: readonly string[];
  onChange: (values: string[]) => void;
  /** null = free input. */
  options: readonly Option[] | null;
  format: (value: string) => string;
  inputType?: 'text' | 'number';
  invalid?: boolean;
  invalidIndex?: number;
  describedById?: string;
}) {
  const t = useT();
  const [draft, setDraft] = useState('');
  const available = options?.filter((o) => !values.includes(o.value)) ?? null;
  const add = (value: string) => {
    const v = value.trim();
    if (!v || values.includes(v)) return;
    onChange([...values, v]);
  };
  return (
    <div role="group" aria-label={label} className="flex min-w-0 flex-col gap-1.5">
      {values.length ? (
        <ul aria-label={t('automations.builder.selected')} className="flex flex-wrap gap-1">
          {values.map((v, i) => (
            <li
              key={v}
              className={cn(
                'inline-flex max-w-full items-center gap-0.5 rounded border bg-surface-2 py-0.5 pl-2 pr-0.5 text-xs',
                invalidIndex === i ? 'border-danger text-danger' : 'border-border',
              )}
            >
              <span className="truncate">{format(v)}</span>
              {invalidIndex === i ? (
                <span className="sr-only">({t('automations.errors.invalid')})</span>
              ) : null}
              <IconButton
                size="icon-sm"
                className="h-6 w-6"
                label={t('automations.builder.removeValue', { value: format(v) })}
                icon={<X className="h-3 w-3" />}
                onClick={() => {
                  onChange(values.filter((x) => x !== v));
                  // The chip (and its button) disappears: continue at the add picker.
                  document.getElementById(id)?.focus();
                }}
              />
            </li>
          ))}
        </ul>
      ) : null}
      {available ? (
        <OptionSelect
          id={id}
          aria-label={`${label}: ${t('automations.builder.addValue')}`}
          aria-describedby={describedById}
          invalid={invalid}
          options={available}
          value=""
          placeholder={t('automations.builder.addValue')}
          onChange={(v) => add(v)}
        />
      ) : (
        <div className="flex gap-1.5">
          <Input
            id={id}
            type={inputType}
            min={inputType === 'number' ? 0 : undefined}
            step={inputType === 'number' ? 'any' : undefined}
            inputMode={inputType === 'number' ? 'decimal' : undefined}
            aria-label={`${label}: ${t('automations.builder.addValue')}`}
            aria-describedby={describedById}
            aria-invalid={invalid || undefined}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                add(draft);
                setDraft('');
              }
            }}
          />
          <Button
            variant="secondary"
            leftIcon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
            onClick={() => {
              add(draft);
              setDraft('');
            }}
          >
            {t('automations.builder.addValueButton')}
          </Button>
        </div>
      )}
    </div>
  );
}
