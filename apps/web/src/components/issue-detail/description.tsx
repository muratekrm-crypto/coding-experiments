'use client';

import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Check, CloudOff, Loader2 } from 'lucide-react';
import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import type { RichTextDoc, RichTextNode } from '@nexus/shared';
import { RichTextEditor, RichTextView, type RichTextEditorHandle } from '@/components/editor';
import { Button } from '@/components/ui/button';
import { ApiError, http, orgPath } from '@/lib/api/client';
import { scheduleIssueRefresh, writeIssue, type Issue } from '@/lib/api/issues';
import { useT } from '@/lib/i18n/provider';
import {
  DescriptionAutosave,
  type AutosaveSnapshot,
  type SaveResult,
} from './description-autosave';

/**
 * Issue description: the full rich text editor (slash commands, @mentions) with debounced
 * autosave under optimistic concurrency. A conflicting edit by someone else keeps the user's
 * text and offers "Load their version" / "Keep mine".
 */
export function IssueDescription({
  orgId,
  issue,
  canEdit,
}: {
  orgId: string;
  issue: Issue;
  canEdit: boolean;
}) {
  const t = useT();
  const qc = useQueryClient();
  const labelId = useId();
  const statusId = useId();
  const [autosave] = useState(
    () =>
      new DescriptionAutosave(
        { version: issue.version, description: issue.description },
        {
          save: async (description, version): Promise<SaveResult> => {
            try {
              const res = await http.patch<{ data: Issue }>(orgPath(orgId, 'issues', issue.id), {
                description,
                version,
              });
              writeIssue(qc, orgId, res.data);
              scheduleIssueRefresh(qc, orgId, 600);
              return {
                kind: 'ok',
                issue: { version: res.data.version, description: res.data.description },
              };
            } catch (err) {
              const current = (
                err instanceof ApiError &&
                err.code === 'version_conflict' &&
                typeof err.details === 'object'
                  ? (err.details as { current?: Issue }).current
                  : undefined
              ) as Issue | undefined;
              if (current) {
                writeIssue(qc, orgId, current);
                return {
                  kind: 'conflict',
                  current: { version: current.version, description: current.description },
                };
              }
              return {
                kind: 'error',
                message: err instanceof ApiError ? err.message : t('common.unknownError'),
              };
            }
          },
        },
      ),
  );
  const snap = useSyncExternalStore(autosave.subscribe, autosave.getSnapshot, autosave.getSnapshot);
  const editing = useRef(false);
  const editor = useRef<RichTextEditorHandle>(null);

  // Server copy changed (realtime refresh, other edits): keep the autosave base in sync.
  useEffect(() => {
    autosave.serverChanged({ version: issue.version, description: issue.description });
  }, [autosave, issue.version, issue.description]);

  // Save pending text when leaving the page or hiding the tab.
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') void autosave.flush();
    };
    document.addEventListener('visibilitychange', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      void autosave.flush();
    };
  }, [autosave]);

  // New server text (reload, someone else's edit while I have nothing unsaved) replaces the
  // content even while the editor has focus; focus and cursor are kept. (Other value changes
  // follow the RichTextEditor contract: applied when not focused or on blur.)
  useEffect(() => {
    if (snap.resetSignal > 0) editor.current?.setContent(autosave.content);
  }, [autosave, snap.resetSignal]);

  const content = (snap.draft ?? issue.description) as RichTextDoc | null;

  return (
    <section aria-labelledby={labelId} className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <h2 id={labelId} className="text-sm font-medium text-fg-muted">
          {t('issues.detail.description.label')}
        </h2>
        {canEdit ? (
          <SaveStatus id={statusId} snap={snap} onRetry={() => void autosave.retry()} />
        ) : null}
      </div>
      {snap.status === 'conflict' ? (
        <div
          role="alert"
          className="flex flex-col gap-2 rounded-md border border-warning/50 bg-warning-soft px-3 py-2 text-sm"
        >
          <p className="flex items-center gap-2 font-medium text-fg">
            <AlertTriangle aria-hidden="true" className="h-4 w-4 shrink-0 text-warning" />
            {t('issues.detail.description.conflictTitle')}
          </p>
          <p className="text-fg-muted">{t('issues.detail.description.conflictBody')}</p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => autosave.reload()}>
              {t('issues.detail.description.reload')}
            </Button>
            <Button size="sm" variant="primary" onClick={() => void autosave.overwrite()}>
              {t('issues.detail.description.overwrite')}
            </Button>
          </div>
        </div>
      ) : null}
      {canEdit ? (
        <div
          className="rounded-md px-1 -mx-1 focus-within:ring-2 focus-within:ring-accent/40"
          onFocus={() => {
            editing.current = true;
          }}
          onBlur={(e) => {
            if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
            editing.current = false;
          }}
        >
          <RichTextEditor
            ref={editor}
            variant="full"
            orgId={orgId}
            value={content}
            ariaLabel={t('issues.detail.description.label')}
            placeholder={t('issues.detail.description.placeholder')}
            // Programmatic transactions (initial normalization, remote content) are not edits.
            onChange={(doc) => {
              if (editing.current) autosave.change(doc);
            }}
            onBlur={() => void autosave.flush()}
            contentClassName="min-h-[6rem] py-1 text-sm"
          />
        </div>
      ) : (
        <RichTextView
          doc={content as RichTextNode | null}
          className="text-sm"
          emptyFallback={
            <p className="text-sm italic text-fg-muted">{t('issues.detail.description.empty')}</p>
          }
        />
      )}
    </section>
  );
}

function SaveStatus({
  id,
  snap,
  onRetry,
}: {
  id: string;
  snap: AutosaveSnapshot;
  onRetry: () => void;
}) {
  const t = useT();
  let body: React.ReactNode = null;
  switch (snap.status) {
    case 'saving':
      body = (
        <>
          <Loader2 aria-hidden="true" className="h-3.5 w-3.5 motion-safe:animate-spin" />
          {t('issues.detail.description.saving')}
        </>
      );
      break;
    case 'saved':
      body = (
        <>
          <Check aria-hidden="true" className="h-3.5 w-3.5" />
          {t('issues.detail.description.saved')}
        </>
      );
      break;
    case 'dirty':
    case 'conflict':
      body = t('issues.detail.description.unsaved');
      break;
    case 'error':
      body = (
        <>
          <CloudOff aria-hidden="true" className="h-3.5 w-3.5 text-danger" />
          <span className="text-danger">
            {t('issues.detail.description.error', { message: snap.error ?? '' })}
          </span>
          <Button size="sm" variant="ghost" onClick={onRetry}>
            {t('issues.detail.description.retry')}
          </Button>
        </>
      );
      break;
    default:
      body = null;
  }
  return (
    <p id={id} role="status" className="flex min-h-7 items-center gap-1.5 text-xs text-fg-muted">
      {body}
    </p>
  );
}
