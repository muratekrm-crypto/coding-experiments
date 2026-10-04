'use client';

import { AlertDialog as A } from 'radix-ui';
import { createContext, useCallback, useContext, useRef, useState } from 'react';
import { useT } from '@/lib/i18n';
import { Button } from './button';

interface ConfirmOptions {
  title: string;
  description?: string;
  confirmLabel?: string;
  danger?: boolean;
}

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;
const ConfirmContext = createContext<ConfirmFn | null>(null);

/** `const confirm = useConfirm(); if (await confirm({...})) …` — an accessible alertdialog. */
export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const t = useT();
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<((v: boolean) => void) | null>(null);
  const confirm = useCallback<ConfirmFn>(
    (opts) =>
      new Promise<boolean>((resolve) => {
        resolver.current = resolve;
        setOptions(opts);
      }),
    [],
  );
  const close = (value: boolean) => {
    resolver.current?.(value);
    resolver.current = null;
    setOptions(null);
  };
  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <A.Root open={options !== null} onOpenChange={(open) => !open && close(false)}>
        <A.Portal>
          <A.Overlay className="fixed inset-0 z-[70] bg-overlay" />
          <A.Content className="fixed left-1/2 top-[20vh] z-[70] w-[min(440px,calc(100vw-2rem))] -translate-x-1/2 rounded-xl border border-border bg-canvas p-5 shadow-pop">
            <A.Title className="text-base font-semibold">{options?.title}</A.Title>
            {options?.description ? (
              <A.Description className="mt-2 text-sm text-muted">
                {options.description}
              </A.Description>
            ) : null}
            <div className="mt-5 flex justify-end gap-2">
              <A.Cancel asChild>
                <Button variant="secondary">{t('common.cancel')}</Button>
              </A.Cancel>
              <A.Action asChild>
                <Button
                  variant={options?.danger ? 'danger' : 'primary'}
                  onClick={() => close(true)}
                >
                  {options?.confirmLabel ?? t('common.confirm')}
                </Button>
              </A.Action>
            </div>
          </A.Content>
        </A.Portal>
      </A.Root>
    </ConfirmContext.Provider>
  );
}

export function useConfirm(): ConfirmFn {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error('useConfirm must be used inside ConfirmProvider');
  return ctx;
}
