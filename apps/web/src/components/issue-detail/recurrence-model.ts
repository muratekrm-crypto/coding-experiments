import {
  isValidDateOnly,
  parseDateOnly,
  RECURRENCE_MAX_INTERVAL,
  recurrenceRuleSchema,
  upcomingOccurrences,
  weekdayOf,
  type Locale,
  type RecurrenceFrequency,
  type RecurrenceRule,
} from '@nexus/shared';
import type { MessageKey, TranslateVars } from '@/lib/i18n';

/**
 * Pure logic of the issue recurrence editor: the editable draft, its conversion to a rule
 * validated with the shared `recurrenceRuleSchema` (the API's own schema), and the
 * human-readable summary ("Every 2 weeks on Mon, Thu").
 */

type Translate = (key: MessageKey, vars?: TranslateVars) => string;

export interface RecurrenceDraft {
  frequency: RecurrenceFrequency;
  /** Text of the number inputs (validated on save). */
  interval: string;
  /** Weekly rules: 0 = Sunday … 6 = Saturday. */
  weekdays: number[];
  /** Monthly rules: 1–31; empty = the start date's day. */
  dayOfMonth: string;
  startDate: string;
  /** Empty = no end. */
  endDate: string;
}

export type DraftField = 'interval' | 'weekdays' | 'dayOfMonth' | 'startDate' | 'endDate';
export type DraftErrors = Partial<Record<DraftField, string>>;

/** Weekday order for display: Monday first in Turkish, Sunday first in English. */
export function weekdayOrder(locale: Locale): number[] {
  return locale === 'tr' ? [1, 2, 3, 4, 5, 6, 0] : [0, 1, 2, 3, 4, 5, 6];
}

/** Short weekday name (2026-10-04 is a Sunday, so day n of that week is weekday n). */
export function weekdayName(weekday: number, locale: Locale, style: 'short' | 'long' = 'short') {
  return new Intl.DateTimeFormat(locale, { weekday: style, timeZone: 'UTC' }).format(
    new Date(Date.UTC(2026, 9, 4 + weekday)),
  );
}

/** A new draft (weekly on the start date's weekday, starting `startDate`). */
export function newDraft(startDate: string): RecurrenceDraft {
  return {
    frequency: 'weekly',
    interval: '1',
    weekdays: [weekdayOf(startDate)],
    dayOfMonth: '',
    startDate,
    endDate: '',
  };
}

export function ruleToDraft(rule: RecurrenceRule): RecurrenceDraft {
  return {
    frequency: rule.frequency,
    interval: String(rule.interval),
    weekdays: rule.weekdays ?? [weekdayOf(rule.startDate)],
    dayOfMonth: rule.dayOfMonth ? String(rule.dayOfMonth) : '',
    startDate: rule.startDate,
    endDate: rule.endDate ?? '',
  };
}

const toInt = (text: string) => (/^\s*\d+\s*$/.test(text) ? Number(text) : Number.NaN);

/** The draft as a rule candidate (fields irrelevant to the frequency are dropped). */
export function draftToCandidate(draft: RecurrenceDraft): Record<string, unknown> {
  const out: Record<string, unknown> = {
    frequency: draft.frequency,
    interval: toInt(draft.interval),
    startDate: draft.startDate,
  };
  if (draft.frequency === 'weekly')
    out.weekdays = [...new Set(draft.weekdays)].sort((a, b) => a - b);
  if (draft.frequency === 'monthly' && draft.dayOfMonth.trim())
    out.dayOfMonth = toInt(draft.dayOfMonth);
  if (draft.endDate) out.endDate = draft.endDate;
  return out;
}

const FIELDS: readonly DraftField[] = [
  'interval',
  'weekdays',
  'dayOfMonth',
  'startDate',
  'endDate',
];

/** Validate with the shared schema; errors are translated per field. */
export function validateDraft(
  draft: RecurrenceDraft,
  t: Translate,
): { rule: RecurrenceRule; errors: null } | { rule: null; errors: DraftErrors } {
  const parsed = recurrenceRuleSchema.safeParse(draftToCandidate(draft));
  if (parsed.success) return { rule: parsed.data, errors: null };
  const errors: DraftErrors = {};
  for (const issue of parsed.error.issues) {
    const field = FIELDS.find((f) => f === issue.path[0]);
    if (!field || errors[field]) continue;
    errors[field] =
      field === 'interval'
        ? t('issues.recurrence.errors.interval', {
            max: RECURRENCE_MAX_INTERVAL[draft.frequency],
          })
        : field === 'weekdays'
          ? t('issues.recurrence.errors.weekdays')
          : field === 'dayOfMonth'
            ? t('issues.recurrence.errors.dayOfMonth')
            : field === 'startDate'
              ? t('issues.recurrence.errors.startDate')
              : isValidDateOnly(draft.endDate)
                ? t('issues.recurrence.errors.endBeforeStart')
                : t('issues.recurrence.errors.endDate');
  }
  return { rule: null, errors };
}

/** "Every 2 weeks on Mon, Thu until Dec 31, 2026" (en) / "2 haftada bir Pzt, Per …" (tr). */
export function describeRecurrence(
  rule: RecurrenceRule,
  options: {
    t: Translate;
    locale: Locale;
    formatCalendarDate: (value: string, o?: Intl.DateTimeFormatOptions) => string;
  },
): string {
  const { t, locale, formatCalendarDate } = options;
  const count = rule.interval;
  let text: string;
  switch (rule.frequency) {
    case 'daily':
      text = t('issues.recurrence.summary.daily', { count });
      break;
    case 'weekly': {
      const days = rule.weekdays ?? [weekdayOf(rule.startDate)];
      const order = weekdayOrder(locale);
      const names = [...days]
        .sort((a, b) => order.indexOf(a) - order.indexOf(b))
        .map((d) => weekdayName(d, locale));
      text = t('issues.recurrence.summary.weekly', { count, days: names.join(', ') });
      break;
    }
    case 'monthly':
      text = t('issues.recurrence.summary.monthly', {
        count,
        day: rule.dayOfMonth ?? parseDateOnly(rule.startDate).day,
      });
      break;
    case 'yearly':
      text = t('issues.recurrence.summary.yearly', {
        count,
        date: formatCalendarDate(rule.startDate, { month: 'long', day: 'numeric' }),
      });
      break;
  }
  return rule.endDate
    ? t('issues.recurrence.summary.until', { rule: text, date: formatCalendarDate(rule.endDate) })
    : text;
}

/**
 * The next dates the server will create issues on when the rule is saved `today` (it
 * schedules the first occurrence strictly after the day the rule is set, in UTC).
 */
export function previewDates(rule: RecurrenceRule, today: string, count = 3): string[] {
  return upcomingOccurrences(rule, today, count);
}
