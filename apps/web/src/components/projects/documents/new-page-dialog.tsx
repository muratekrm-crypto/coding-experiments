'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useId, useState, type FormEvent } from 'react';
import { LIMITS, orgRoutes, orgUrl } from '@nexus/shared';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { toast } from '@/components/ui/toast';
import { ApiError } from '@/lib/api/client';
import { useCreateDocument, type Space } from '@/lib/api/docs';
import { invalidateProjectDocuments } from '@/lib/api/project-documents';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';

/**
 * "New page" on a project's Documents tab: choose a space you can create pages in and an
 * optional title; the page is created linked to the project and opened.
 */
export function NewPageDialog({
  projectId,
  spaces,
  onOpenChange,
}: {
  projectId: string;
  /** Spaces the viewer can create pages in (non-empty). */
  spaces: readonly Space[];
  onOpenChange: (open: boolean) => void;
}) {
  const t = useT();
  const { org } = useOrg();
  const router = useRouter();
  const qc = useQueryClient();
  const create = useCreateDocument();
  const formId = useId();
  const [spaceId, setSpaceId] = useState(spaces[0]?.id);
  const [title, setTitle] = useState('');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!spaceId || create.isPending) return;
    create.mutate(
      { spaceId, title: title.trim() || undefined, projectId },
      {
        onSuccess: (doc) => {
          void invalidateProjectDocuments(qc, org.organizationId, projectId);
          toast.success(t('projects.documents.newDialog.created'));
          onOpenChange(false);
          router.push(orgUrl(org.slug, orgRoutes.doc(doc.id)));
        },
        onError: (err) =>
          toast.error(
            t('projects.documents.newDialog.failed', {
              message: err instanceof ApiError ? err.message : t('common.unknownError'),
            }),
          ),
      },
    );
  };

  return (
    <Dialog
      open
      onOpenChange={onOpenChange}
      title={t('projects.documents.newDialog.title')}
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form={formId} variant="primary" loading={create.isPending}>
            {t('projects.documents.newDialog.create')}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} className="flex flex-col gap-4">
        <Field
          label={t('projects.documents.newDialog.space')}
          description={t('projects.documents.newDialog.spaceHint')}
        >
          <Select
            value={spaceId}
            onValueChange={setSpaceId}
            options={spaces.map((s) => ({
              value: s.id,
              label: `${s.icon ? `${s.icon} ` : ''}${s.name}`,
            }))}
          />
        </Field>
        <Field label={t('projects.documents.newDialog.pageTitle')}>
          <Input
            autoFocus
            value={title}
            maxLength={LIMITS.titleMax}
            placeholder={t('projects.documents.newDialog.pageTitlePlaceholder')}
            onChange={(e) => setTitle(e.target.value)}
          />
        </Field>
      </form>
    </Dialog>
  );
}
