'use client';

import { forwardRef, type KeyboardEvent } from 'react';
import type { RichTextDoc } from '@nexus/shared';
import { RichTextEditor, type RichTextEditorHandle } from '@/components/editor';
import { useT } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils/cn';

export interface ChatEditorProps {
  orgId: string;
  initialValue?: RichTextDoc | null;
  placeholder: string;
  ariaLabel: string;
  /** Enter (without Shift) — send / save. */
  onSubmit: () => void;
  onEscape?: () => void;
  /** ArrowUp in an empty editor (edit the last message). Return true when handled. */
  onArrowUpEmpty?: () => boolean;
  onChange?: (doc: RichTextDoc) => void;
  autoFocus?: boolean;
  disabled?: boolean;
  className?: string;
}

/** True while the @mention popup shows options (Enter / arrows then belong to it). */
function suggestionHasOptions(label: string): boolean {
  if (typeof document === 'undefined') return false;
  for (const lb of document.querySelectorAll('[role="listbox"]')) {
    if (lb.getAttribute('aria-label') === label && lb.querySelector('[role="option"]')) return true;
  }
  return false;
}

/**
 * The shared rich text editor configured for chat: minimal formatting, @mentions, Enter to send
 * and Shift+Enter for a line break (the editor's own Shift+Enter hard break). Key handling runs
 * in the capture phase, before ProseMirror, and yields to the mention popup while it is open.
 */
export const ChatEditor = forwardRef<RichTextEditorHandle, ChatEditorProps>(function ChatEditor(
  {
    orgId,
    initialValue,
    placeholder,
    ariaLabel,
    onSubmit,
    onEscape,
    onArrowUpEmpty,
    onChange,
    autoFocus,
    disabled,
    className,
  },
  ref,
) {
  const t = useT();
  const onKeyDownCapture = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    const popup = suggestionHasOptions(t('editor.mentionLabel'));
    if (e.key === 'Enter' && !e.shiftKey && !e.altKey && !popup) {
      e.preventDefault();
      e.stopPropagation();
      onSubmit();
    } else if (e.key === 'Escape' && onEscape && !popup) {
      e.preventDefault();
      e.stopPropagation();
      onEscape();
    } else if (e.key === 'ArrowUp' && onArrowUpEmpty && !popup) {
      const editable = (e.target as HTMLElement).closest('[contenteditable="true"]');
      if (editable && !editable.textContent?.trim() && onArrowUpEmpty()) {
        e.preventDefault();
        e.stopPropagation();
      }
    }
  };
  return (
    <div onKeyDownCapture={onKeyDownCapture} className={cn('min-w-0 flex-1', className)}>
      <RichTextEditor
        ref={ref}
        value={initialValue ?? undefined}
        onChange={onChange}
        variant="minimal"
        // Message bodies are plain text with Markdown-style marks (logic/body.ts): offer only
        // the marks that survive the round trip.
        markSet="markdown"
        orgId={orgId}
        placeholder={placeholder}
        ariaLabel={ariaLabel}
        autoFocus={autoFocus}
        editable={!disabled}
        contentClassName="min-h-6! max-h-48 overflow-y-auto px-1 py-1.5 [&>*+*]:mt-1!"
      />
    </div>
  );
});
