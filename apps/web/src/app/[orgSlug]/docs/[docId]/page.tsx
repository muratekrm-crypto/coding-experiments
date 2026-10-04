import { DocumentPage } from '@/components/docs/document-page';

export default async function DocumentRoute({
  params,
}: {
  params: Promise<{ orgSlug: string; docId: string }>;
}) {
  const { docId } = await params;
  return <DocumentPage key={docId} docId={docId} />;
}
