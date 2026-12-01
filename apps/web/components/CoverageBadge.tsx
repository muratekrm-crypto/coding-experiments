'use client';

import { useI18n, type StringKey } from '@/lib/i18n';

const GRADE_KEY: Record<string, StringKey> = {
  A: 'gradeA', B: 'gradeB', C: 'gradeC', D: 'gradeD', E: 'gradeE', '?': 'gradeUnknown',
};

const gradeClass = (grade: string) => (grade === '?' ? 'unknown' : grade);

/** Data-coverage grade. The letter is always shown, so the badge never depends on colour. */
export function CoverageBadge({ grade, compact = false }: { grade: string; compact?: boolean }) {
  const { t } = useI18n();
  const text = t(GRADE_KEY[grade] ?? 'gradeUnknown');
  return (
    <span className={`grade grade-${gradeClass(grade)}`} title={text}>
      <span className="grade-letter" aria-hidden="true">{grade}</span>
      {compact ? <span className="sr-only">{text}</span> : <span>{text.replace(/^.\s·\s/, '')}</span>}
    </span>
  );
}

/**
 * What each letter means. The mall list and the overview map show the same
 * key, so the letter on a card can be read without opening the map.
 */
export function GradeLegend({ grades, sample = false, className = '', id }: { grades: readonly string[]; sample?: boolean; className?: string; id?: string }) {
  const { t } = useI18n();
  return (
    <ul id={id} className={`grade-key ${className}`.trim()} aria-label={t('coverage')}>
      {grades.map((grade) => (
        <li key={grade} data-grade={grade}>
          <span className={`grade-letter fill-${gradeClass(grade)}`}>{grade}</span>
          <span>{t(GRADE_KEY[grade] ?? 'gradeUnknown').replace(/^.\s·\s/, '')}</span>
        </li>
      ))}
      {sample && (
        <li data-grade="DEMO">
          <span className="grade-letter fill-demo" aria-hidden="true">★</span>
          <span>{t('sampleBadge')}</span>
        </li>
      )}
    </ul>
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
