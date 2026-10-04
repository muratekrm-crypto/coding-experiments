'use client';

import { Plus, X } from 'lucide-react';
import Link from 'next/link';
import { useMemo } from 'react';
import { orgRoutes, orgUrl } from '@nexus/shared';
import { PickerPopover } from '@/components/issues';
import { IconButton } from '@/components/ui/button';
import { toast } from '@/components/ui/toast';
import { ApiError } from '@/lib/api/client';
import { useProjectOptions } from '@/lib/api/org-data';
import { useDependencyMutations, type ProjectDependencies } from '@/lib/api/projects';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { ProjectIcon, ProjectStatusBadge } from '../project-badges';
import { useCurrentProject } from '../project-shell';

type Edge = ProjectDependencies['dependsOn'][number];

/** Why adding a dependency failed, in words (cycle / self reference / server message). */
export function dependencyErrorKey(err: unknown): 'cycle' | 'self' | null {
  if (!(err instanceof ApiError)) return null;
  const reason = (err.details as { reason?: string } | undefined)?.reason;
  return reason === 'cycle' ? 'cycle' : reason === 'self_dependency' ? 'self' : null;
}

/** "Blocked by" (projects this one depends on; editable) and "Blocking" (read-only here). */
export function DependenciesPanel() {
  const t = useT();
  const { project, canEdit } = useCurrentProject();
  const options = useProjectOptions();
  const deps = useDependencyMutations(project.id);
  const { dependsOn, dependents } = project.dependencies;

  const candidates = useMemo(() => {
    const taken = new Set([project.id, ...dependsOn.map((e) => e.project.id)]);
    return (options.data ?? [])
      .filter((p) => !taken.has(p.id) && !p.archivedAt)
      .map((p) => ({
        value: p.id,
        label: p.name,
        icon: <ProjectIcon icon={p.icon} color={p.color} size={14} />,
      }));
  }, [options.data, project.id, dependsOn]);

  const add = (id: string) =>
    deps.add.mutate(id, {
      onSuccess: () => toast.success(t('projects.dependencies.added')),
      onError: (err) => {
        const key = dependencyErrorKey(err);
        toast.error(
          key
            ? t(`projects.dependencies.${key}`)
            : t('projects.dependencies.addFailed', {
                message: err instanceof ApiError ? err.message : t('common.unknownError'),
              }),
        );
      },
    });

  return (
    <section aria-labelledby="project-dependencies" className="flex flex-col gap-3">
      <h2 id="project-dependencies" className="text-sm font-semibold">
        {t('projects.dependencies.title')}
      </h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <EdgeList
          title={t('projects.dependencies.blockedBy')}
          edges={dependsOn}
          onRemove={
            canEdit
              ? (e) =>
                  deps.remove.mutate(e.project.id, {
                    onSuccess: () => toast.success(t('projects.dependencies.removed')),
                  })
              : undefined
          }
          action={
            canEdit && candidates.length > 0 ? (
              <PickerPopover
                label={t('projects.dependencies.pickerLabel')}
                options={candidates}
                onSelect={add}
                trigger={
                  <IconButton
                    size="icon-sm"
                    label={t('projects.dependencies.add')}
                    icon={<Plus className="h-3.5 w-3.5" />}
                  />
                }
              />
            ) : null
          }
        />
        <EdgeList
          title={t('projects.dependencies.blocking')}
          edges={dependents}
          hint={dependents.length && canEdit ? t('projects.dependencies.blockingNote') : undefined}
        />
      </div>
    </section>
  );
}

function EdgeList({
  title,
  edges,
  onRemove,
  action,
  hint,
}: {
  title: string;
  edges: readonly Edge[];
  onRemove?: (edge: Edge) => void;
  action?: React.ReactNode;
  hint?: string;
}) {
  const t = useT();
  const { org } = useOrg();
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-1">
        <h3 className="text-xs font-medium text-fg-muted">{title}</h3>
        {action}
      </div>
      {edges.length === 0 ? (
        <p className="text-sm text-fg-subtle">{t('projects.dependencies.none')}</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {edges.map((e) => (
            <li key={e.id} className="flex items-center gap-2 text-sm">
              <ProjectIcon icon={e.project.icon} color={e.project.color} size={14} />
              <Link
                href={orgUrl(org.slug, orgRoutes.project(e.project.id))}
                className="min-w-0 flex-1 truncate hover:underline"
              >
                {e.project.name}
              </Link>
              <ProjectStatusBadge status={e.project.status} />
              {onRemove ? (
                <IconButton
                  size="icon-sm"
                  className="h-6 w-6"
                  label={t('projects.dependencies.remove', { name: e.project.name })}
                  icon={<X className="h-3 w-3" />}
                  onClick={() => onRemove(e)}
                />
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {hint ? <p className="text-xs text-fg-subtle">{hint}</p> : null}
    </div>
  );
}
