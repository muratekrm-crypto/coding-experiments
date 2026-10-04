'use client';

import { Dialog as D } from 'radix-ui';
import { X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useT } from '@/lib/i18n';

export const Dialog = D.Root;
export const DialogTrigger = D.Trigger;
export const DialogClose = D.Close;

/**
 * Modal dialog. Radix traps focus, restores it on close, closes on Escape and labels
 * the dialog with its title (required for screen readers).
 */
export function DialogContent({
  title,
  description,
  hideTitle = false,
  className,
  children,
  onOpenAutoFocus,
}: {
  title: string;
  description?: string;
  hideTitle?: boolean;
  className?: string;
  children: React.ReactNode;
  onOpenAutoFocus?: (e: Event) => void;
}) {
  const t = useT();
  return (
    <D.Portal>
      <D.Overlay className="fixed inset-0 z-50 bg-overlay" />
      <D.Content
        className={cn(
          'fixed left-1/2 top-[12vh] z-50 flex max-h-[80vh] w-[min(560px,calc(100vw-2rem))] -translate-x-1/2 flex-col',
          'rounded-xl border border-border bg-canvas shadow-pop focus:outline-none',
          className,
        )}
        onOpenAutoFocus={(e) => {
          if (onOpenAutoFocus) return onOpenAutoFocus(e);
          // Prefer the field marked data-autofocus over the first focusable element.
          const target = (e.currentTarget as HTMLElement | null)?.querySelector<HTMLElement>(
            '[data-autofocus]',
          );
          if (target) {
            e.preventDefault();
            target.focus();
          }
        }}
        {...(description ? {} : { 'aria-describedby': undefined })}
      >
        <div
          className={cn('flex items-start justify-between gap-4 px-5 pt-4', hideTitle && 'sr-only')}
        >
          <div>
            <D.Title className="text-base font-semibold text-fg">{title}</D.Title>
            {description ? (
              <D.Description className="mt-1 text-sm text-muted">{description}</D.Description>
            ) : null}
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
        <D.Close
          className="absolute right-3 top-3 rounded-md p-1 text-muted hover:bg-surface-2 hover:text-fg"
          aria-label={t('common.close')}
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </D.Close>
      </D.Content>
    </D.Portal>
  );
}

export function DialogFooter({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        '-mx-5 -mb-4 mt-4 flex justify-end gap-2 border-t border-border px-5 py-3',
        className,
      )}
    >
      {children}
    </div>
  );
}
