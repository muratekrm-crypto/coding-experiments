'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Upload, X } from 'lucide-react';
import { useCallback, useEffect, useId, useState } from 'react';
import {
  AttachmentList,
  AttachmentUploader,
  useAttachmentUploads,
} from '@/components/conversation';
import { Button, IconButton } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Skeleton } from '@/components/ui/misc';
import { toast } from '@/components/ui/toast';
import { deleteAttachment, uploadAttachment, type Attachment } from '@/lib/api/attachments';
import { ApiError } from '@/lib/api/client';
import { useAuth } from '@/lib/auth/auth-provider';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { addIssueAttachment, removeIssueAttachment, useIssueAttachments } from './api';

/**
 * Files attached to the issue itself (upload target = issue): upload by button, drop or paste
 * (progress, cancel, readable 413/415 errors from the shared uploader), previews and downloads
 * through the shared attachment list, removal by the uploader or an admin.
 */
export function IssueAttachments({
  orgId,
  issueId,
  canEdit,
}: {
  orgId: string;
  issueId: string;
  canEdit: boolean;
}) {
  const t = useT();
  const qc = useQueryClient();
  const { user } = useAuth();
  const { org } = useOrg();
  const headingId = useId();
  const list = useIssueAttachments(orgId, issueId);
  const [removing, setRemoving] = useState<Attachment | null>(null);
  const [pending, setPending] = useState(false);

  const uploader = useCallback<typeof uploadAttachment>(
    (o, file, opts) =>
      uploadAttachment(o, file, { ...opts, target: { type: 'issue', id: issueId } }).then(
        async (a) => {
          await addIssueAttachment(qc, o, issueId, a);
          return a;
        },
      ),
    [qc, issueId],
  );
  const uploads = useAttachmentUploads({ orgId, uploader });
  const { items, busy, clear } = uploads;
  // Finished uploads are in the list already: drop them from the queue (errors stay).
  useEffect(() => {
    if (!busy && items.length > 0 && items.every((i) => i.status === 'done')) {
      toast.success(t('issues.detail.attachments.uploaded', { count: items.length }));
      clear();
    }
  }, [busy, items, clear, t]);

  const isAdmin = org.role === 'owner' || org.role === 'admin';
  const canRemove = (a: Attachment) => isAdmin || (!!user && a.uploader?.id === user.id);
  const attachments = list.data ?? [];

  const confirmRemove = () => {
    if (!removing) return;
    const a = removing;
    setPending(true);
    deleteAttachment(orgId, a.id)
      .catch((err: unknown) => {
        if (!(err instanceof ApiError && err.status === 404)) throw err;
      })
      .then(async () => {
        await removeIssueAttachment(qc, orgId, issueId, a.id);
        setRemoving(null);
        toast.success(t('issues.detail.attachments.removed', { name: a.filename }));
      })
      .catch((err: unknown) =>
        toast.error(
          t('issues.detail.errors.attachment', {
            message: err instanceof ApiError ? err.message : t('common.unknownError'),
          }),
        ),
      )
      .finally(() => setPending(false));
  };

  const content = list.isLoading ? (
    <Skeleton className="h-12 w-full" />
  ) : list.isError ? (
    <p role="alert" className="text-sm text-danger">
      {t('issues.detail.attachments.loadFailed')}
    </p>
  ) : attachments.length === 0 ? (
    <p className="text-sm text-fg-muted">{t('issues.detail.attachments.empty')}</p>
  ) : (
    <div className="flex flex-wrap gap-2">
      {attachments.map((a) => (
        <div key={a.id} className="flex max-w-full items-start gap-0.5">
          <AttachmentList orgId={orgId} attachments={[a]} />
          {canEdit && canRemove(a) ? (
            <IconButton
              size="icon-sm"
              label={t('issues.detail.attachments.remove', { name: a.filename })}
              icon={<X className="h-3.5 w-3.5" />}
              onClick={() => setRemoving(a)}
            />
          ) : null}
        </div>
      ))}
    </div>
  );

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <h2 id={headingId} className="text-sm font-medium">
          {t('issues.detail.attachments.title')}
        </h2>
        {canEdit ? (
          <Button
            size="sm"
            variant="ghost"
            className="ml-auto"
            leftIcon={<Upload className="h-3.5 w-3.5" aria-hidden="true" />}
            onClick={uploads.openPicker}
          >
            {t('issues.detail.attachments.upload')}
          </Button>
        ) : null}
      </div>
      {canEdit ? (
        <AttachmentUploader controller={uploads} className="rounded-lg">
          {content}
        </AttachmentUploader>
      ) : (
        content
      )}
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={t('issues.detail.attachments.removeTitle', { name: removing?.filename ?? '' })}
        body={t('issues.detail.attachments.removeBody')}
        confirmLabel={t('issues.detail.attachments.removeConfirm')}
        pending={pending}
        onConfirm={confirmRemove}
      />
    </section>
  );
}
