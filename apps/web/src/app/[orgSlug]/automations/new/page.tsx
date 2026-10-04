import { Suspense } from 'react';
import { NewAutomation } from '@/components/automations/new-automation';
import { PageSpinner } from '@/components/ui/spinner';

export default function NewAutomationPage() {
  // ?template= and ?team= prefill the builder (useSearchParams): keep it inside Suspense.
  return (
    <Suspense fallback={<PageSpinner />}>
      <NewAutomation />
    </Suspense>
  );
}
