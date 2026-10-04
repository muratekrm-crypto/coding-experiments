'use client';

import {
  Download,
  File,
  FileArchive,
  FileImage,
  FileSpreadsheet,
  FileText,
  FileType,
  FileVideo,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { downloadUrl, isPreviewableImage, type AttachmentInfo } from '@/lib/api/attachments';
import { useI18n } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils/cn';
import { fileKind, formatBytes, type FileKind } from './format';

const ICONS: Record<FileKind, ReactNode> = {
  image: <FileImage className="h-5 w-5" />,
  video: <FileVideo className="h-5 w-5" />,
  pdf: <FileType className="h-5 w-5" />,
  archive: <FileArchive className="h-5 w-5" />,
  spreadsheet: <FileSpreadsheet className="h-5 w-5" />,
  document: <FileText className="h-5 w-5" />,
  text: <FileText className="h-5 w-5" />,
  file: <File className="h-5 w-5" />,
};

export interface AttachmentListProps {
  orgId: string;
  attachments: readonly AttachmentInfo[];
  /** Show inline image previews (default true). */
  previews?: boolean;
  className?: string;
}

/**
 * Attachments of a message / comment. Raster images (png, jpeg, gif, webp) are previewed with
 * `<img>` from the authenticated download URL (`disposition=inline`); everything else — SVG and
 * HTML are never accepted by the server anyway — is a download link with an icon and size.
 */
export function AttachmentList({
  orgId,
  attachments,
  previews = true,
  className,
}: AttachmentListProps) {
  const { t, locale } = useI18n();
  if (attachments.length === 0) return null;
  return (
    <ul aria-label={t('chat.attachments.list')} className={cn('flex flex-wrap gap-2', className)}>
      {attachments.map((a) => {
        const href = a.downloadUrl ?? downloadUrl(orgId, a.id);
        const size = formatBytes(a.sizeBytes, locale);
        if (previews && isPreviewableImage(a.contentType)) {
          return (
            <li key={a.id} className="max-w-full">
              <a
                href={downloadUrl(orgId, a.id, true)}
                target="_blank"
                rel="noopener noreferrer"
                className="group block overflow-hidden rounded-lg border border-border bg-surface-2"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- authenticated API bytes, not optimizable */}
                <img
                  src={downloadUrl(orgId, a.id, true)}
                  alt={a.filename}
                  loading="lazy"
                  decoding="async"
                  className="block max-h-60 max-w-[min(100%,20rem)] object-contain"
                />
                <span className="flex items-center gap-1 px-2 py-1 text-xs text-fg-muted">
                  <span className="truncate">{a.filename}</span>
                  <span className="shrink-0">· {size}</span>
                </span>
              </a>
            </li>
          );
        }
        return (
          <li key={a.id} className="max-w-full">
            <a
              href={href}
              download={a.filename}
              className="flex max-w-[min(100%,20rem)] items-center gap-2 rounded-lg border border-border bg-surface-2 px-2.5 py-2 text-sm hover:border-border-strong"
            >
              <span aria-hidden="true" className="text-fg-muted">
                {ICONS[fileKind(a.contentType, a.filename)]}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-fg">{a.filename}</span>
                <span className="block text-xs text-fg-muted">{size}</span>
              </span>
              <Download className="h-4 w-4 shrink-0 text-fg-muted" aria-hidden="true" />
              <span className="sr-only">{t('chat.attachments.download')}</span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}
