import { Suspense } from 'react';
import { ProjectsPage } from '@/components/projects';
import { PageSpinner } from '@/components/ui/spinner';

/** All projects: list grouped by status or a timeline (filters in the URL). */
export default function ProjectsRoute() {
  return (
    <Suspense fallback={<PageSpinner />}>
      <ProjectsPage />
    </Suspense>
  );
}
