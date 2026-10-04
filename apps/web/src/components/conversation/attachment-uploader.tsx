'use client';

import { AlertCircle, Paperclip, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { IconButton } from '@/components/ui/button';
import { ATTACHMENT_ACCEPT, ATTACHMENT_MAX_BYTES } from '@/lib/api/attachments';
import { useI18n } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils/cn';
import { formatBytes } from './format';
import type { AttachmentUploadsController, UploadItem } from './use-attachment-uploads';

export interface AttachmentUploaderProps {
  /** From `useAttachmentUploads`. */
  controller: AttachmentUploadsController;
  /** The drop / paste target (typically the editor). */
  children?: ReactNode;
  className?: string;
  disabled?: boolean;
}

function filesFrom(list: DataTransfer | null): File[] {
  if (!list) return [];
  return Array.from(list.files ?? []);
}

/**
 * Wraps a composer: accepts files by drag & drop and paste, renders the hidden file input
 * used by `controller.openPicker()`, and lists uploads with progress, cancel and errors.
 */
export function AttachmentUploader({
  controller,
  children,
  className,
  disabled,
}: AttachmentUploaderProps) {
  const { t } = useI18n();
  const { add, items, cancel, registerInput } = controller;
  const [dragging, setDragging] = useState(false);
  const hasFiles = (e: React.DragEvent) =>
    Array.from(e.dataTransfer?.types ?? []).includes('Files');

  return (
    <div
      className={cn('relative', className)}
      onDragEnter={(e) => {
        if (disabled || !hasFiles(e)) return;
        e.preventDefault();
        setDragging(true);
      }}
      onDragOver={(e) => {
        if (disabled || !hasFiles(e)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={(e) => {
        setDragging(false);
        if (disabled) return;
        const files = filesFrom(e.dataTransfer);
        if (files.length) {
          e.preventDefault();
          add(files);
        }
      }}
      onPaste={(e) => {
        if (disabled) return;
        const files = filesFrom(e.clipboardData);
        if (files.length) {
          e.preventDefault();
          add(files);
        }
      }}
    >
      <input
        ref={registerInput}
        type="file"
        multiple
        hidden
        accept={ATTACHMENT_ACCEPT}
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          add(Array.from(e.target.files ?? []));
          e.target.value = '';
        }}
      />
      {children}
      {items.length > 0 ? <UploadQueue items={items} onCancel={cancel} /> : null}
      {dragging ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-lg border-2 border-dashed border-accent bg-accent-soft/90 text-sm font-medium text-accent"
        >
          {t('chat.attachments.dropHere')}
        </div>
      ) : null}
      <span className="sr-only" aria-live="polite">
        {dragging ? t('chat.attachments.dropHere') : ''}
      </span>
    </div>
  );
}

/** A paperclip button that opens the file picker of an `AttachmentUploader`. */
export function AttachButton({
  controller,
  disabled,
}: {
  controller: AttachmentUploadsController;
  disabled?: boolean;
}) {
  const { t } = useI18n();
  return (
    <IconButton
      label={t('chat.attachments.attach')}
      size="icon-sm"
      disabled={disabled}
      onClick={controller.openPicker}
      icon={<Paperclip className="h-4 w-4" />}
    />
  );
}

function UploadQueue({
  items,
  onCancel,
}: {
  items: readonly UploadItem[];
  onCancel: (localId: string) => void;
}) {
  const { t, locale } = useI18n();
  const errorText = (item: UploadItem): string => {
    switch (item.error) {
      case 'too_large':
        return t('chat.attachments.errors.tooLarge', {
          max: formatBytes(ATTACHMENT_MAX_BYTES, locale),
        });
      case 'unsupported_type':
        return t('chat.attachments.errors.unsupported');
      case 'empty':
        return t('chat.attachments.errors.empty');
      case 'network':
        return t('chat.attachments.errors.network');
      default:
        return t('chat.attachments.errors.failed');
    }
  };
  return (
    <ul aria-label={t('chat.attachments.uploads')} className="flex flex-wrap gap-2 px-2 pb-2">
      {items.map((item) => (
        <li
          key={item.localId}
          className={cn(
            'flex max-w-full items-center gap-2 rounded-md border px-2 py-1 text-xs',
            item.status === 'error'
              ? 'border-danger/50 bg-danger-soft'
              : 'border-border bg-surface-2',
          )}
        >
          {item.status === 'error' ? (
            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-danger" aria-hidden="true" />
          ) : (
            <Paperclip className="h-3.5 w-3.5 shrink-0 text-fg-muted" aria-hidden="true" />
          )}
          <span className="min-w-0">
            <span className="block max-w-48 truncate font-medium">{item.name}</span>
            {item.status === 'error' ? (
              <span role="alert" className="block text-danger">
                {errorText(item)}
              </span>
            ) : (
              <span className="block text-fg-muted">{formatBytes(item.size, locale)}</span>
            )}
          </span>
          {item.status === 'uploading' ? (
            <span
              role="progressbar"
              aria-label={t('chat.attachments.uploading', { name: item.name })}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(item.progress * 100)}
              className="h-1.5 w-16 overflow-hidden rounded-full bg-border"
            >
              <span
                className="block h-full bg-accent transition-[width]"
                style={{ width: `${Math.round(item.progress * 100)}%` }}
              />
            </span>
          ) : null}
          <IconButton
            size="icon-sm"
            className="h-6 w-6"
            label={
              item.status === 'uploading'
                ? t('chat.attachments.cancel', { name: item.name })
                : t('chat.attachments.remove', { name: item.name })
            }
            onClick={() => onCancel(item.localId)}
            icon={<X className="h-3.5 w-3.5" />}
          />
        </li>
      ))}
    </ul>
  );
}
