import { SpacePage } from '@/components/docs/space-page';

export default async function SpaceRoute({
  params,
}: {
  params: Promise<{ orgSlug: string; spaceId: string }>;
}) {
  const { spaceId } = await params;
  return <SpacePage key={spaceId} spaceId={spaceId} />;
}
