import { Suspense } from 'react';
import { TeamIssues } from '@/components/issues/team/team-pages';
import { PageSpinner } from '@/components/ui/spinner';

/** Kanban board of the team's workflow states. */
export default function TeamBoardPage() {
  return (
    <Suspense fallback={<PageSpinner />}>
      <TeamIssues tab="board" />
    </Suspense>
  );
}
