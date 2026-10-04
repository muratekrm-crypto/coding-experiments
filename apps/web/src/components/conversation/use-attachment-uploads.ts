'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  deleteAttachment,
  precheckFile,
  uploadAttachment,
  UploadError,
  type Attachment,
  type UploadErrorCode,
} from '@/lib/api/attachments';

export interface UploadItem {
  localId: string;
  name: string;
  size: number;
  type: string;
  /** 0..1 */
  progress: number;
  status: 'uploading' | 'done' | 'error';
  error?: UploadErrorCode;
  /** Server-provided detail for unexpected failures. */
  errorMessage?: string;
  attachment?: Attachment;
}

export interface AttachmentUploadsController {
  items: UploadItem[];
  /** Validate and start uploading files (from the picker, a drop or a paste). */
  add: (files: Iterable<File>) => void;
  /** Abort an upload in flight, or discard a finished one (best-effort server delete). */
  cancel: (localId: string) => void;
  /** Forget all items without deleting them (call after they were linked, e.g. sent). */
  clear: () => void;
  /** Finished uploads, in the order they were added. */
  ready: Attachment[];
  /** Any upload still in flight. */
  busy: boolean;
  /** Open the system file picker (rendered by `AttachmentUploader`). */
  openPicker: () => void;
  /** Callback ref for the hidden file input (`AttachmentUploader` attaches it). */
  registerInput: (el: HTMLInputElement | null) => void;
}

export type Uploader = typeof uploadAttachment;

let seq = 0;

/**
 * Upload state for a composer: client-side prechecks (size / type, matching the server),
 * concurrent uploads with progress, cancel, and readable errors for 413 / 415 responses.
 */
export function useAttachmentUploads({
  orgId,
  maxFiles = 20,
  uploader = uploadAttachment,
}: {
  orgId: string;
  maxFiles?: number;
  uploader?: Uploader;
}): AttachmentUploadsController {
  const [items, setItems] = useState<UploadItem[]>([]);
  const controllers = useRef(new Map<string, AbortController>());
  const input = useRef<HTMLInputElement | null>(null);
  const registerInput = useCallback((el: HTMLInputElement | null) => {
    input.current = el;
  }, []);

  const update = useCallback((localId: string, patch: Partial<UploadItem>) => {
    setItems((list) => list.map((i) => (i.localId === localId ? { ...i, ...patch } : i)));
  }, []);

  const count = useRef(0);
  const latest = useRef<UploadItem[]>([]);
  useEffect(() => {
    count.current = items.length;
    latest.current = items;
  }, [items]);

  const start = useCallback(
    (localId: string, file: File) => {
      const ac = new AbortController();
      controllers.current.set(localId, ac);
      uploader(orgId, file, {
        signal: ac.signal,
        onProgress: (progress) => update(localId, { progress }),
      })
        .then((attachment) => update(localId, { status: 'done', progress: 1, attachment }))
        .catch((err: unknown) => {
          if (err instanceof UploadError && err.code === 'cancelled') return;
          update(localId, {
            status: 'error',
            error: err instanceof UploadError ? err.code : 'server',
            errorMessage: err instanceof Error ? err.message : undefined,
          });
        })
        .finally(() => controllers.current.delete(localId));
    },
    [orgId, update, uploader],
  );

  const add = useCallback(
    (files: Iterable<File>) => {
      const accepted = [...files].slice(0, Math.max(0, maxFiles - count.current));
      if (accepted.length === 0) return;
      count.current += accepted.length;
      const next = accepted.map((file) => {
        seq += 1;
        const pre = precheckFile(file);
        const item: UploadItem = {
          localId: `u${seq}`,
          name: file.name,
          size: file.size,
          type: file.type,
          progress: 0,
          status: pre ? 'error' : 'uploading',
          error: pre ?? undefined,
        };
        return { item, file };
      });
      // Items first, so progress / completion updates always find their row.
      setItems((list) => [...list, ...next.map((n) => n.item)]);
      for (const { item, file } of next) if (item.status === 'uploading') start(item.localId, file);
    },
    [maxFiles, start],
  );

  const cancel = useCallback(
    (localId: string) => {
      controllers.current.get(localId)?.abort();
      controllers.current.delete(localId);
      const item = latest.current.find((i) => i.localId === localId);
      if (item?.attachment) void deleteAttachment(orgId, item.attachment.id).catch(() => undefined);
      count.current = Math.max(0, count.current - 1);
      setItems((list) => list.filter((i) => i.localId !== localId));
    },
    [orgId],
  );

  const clear = useCallback(() => {
    count.current = 0;
    setItems([]);
  }, []);

  // Abort uploads still running when the composer goes away.
  useEffect(() => {
    const map = controllers.current;
    return () => map.forEach((c) => c.abort());
  }, []);

  const ready = useMemo(
    () => items.filter((i) => i.status === 'done' && i.attachment).map((i) => i.attachment!),
    [items],
  );
  const busy = items.some((i) => i.status === 'uploading');
  const openPicker = useCallback(() => input.current?.click(), []);

  return useMemo(
    () => ({ items, add, cancel, clear, ready, busy, openPicker, registerInput }),
    [items, add, cancel, clear, ready, busy, openPicker, registerInput],
  );
}
