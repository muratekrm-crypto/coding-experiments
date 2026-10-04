'use client';

import { Dialog as D } from 'radix-ui';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { useOptionalI18n } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils/cn';

/**
 * Modal dialog (Radix): focus trap, Escape to close, focus restoration, aria-modal and a
 * required accessible title. Bottom sheet on small screens.
 */
export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  className,
  hideTitle = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  className?: string;
  hideTitle?: boolean;
}) {
  const closeLabel = useOptionalI18n()?.t('common.close') ?? 'Close';
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 bg-black/40 data-[state=open]:animate-in" />
        <D.Content
          className={cn(
            'fixed z-50 flex max-h-[90dvh] flex-col overflow-hidden border border-border bg-surface shadow-card',
            'inset-x-0 bottom-0 rounded-t-xl sm:inset-auto sm:left-1/2 sm:top-[12vh] sm:w-[min(560px,calc(100vw-2rem))] sm:-translate-x-1/2 sm:rounded-xl',
            className,
          )}
        >
          <div
            className={cn(
              'flex items-start justify-between gap-4 border-b border-border px-4 py-3',
              hideTitle && 'sr-only',
            )}
          >
            <div>
              <D.Title className="text-base font-semibold">{title}</D.Title>
              {description ? (
                <D.Description className="mt-0.5 text-sm text-fg-muted">
                  {description}
                </D.Description>
              ) : null}
            </div>
            <D.Close
              className="rounded-md p-1 text-fg-muted hover:bg-surface-hover"
              aria-label={closeLabel}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </D.Close>
          </div>
          {!description ? (
            <D.Description className="sr-only">
              {typeof title === 'string' ? title : 'Dialog'}
            </D.Description>
          ) : null}
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">{children}</div>
          {footer ? (
            <div className="flex justify-end gap-2 border-t border-border px-4 py-3">{footer}</div>
          ) : null}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
