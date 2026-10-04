'use client';

import { ActivityTimeline } from '@/components/activity';
import { useOrgId } from '@/lib/org/org-provider';
import { useCurrentProject } from './project-shell';

/**
 * Activity tab: the shared activity timeline of the project (its own history plus its
 * milestones', issues' and documents', linked to each item), newest first, grouped by day.
 */
export function ProjectActivity() {
  const orgId = useOrgId();
  const { project } = useCurrentProject();
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-3xl p-4 sm:p-6">
        <ActivityTimeline orgId={orgId} entityType="project" entityId={project.id} groupByDay />
      </div>
    </div>
  );
}
