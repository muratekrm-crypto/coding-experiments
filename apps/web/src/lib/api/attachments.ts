import { LIMITS } from '@nexus/shared';
import { attachmentsContract } from '@nexus/shared/contracts';
import { buildQuery, http, orgPath, refreshSession } from './client';

/**
 * Attachments API: uploads with progress + cancel (XMLHttpRequest — fetch has no upload
 * progress), client-side prechecks matching the server limits, and download URLs.
 */

export type Attachment = attachmentsContract.Attachment;

/** The fields every attachment view needs (message attachments omit uploader/hash). */
export interface AttachmentInfo {
  id: string;
  filename: string;
  contentType: string;
  sizeBytes: number;
  /** Relative API path of the bytes; derived from the id when absent. */
  downloadUrl?: string;
}

export const ATTACHMENT_MAX_BYTES = LIMITS.attachmentBytesMax;
const ATTACHMENT_EXTENSIONS: readonly string[] = attachmentsContract.ATTACHMENT_EXTENSIONS;
/** `accept` attribute for file inputs. */
export const ATTACHMENT_ACCEPT = ATTACHMENT_EXTENSIONS.map((e) => `.${e}`).join(',');
const INLINE_TYPES: readonly string[] = attachmentsContract.ATTACHMENT_INLINE_CONTENT_TYPES;
const IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/gif', 'image/webp']);

export type UploadErrorCode =
  'too_large' | 'unsupported_type' | 'empty' | 'network' | 'cancelled' | 'server';

export class UploadError extends Error {
  constructor(
    readonly code: UploadErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'UploadError';
  }
}

export function fileExtension(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
}

/**
 * Client-side precheck (the server re-checks and sniffs the bytes): size within the limit and
 * an allow-listed extension. Returns the error code or null.
 */
export function precheckFile(file: { name: string; size: number }): UploadErrorCode | null {
  if (file.size <= 0) return 'empty';
  if (file.size > ATTACHMENT_MAX_BYTES) return 'too_large';
  if (!ATTACHMENT_EXTENSIONS.includes(fileExtension(file.name))) return 'unsupported_type';
  return null;
}

/** Map an upload HTTP failure to a stable code (413 / 415 come from the server limits). */
export function uploadErrorCode(status: number): UploadErrorCode {
  if (status === 413) return 'too_large';
  if (status === 415) return 'unsupported_type';
  if (status === 0) return 'network';
  return 'server';
}

export function downloadUrl(orgId: string, attachmentId: string, inline = false): string {
  const base = orgPath(orgId, 'attachments', attachmentId, 'download');
  return inline ? `${base}?disposition=inline` : base;
}

/** Only raster images the server serves inline are previewed (never SVG / HTML). */
export function isPreviewableImage(contentType: string): boolean {
  return IMAGE_TYPES.has(contentType) && INLINE_TYPES.includes(contentType);
}

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.split('; ').find((c) => c.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : null;
}

async function csrf(): Promise<string> {
  const existing = readCookie('nx_csrf');
  if (existing) return existing;
  const res = await http.get<{ csrfToken: string }>('/api/v1/auth/csrf');
  return res.csrfToken;
}

interface XhrResult {
  status: number;
  body: string;
}

function send(
  url: string,
  file: File,
  token: string,
  onProgress: (fraction: number) => void,
  signal?: AbortSignal,
): Promise<XhrResult> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);
    xhr.withCredentials = true;
    xhr.setRequestHeader('x-csrf-token', token);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && e.total > 0) onProgress(Math.min(1, e.loaded / e.total));
    };
    xhr.onload = () => resolve({ status: xhr.status, body: xhr.responseText });
    xhr.onerror = () => resolve({ status: 0, body: '' });
    xhr.onabort = () => reject(new UploadError('cancelled', 'Upload cancelled'));
    if (signal) {
      if (signal.aborted) {
        reject(new UploadError('cancelled', 'Upload cancelled'));
        return;
      }
      signal.addEventListener('abort', () => xhr.abort(), { once: true });
    }
    const form = new FormData();
    form.append('file', file, file.name);
    xhr.send(form);
  });
}

function errorMessage(body: string): string | null {
  try {
    const parsed = JSON.parse(body) as { error?: { message?: string } };
    return parsed.error?.message ?? null;
  } catch {
    return null;
  }
}

/**
 * Upload one file as a pending attachment (linked later by id, e.g. `attachmentIds` of a chat
 * message), or linked to `target` directly. Retries once after a session refresh (401) or a
 * rotated CSRF cookie.
 */
export async function uploadAttachment(
  orgId: string,
  file: File,
  options: {
    onProgress?: (fraction: number) => void;
    signal?: AbortSignal;
    /** Link the upload to an issue or document right away (instead of a pending upload). */
    target?: { type: 'issue' | 'document'; id: string };
  } = {},
): Promise<Attachment> {
  const pre = precheckFile(file);
  if (pre) throw new UploadError(pre, pre);
  const target = options.target;
  const url =
    orgPath(orgId, 'attachments') +
    (target ? buildQuery({ targetType: target.type, targetId: target.id }) : '');
  const onProgress = options.onProgress ?? (() => undefined);
  let result = await send(url, file, await csrf(), onProgress, options.signal);
  if (result.status === 401 && (await refreshSession())) {
    result = await send(url, file, await csrf(), onProgress, options.signal);
  } else if (result.status === 403 && /csrf/i.test(result.body)) {
    document.cookie = 'nx_csrf=; Max-Age=0; path=/';
    result = await send(url, file, await csrf(), onProgress, options.signal);
  }
  if (result.status === 201 || result.status === 200) {
    return (JSON.parse(result.body) as { data: Attachment }).data;
  }
  const code = uploadErrorCode(result.status);
  throw new UploadError(code, errorMessage(result.body) ?? code);
}

/** Delete an attachment (uploader / admin). Used to discard a pending upload. */
export function deleteAttachment(orgId: string, attachmentId: string): Promise<void> {
  return http.delete(orgPath(orgId, 'attachments', attachmentId));
}
