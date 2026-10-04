'use client';

import { Slot } from 'radix-ui';
import { forwardRef } from 'react';
import { cn } from '@/lib/cn';
import { Spinner } from './misc';

const VARIANTS = {
  primary: 'bg-accent text-accent-fg hover:bg-accent-hover shadow-sm',
  secondary: 'bg-surface-2 text-fg hover:bg-surface-3 border border-border',
  outline: 'border border-border-strong text-fg hover:bg-surface-2',
  ghost: 'text-muted hover:bg-surface-2 hover:text-fg',
  danger: 'bg-danger text-white hover:opacity-90 dark:text-canvas',
  link: 'text-accent underline-offset-2 hover:underline px-0 h-auto',
} as const;

const SIZES = {
  sm: 'h-7 px-2.5 text-[13px] gap-1.5 rounded-md',
  md: 'h-8 px-3 text-sm gap-2 rounded-md',
  lg: 'h-10 px-4 text-sm gap-2 rounded-lg',
  icon: 'h-8 w-8 rounded-md justify-center',
  'icon-sm': 'h-7 w-7 rounded-md justify-center',
} as const;

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof VARIANTS;
  size?: keyof typeof SIZES;
  loading?: boolean;
  asChild?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    className,
    variant = 'secondary',
    size = 'md',
    loading = false,
    asChild,
    disabled,
    children,
    type,
    ...props
  },
  ref,
) {
  const classes = cn(
    'inline-flex shrink-0 select-none items-center font-medium whitespace-nowrap transition-colors',
    'disabled:pointer-events-none disabled:opacity-50',
    VARIANTS[variant],
    SIZES[size],
    className,
  );
  if (asChild) {
    return (
      <Slot.Root ref={ref} className={classes} {...props}>
        {children}
      </Slot.Root>
    );
  }
  return (
    <button
      ref={ref}
      type={type ?? 'button'}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <Spinner className="h-3.5 w-3.5" /> : null}
      {children}
    </button>
  );
});

/** Icon-only button: `label` is required and becomes the accessible name. */
export const IconButton = forwardRef<
  HTMLButtonElement,
  Omit<ButtonProps, 'size' | 'children'> & {
    label: string;
    size?: 'icon' | 'icon-sm';
    children: React.ReactNode;
  }
>(function IconButton({ label, size = 'icon', variant = 'ghost', children, ...props }, ref) {
  return (
    <Button ref={ref} size={size} variant={variant} aria-label={label} title={label} {...props}>
      {children}
    </Button>
  );
});
