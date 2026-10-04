'use client';

import { ExternalLink } from 'lucide-react';
import { useId, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/misc';
import { Select } from '@/components/ui/select';
import { useI18n } from '@/lib/i18n/provider';
import {
  changes,
  displayOf,
  inputOf,
  kindOf,
  linkOf,
  parseFieldInput,
  TEXT_MAX,
  type FieldDefinition,
  type FieldError,
  type FieldValue,
} from './custom-field-model';

const NONE = '__none__';

/**
 * Editor for one custom field value, labelled by the visible field name. Text, number and date
 * commit on Enter / leaving the field (Escape restores); select and checkbox commit at once.
 * Text values that are web URLs get an "open" link. Unknown types are read-only.
 */
export function CustomFieldEditor({
  def,
  value,
  disabled,
  onCommit,
}: {
  def: FieldDefinition;
  value: unknown;
  disabled?: boolean;
  onCommit: (value: FieldValue) => void;
}) {
  const { t, formatCalendarDate } = useI18n();
  const labelId = useId();
  const inputId = useId();
  const errorId = useId();
  const kind = kindOf(def.type);
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<FieldError | null>(null);
  // Optimistic value for instant controls until the server answer replaces `value`.
  const [pending, setPending] = useState<{ base: unknown; value: FieldValue } | null>(null);
  const shown = pending && pending.base === value ? pending.value : value;

  const commit = (raw: string | boolean) => {
    const parsed = parseFieldInput(def, raw);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    setError(null);
    setDraft(null);
    if (!changes(def, value, parsed.value)) return;
    setPending({ base: value, value: parsed.value });
    onCommit(parsed.value);
  };

  const errorText = (e: FieldError) =>
    e === 'tooLong'
      ? t('issues.detail.customField.errors.tooLong', { max: TEXT_MAX })
      : t(`issues.detail.customField.errors.${e}`);

  const label = (
    <span id={labelId} className="truncate text-xs text-fg-muted">
      {def.name}
    </span>
  );

  let control: React.ReactNode;
  switch (kind) {
    case 'checkbox':
      control = (
        <span className="flex h-7 items-center">
          <Checkbox
            checked={shown === true}
            disabled={disabled}
            label={def.name}
            onCheckedChange={(v) => commit(v)}
          />
        </span>
      );
      break;
    case 'select':
      control = (
        <Select
          aria-label={def.name}
          value={typeof shown === 'string' && shown ? shown : NONE}
          disabled={disabled}
          className="h-7 text-xs"
          options={[
            { value: NONE, label: t('issues.detail.customField.none') },
            ...def.options.map((o) => ({
              value: o.id,
              label: o.name,
              icon: o.color ? (
                <span className="h-2 w-2 rounded-full" style={{ background: o.color }} />
              ) : undefined,
            })),
          ]}
          onValueChange={(v) => commit(v === NONE ? '' : v)}
        />
      );
      break;
    case 'text':
    case 'number':
    case 'date': {
      const link = kind === 'text' ? linkOf(shown) : null;
      control = (
        <span className="flex min-w-0 items-center gap-1">
          <Input
            id={inputId}
            aria-labelledby={labelId}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            type={kind === 'date' ? 'date' : 'text'}
            inputMode={kind === 'number' ? 'decimal' : undefined}
            maxLength={kind === 'text' ? TEXT_MAX : undefined}
            value={draft ?? inputOf(def, shown)}
            disabled={disabled}
            placeholder={t('issues.detail.customField.empty')}
            className="h-7 min-w-0 text-xs"
            onChange={(e) => {
              setDraft(e.target.value);
              if (error) setError(null);
            }}
            onBlur={() => {
              if (draft !== null) commit(draft);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                if (draft !== null) commit(draft);
              } else if (e.key === 'Escape' && draft !== null) {
                e.preventDefault();
                e.stopPropagation();
                setDraft(null);
                setError(null);
              }
            }}
          />
          {link ? (
            <a
              href={link}
              target="_blank"
              rel="noopener noreferrer nofollow"
              aria-label={t('issues.detail.customField.openLink', { name: def.name })}
              title={link}
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-fg-muted hover:bg-surface-hover hover:text-fg"
            >
              <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
            </a>
          ) : null}
        </span>
      );
      break;
    }
    default:
      control = (
        <span className="text-xs text-fg">
          {displayOf(def, shown, formatCalendarDate) ?? t('issues.detail.customField.empty')}
        </span>
      );
  }

  return (
    <div className="grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)] items-center gap-2">
      {kind === 'text' || kind === 'number' || kind === 'date' ? (
        <label htmlFor={inputId} className="min-w-0">
          {label}
        </label>
      ) : (
        label
      )}
      <div className="min-w-0">
        {control}
        {error ? (
          <p id={errorId} role="alert" className="mt-0.5 text-xs text-danger">
            {errorText(error)}
          </p>
        ) : null}
      </div>
    </div>
  );
}
