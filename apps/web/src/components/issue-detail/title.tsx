'use client';

import { useId, useRef, useState } from 'react';
import { LIMITS } from '@nexus/shared';
import { useIssueMutations, type Issue } from '@/lib/api/issues';
import { useT } from '@/lib/i18n/provider';

/** Single-line title text (typed or pasted newlines become spaces). */
export function normalizeTitle(raw: string): string {
  return raw.replace(/[\r\n\t]+/g, ' ').slice(0, LIMITS.titleMax);
}

/**
 * The issue title — the page's only h1. Editable inline: Enter (or leaving the field) saves,
 * Escape restores the saved title. Others' renames show whenever the field is not being edited.
 */
export function IssueTitle({ issue, canEdit }: { issue: Issue; canEdit: boolean }) {
  const t = useT();
  const m = useIssueMutations();
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const skipBlur = useRef(false);
  const hintId = useId();
  const errorId = useId();

  if (!canEdit) {
    return <h1 className="break-words text-2xl font-semibold leading-tight">{issue.title}</h1>;
  }

  const commit = () => {
    if (draft === null) return;
    const next = draft.trim();
    if (!next) {
      setError(t('issues.detail.title.required'));
      setDraft(null);
      return;
    }
    setDraft(null);
    setError(null);
    if (next !== issue.title) void m.update(issue, { title: next }).catch(() => undefined);
  };

  return (
    <div className="flex flex-col gap-1">
      <h1 className="sr-only">{issue.title}</h1>
      <textarea
        rows={1}
        value={draft ?? issue.title}
        aria-label={t('issues.detail.title.label')}
        aria-describedby={error ? `${errorId} ${hintId}` : hintId}
        aria-invalid={error ? true : undefined}
        maxLength={LIMITS.titleMax}
        spellCheck
        onChange={(e) => {
          setDraft(normalizeTitle(e.target.value));
          if (error) setError(null);
        }}
        onFocus={() => {
          skipBlur.current = false;
        }}
        onBlur={() => {
          if (skipBlur.current) {
            skipBlur.current = false;
            return;
          }
          commit();
        }}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === 'Enter') {
            e.preventDefault();
            commit();
            skipBlur.current = true;
            e.currentTarget.blur();
          } else if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            skipBlur.current = true;
            setDraft(null);
            setError(null);
            e.currentTarget.blur();
          }
        }}
        className="w-full resize-none overflow-hidden rounded-md bg-transparent px-1 -mx-1 text-2xl font-semibold leading-tight text-fg outline-none [field-sizing:content] hover:bg-surface-hover focus-visible:bg-surface focus-visible:ring-2 focus-visible:ring-accent"
      />
      <span id={hintId} className="sr-only">
        {t('issues.detail.title.hint')}
      </span>
      {error ? (
        <p id={errorId} role="alert" className="text-xs text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
