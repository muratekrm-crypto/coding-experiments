'use client';

import Link from 'next/link';
import { orgRoutes, orgUrl } from '@nexus/shared';
import { Skeleton } from '@/components/ui/misc';
import { useProjectUpdates } from '@/lib/api/projects';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { useCurrentProject } from '../project-shell';
import { UpdateCard } from '../updates/update-card';
import { DependenciesPanel } from './dependencies-panel';
import { DescriptionEditor } from './description-editor';
import { MilestonesPanel } from './milestones-panel';
import { ProgressSection } from './progress-section';
import { PropertiesPanel } from './properties-panel';

/** Overview tab: description, progress, milestones, dependencies, latest update + properties. */
export function ProjectOverview() {
  const t = useT();
  const { project } = useCurrentProject();
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-6 p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="flex min-w-0 flex-col gap-8">
          <section aria-labelledby="project-description" className="flex flex-col gap-2">
            <h2 id="project-description" className="text-sm font-semibold">
              {t('projects.overview.description')}
            </h2>
            <DescriptionEditor key={project.id} />
          </section>
          <LatestUpdate />
          <ProgressSection progress={project.progress} />
          <MilestonesPanel />
          <DependenciesPanel />
        </div>
        <aside
          aria-label={t('projects.overview.properties')}
          className="flex min-w-0 flex-col gap-4 lg:border-l lg:border-border lg:pl-6"
        >
          <PropertiesPanel />
        </aside>
      </div>
    </div>
  );
}

function LatestUpdate() {
  const t = useT();
  const { org } = useOrg();
  const { project } = useCurrentProject();
  const updates = useProjectUpdates(project.id, { limit: 1 });
  const latest = updates.data?.pages[0]?.data[0];
  const href = orgUrl(org.slug, orgRoutes.project(project.id, 'updates'));
  return (
    <section aria-labelledby="project-latest-update" className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="project-latest-update" className="text-sm font-semibold">
          {t('projects.overview.latestUpdate')}
        </h2>
        <Link href={href} className="text-xs text-accent hover:underline">
          {latest ? t('projects.overview.allUpdates') : t('projects.overview.postUpdate')}
        </Link>
      </div>
      {updates.isLoading ? (
        <Skeleton className="h-20 w-full" />
      ) : latest ? (
        <UpdateCard update={latest} compact />
      ) : (
        <p className="text-sm text-fg-muted">{t('projects.overview.noUpdates')}</p>
      )}
    </section>
  );
}
