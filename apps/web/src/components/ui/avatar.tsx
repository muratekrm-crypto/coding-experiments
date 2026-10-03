import { cn } from '@/lib/utils/cn';

const PALETTE = [
  '#4f4fc4',
  '#0f766e',
  '#b45309',
  '#be185d',
  '#1d4ed8',
  '#7c3aed',
  '#15803d',
  '#c2410c',
];

function hash(value: string): number {
  let h = 0;
  for (let i = 0; i < value.length; i++) h = (h * 31 + value.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters =
    parts.length >= 2
      ? `${parts[0]![0]}${parts[parts.length - 1]![0]}`
      : (parts[0] ?? '?').slice(0, 2);
  return letters.toUpperCase();
}

/** User avatar: image when available, otherwise deterministic-colored initials. */
export function Avatar({
  name,
  src,
  id,
  size = 24,
  className,
  decorative = false,
}: {
  name: string;
  src?: string | null;
  id?: string;
  size?: number;
  className?: string;
  /** When the name is already rendered next to the avatar, hide it from assistive tech. */
  decorative?: boolean;
}) {
  const style = { width: size, height: size, fontSize: Math.max(9, Math.round(size * 0.42)) };
  const a11y = decorative
    ? { 'aria-hidden': true as const }
    : { role: 'img' as const, 'aria-label': name };
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- arbitrary user avatar hosts; no optimization needed
      <img
        src={src}
        alt={decorative ? '' : name}
        width={size}
        height={size}
        style={style}
        className={cn('shrink-0 rounded-full object-cover', className)}
        referrerPolicy="no-referrer"
      />
    );
  }
  return (
    <span
      {...a11y}
      style={{ ...style, background: PALETTE[hash(id ?? name) % PALETTE.length] }}
      className={cn(
        'inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold text-white',
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}
