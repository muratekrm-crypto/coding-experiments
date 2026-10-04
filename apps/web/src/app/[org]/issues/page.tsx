import { Suspense } from 'react';
import { AllIssuesPage } from '@/components/issues/pages';

export default function Page() {
  return (
    <Suspense>
      <AllIssuesPage />
    </Suspense>
  );
}
