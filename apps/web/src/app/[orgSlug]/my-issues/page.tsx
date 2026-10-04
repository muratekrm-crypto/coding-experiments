import { Suspense } from 'react';
import { MyIssues } from '@/components/issues/my-issues';
import { PageSpinner } from '@/components/ui/spinner';

export default function MyIssuesPage() {
  return (
    <Suspense fallback={<PageSpinner />}>
      <MyIssues />
    </Suspense>
  );
}
