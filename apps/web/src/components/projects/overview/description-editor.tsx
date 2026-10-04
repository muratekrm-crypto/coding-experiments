'use client';

import { useEffect, useRef, useState } from 'react';
import type { RichTextDoc } from '@nexus/shared';
import { RichTextEditor, RichTextView } from '@/components/editor';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { useCurrentProject } from '../project-shell';

export const DESCRIPTION_SAVE_DELAY = 800;

type SaveState = 'idle' | 'pending' | 'saving' | 'saved' | 'error';

/** Structural equality of two rich text documents (null = no description). */
export function sameDoc(a: unknown, b: unknown): boolean {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}

/**
 * Project description: rich text saved automatically (debounced) while typing, and flushed
 * immediately on blur or when leaving the page. Remote changes apply while the editor is not
 * focused (RichTextEditor contract).
 */
export function DescriptionEditor() {
  const t = useT();
  const { org } = useOrg();
  const { project, canEdit, update } = useCurrentProject();
  const [state, setState] = useState<SaveState>('idle');
  const pending = useRef<RichTextDoc | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touched = useRef(false);
  const updateRef = useRef(update);

  const flush = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const doc = pending.current;
    if (!doc) return;
    pending.current = null;
    setState('saving');
    void updateRef.current({ description: doc }).then((res) => setState(res ? 'saved' : 'error'));
  };
  const flushRef = useRef(flush);
  useEffect(() => {
    updateRef.current = update;
    flushRef.current = flush;
  });

  // Leaving the page (tab switch) must not drop the last keystrokes.
  useEffect(() => () => flushRef.current(), []);

  if (!canEdit) {
    return (
      <RichTextView
        doc={project.description as RichTextDoc | null}
        emptyFallback={
          <p className="text-sm text-fg-muted">{t('projects.overview.noDescription')}</p>
        }
      />
    );
  }

  return (
    // Edits count only once the user focused the editor: extensions may normalize the stored
    // document on mount (an update event nobody typed), which must not trigger a save.
    <div
      className="flex flex-col gap-1"
      onFocusCapture={() => {
        touched.current = true;
      }}
    >
      <RichTextEditor
        value={project.description as RichTextDoc | null}
        orgId={org.organizationId}
        ariaLabel={t('projects.overview.descriptionLabel')}
        placeholder={t('projects.overview.descriptionPlaceholder')}
        onChange={(doc) => {
          if (!touched.current || sameDoc(doc, project.description)) return;
          pending.current = doc;
          setState('pending');
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(flush, DESCRIPTION_SAVE_DELAY);
        }}
        onBlur={() => flush()}
        className="min-h-24 rounded-md px-1 py-1 hover:bg-surface-hover/40 focus-within:bg-transparent"
      />
      <p role="status" className="h-4 text-xs text-fg-subtle">
        {state === 'pending' || state === 'saving'
          ? t('projects.overview.saving')
          : state === 'saved'
            ? t('projects.overview.saved')
            : state === 'error'
              ? t('projects.overview.saveFailed')
              : ''}
      </p>
    </div>
  );
}
