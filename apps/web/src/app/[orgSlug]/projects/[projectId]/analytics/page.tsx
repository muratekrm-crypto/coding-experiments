import { Suspense } from 'react';
import { ProjectAnalyticsView } from '@/components/projects';
import { PageSpinner } from '@/components/ui/spinner';

/** Burn-up, throughput and issue breakdowns (period in the URL). */
export default function ProjectAnalyticsPage() {
  return (
    <Suspense fallback={<PageSpinner />}>
      <ProjectAnalyticsView />
    </Suspense>
  );
}
