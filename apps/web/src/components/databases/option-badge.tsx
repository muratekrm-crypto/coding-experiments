import type { databasesContract as c } from '@nexus/shared/contracts';
import { cn } from '@/lib/utils/cn';

/**
 * Select option chips. Colors are categorical (both themes, AA contrast); the option name is
 * always shown as text, so color is never the only cue.
 */
export const OPTION_COLOR_CLASSES: Record<c.SelectOptionColor, string> = {
  default: 'bg-surface-2 text-fg border-border',
  gray: 'bg-zinc-100 text-zinc-800 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-100 dark:border-zinc-700',
  brown:
    'bg-amber-100 text-amber-900 border-amber-200 dark:bg-amber-950 dark:text-amber-100 dark:border-amber-900',
  orange:
    'bg-orange-100 text-orange-900 border-orange-200 dark:bg-orange-950 dark:text-orange-100 dark:border-orange-900',
  yellow:
    'bg-yellow-100 text-yellow-900 border-yellow-200 dark:bg-yellow-950 dark:text-yellow-100 dark:border-yellow-900',
  green:
    'bg-green-100 text-green-900 border-green-200 dark:bg-green-950 dark:text-green-100 dark:border-green-900',
  blue: 'bg-blue-100 text-blue-900 border-blue-200 dark:bg-blue-950 dark:text-blue-100 dark:border-blue-900',
  purple:
    'bg-purple-100 text-purple-900 border-purple-200 dark:bg-purple-950 dark:text-purple-100 dark:border-purple-900',
  pink: 'bg-pink-100 text-pink-900 border-pink-200 dark:bg-pink-950 dark:text-pink-100 dark:border-pink-900',
  red: 'bg-red-100 text-red-900 border-red-200 dark:bg-red-950 dark:text-red-100 dark:border-red-900',
};

/** Swatch dot for color pickers. */
export const OPTION_SWATCH: Record<c.SelectOptionColor, string> = {
  default: 'bg-zinc-300 dark:bg-zinc-600',
  gray: 'bg-zinc-500',
  brown: 'bg-amber-700',
  orange: 'bg-orange-500',
  yellow: 'bg-yellow-400',
  green: 'bg-green-600',
  blue: 'bg-blue-600',
  purple: 'bg-purple-600',
  pink: 'bg-pink-500',
  red: 'bg-red-600',
};

export function OptionBadge({
  name,
  color,
  className,
}: {
  name: string;
  color: c.SelectOptionColor;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex max-w-full items-center truncate rounded border px-1.5 py-px text-xs font-medium',
        OPTION_COLOR_CLASSES[color] ?? OPTION_COLOR_CLASSES.default,
        className,
      )}
    >
      <span className="truncate">{name}</span>
    </span>
  );
}
