import { Suspense } from 'react';
import { TeamIssues } from '@/components/issues/team/team-pages';
import { PageSpinner } from '@/components/ui/spinner';

/** Issues in started states. */
export default function TeamActivePage() {
  return (
    <Suspense fallback={<PageSpinner />}>
      <TeamIssues tab="active" />
    </Suspense>
  );
}
