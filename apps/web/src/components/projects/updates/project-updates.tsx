'use client';

import { Megaphone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, EmptyState, Skeleton } from '@/components/ui/misc';
import { toast } from '@/components/ui/toast';
import { ApiError } from '@/lib/api/client';
import { useProjectUpdates, useUpdateMutations } from '@/lib/api/projects';
import { useT } from '@/lib/i18n/provider';
import { useCurrentProject } from '../project-shell';
import { UpdateCard, UpdateEditor } from './update-card';

/** Updates tab: composer (health + rich text) and the feed, newest first, paginated. */
export function ProjectUpdates() {
  const t = useT();
  const { project, canEdit } = useCurrentProject();
  const updates = useProjectUpdates(project.id);
  const mutations = useUpdateMutations(project.id);
  const items = updates.data?.pages.flatMap((p) => p.data) ?? [];

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-4 sm:p-6">
        {canEdit ? (
          <Card className="p-3 sm:p-4">
            <h2 className="mb-3 text-sm font-semibold">{t('projects.updates.compose')}</h2>
            <UpdateEditor
              submitLabel={t('projects.updates.post')}
              pending={mutations.post.isPending}
              onSubmit={(health, body, reset) =>
                mutations.post.mutate(
                  { health, body },
                  {
                    onSuccess: () => {
                      reset();
                      toast.success(t('projects.updates.posted'));
                    },
                    onError: (err) =>
                      toast.error(
                        t('projects.updates.postFailed', {
                          message: err instanceof ApiError ? err.message : t('common.unknownError'),
                        }),
                      ),
                  },
                )
              }
            />
          </Card>
        ) : null}
        <section aria-labelledby="project-updates-feed" className="flex flex-col gap-3">
          <h2 id="project-updates-feed" className="text-sm font-semibold">
            {t('projects.updates.title')}
          </h2>
          {updates.isLoading ? (
            <div className="flex flex-col gap-3" aria-busy="true">
              <Skeleton className="h-28 w-full" />
              <Skeleton className="h-28 w-full" />
            </div>
          ) : updates.error ? (
            <div role="alert" className="flex items-center gap-3 text-sm text-danger">
              {t('projects.updates.loadError')}
              <Button size="sm" onClick={() => void updates.refetch()}>
                {t('common.retry')}
              </Button>
            </div>
          ) : items.length === 0 ? (
            <EmptyState
              icon={<Megaphone className="h-8 w-8" />}
              title={t('projects.updates.empty')}
              body={t('projects.updates.emptyBody')}
            />
          ) : (
            <ol aria-label={t('projects.updates.feedLabel')} className="flex flex-col gap-3">
              {items.map((u) => (
                <li key={u.id}>
                  <UpdateCard update={u} />
                </li>
              ))}
            </ol>
          )}
          {updates.hasNextPage ? (
            <Button
              variant="outline"
              size="sm"
              className="self-center"
              loading={updates.isFetchingNextPage}
              onClick={() => void updates.fetchNextPage()}
            >
              {t('projects.updates.loadMore')}
            </Button>
          ) : null}
        </section>
      </div>
    </div>
  );
}
