import { Suspense } from 'react';
import { SavedViewPage } from '@/components/views/views-pages';

export default async function Page({ params }: { params: Promise<{ viewId: string }> }) {
  const { viewId } = await params;
  return (
    <Suspense>
      <SavedViewPage viewId={viewId} />
    </Suspense>
  );
}
