import { Suspense } from 'react';
import { MyIssuesPage } from '@/components/issues/pages';

export default function Page() {
  return (
    <Suspense>
      <MyIssuesPage />
    </Suspense>
  );
}
