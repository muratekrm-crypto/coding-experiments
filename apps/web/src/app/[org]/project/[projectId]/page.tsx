import { Suspense } from 'react';
import { ProjectDetailPage } from '@/components/projects/project-detail';

export default async function Page({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  return (
    <Suspense>
      <ProjectDetailPage projectId={projectId} />
    </Suspense>
  );
}
