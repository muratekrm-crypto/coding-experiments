'use client';

import { SendHorizontal } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { LIMITS, type RichTextDoc } from '@nexus/shared';
import { AttachButton, AttachmentUploader, useAttachmentUploads } from '@/components/conversation';
import type { RichTextEditorHandle } from '@/components/editor';
import { IconButton } from '@/components/ui/button';
import { toast } from '@/components/ui/toast';
import type { Attachment } from '@/lib/api/attachments';
import { useT } from '@/lib/i18n/provider';
import { useRealtime } from '@/lib/realtime/provider';
import { ChatEditor } from './chat-editor';
import { docToBody } from './logic/body';
import { createThrottle, TYPING_SEND_INTERVAL_MS } from './logic/typing';

export interface ComposerProps {
  orgId: string;
  channelId: string;
  threadRootId?: string | null;
  /** Room that receives typing signals (the channel room). */
  room: string;
  placeholder: string;
  onSend: (input: { body: string; attachments: Attachment[] }) => void;
  /** ArrowUp in an empty composer; return true when a message went into edit mode. */
  onEditLast?: () => boolean;
  autoFocus?: boolean;
  /** Changing this value focuses the composer (e.g. after closing an inline editor). */
  focusSignal?: number;
}

const draftKey = (orgId: string, channelId: string, threadRootId?: string | null) =>
  `nx-chat-draft:${orgId}:${channelId}:${threadRootId ?? 'main'}`;

function loadDraft(key: string): RichTextDoc | null {
  try {
    const raw = sessionStorage.getItem(key);
    const parsed = raw ? (JSON.parse(raw) as RichTextDoc) : null;
    return parsed?.type === 'doc' ? parsed : null;
  } catch {
    return null;
  }
}

function saveDraft(key: string, doc: RichTextDoc | null): void {
  try {
    if (doc && docToBody(doc)) sessionStorage.setItem(key, JSON.stringify(doc));
    else sessionStorage.removeItem(key);
  } catch {
    /* storage unavailable or full */
  }
}

/**
 * Message composer: rich text with @mentions, Enter to send, Shift+Enter for a new line, ↑ to
 * edit the last message, attachments (picker / drop / paste), throttled typing signals and a
 * per-conversation draft kept in sessionStorage.
 */
export function Composer({
  orgId,
  channelId,
  threadRootId,
  room,
  placeholder,
  onSend,
  onEditLast,
  autoFocus,
  focusSignal,
}: ComposerProps) {
  const t = useT();
  const realtime = useRealtime();
  const editor = useRef<RichTextEditorHandle>(null);
  const uploads = useAttachmentUploads({ orgId });
  const key = draftKey(orgId, channelId, threadRootId);
  const [initial] = useState(() => (typeof window === 'undefined' ? null : loadDraft(key)));
  const throttle = useMemo(() => createThrottle(TYPING_SEND_INTERVAL_MS), []);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (focusSignal) editor.current?.focus();
  }, [focusSignal]);

  useEffect(
    () => () => {
      if (saveTimer.current) {
        clearTimeout(saveTimer.current);
        saveDraft(key, editor.current?.getJSON() ?? null);
      }
    },
    [key],
  );

  const onChange = (doc: RichTextDoc) => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      saveTimer.current = null;
      saveDraft(key, doc);
    }, 400);
    if (docToBody(doc) && throttle.take()) realtime.send({ type: 'typing', room });
  };

  const submit = () => {
    if (uploads.busy) {
      toast.message(t('chat.composer.waitForUploads'));
      return;
    }
    const attachments = uploads.ready;
    let body = docToBody(editor.current?.getJSON());
    if (!body && attachments.length === 0) return;
    if (!body) body = attachments.map((a) => a.filename).join(', ');
    if (body.length > LIMITS.messageMax) {
      toast.error(t('chat.composer.tooLong', { max: LIMITS.messageMax }));
      return;
    }
    editor.current?.clear();
    uploads.clear();
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = null;
    saveDraft(key, null);
    throttle.reset();
    onSend({ body, attachments });
  };

  return (
    <div>
      <AttachmentUploader
        controller={uploads}
        className="rounded-lg border border-border bg-surface focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/25"
      >
        <div className="flex items-end gap-1 p-1">
          <AttachButton controller={uploads} />
          <ChatEditor
            ref={editor}
            orgId={orgId}
            initialValue={initial}
            placeholder={placeholder}
            ariaLabel={placeholder}
            onSubmit={submit}
            onArrowUpEmpty={onEditLast}
            onChange={onChange}
            autoFocus={autoFocus}
          />
          <IconButton
            label={t('chat.composer.send')}
            size="icon-sm"
            variant="primary"
            onMouseDown={(e) => e.preventDefault()}
            onClick={submit}
            icon={<SendHorizontal className="h-4 w-4" />}
          />
        </div>
      </AttachmentUploader>
      <p className="mt-1 hidden px-1 text-[11px] text-fg-subtle md:block">
        {t('chat.composer.hint')}
      </p>
    </div>
  );
}
