'use client';

import { useI18n, type StringKey } from '@/lib/i18n';

const GRADE_KEY: Record<string, StringKey> = {
  A: 'gradeA', B: 'gradeB', C: 'gradeC', D: 'gradeD', E: 'gradeE', '?': 'gradeUnknown',
};

/** Data-coverage grade. The letter is always shown, so the badge never depends on colour. */
export function CoverageBadge({ grade, compact = false }: { grade: string; compact?: boolean }) {
  const { t } = useI18n();
  const text = t(GRADE_KEY[grade] ?? 'gradeUnknown');
  return (
    <span className={`grade grade-${grade === '?' ? 'unknown' : grade}`} title={text}>
      <span className="grade-letter" aria-hidden="true">{grade}</span>
      {compact ? <span className="sr-only">{text}</span> : <span>{text.replace(/^.\s·\s/, '')}</span>}
    </span>
  );
}

const STATUS_KEY: Record<string, StringKey> = {
  open: 'statusOpen', closed: 'statusClosed', renamed: 'statusRenamed', renovating: 'statusRenovating', unknown: 'statusUnknown',
};

export function StatusChip({ status, confidence }: { status: string; confidence: string }) {
  const { t } = useI18n();
  return (
    <span className={`status status-${status}`}>
      {t(STATUS_KEY[status] ?? 'statusUnknown')}
      <span className="status-confidence"> · {t('confidence')}: {t(confidence as 'low' | 'medium' | 'high')}</span>
    </span>
  );
}
