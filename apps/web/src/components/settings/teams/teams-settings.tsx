'use client';

import { orgRoutes, orgUrl } from '@nexus/shared';
import { Archive, ChevronRight, Lock, Plus, Users } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge, EmptyState, Skeleton, Switch } from '@/components/ui/misc';
import { useTeams } from '@/lib/api/org-data';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { ColorDot, errorMessage, SettingsHeader, useSettingsTitle } from '../shared';
import { CreateTeamDialog } from './create-team-dialog';

export function TeamsSettings() {
  const t = useT();
  const { org, can } = useOrg();
  useSettingsTitle(t('settings.teams'));
  const [showArchived, setShowArchived] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const teams = useTeams({ includeArchived: showArchived });
  const canCreate = can('create', { kind: 'teamCollection' });
  const rows = [...(teams.data ?? [])].sort(
    (a, b) => Number(!!a.archivedAt) - Number(!!b.archivedAt) || a.name.localeCompare(b.name),
  );

  return (
    <>
      <SettingsHeader
        title={t('settings.teams')}
        description={t('admin.teams.pageDescription')}
        actions={
          canCreate ? (
            <Button
              variant="primary"
              leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
              onClick={() => setCreateOpen(true)}
            >
              {t('admin.teams.create')}
            </Button>
          ) : null
        }
      />
      <label className="flex items-center gap-2 text-sm">
        <Switch
          checked={showArchived}
          onCheckedChange={setShowArchived}
          label={t('admin.teams.showArchived')}
        />
        {t('admin.teams.showArchived')}
      </label>
      {teams.isLoading ? (
        <Skeleton className="h-40 w-full" />
      ) : teams.isError ? (
        <p role="alert" className="text-sm text-danger">
          {errorMessage(teams.error, t)}
        </p>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={<Users className="h-8 w-8" />}
          title={t('admin.teams.empty')}
          body={canCreate ? t('admin.teams.emptyBody') : undefined}
        />
      ) : (
        <ul
          aria-label={t('settings.teams')}
          className="divide-y divide-border rounded-xl border border-border bg-surface"
        >
          {rows.map((team) => (
            <li key={team.id}>
              <Link
                href={orgUrl(org.slug, orgRoutes.settings(`teams/${team.id}`))}
                className="flex flex-wrap items-center gap-3 px-3 py-3 hover:bg-surface-hover sm:px-4"
              >
                <span
                  aria-hidden="true"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-surface-2 text-base"
                >
                  {team.icon ?? <ColorDot color={team.color} className="h-3.5 w-3.5" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2 font-medium">
                    <span className="truncate">{team.name}</span>
                    <Badge className="font-mono">{team.key}</Badge>
                    {team.visibility === 'private' ? (
                      <Badge>
                        <Lock className="h-3 w-3" aria-hidden="true" />
                        {t('admin.teams.visibilities.private')}
                      </Badge>
                    ) : null}
                    {team.archivedAt ? (
                      <Badge tone="warning">
                        <Archive className="h-3 w-3" aria-hidden="true" />
                        {t('admin.teams.archived')}
                      </Badge>
                    ) : null}
                  </span>
                  <span className="block text-xs text-fg-muted">
                    {t('admin.teams.memberCount', { count: team.memberCount })}
                    {team.myRole ? ` · ${t(`admin.teams.roles.${team.myRole}`)}` : ''}
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 text-fg-subtle" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <CreateTeamDialog open={createOpen} onOpenChange={setCreateOpen} />
    </>
  );
}
