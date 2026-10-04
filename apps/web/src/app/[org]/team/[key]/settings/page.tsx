import { TeamSettingsPage } from '@/components/teams/team-settings';

export default async function Page({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  return <TeamSettingsPage teamKey={decodeURIComponent(key)} />;
}
