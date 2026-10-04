'use client';

import { ArrowUpRight, FolderKanban } from 'lucide-react';
import Link from 'next/link';
import { orgRoutes, orgUrl } from '@nexus/shared';
import { PickerTrigger, ProjectPicker } from '@/components/issues';
import { toast } from '@/components/ui/toast';
import { ApiError } from '@/lib/api/client';
import type { DocumentDetail } from '@/lib/api/docs';
import { useProjectOptions } from '@/lib/api/org-data';
import { useSetDocumentProject } from '@/lib/api/project-documents';
import { useProject } from '@/lib/api/projects';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';

/**
 * The page's "Project" property (under the title): editors link the page to a project, move it
 * to another one or unlink it with the project picker; everyone sees the linked project with a
 * link to it. Nothing is shown to readers of an unlinked page.
 */
export function DocProjectProperty({
  doc,
  canEdit,
}: {
  doc: Pick<DocumentDetail, 'id' | 'projectId'>;
  canEdit: boolean;
}) {
  const t = useT();
  const { org } = useOrg();
  const options = useProjectOptions();
  // The detail also names archived projects and those past the picker's first page.
  const detail = useProject(doc.projectId);
  const setProject = useSetDocumentProject();
  const projectId = doc.projectId;
  const name = projectId
    ? (detail.data?.name ??
      options.data?.find((p) => p.id === projectId)?.name ??
      (detail.isLoading ? null : t('docs.project.unknown')))
    : null;
  // A project the viewer cannot open (hidden team) is named generically, without a link.
  const readable = !!projectId && !detail.error;
  if (!canEdit && !projectId) return null;

  const change = (next: { id: string; name: string } | null) => {
    if ((next?.id ?? null) === projectId) return;
    setProject.mutate(
      { documentId: doc.id, projectId: next?.id ?? null, previousProjectId: projectId },
      {
        onSuccess: () =>
          toast.success(
            next ? t('docs.project.linked', { name: next.name }) : t('docs.project.unlinked'),
          ),
        onError: (err) =>
          toast.error(
            t('docs.project.failed', {
              message: err instanceof ApiError ? err.message : t('common.unknownError'),
            }),
          ),
      },
    );
  };

  const label = t('docs.project.label');
  return (
    <div className="-mt-3 mb-6 flex min-h-7 flex-wrap items-center gap-1 text-sm">
      {canEdit ? (
        <ProjectPicker
          value={projectId}
          onChange={change}
          trigger={
            <PickerTrigger
              field={label}
              valueLabel={name ?? (projectId ? t('common.loading') : t('issues.none.project'))}
              icon={<FolderKanban className="h-3.5 w-3.5" />}
              disabled={setProject.isPending}
              className="text-fg-muted"
            />
          }
        />
      ) : (
        <span className="inline-flex items-center gap-1.5 px-1 text-fg-muted">
          <FolderKanban aria-hidden="true" className="h-3.5 w-3.5" />
          {label}:
        </span>
      )}
      {projectId && name ? (
        readable ? (
          <Link
            href={orgUrl(org.slug, orgRoutes.project(projectId))}
            aria-label={canEdit ? t('docs.project.open', { name }) : undefined}
            title={canEdit ? t('docs.project.open', { name }) : undefined}
            className="inline-flex items-center gap-1 rounded px-1 text-fg-muted hover:bg-surface-hover hover:text-fg"
          >
            {canEdit ? <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" /> : name}
          </Link>
        ) : canEdit ? null : (
          <span>{name}</span>
        )
      ) : null}
    </div>
  );
}
