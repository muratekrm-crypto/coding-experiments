import type { ReactNode } from 'react';
import { cn } from '@/lib/utils/cn';

/** Standard page header: one h1 per page (screen-reader landmark structure) + actions. */
export function PageHeader({
  title,
  icon,
  actions,
  children,
  className,
}: {
  title: ReactNode;
  icon?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <header
      className={cn(
        'flex min-h-12 flex-wrap items-center gap-3 border-b border-border px-4 py-2 sm:px-6',
        className,
      )}
    >
      <h1 className="flex min-w-0 items-center gap-2 text-base font-semibold">
        {icon ? <span aria-hidden="true">{icon}</span> : null}
        <span className="truncate">{title}</span>
      </h1>
      {children}
      {actions ? <div className="ml-auto flex items-center gap-2">{actions}</div> : null}
    </header>
  );
}
