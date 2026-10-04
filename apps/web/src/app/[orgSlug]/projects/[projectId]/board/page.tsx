import { Suspense } from 'react';
import { ProjectIssues } from '@/components/projects';
import { PageSpinner } from '@/components/ui/spinner';

/** The project's issues on a board (columns by status type). */
export default function ProjectBoardPage() {
  return (
    <Suspense fallback={<PageSpinner />}>
      <ProjectIssues layout="board" />
    </Suspense>
  );
}
