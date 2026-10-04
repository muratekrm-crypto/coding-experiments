import { Suspense } from 'react';
import { TeamDetail } from '@/components/settings/teams/team-detail';
import { PageSpinner } from '@/components/ui/spinner';

export default async function TeamSettingsPage({
  params,
}: {
  params: Promise<{ orgSlug: string; teamId: string }>;
}) {
  const { teamId } = await params;
  // The active tab lives in ?tab= (useSearchParams): keep the client part inside Suspense.
  return (
    <Suspense fallback={<PageSpinner />}>
      <TeamDetail key={teamId} teamId={teamId} />
    </Suspense>
  );
}
