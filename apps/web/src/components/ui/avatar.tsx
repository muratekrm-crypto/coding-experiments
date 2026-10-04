'use client';

import { cn } from '@/lib/cn';
import { initials } from '@/lib/format';
import { useI18n } from '@/lib/i18n';

const PALETTE = [
  '#5b5bd6',
  '#0d7d6c',
  '#b0450e',
  '#a3366f',
  '#1f6fb5',
  '#6e56cf',
  '#2f7d32',
  '#9a5b00',
];

function colorFor(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return PALETTE[Math.abs(h) % PALETTE.length] as string;
}

/** Only same-origin or https avatar URLs are rendered as images. */
function safeSrc(url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.startsWith('/') && !url.startsWith('//')) return url;
  try {
    return new URL(url).protocol === 'https:' ? url : null;
  } catch {
    return null;
  }
}

const SIZES = {
  xs: 'h-5 w-5 text-[9px]',
  sm: 'h-6 w-6 text-[10px]',
  md: 'h-8 w-8 text-xs',
  lg: 'h-12 w-12 text-base',
};

export function Avatar({
  user,
  size = 'sm',
  className,
  online,
  decorative = false,
}: {
  user: { id: string; name: string; avatarUrl?: string | null } | null | undefined;
  size?: keyof typeof SIZES;
  className?: string;
  online?: boolean;
  /** Set when the name is shown next to the avatar, so it is not announced twice. */
  decorative?: boolean;
}) {
  const { locale } = useI18n();
  const name = user?.name ?? '?';
  const src = safeSrc(user?.avatarUrl);
  return (
    <span className={cn('relative inline-flex shrink-0', className)}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- user avatars from arbitrary hosts; no optimizer needed
        <img
          src={src}
          alt={decorative ? '' : name}
          className={cn('rounded-full object-cover', SIZES[size])}
          referrerPolicy="no-referrer"
        />
      ) : (
        <span
          role={decorative ? undefined : 'img'}
          aria-label={decorative ? undefined : name}
          aria-hidden={decorative || undefined}
          className={cn(
            'inline-flex items-center justify-center rounded-full font-semibold text-white',
            SIZES[size],
          )}
          style={{ backgroundColor: user ? colorFor(user.id) : '#63636f' }}
        >
          {initials(name, locale)}
        </span>
      )}
      {online !== undefined ? (
        <span
          className={cn(
            'absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-canvas',
            online ? 'bg-success' : 'bg-border-strong',
          )}
          aria-hidden="true"
        />
      ) : null}
    </span>
  );
}
