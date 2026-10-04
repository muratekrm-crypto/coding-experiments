'use client';

import { useEffect, useRef, useState } from 'react';
import { LIMITS } from '@nexus/shared';
import { toast } from '@/components/ui/toast';
import { ApiError } from '@/lib/api/client';
import { useUpdateDocument, type DocumentDetail } from '@/lib/api/docs';
import { useT } from '@/lib/i18n/provider';
import { IconPicker } from './icon-picker';

export const TITLE_SAVE_DELAY_MS = 600;

/** Normalizes typed / pasted title text (single line, bounded). */
export function normalizeTitleInput(raw: string): string {
  return raw.replace(/[\r\n\t]+/g, ' ').slice(0, LIMITS.titleMax);
}

/**
 * The page title (the page's only h1) and icon. Editable titles save after a short pause
 * (debounced PATCH) and on blur; Enter moves into the body. Others' renames arrive through the
 * doc room and show whenever the field is not being edited.
 */
export function DocTitle({
  doc,
  canEdit,
  onEnter,
}: {
  doc: Pick<DocumentDetail, 'id' | 'title' | 'icon'>;
  canEdit: boolean;
  onEnter?: () => void;
}) {
  const t = useT();
  const update = useUpdateDocument(doc.id);
  const { mutate } = update;
  const [draft, setDraft] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<string | null>(null);
  const last = useRef(doc.title);

  const save = useRef<() => void>(() => undefined);
  useEffect(() => {
    save.current = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
      const value = pending.current;
      pending.current = null;
      if (value === null || value.trim() === last.current) return;
      last.current = value.trim();
      mutate(
        { title: value.trim() },
        {
          onError: (err) =>
            toast.error(err instanceof ApiError ? err.message : t('docs.page.titleSaveFailed')),
        },
      );
    };
  });
  // Flush a pending title when leaving the page.
  useEffect(() => () => save.current(), []);

  const title = doc.title || t('docs.untitled');
  if (!canEdit) {
    return (
      <div className="mb-6 flex items-start gap-3">
        {doc.icon ? (
          <span aria-hidden="true" className="text-4xl leading-tight">
            {doc.icon}
          </span>
        ) : null}
        <h1 className="break-words text-3xl font-bold leading-tight">{title}</h1>
      </div>
    );
  }
  const value = draft ?? doc.title;
  return (
    <div className="group mb-6 flex flex-col gap-1">
      <h1 className="sr-only">{title}</h1>
      <div className="flex min-h-7 items-center gap-2">
        <IconPicker
          value={doc.icon}
          label={t('docs.icon.choose')}
          onChange={(icon) => mutate({ icon })}
          trigger={
            doc.icon ? (
              <button
                type="button"
                aria-label={t('docs.icon.change')}
                className="rounded-md text-4xl leading-tight hover:bg-surface-hover"
              >
                {doc.icon}
              </button>
            ) : (
              <button
                type="button"
                className="rounded-md px-1.5 py-0.5 text-xs text-fg-subtle opacity-70 hover:bg-surface-hover hover:opacity-100 focus:opacity-100 group-hover:opacity-100"
              >
                {t('docs.icon.add')}
              </button>
            )
          }
        />
      </div>
      <textarea
        rows={1}
        value={value}
        aria-label={t('docs.page.titleLabel')}
        placeholder={t('docs.untitled')}
        maxLength={LIMITS.titleMax}
        spellCheck
        onChange={(e) => {
          const v = normalizeTitleInput(e.target.value);
          setDraft(v);
          pending.current = v;
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(() => save.current(), TITLE_SAVE_DELAY_MS);
        }}
        onBlur={() => {
          save.current();
          setDraft(null);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
            e.preventDefault();
            save.current();
            onEnter?.();
          }
        }}
        className="w-full resize-none overflow-hidden bg-transparent text-3xl font-bold leading-tight text-fg outline-none [field-sizing:content] placeholder:text-fg-subtle focus-visible:outline-none"
      />
    </div>
  );
}
