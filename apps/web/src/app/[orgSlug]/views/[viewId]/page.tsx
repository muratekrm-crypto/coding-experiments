import { Suspense } from 'react';
import { SavedViewPage } from '@/components/issues/views/saved-view-page';
import { PageSpinner } from '@/components/ui/spinner';

export default async function ViewPage({
  params,
}: {
  params: Promise<{ orgSlug: string; viewId: string }>;
}) {
  const { viewId } = await params;
  return (
    <Suspense fallback={<PageSpinner />}>
      <SavedViewPage viewId={viewId} />
    </Suspense>
  );
}
