import { IssueDetailView } from '@/components/issues/issue-detail';

export default async function Page({ params }: { params: Promise<{ identifier: string }> }) {
  const { identifier } = await params;
  return <IssueDetailView identifier={decodeURIComponent(identifier)} />;
}
