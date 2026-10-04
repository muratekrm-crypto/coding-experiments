'use client';

import { Plus, X } from 'lucide-react';
import Link from 'next/link';
import { Popover as P } from 'radix-ui';
import { useId, useMemo, useState } from 'react';
import { orgRoutes, orgUrl } from '@nexus/shared';
import type { issuesContract } from '@nexus/shared/contracts';
import { IssueIdentifier, PickerList, StatusIcon } from '@/components/issues';
import { useIssueSearchOptions } from '@/components/issues/pickers/pickers';
import { Button, IconButton } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { toast } from '@/components/ui/toast';
import type { Issue } from '@/lib/api/issues';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { useRelationMutations } from './api';

type RelationType = issuesContract.IssueRelationDirection;
export const RELATION_ORDER: readonly RelationType[] = [
  'blocked_by',
  'blocks',
  'relates',
  'duplicates',
  'duplicated_by',
];

/** Relations grouped in display order (stable within a type: by identifier). */
export function groupRelations(relations: Issue['relations']) {
  return RELATION_ORDER.map((type) => ({
    type,
    items: relations
      .filter((r) => r.type === type)
      .sort((a, b) =>
        a.issue.identifier.localeCompare(b.issue.identifier, undefined, { numeric: true }),
      ),
  })).filter((g) => g.items.length > 0);
}

/** Blocks / blocked by / relates to / duplicate of / duplicated by — add (search) and remove. */
export function IssueRelations({
  orgId,
  issue,
  canEdit,
}: {
  orgId: string;
  issue: Issue;
  canEdit: boolean;
}) {
  const t = useT();
  const { org } = useOrg();
  const headingId = useId();
  const typeLabelId = useId();
  const mutations = useRelationMutations(orgId, issue.id);
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<RelationType>('relates');
  const [query, setQuery] = useState('');
  const exclude = useMemo(
    () => [issue.id, ...issue.relations.map((r) => r.issue.id)],
    [issue.id, issue.relations],
  );
  const search = useIssueSearchOptions(open ? query : '', exclude);
  const groups = groupRelations(issue.relations);

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <h2 id={headingId} className="text-sm font-medium">
          {t('issues.detail.relations.title')}
        </h2>
        {canEdit ? (
          <P.Root
            open={open}
            onOpenChange={(o) => {
              setOpen(o);
              if (!o) setQuery('');
            }}
          >
            <P.Trigger asChild>
              <Button
                size="sm"
                variant="ghost"
                className="ml-auto"
                leftIcon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                {t('issues.detail.relations.add')}
              </Button>
            </P.Trigger>
            <P.Portal>
              <P.Content
                align="end"
                sideOffset={4}
                collisionPadding={8}
                aria-label={t('issues.detail.relations.addTitle')}
                className="z-50 flex w-[min(20rem,calc(100vw-1rem))] flex-col overflow-hidden rounded-lg border border-border bg-surface shadow-card"
              >
                <div className="flex flex-col gap-1 border-b border-border p-2">
                  <span id={typeLabelId} className="text-xs font-medium text-fg-muted">
                    {t('issues.detail.relations.type')}
                  </span>
                  <Select
                    aria-label={t('issues.detail.relations.type')}
                    value={type}
                    onValueChange={setType}
                    className="h-8"
                    options={RELATION_ORDER.map((r) => ({
                      value: r,
                      label: t(`issues.detail.relations.types.${r}`),
                    }))}
                  />
                </div>
                <PickerList
                  label={t('issues.detail.relations.search')}
                  options={search.options}
                  loading={search.isLoading}
                  filter={false}
                  query={query}
                  onQueryChange={setQuery}
                  onSelect={(v) => {
                    const related = search.issues.find((i) => i.id === v);
                    if (!related) return;
                    setOpen(false);
                    setQuery('');
                    void mutations.add(type, related).then((ok) => {
                      if (ok) toast.success(t('issues.detail.relations.added'));
                    });
                  }}
                />
              </P.Content>
            </P.Portal>
          </P.Root>
        ) : null}
      </div>
      {groups.length === 0 ? (
        <p className="text-sm text-fg-muted">{t('issues.detail.relations.empty')}</p>
      ) : (
        <ul className="flex flex-col gap-0.5">
          {groups.flatMap((g) =>
            g.items.map((r) => {
              const typeLabel = t(`issues.detail.relations.types.${g.type}`);
              return (
                <li key={r.id} className="flex min-w-0 items-center gap-2 py-0.5 text-sm">
                  <span className="w-24 shrink-0 truncate text-xs text-fg-muted">{typeLabel}</span>
                  <StatusIcon
                    type={r.issue.state.type}
                    color={r.issue.state.color}
                    label={r.issue.state.name}
                  />
                  <IssueIdentifier identifier={r.issue.identifier} />
                  <Link
                    href={orgUrl(org.slug, orgRoutes.issue(r.issue.identifier))}
                    className="min-w-0 flex-1 truncate hover:underline"
                  >
                    {r.issue.title}
                  </Link>
                  {canEdit ? (
                    <IconButton
                      size="icon-sm"
                      label={t('issues.detail.relations.remove', {
                        type: typeLabel,
                        identifier: r.issue.identifier,
                      })}
                      icon={<X className="h-3.5 w-3.5" />}
                      onClick={() =>
                        void mutations.remove(r.id).then((ok) => {
                          if (ok) toast.success(t('issues.detail.relations.removed'));
                        })
                      }
                    />
                  ) : null}
                </li>
              );
            }),
          )}
        </ul>
      )}
    </section>
  );
}
