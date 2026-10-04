'use client';

import type { DocumentSummary } from '@nexus/shared/schemas';
import { useQuery } from '@tanstack/react-query';
import { Command } from 'cmdk';
import { Library } from 'lucide-react';
import { useMemo } from 'react';
import { toast } from 'sonner';
import { api } from '@/lib/api/client';
import { useDocActions, useSpaces } from '@/lib/api/hooks/docs';
import { qk } from '@/lib/api/keys';
import { errorMessage } from '@/lib/errors';
import { useI18n } from '@/lib/i18n';
import { useOrgContext } from '@/lib/org-context';
import { Dialog, DialogContent } from '../ui/dialog';
import { canWriteInSpace, DocIcon } from './doc-meta';

interface Destination {
  key: string;
  spaceId: string;
  parentId: string | null;
  label: string;
  path: string;
  doc: DocumentSummary | null;
}

/**
 * Pick a new parent for a page: the top level of any writable space or another page.
 * The page itself and its descendants are excluded (the API rejects cycles too).
 */
export function MoveDocumentDialog({
  doc,
  open,
  onOpenChange,
}: {
  doc: Pick<DocumentSummary, 'id' | 'title' | 'spaceId' | 'parentId'>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useI18n();
  const { org, slug } = useOrgContext();
  const spaces = useSpaces();
  const { move } = useDocActions();
  const all = useQuery({
    queryKey: [...qk.documentTrees(slug), 'all'],
    queryFn: () => api.get<DocumentSummary[]>(`/orgs/${slug}/documents`, { limit: 500 }),
    enabled: open,
  });

  const destinations = useMemo<Destination[]>(() => {
    const docs = all.data ?? [];
    const byId = new Map(docs.map((d) => [d.id, d]));
    const excluded = new Set([doc.id]);
    // Descendants: repeat until no new child of an excluded page is found.
    let grew = true;
    while (grew) {
      grew = false;
      for (const d of docs) {
        if (d.parentId && excluded.has(d.parentId) && !excluded.has(d.id)) {
          excluded.add(d.id);
          grew = true;
        }
      }
    }
    const pathOf = (d: DocumentSummary) => {
      const parts: string[] = [];
      let cursor = d.parentId ? byId.get(d.parentId) : undefined;
      for (let i = 0; cursor && i < 20; i++) {
        parts.unshift(cursor.title || t('docs.untitled'));
        cursor = cursor.parentId ? byId.get(cursor.parentId) : undefined;
      }
      return parts.join(' / ');
    };
    const out: Destination[] = [];
    for (const space of spaces.data ?? []) {
      if (!canWriteInSpace(org.viewerRole, space)) continue;
      out.push({
        key: `space:${space.id}`,
        spaceId: space.id,
        parentId: null,
        label: t('docs.topLevel', { space: space.name }),
        path: '',
        doc: null,
      });
      for (const d of docs) {
        if (d.spaceId !== space.id || excluded.has(d.id) || d.kind !== 'PAGE') continue;
        const path = pathOf(d);
        out.push({
          key: `doc:${d.id}`,
          spaceId: space.id,
          parentId: d.id,
          label: d.title || t('docs.untitled'),
          path: path ? `${space.name} / ${path}` : space.name,
          doc: d,
        });
      }
    }
    return out;
  }, [all.data, spaces.data, doc.id, org.viewerRole, t]);

  const choose = (dest: Destination) => {
    if (dest.spaceId === doc.spaceId && dest.parentId === doc.parentId) {
      onOpenChange(false);
      return;
    }
    move.mutate(
      {
        id: doc.id,
        ...(dest.spaceId !== doc.spaceId ? { spaceId: dest.spaceId } : {}),
        parentId: dest.parentId,
      },
      {
        onSuccess: () => {
          toast.success(t('docs.moved'));
          onOpenChange(false);
        },
        onError: (err) => toast.error(errorMessage(err, t)),
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={t('docs.moveTitle', { title: doc.title || t('docs.untitled') })}>
        <Command label={t('docs.moveTo')} className="flex min-h-0 flex-col">
          <Command.Input
            data-autofocus
            placeholder={t('docs.moveSearch')}
            className="h-10 border-b border-border bg-transparent px-4 text-sm outline-none placeholder:text-subtle"
          />
          <Command.List className="max-h-[50vh] overflow-y-auto p-1.5">
            <Command.Loading>
              {all.isPending ? (
                <div className="px-3 py-4 text-sm text-muted">{t('common.loading')}</div>
              ) : null}
            </Command.Loading>
            <Command.Empty className="px-3 py-6 text-center text-sm text-muted">
              {t('common.empty')}
            </Command.Empty>
            {destinations.map((dest) => (
              <Command.Item
                key={dest.key}
                value={`${dest.label} ${dest.path} ${dest.key}`}
                disabled={move.isPending}
                onSelect={() => choose(dest)}
                className="flex cursor-default items-center gap-2 rounded-md px-2 py-1.5 text-sm data-[selected=true]:bg-surface-2"
              >
                {dest.doc ? (
                  <DocIcon icon={dest.doc.icon} kind={dest.doc.kind} />
                ) : (
                  <Library className="h-4 w-4 text-subtle" aria-hidden="true" />
                )}
                <span className="min-w-0 flex-1 truncate">
                  {dest.label}
                  {dest.path ? <span className="ml-2 text-xs text-subtle">{dest.path}</span> : null}
                </span>
                {dest.spaceId === doc.spaceId && dest.parentId === doc.parentId ? (
                  <span className="text-xs text-subtle">{t('docs.currentLocation')}</span>
                ) : null}
              </Command.Item>
            ))}
          </Command.List>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
