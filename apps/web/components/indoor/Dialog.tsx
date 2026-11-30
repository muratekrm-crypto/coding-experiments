'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { useI18n } from '@/lib/i18n';
import { Icon } from '@/lib/icons';

/**
 * A modal dialog that is modal in fact: the browser's own `<dialog>`, opened
 * with `showModal()`. Everything behind it is inert, Tab stays inside it,
 * Escape closes it, and focus goes back to whatever opened it.
 *
 * `sample` repeats the "sample data" label inside the dialog, because the
 * banner on the page is dimmed behind it.
 */
export function Dialog({ title, sample = false, onClose, children }: { title: string; sample?: boolean; onClose: () => void; children: ReactNode }) {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const opener = document.activeElement as HTMLElement | null;
    if (!dialog.open) dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
      if (opener && document.contains(opener)) opener.focus();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-labelledby={titleId}
      // Escape: let the app close it, so that its state and the screen agree.
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      // A click on the dimmed backdrop lands on the dialog element itself.
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className="dialog-body">
        <h2 className="sheet-title" id={titleId}>
          <span>{title}</span>
          {sample && <span className="sample-tag" data-testid="dialog-sample-tag">{t('sampleBadge')}</span>}
          <button type="button" className="icon-button" aria-label={t('close')} onClick={onClose}>
            <Icon name="close" size={16} />
          </button>
        </h2>
        {children}
      </div>
    </dialog>
  );
}
