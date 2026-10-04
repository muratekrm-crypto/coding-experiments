'use client';

import Link from 'next/link';
import { cn } from '@/lib/cn';
import { useT } from '@/lib/i18n';
import { MobileNavButton } from './org-shell';

export interface Crumb {
  label: string;
  href?: string;
}

/**
 * Top bar of a page: the page title is the document's single h1, optional breadcrumbs
 * before it, and actions on the right. Also sets the browser tab title.
 */
export function PageHeader({
  title,
  crumbs = [],
  actions,
  children,
  className,
}: {
  title: React.ReactNode;
  crumbs?: Crumb[];
  actions?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}) {
  const t = useT();
  return (
    <header
      className={cn(
        'sticky top-0 z-20 border-b border-border bg-canvas/95 backdrop-blur',
        className,
      )}
    >
      {typeof title === 'string' ? <title>{`${title} · NEXUS`}</title> : null}
      <div className="flex h-12 items-center gap-2 px-4">
        <MobileNavButton />
        {crumbs.length > 0 ? (
          <nav
            aria-label={t('nav.breadcrumb')}
            className="flex min-w-0 items-center gap-1 text-sm text-muted"
          >
            {crumbs.map((c, i) => (
              <span key={i} className="flex min-w-0 items-center gap-1">
                {c.href ? (
                  <Link href={c.href} className="truncate hover:text-fg">
                    {c.label}
                  </Link>
                ) : (
                  <span className="truncate">{c.label}</span>
                )}
                <span aria-hidden="true" className="text-subtle">
                  /
                </span>
              </span>
            ))}
          </nav>
        ) : null}
        <h1 className="min-w-0 truncate text-sm font-semibold text-fg">{title}</h1>
        <div className="ml-auto flex shrink-0 items-center gap-1.5">{actions}</div>
      </div>
      {children}
    </header>
  );
}
