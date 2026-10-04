import { Suspense } from 'react';
import { TeamIssues } from '@/components/issues/team/team-pages';
import { PageSpinner } from '@/components/ui/spinner';

/** Issues in backlog and unstarted (todo) states. */
export default function TeamBacklogPage() {
  return (
    <Suspense fallback={<PageSpinner />}>
      <TeamIssues tab="backlog" />
    </Suspense>
  );
}
