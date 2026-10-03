import type { ReactNode } from 'react';
import { OrgGate } from './org-gate';

export default async function OrgLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  return <OrgGate slug={orgSlug}>{children}</OrgGate>;
}
