'use client';

import type { SpaceDto } from '@nexus/shared/schemas';
import { BookOpen, Lock, Plus } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { useDocActions, useRecentDocuments, useSpaces } from '@/lib/api/hooks/docs';
import { errorMessage } from '@/lib/errors';
import { formatRelative } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { useOrgContext, useOrgPath } from '@/lib/org-context';
import { PageHeader } from '../shell/page-header';
import { Button } from '../ui/button';
import { Menu, MenuContent, MenuItem, MenuLabel, MenuTrigger } from '../ui/menu';
import { EmptyState, Skeleton } from '../ui/misc';
import { canCreateSpace, canWriteInSpace, DocIcon } from './doc-meta';
import { DocsTreeButton } from './docs-layout';
import { CreateSpaceDialog } from './space-dialogs';

function NewPageButton({ spaces }: { spaces: SpaceDto[] }) {
  const { t } = useI18n();
  const router = useRouter();
  const orgPath = useOrgPath();
  const { createPage } = useDocActions();
  if (spaces.length === 0) return null;
  const create = (spaceId: string) =>
    createPage.mutate(
      { spaceId, parentId: null },
      {
        onSuccess: (doc) => router.push(orgPath(`/docs/${doc.id}`)),
        onError: (err) => toast.error(errorMessage(err, t)),
      },
    );
  if (spaces.length === 1) {
    const only = spaces[0] as SpaceDto;
    return (
      <Button
        size="sm"
        variant="primary"
        loading={createPage.isPending}
        onClick={() => create(only.id)}
      >
        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        {t('docs.newPage')}
      </Button>
    );
  }
  return (
    <Menu>
      <MenuTrigger asChild>
        <Button size="sm" variant="primary" loading={createPage.isPending}>
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          {t('docs.newPage')}
        </Button>
      </MenuTrigger>
      <MenuContent align="end">
        <MenuLabel>{t('docs.chooseSpace')}</MenuLabel>
        {spaces.map((s) => (
          <MenuItem key={s.id} onSelect={() => create(s.id)}>
            {s.name}
          </MenuItem>
        ))}
      </MenuContent>
    </Menu>
  );
}

export function DocsHomePage() {
  const { t, locale } = useI18n();
  const { org } = useOrgContext();
  const orgPath = useOrgPath();
  const spaces = useSpaces();
  const recent = useRecentDocuments(12);
  const [createOpen, setCreateOpen] = useState(false);
  const all = spaces.data ?? [];
  const writable = all.filter((s) => canWriteInSpace(org.viewerRole, s));
  const spaceName = (id: string) => all.find((s) => s.id === id)?.name ?? '';
  const mayCreateSpace = canCreateSpace(org.viewerRole);

  return (
    <>
      <PageHeader
        title={t('nav.docs')}
        actions={
          <>
            <DocsTreeButton />
            {mayCreateSpace ? (
              <Button size="sm" variant="secondary" onClick={() => setCreateOpen(true)}>
                {t('docs.newSpace')}
              </Button>
            ) : null}
            <NewPageButton spaces={writable} />
          </>
        }
      />
      <div className="mx-auto flex max-w-5xl flex-col gap-10 px-4 py-8 sm:px-8">
        {spaces.isPending ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
          </div>
        ) : all.length === 0 ? (
          <EmptyState
            icon={<BookOpen className="h-6 w-6" />}
            title={t('docs.homeEmptyTitle')}
            description={t('docs.homeEmptyBody')}
            action={
              mayCreateSpace ? (
                <Button variant="primary" onClick={() => setCreateOpen(true)}>
                  {t('docs.newSpace')}
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <section aria-labelledby="docs-recent">
              <h2 id="docs-recent" className="mb-3 text-sm font-semibold">
                {t('docs.recent')}
              </h2>
              {recent.isPending ? (
                <Skeleton className="h-24" />
              ) : (recent.data ?? []).length === 0 ? (
                <p className="text-sm text-subtle">{t('docs.noRecent')}</p>
              ) : (
                <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {(recent.data ?? []).map((d) => (
                    <li key={d.id}>
                      <Link
                        href={orgPath(`/docs/${d.id}`)}
                        className="flex h-full flex-col gap-2 rounded-lg border border-border bg-canvas p-3 transition-colors hover:border-border-strong hover:bg-surface"
                      >
                        <span className="flex min-w-0 items-center gap-2 text-sm font-medium">
                          <DocIcon icon={d.icon} kind={d.kind} className="text-base" />
                          <span className="truncate">{d.title || t('docs.untitled')}</span>
                        </span>
                        <span className="mt-auto flex items-center justify-between gap-2 text-xs text-subtle">
                          <span className="truncate">{spaceName(d.spaceId)}</span>
                          <span className="shrink-0">{formatRelative(d.updatedAt, locale)}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section aria-labelledby="docs-spaces">
              <h2 id="docs-spaces" className="mb-3 text-sm font-semibold">
                {t('docs.spaces')}
              </h2>
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {all.map((s) => (
                  <li
                    key={s.id}
                    className="flex flex-col gap-1.5 rounded-lg border border-border bg-canvas p-4"
                  >
                    <span className="flex items-center gap-2 text-sm font-semibold">
                      {s.icon && !s.icon.startsWith('lucide:') ? (
                        <span aria-hidden="true">{s.icon}</span>
                      ) : null}
                      <span className="truncate">{s.name}</span>
                      {s.visibility === 'PRIVATE' ? (
                        <Lock className="h-3.5 w-3.5 text-subtle" aria-label={t('docs.private')} />
                      ) : null}
                    </span>
                    {s.description ? (
                      <p className="line-clamp-2 text-[13px] text-muted">{s.description}</p>
                    ) : null}
                    <span className="mt-auto pt-1 text-xs text-subtle">
                      {s.viewerRole
                        ? t(`docs.spaceRoles.${s.viewerRole}`)
                        : t('docs.visibilityValues.PUBLIC')}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}
      </div>
      <CreateSpaceDialog open={createOpen} onOpenChange={setCreateOpen} />
    </>
  );
}
