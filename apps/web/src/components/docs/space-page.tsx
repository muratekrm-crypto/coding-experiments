'use client';

import { FilePlus2, FileQuestion, Table2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { orgRoutes, orgUrl } from '@nexus/shared';
import { PageHeader } from '@/components/shell/page-header';
import { Button } from '@/components/ui/button';
import {
  EmptyState,
  Skeleton,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/misc';
import { toast } from '@/components/ui/toast';
import { ApiError } from '@/lib/api/client';
import {
  useCreateDatabase,
  useCreateDocument,
  useSpace,
  useSpaceAction,
  useSpaceRealtime,
} from '@/lib/api/docs';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { PageTree } from './page-tree';
import { SpaceSettings } from './space-settings';
import { TrashList } from './trash-list';

/** /docs/space/[spaceId]: the page tree, trash and (for space admins) settings. */
export function SpacePage({ spaceId }: { spaceId: string }) {
  const t = useT();
  const router = useRouter();
  const { org } = useOrg();
  const space = useSpace(spaceId);
  useSpaceRealtime(spaceId);
  const createPage = useCreateDocument();
  const createDb = useCreateDatabase();
  const action = useSpaceAction(spaceId);
  const [tab, setTab] = useState('pages');

  useEffect(() => {
    if (space.data) document.title = `${space.data.name} · ${org.name}`;
  }, [space.data, org.name]);

  if (space.isLoading) {
    return (
      <div className="flex flex-col gap-3 p-6" aria-busy="true">
        <span className="sr-only">{t('common.loading')}</span>
        <Skeleton className="h-8 w-1/3" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }
  if (!space.data) {
    return (
      <>
        <PageHeader title={t('common.notFoundTitle')} />
        <EmptyState
          icon={<FileQuestion className="h-8 w-8" />}
          title={t('common.notFoundBody')}
          action={
            <Link
              href={orgUrl(org.slug, orgRoutes.docs())}
              className="text-sm text-accent underline"
            >
              {t('docs.home.back')}
            </Link>
          }
        />
      </>
    );
  }
  const s = space.data;
  const archived = s.archivedAt !== null;
  const canCreate = s.permissions.canCreateDocuments && !archived;
  const fail = (err: unknown) =>
    toast.error(err instanceof ApiError ? err.message : t('common.unknownError'));

  const newPage = () =>
    createPage.mutate(
      { spaceId },
      {
        onSuccess: (doc) => router.push(orgUrl(org.slug, orgRoutes.doc(doc.id))),
        onError: fail,
      },
    );
  const newDatabase = () =>
    createDb.mutate(
      { spaceId, title: t('docs.db.untitled') },
      {
        onSuccess: (db) => router.push(orgUrl(org.slug, orgRoutes.doc(db.documentId))),
        onError: fail,
      },
    );

  return (
    <>
      <PageHeader
        title={s.name}
        icon={s.icon ?? '📁'}
        actions={
          <>
            {s.permissions.canJoin ? (
              <Button
                size="sm"
                loading={action.isPending}
                onClick={() => action.mutate('join', { onError: fail })}
              >
                {t('docs.spaces.join')}
              </Button>
            ) : null}
            {canCreate ? (
              <>
                <Button
                  size="sm"
                  leftIcon={<Table2 aria-hidden="true" className="h-4 w-4" />}
                  loading={createDb.isPending}
                  onClick={newDatabase}
                >
                  {t('docs.db.newDatabase')}
                </Button>
                <Button
                  size="sm"
                  variant="primary"
                  leftIcon={<FilePlus2 aria-hidden="true" className="h-4 w-4" />}
                  loading={createPage.isPending}
                  onClick={newPage}
                >
                  {t('docs.tree.newPage')}
                </Button>
              </>
            ) : null}
          </>
        }
      />
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 px-4 py-4 sm:px-6">
        {archived ? (
          <div
            role="note"
            className="flex flex-wrap items-center gap-3 rounded-md border border-warning/40 bg-warning-soft px-3 py-2 text-sm"
          >
            <span className="flex-1">{t('docs.space.archivedNotice')}</span>
            {s.permissions.canAdminister ? (
              <Button
                size="sm"
                loading={action.isPending}
                onClick={() => action.mutate('unarchive', { onError: fail })}
              >
                {t('docs.space.unarchive')}
              </Button>
            ) : null}
          </div>
        ) : null}
        {s.description ? <p className="text-sm text-fg-muted">{s.description}</p> : null}
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList label={t('docs.space.sections')}>
            <TabsTrigger value="pages">{t('docs.space.pages')}</TabsTrigger>
            <TabsTrigger value="trash">{t('docs.trash.title')}</TabsTrigger>
            {s.permissions.canAdminister ? (
              <TabsTrigger value="settings">{t('docs.space.settings')}</TabsTrigger>
            ) : null}
          </TabsList>
          <TabsContent value="pages" className="py-3">
            <PageTree
              spaceId={spaceId}
              label={t('docs.tree.label', { space: s.name })}
              canEdit={canCreate}
              emptyLabel={canCreate ? t('docs.tree.emptyCreate') : t('docs.tree.empty')}
            />
            {canCreate ? (
              <p className="mt-4 text-xs text-fg-subtle">{t('docs.tree.keyboardHint')}</p>
            ) : null}
          </TabsContent>
          <TabsContent value="trash" className="py-3">
            {tab === 'trash' ? <TrashList space={s} /> : null}
          </TabsContent>
          {s.permissions.canAdminister ? (
            <TabsContent value="settings" className="py-3">
              {tab === 'settings' ? <SpaceSettings space={s} /> : null}
            </TabsContent>
          ) : null}
        </Tabs>
      </div>
    </>
  );
}
