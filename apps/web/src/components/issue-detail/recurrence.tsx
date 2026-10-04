'use client';

import { Repeat } from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';
import {
  RECURRENCE_FREQUENCIES,
  RECURRENCE_MAX_INTERVAL,
  todayInTimeZone,
  type RecurrenceRule,
} from '@nexus/shared';
import { PickerTrigger } from '@/components/issues';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import type { Issue } from '@/lib/api/issues';
import { useI18n } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils/cn';
import {
  describeRecurrence,
  newDraft,
  previewDates,
  ruleToDraft,
  validateDraft,
  weekdayName,
  weekdayOrder,
  type DraftErrors,
  type RecurrenceDraft,
} from './recurrence-model';

const nativeSelect =
  'h-9 w-full rounded-md border border-border bg-surface px-2 text-sm text-fg focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25';

/**
 * "Repeat" property: a summary trigger ("Every week on Mon, Thu" / "Does not repeat") that
 * opens the recurrence editor. `onSave` persists the rule (null removes it) and resolves
 * when the server accepted it; the dialog stays open on failure.
 */
export function RecurrenceField({
  issue,
  disabled,
  onSave,
}: {
  issue: Pick<Issue, 'recurrence' | 'dueDate' | 'startDate'>;
  disabled?: boolean;
  onSave: (rule: RecurrenceRule | null) => Promise<unknown>;
}) {
  const i18n = useI18n();
  const { t, formatCalendarDate } = i18n;
  const [open, setOpen] = useState(false);
  const rule = issue.recurrence?.rule ?? null;
  const summary = rule ? describeRecurrence(rule, i18n) : t('issues.recurrence.none');
  const next = issue.recurrence?.nextDate;
  return (
    <div className="flex min-w-0 flex-col">
      <PickerTrigger
        field={t('issues.recurrence.field')}
        valueLabel={summary}
        disabled={disabled}
        icon={<Repeat className="h-3.5 w-3.5" />}
        onClick={() => setOpen(true)}
      />
      {rule ? (
        <p className="px-2 text-xs text-fg-muted">
          {next
            ? t('issues.recurrence.next', { date: formatCalendarDate(next) })
            : t('issues.recurrence.ended')}
        </p>
      ) : null}
      {open ? (
        <RecurrenceDialog
          rule={rule}
          defaultStart={issue.startDate ?? issue.dueDate ?? todayInTimeZone(i18n.timeZone)}
          onClose={() => setOpen(false)}
          onSave={onSave}
        />
      ) : null}
    </div>
  );
}

