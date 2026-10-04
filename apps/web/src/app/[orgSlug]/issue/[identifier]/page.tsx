import { IssuePage } from '@/components/issue-detail';

/** Issue detail (orgRoutes.issue): the identifier (ENG-42) or the issue's uuid. */
export default async function IssueRoute({
  params,
}: {
  params: Promise<{ orgSlug: string; identifier: string }>;
}) {
  const { identifier } = await params;
  return <IssuePage identifier={decodeURIComponent(identifier)} />;
}
