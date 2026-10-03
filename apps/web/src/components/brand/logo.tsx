import { cn } from '@/lib/utils/cn';

/**
 * NEXUS mark: four nodes joined through a center hub — work items, docs, people and
 * conversations converging in one place. Pure SVG, inherits currentColor.
 */
export function LogoMark({ className, title = 'NEXUS' }: { className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 32 32" role="img" aria-label={title} className={cn('h-6 w-6', className)}>
      <title>{title}</title>
      <defs>
        <linearGradient id="nx-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6d6df2" />
          <stop offset="1" stopColor="#3f3fb5" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="30" height="30" rx="8" fill="url(#nx-grad)" />
      <g stroke="#fff" strokeWidth="2.2" strokeLinecap="round" fill="none" opacity="0.95">
        <path d="M9 9 L16 16 L23 9" />
        <path d="M9 23 L16 16 L23 23" />
      </g>
      <g fill="#fff">
        <circle cx="9" cy="9" r="2.4" />
        <circle cx="23" cy="9" r="2.4" />
        <circle cx="9" cy="23" r="2.4" />
        <circle cx="23" cy="23" r="2.4" />
        <circle cx="16" cy="16" r="3.2" />
      </g>
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span
      className={cn('inline-flex items-center gap-2 font-semibold tracking-[0.14em]', className)}
    >
      <LogoMark />
      <span aria-hidden="true">NEXUS</span>
    </span>
  );
}
