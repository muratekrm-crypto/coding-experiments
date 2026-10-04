'use client';

import { useEffect, useState } from 'react';
import { useI18n } from '@/lib/i18n/provider';

/**
 * A `<time>` element showing a relative time ("5 minutes ago") that refreshes every minute,
 * with the absolute date and time as its tooltip. `format="time"` shows the clock time instead.
 */
export function RelativeTime({
  value,
  format = 'relative',
  className,
}: {
  value: string;
  format?: 'relative' | 'time' | 'datetime';
  className?: string;
}) {
  const { formatDate, formatRelative } = useI18n();
  const [, setTick] = useState(0);
  useEffect(() => {
    if (format !== 'relative') return;
    const id = setInterval(() => setTick((n) => n + 1), 60_000);
    return () => clearInterval(id);
  }, [format]);
  const full = formatDate(value, { dateStyle: 'full', timeStyle: 'short' });
  const text =
    format === 'time'
      ? formatDate(value, { dateStyle: undefined, timeStyle: 'short' })
      : format === 'datetime'
        ? formatDate(value, { dateStyle: 'medium', timeStyle: 'short' })
        : formatRelative(value);
  return (
    <time dateTime={value} title={full} className={className} suppressHydrationWarning>
      {text}
    </time>
  );
}
