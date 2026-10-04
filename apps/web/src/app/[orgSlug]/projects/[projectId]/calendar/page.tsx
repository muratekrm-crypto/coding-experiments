import { Suspense } from 'react';
import { ProjectCalendar } from '@/components/projects';
import { PageSpinner } from '@/components/ui/spinner';

/** Project issues by due date and milestones on their target dates. */
export default function ProjectCalendarPage() {
  return (
    <Suspense fallback={<PageSpinner />}>
      <ProjectCalendar />
    </Suspense>
  );
}
