import { Suspense } from 'react';
import { AutomationDetail } from '@/components/automations/automation-detail';
import { PageSpinner } from '@/components/ui/spinner';

export default async function AutomationPage({
  params,
}: {
  params: Promise<{ orgSlug: string; automationId: string }>;
}) {
  const { automationId } = await params;
  // The tab and run-status filter live in the URL (useSearchParams).
  return (
    <Suspense fallback={<PageSpinner />}>
      <AutomationDetail key={automationId} automationId={automationId} />
    </Suspense>
  );
}
