'use client';

import { Clock, FolderPlus, Globe, Lock, Star } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { orgRoutes, orgUrl } from '@nexus/shared';
import { PageHeader } from '@/components/shell/page-header';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Badge, Checkbox, EmptyState, Skeleton } from '@/components/ui/misc';
import { toast } from '@/components/ui/toast';
import { ApiError } from '@/lib/api/client';
import {
  useFavorites,
  useRecentDocuments,
  useSpaceAction,
  useSpaces,
  type Space,
} from '@/lib/api/docs';
import { useI18n } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { CreateSpaceDialog } from './create-space-dialog';
import { DocIcon } from './doc-icon';

/** /docs: spaces (create, join, leave), favorites and recently viewed pages. */
export function DocsHome() {
  const { t } = useI18n();
  const { org, can } = useOrg();
  const [creating, setCreating] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const spaces = useSpaces({ includeArchived: showArchived });
  const canCreate = can('create', { kind: 'spaceCollection' });

  useEffect(() => {
    document.title = `${t('docs.home.title')} · ${org.name}`;
  }, [t, org.name]);

  const list = spaces.data ?? [];
  return (
    <>
      <PageHeader
        title={t('docs.home.title')}
        actions={
          canCreate ? (
            <Button
              variant="primary"
              leftIcon={<FolderPlus aria-hidden="true" className="h-4 w-4" />}
              onClick={() => setCreating(true)}
            >
              {t('docs.spaces.new')}
            </Button>
          ) : null
        }
      />
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-4 py-6 sm:px-6">
        <section aria-labelledby="docs-spaces">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 id="docs-spaces" className="text-base font-semibold">
              {t('docs.spaces.title')}
            </h2>
            <label className="flex items-center gap-2 text-sm text-fg-muted">
              <Checkbox checked={showArchived} onCheckedChange={setShowArchived} />
              {t('docs.spaces.showArchived')}
            </label>
          </div>
          {spaces.isLoading ? (
            <Skeleton className="h-32 w-full" />
          ) : list.length === 0 ? (
            <EmptyState
              icon={<FolderPlus className="h-8 w-8" />}
              title={t('docs.spaces.emptyTitle')}
              body={t('docs.spaces.emptyBody')}
            />
          ) : (
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((s) => (
                <SpaceCard key={s.id} space={s} />
              ))}
            </ul>
          )}
        </section>
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
          <FavoritesList />
          <RecentList />
        </div>
      </div>
      <CreateSpaceDialog open={creating} onOpenChange={setCreating} />
    </>
  );
}

function SpaceCard({ space }: { space: Space }) {
  const { t } = useI18n();
  const { org, can } = useOrg();
  const action = useSpaceAction(space.id);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const run = (a: 'join' | 'leave') =>
    action.mutate(a, {
      onSuccess: () => {
        if (a === 'leave') setConfirmLeave(false);
        toast.success(t(a === 'join' ? 'docs.spaces.joined' : 'docs.spaces.left'));
      },
      onError: (err) =>
        toast.error(err instanceof ApiError ? err.message : t('common.unknownError')),
    });
  // Would the user still see the space without its membership (public space, org admin)?
  const keepsAccess = can('read', {
    kind: 'space',
    space: { visibility: space.visibility, spaceRole: null, archived: !!space.archivedAt },
    isCreator: false,
  });
  return (
    <li className="flex flex-col gap-2 rounded-xl border border-border bg-surface p-4">
      <div className="flex items-start gap-2">
        <span aria-hidden="true" className="text-xl leading-none">
          {space.icon ?? '📁'}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-semibold">
            <Link href={orgUrl(org.slug, orgRoutes.space(space.id))} className="hover:underline">
              {space.name}
            </Link>
          </h3>
          {space.description ? (
            <p className="mt-0.5 line-clamp-2 text-xs text-fg-muted">{space.description}</p>
          ) : null}
        </div>
      </div>
      <div className="mt-auto flex flex-wrap items-center gap-2 text-xs text-fg-muted">
        <Badge>
          {space.visibility === 'private' ? (
            <Lock aria-hidden="true" className="h-3 w-3" />
          ) : (
            <Globe aria-hidden="true" className="h-3 w-3" />
          )}
          {t(`docs.spaces.${space.visibility}`)}
        </Badge>
        {space.archivedAt ? <Badge tone="warning">{t('docs.spaces.archived')}</Badge> : null}
        <span>{t('docs.spaces.members', { count: space.memberCount })}</span>
        <span className="ml-auto">
          {space.permissions.canJoin ? (
            <Button
              size="sm"
              variant="primary"
              loading={action.isPending}
              onClick={() => run('join')}
            >
              {t('docs.spaces.join')}
            </Button>
          ) : space.myRole ? (
            <Button
              size="sm"
              variant="ghost"
              loading={action.isPending}
              onClick={() => setConfirmLeave(true)}
            >
              {t('docs.spaces.leave')}
            </Button>
          ) : null}
        </span>
      </div>
      <ConfirmDialog
        open={confirmLeave}
        onOpenChange={setConfirmLeave}
        title={t('docs.spaces.leaveTitle', { name: space.name })}
        body={keepsAccess ? t('docs.spaces.leaveBody') : t('docs.spaces.leaveBodyPrivate')}
        confirmLabel={t('docs.spaces.leaveConfirm')}
        destructive={false}
        pending={action.isPending}
        onConfirm={() => run('leave')}
      />
    </li>
  );
}

function FavoritesList() {
  const { t } = useI18n();
  const { org } = useOrg();
  const favorites = useFavorites();
  const list = favorites.data ?? [];
  return (
    <section aria-labelledby="docs-favorites">
      <h2 id="docs-favorites" className="mb-3 flex items-center gap-2 text-base font-semibold">
        <Star aria-hidden="true" className="h-4 w-4 text-warning" />
        {t('docs.favorites.title')}
      </h2>
      {favorites.isLoading ? (
        <Skeleton className="h-20 w-full" />
      ) : list.length === 0 ? (
        <p className="text-sm text-fg-muted">{t('docs.favorites.empty')}</p>
      ) : (
        <ul className="flex flex-col gap-0.5">
          {list.map((f) => (
            <li key={f.documentId}>
              <Link
                href={orgUrl(org.slug, orgRoutes.doc(f.documentId))}
                className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-surface-hover"
              >
                <DocIcon icon={f.document.icon} kind={f.document.kind} />
                <span className="truncate">{f.document.title || t('docs.untitled')}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function RecentList() {
  const { t, formatRelative } = useI18n();
  const { org } = useOrg();
  const recent = useRecentDocuments();
  const list = recent.data ?? [];
  return (
    <section aria-labelledby="docs-recent">
      <h2 id="docs-recent" className="mb-3 flex items-center gap-2 text-base font-semibold">
        <Clock aria-hidden="true" className="h-4 w-4 text-fg-subtle" />
        {t('docs.recent.title')}
      </h2>
      {recent.isLoading ? (
        <Skeleton className="h-20 w-full" />
      ) : list.length === 0 ? (
        <p className="text-sm text-fg-muted">{t('docs.recent.empty')}</p>
      ) : (
        <ul className="flex flex-col gap-0.5">
          {list.map((d) => (
            <li key={d.id}>
              <Link
                href={orgUrl(org.slug, orgRoutes.doc(d.id))}
                className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-surface-hover"
              >
                <DocIcon icon={d.icon} kind={d.kind} />
                <span className="min-w-0 flex-1 truncate">{d.title || t('docs.untitled')}</span>
                <span className="shrink-0 text-xs text-fg-subtle">
                  {formatRelative(d.viewedAt)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
