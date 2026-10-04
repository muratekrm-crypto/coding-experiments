'use client';

import { FileText, Table2 } from 'lucide-react';
import { cn } from '@/lib/utils/cn';

/** A page's emoji icon, or the default page / database glyph (decorative). */
export function DocIcon({
  icon,
  kind = 'page',
  className,
}: {
  icon: string | null | undefined;
  kind?: 'page' | 'database';
  className?: string;
}) {
  if (icon) {
    return (
      <span aria-hidden="true" className={cn('inline-flex w-4 shrink-0 justify-center', className)}>
        {icon}
      </span>
    );
  }
  const Glyph = kind === 'database' ? Table2 : FileText;
  return <Glyph aria-hidden="true" className={cn('h-4 w-4 shrink-0 text-fg-subtle', className)} />;
}
