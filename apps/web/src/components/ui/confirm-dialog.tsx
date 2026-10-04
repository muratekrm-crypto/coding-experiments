'use client';

import { useState, type ReactNode } from 'react';
import { useT } from '@/lib/i18n/provider';
import { Button } from './button';
import { Dialog } from './dialog';
import { Field } from './field';
import { Input } from './input';

/**
 * Confirmation for destructive actions. With `confirmText`, the user must type the value
 * (e.g. an org slug) before the action button enables — protects against accidental clicks.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  body,
  confirmLabel,
  confirmText,
  destructive = true,
  onConfirm,
  pending = false,
  confirmDisabled = false,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  body?: ReactNode;
  confirmLabel: string;
  confirmText?: string;
  destructive?: boolean;
  onConfirm: () => void;
  pending?: boolean;
  /** Keep the action disabled (e.g. until required inputs are filled). */
  confirmDisabled?: boolean;
  children?: ReactNode;
}) {
  const t = useT();
  const [typed, setTyped] = useState('');
  const ok = (!confirmText || typed === confirmText) && !confirmDisabled;
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) setTyped('');
        onOpenChange(o);
      }}
      title={title}
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t('common.cancel')}
          </Button>
          <Button
            variant={destructive ? 'danger' : 'primary'}
            disabled={!ok}
            loading={pending}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4 text-sm">
        {body ? <div className="text-fg-muted">{body}</div> : null}
        {destructive ? (
          <p className="font-medium text-danger">{t('common.confirmDestructive')}</p>
        ) : null}
        {children}
        {confirmText ? (
          <Field label={t('common.typeToConfirm', { value: confirmText })}>
            <Input
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
              spellCheck={false}
            />
          </Field>
        ) : null}
      </div>
    </Dialog>
  );
}
