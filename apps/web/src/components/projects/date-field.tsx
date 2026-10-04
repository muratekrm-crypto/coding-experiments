'use client';

import { CalendarDays, X } from 'lucide-react';
import { Popover as P } from 'radix-ui';
import { useId, useState, type ReactElement } from 'react';
import { isValidDateOnly } from '@nexus/shared';
import { PickerTrigger } from '@/components/issues';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useI18n } from '@/lib/i18n/provider';

/**
 * Calendar-date property in a popover (native date input: YYYY-MM-DD, no timezone). Commits on
 * Enter or when the popover closes; `min`/`max` keep start ≤ target.
 */
export function DateField({
  label,
  value,
  onChange,
  disabled,
  min,
  max,
  trigger,
  emptyLabel,
}: {
  label: string;
  value: string | null;
  onChange: (date: string | null) => void;
  disabled?: boolean;
  min?: string | null;
  max?: string | null;
  trigger?: ReactElement;
  emptyLabel?: string;
}) {
  const { t, formatCalendarDate } = useI18n();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  const inputId = useId();
  const commit = () => {
    if (draft !== null && draft !== (value ?? '') && (draft === '' || isValidDateOnly(draft)))
      onChange(draft || null);
    setDraft(null);
  };
  const change = (o: boolean) => {
    if (!o) commit();
    setOpen(o);
  };
  return (
    <P.Root open={open} onOpenChange={change}>
      <P.Trigger asChild disabled={disabled}>
        {trigger ?? (
          <PickerTrigger
            field={label}
            valueLabel={value ? formatCalendarDate(value) : (emptyLabel ?? t('projects.none.date'))}
            disabled={disabled}
            icon={<CalendarDays className="h-3.5 w-3.5" />}
          />
        )}
      </P.Trigger>
      <P.Portal>
        <P.Content
          align="start"
          sideOffset={4}
          collisionPadding={8}
          aria-label={label}
          className="z-50 flex w-64 flex-col gap-2 rounded-lg border border-border bg-surface p-3 shadow-card"
        >
          <label htmlFor={inputId} className="text-sm font-medium">
            {label}
          </label>
          <Input
            id={inputId}
            type="date"
            value={draft ?? value ?? ''}
            min={min ?? undefined}
            max={max ?? undefined}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                change(false);
              }
            }}
            onChange={(e) => setDraft(e.target.value)}
          />
          {value ? (
            <Button
              size="sm"
              variant="ghost"
              leftIcon={<X className="h-3.5 w-3.5" aria-hidden="true" />}
              onClick={() => {
                setDraft(null);
                onChange(null);
                setOpen(false);
              }}
            >
              {t('projects.dateField.clear')}
            </Button>
          ) : null}
        </P.Content>
      </P.Portal>
    </P.Root>
  );
}
