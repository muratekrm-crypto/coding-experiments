import { Suspense } from 'react';
import { TeamIssues } from '@/components/issues/team/team-pages';
import { PageSpinner } from '@/components/ui/spinner';

/** All issues of the team (list by default; filters and display options in the URL). */
export default function TeamIssuesPage() {
  return (
    <Suspense fallback={<PageSpinner />}>
      <TeamIssues tab="issues" />
    </Suspense>
  );
}
