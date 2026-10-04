import { Suspense } from 'react';
import { AutomationList } from '@/components/automations/automation-list';
import { PageSpinner } from '@/components/ui/spinner';

export default function AutomationsPage() {
  // Filters live in the URL (useSearchParams): keep the client part inside Suspense.
  return (
    <Suspense fallback={<PageSpinner />}>
      <AutomationList />
    </Suspense>
  );
}
