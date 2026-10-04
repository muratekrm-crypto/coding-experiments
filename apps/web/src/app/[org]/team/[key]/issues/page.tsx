import { Suspense } from 'react';
import { TeamIssuesPage } from '@/components/issues/pages';

export default async function Page({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  return (
    <Suspense>
      <TeamIssuesPage teamKey={decodeURIComponent(key)} />
    </Suspense>
  );
}
