import { Suspense } from 'react';
import { CalendarView } from '@/components/issues/calendar/calendar-view';
import { PageSpinner } from '@/components/ui/spinner';

/** Issues by due date (month / week), with drag and keyboard rescheduling. */
export default function CalendarPage() {
  return (
    <Suspense fallback={<PageSpinner />}>
      <CalendarView />
    </Suspense>
  );
}
