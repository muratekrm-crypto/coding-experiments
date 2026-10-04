import { Suspense } from 'react';
import { DashboardView } from '@/components/dashboards/dashboard-view';
import { PageSpinner } from '@/components/ui/spinner';

export default async function DashboardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense fallback={<PageSpinner />}>
      <DashboardView key={id} dashboardId={id} />
    </Suspense>
  );
}
