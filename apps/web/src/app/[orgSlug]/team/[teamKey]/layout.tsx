import type { ReactNode } from 'react';
import { TeamShell } from '@/components/issues/team/team-shell';

export default async function TeamLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ orgSlug: string; teamKey: string }>;
}) {
  const { teamKey } = await params;
  return <TeamShell teamKey={teamKey}>{children}</TeamShell>;
}
