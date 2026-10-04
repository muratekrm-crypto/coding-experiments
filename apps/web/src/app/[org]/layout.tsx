import { OrgShell } from '@/components/shell/org-shell';

export default async function OrgLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ org: string }>;
}) {
  const { org } = await params;
  return <OrgShell slug={decodeURIComponent(org)}>{children}</OrgShell>;
}