function RecurrenceDialog({
  rule,
  defaultStart,
  onClose,
  onSave,
}: {
  rule: RecurrenceRule | null;
  defaultStart: string;
  onClose: () => void;
  onSave: (rule: RecurrenceRule | null) => Promise<unknown>;
}) {
  const i18n = useI18n();
  const { t, locale, formatCalendarDate } = i18n;
  const formId = useId();
  const [draft, setDraft] = useState<RecurrenceDraft>(() =>
    rule ? ruleToDraft(rule) : newDraft(defaultStart),
  );
  const [errors, setErrors] = useState<DraftErrors>({});
  const [saving, setSaving] = useState<'save' | 'remove' | null>(null);
  const set = (patch: Partial<RecurrenceDraft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setErrors({});
  };

  const checked = validateDraft(draft, t);
  const preview = checked.rule
    ? previewDates(checked.rule, new Date().toISOString().slice(0, 10))
    : null;
  const interval = Number(draft.interval);
  const unitCount = Number.isInteger(interval) && interval > 0 ? interval : 1;

  const persist = (kind: 'save' | 'remove', value: RecurrenceRule | null) => {
    setSaving(kind);
    onSave(value)
      .then(onClose)
      .catch(() => undefined) // the mutation already reported the error
      .finally(() => setSaving(null));
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const result = validateDraft(draft, t);
    if (result.errors) setErrors(result.errors);
    else persist('save', result.rule);
  };

  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={t('issues.recurrence.title')}
      description={t('issues.recurrence.description')}
      footer={
        <>
          {rule ? (
            <Button
              variant="ghost"
              className="mr-auto text-danger"
              loading={saving === 'remove'}
              disabled={saving !== null}
              onClick={() => persist('remove', null)}
            >
              {t('issues.recurrence.remove')}
            </Button>
          ) : null}
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            type="submit"
            form={formId}
            variant="primary"
            loading={saving === 'save'}
            disabled={saving !== null}
          >
            {t('issues.recurrence.save')}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        <Field label={t('issues.recurrence.frequency')}>
          <select
            className={nativeSelect}
            value={draft.frequency}
            onChange={(e) => set({ frequency: e.target.value as RecurrenceDraft['frequency'] })}
          >
            {RECURRENCE_FREQUENCIES.map((f) => (
              <option key={f} value={f}>
                {t(`issues.recurrence.frequencies.${f}`)}
              </option>
            ))}
          </select>
        </Field>
        <Field
          label={t('issues.recurrence.interval')}
          description={t(`issues.recurrence.units.${draft.frequency}`, { count: unitCount })}
          error={errors.interval}
        >
          <Input
            type="number"
            inputMode="numeric"
            min={1}
            max={RECURRENCE_MAX_INTERVAL[draft.frequency]}
            step={1}
            value={draft.interval}
            onChange={(e) => set({ interval: e.target.value })}
          />
        </Field>

        {draft.frequency === 'weekly' ? (
          <fieldset
            className="sm:col-span-2"
            aria-describedby={errors.weekdays ? `${formId}-weekdays-err` : undefined}
          >
            <legend className="mb-1.5 text-sm font-medium">
              {t('issues.recurrence.weekdays')}
            </legend>
            <div className="flex flex-wrap gap-1.5">
              {weekdayOrder(locale).map((d) => {
                const on = draft.weekdays.includes(d);
                return (
                  <label
                    key={d}
                    className={cn(
                      'inline-flex cursor-pointer items-center rounded-md border px-2.5 py-1 text-sm focus-within:ring-2 focus-within:ring-accent/40',
                      on
                        ? 'border-accent bg-accent/10 font-medium text-fg'
                        : 'border-border text-fg-muted hover:bg-surface-hover',
                    )}
                  >
                    <input
                      type="checkbox"
                      className="sr-only"
                      checked={on}
                      onChange={() =>
                        set({
                          weekdays: on
                            ? draft.weekdays.filter((x) => x !== d)
                            : [...draft.weekdays, d],
                        })
                      }
                      aria-label={weekdayName(d, locale, 'long')}
                    />
                    <span aria-hidden="true">{weekdayName(d, locale)}</span>
                  </label>
                );
              })}
            </div>
            {errors.weekdays ? (
              <p
                id={`${formId}-weekdays-err`}
                role="alert"
                className="mt-1.5 text-xs font-medium text-danger"
              >
                {errors.weekdays}
              </p>
            ) : null}
          </fieldset>
        ) : null}

        {draft.frequency === 'monthly' ? (
          <Field
            label={t('issues.recurrence.dayOfMonth')}
            description={t('issues.recurrence.dayOfMonthHint')}
            error={errors.dayOfMonth}
            className="sm:col-span-2"
          >
            <Input
              type="number"
              inputMode="numeric"
              min={1}
              max={31}
              step={1}
              value={draft.dayOfMonth}
              onChange={(e) => set({ dayOfMonth: e.target.value })}
            />
          </Field>
        ) : null}

        <Field label={t('issues.recurrence.startDate')} required error={errors.startDate}>
          <Input
            type="date"
            value={draft.startDate}
            onChange={(e) => set({ startDate: e.target.value })}
          />
        </Field>
        <Field label={t('issues.recurrence.endDate')} error={errors.endDate}>
          <Input
            type="date"
            value={draft.endDate}
            min={draft.startDate || undefined}
            onChange={(e) => set({ endDate: e.target.value })}
          />
        </Field>

        <div className="rounded-md bg-surface-2 px-3 py-2 text-sm sm:col-span-2" aria-live="polite">
          {checked.rule ? (
            <>
              <p className="font-medium">{describeRecurrence(checked.rule, i18n)}</p>
              <p className="text-xs text-fg-muted">
                {preview && preview.length
                  ? t('issues.recurrence.preview', {
                      dates: preview.map((d) => formatCalendarDate(d)).join(', '),
                    })
                  : t('issues.recurrence.previewNone')}
              </p>
            </>
          ) : null}
        </div>
      </form>
    </Dialog>
  );
}
