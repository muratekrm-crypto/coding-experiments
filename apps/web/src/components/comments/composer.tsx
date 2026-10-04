'use client';

import { useId, useRef, useState } from 'react';
import { extractPlainText, LIMITS, type RichTextDoc, type RichTextNode } from '@nexus/shared';
import { AttachButton, AttachmentUploader, useAttachmentUploads } from '@/components/conversation';
import { RichTextEditor, type RichTextEditorHandle } from '@/components/editor';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toast';
import { useT } from '@/lib/i18n/provider';
import type { CommentView } from './model';
import { useCommentsScope } from './scope';

function hasEmbedded(node: RichTextNode): boolean {
  if (node.type === 'image' || node.type === 'mention' || node.type === 'horizontalRule')
    return true;
  return node.content?.some(hasEmbedded) ?? false;
}

/** Mirrors the server's "Comment must not be empty" rule. */
export function isBlankDoc(doc: RichTextDoc | null | undefined): boolean {
  if (!doc) return true;
  return extractPlainText(doc).trim().length === 0 && !hasEmbedded(doc);
}

/** Validation of a comment about to be sent: null when it may be sent, else the message key. */
export function validateComment(
  doc: RichTextDoc | null | undefined,
  attachmentCount: number,
): 'empty' | 'tooLong' | null {
  if (isBlankDoc(doc) && attachmentCount === 0) return 'empty';
  if (doc && extractPlainText(doc, LIMITS.commentTextMax + 1).length > LIMITS.commentTextMax)
    return 'tooLong';
  return null;
}

/**
 * New comment / reply composer: rich text (minimal variant, @mentions), attachments (button,
 * drop, paste), Mod+Enter to send. Sending is optimistic: the editor clears at once and the
 * comment appears as "Sending…" (failed sends stay in the list with Retry).
 */
export function CommentComposer({
  parentId = null,
  autoFocus,
  label,
  placeholder,
  submitLabel,
  onCancel,
}: {
  parentId?: string | null;
  autoFocus?: boolean;
  label?: string;
  placeholder?: string;
  submitLabel?: string;
  /** Shows a Cancel button (reply composers); Escape also cancels. */
  onCancel?: () => void;
}) {
  const t = useT();
  const { orgId, target, controller, announce } = useCommentsScope();
  const editor = useRef<RichTextEditorHandle>(null);
  const uploads = useAttachmentUploads({ orgId });
  const [blank, setBlank] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const hintId = useId();
  const errorId = useId();

  const submit = () => {
    if (uploads.busy) {
      toast.message(t('comments.composer.waitForUploads'));
      return;
    }
    const doc = editor.current?.getJSON() ?? null;
    const problem = validateComment(doc, uploads.ready.length);
    if (problem === 'empty') {
      setError(t('comments.composer.empty'));
      return;
    }
    if (problem === 'tooLong') {
      setError(t('comments.composer.tooLong', { max: LIMITS.commentTextMax }));
      return;
    }
    const attachments = uploads.ready;
    editor.current?.clear();
    uploads.clear();
    setBlank(true);
    setError(null);
    void controller.create({ body: doc!, parentId, attachments }).then((created) => {
      announce(t(created ? 'comments.announce.posted' : 'comments.announce.failed'));
    });
    editor.current?.focus();
  };

  const canSend = !blank || uploads.ready.length > 0;
  return (
    <div
      data-comments-composer={target.id}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && onCancel && !e.defaultPrevented) {
          e.preventDefault();
          onCancel();
        }
      }}
    >
      <AttachmentUploader
        controller={uploads}
        className="rounded-lg border border-border bg-surface focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/25"
      >
        <RichTextEditor
          ref={editor}
          variant="minimal"
          orgId={orgId}
          autoFocus={autoFocus}
          ariaLabel={label ?? t('comments.composer.label')}
          placeholder={placeholder ?? t('comments.composer.placeholder')}
          onChange={(doc) => {
            setBlank(isBlankDoc(doc));
            if (error) setError(null);
          }}
          onSubmit={submit}
          contentClassName="max-h-[50vh] overflow-y-auto px-3 py-2 text-sm"
        />
        <div className="flex flex-wrap items-center gap-2 border-t border-border px-2 py-1.5">
          <AttachButton controller={uploads} />
          <p id={hintId} className="hidden flex-1 text-xs text-fg-subtle sm:block">
            {t('comments.composer.hint')}
          </p>
          <span className="flex-1 sm:hidden" />
          {onCancel ? (
            <Button size="sm" variant="ghost" onClick={onCancel}>
              {t('comments.composer.cancel')}
            </Button>
          ) : null}
          <Button
            size="sm"
            variant="primary"
            aria-describedby={error ? errorId : hintId}
            aria-disabled={!canSend || undefined}
            onMouseDown={(e) => e.preventDefault()}
            onClick={submit}
          >
            {submitLabel ?? t('comments.composer.submit')}
          </Button>
        </div>
      </AttachmentUploader>
      {error ? (
        <p id={errorId} role="alert" className="mt-1 text-xs text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Inline editor for one of my comments: Mod+Enter / Save, Escape / Cancel. */
export function CommentEditForm({ comment, onDone }: { comment: CommentView; onDone: () => void }) {
  const t = useT();
  const { orgId, controller, announce } = useCommentsScope();
  const editor = useRef<RichTextEditorHandle>(null);
  const [error, setError] = useState<string | null>(null);
  const errorId = useId();
  const hintId = useId();

  const save = () => {
    const doc = editor.current?.getJSON() ?? null;
    const problem = validateComment(doc, comment.attachments.length);
    if (problem) {
      setError(
        problem === 'empty'
          ? t('comments.composer.empty')
          : t('comments.composer.tooLong', { max: LIMITS.commentTextMax }),
      );
      return;
    }
    onDone();
    void controller.edit(comment.id, doc!).then((ok) => {
      if (ok) announce(t('comments.announce.saved'));
    });
  };

  return (
    <div
      className="mt-1"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && !e.defaultPrevented) {
          e.preventDefault();
          e.stopPropagation();
          onDone();
        }
      }}
    >
      <div className="rounded-lg border border-border bg-surface focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/25">
        <RichTextEditor
          ref={editor}
          variant="minimal"
          orgId={orgId}
          autoFocus
          value={comment.body as RichTextDoc | null}
          ariaLabel={t('comments.item.editLabel')}
          onSubmit={save}
          onChange={() => error && setError(null)}
          contentClassName="max-h-[50vh] overflow-y-auto px-3 py-2 text-sm"
        />
      </div>
      <div className="mt-1.5 flex flex-wrap items-center justify-end gap-2">
        <p id={hintId} className="mr-auto hidden text-xs text-fg-subtle sm:block">
          {t('comments.item.editHint')}
        </p>
        <Button size="sm" variant="ghost" onClick={onDone}>
          {t('comments.item.cancel')}
        </Button>
        <Button
          size="sm"
          variant="primary"
          aria-describedby={error ? errorId : hintId}
          onClick={save}
        >
          {t('comments.item.save')}
        </Button>
      </div>
      {error ? (
        <p id={errorId} role="alert" className="mt-1 text-xs text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
