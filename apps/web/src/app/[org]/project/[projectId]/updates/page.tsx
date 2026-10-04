import { Suspense } from 'react';
import { ProjectDetailPage } from '@/components/projects/project-detail';

/** Target of project-update notifications: the project on its Updates tab. */
export default async function Page({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  return (
    <Suspense>
      <ProjectDetailPage projectId={projectId} initialTab="updates" />
    </Suspense>
  );
}
