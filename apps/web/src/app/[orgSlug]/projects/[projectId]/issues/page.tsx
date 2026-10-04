import { Suspense } from 'react';
import { ProjectIssues } from '@/components/projects';
import { PageSpinner } from '@/components/ui/spinner';

/** The project's issues (filters in the URL; the project filter is fixed). */
export default function ProjectIssuesPage() {
  return (
    <Suspense fallback={<PageSpinner />}>
      <ProjectIssues layout="list" />
    </Suspense>
  );
}
