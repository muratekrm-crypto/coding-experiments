'use client';

import { orgRoutes, orgUrl } from '@nexus/shared';
import type { teamsContract } from '@nexus/shared/contracts';
import type { TeamCtx } from '@nexus/shared/authz';
import { Archive, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  Badge,
  EmptyState,
  Skeleton,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/misc';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { CustomFieldsManager } from '../custom-fields-manager';
import { LabelsManager } from '../labels-manager';
import { useTeam } from '../queries';
import { errorMessage, isForbidden, SettingsHeader, useSettingsTitle } from '../shared';
import { TeamGeneral } from './team-general';
import { TeamMembers } from './team-members';
import { TemplatesManager } from './templates-manager';
import { WorkflowEditor } from './workflow-editor';

export const TEAM_TABS = [
  'general',
  'members',
  'workflow',
  'labels',
  'templates',
  'fields',
] as const;
export type TeamTabId = (typeof TEAM_TABS)[number];

export function teamContext(team: teamsContract.Team): TeamCtx {
  return { visibility: team.visibility, teamRole: team.myRole, archived: !!team.archivedAt };
}

export function TeamDetail({ teamId }: { teamId: string }) {
  const t = useT();
  const { org } = useOrg();
  const team = useTeam(teamId);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const requested = searchParams.get('tab');
  const tab: TeamTabId = (TEAM_TABS as readonly string[]).includes(requested ?? '')
    ? (requested as TeamTabId)
    : 'general';
  useSettingsTitle(team.data ? `${team.data.name} · ${t('settings.teams')}` : t('settings.teams'));

  const back = (
    <Link
      href={orgUrl(org.slug, orgRoutes.settings('teams'))}
      className="inline-flex w-fit items-center gap-1 text-sm text-fg-muted hover:text-fg"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      {t('admin.teams.backToTeams')}
    </Link>
  );

  if (team.isLoading) return <Skeleton className="h-64 w-full" />;
  if (team.isError || !team.data) {
    return (
      <>
        {back}
        <EmptyState
          title={isForbidden(team.error) ? t('common.notFoundTitle') : t('common.unknownError')}
          body={isForbidden(team.error) ? t('common.notFoundBody') : errorMessage(team.error, t)}
        />
      </>
    );
  }
  const data = team.data;
  return (
    <>
      {back}
      <SettingsHeader
        title={
          <span className="flex flex-wrap items-center gap-2">
            {data.icon ? <span aria-hidden="true">{data.icon}</span> : null}
            <span>{data.name}</span>
            <Badge className="font-mono">{data.key}</Badge>
          </span>
        }
        description={data.description ?? undefined}
      />
      {data.archivedAt ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-md border border-warning/40 bg-warning-soft px-3 py-2 text-sm text-warning"
        >
          <Archive className="h-4 w-4 shrink-0" aria-hidden="true" />
          {t('admin.teams.archivedNotice')}
        </div>
      ) : null}
      <Tabs
        value={tab}
        onValueChange={(v) => {
          const params = new URLSearchParams(searchParams.toString());
          if (v === 'general') params.delete('tab');
          else params.set('tab', v);
          const q = params.toString();
          router.replace(q ? `${pathname}?${q}` : pathname, { scroll: false });
        }}
      >
        <TabsList label={t('admin.teams.sections')}>
          {TEAM_TABS.map((id) => (
            <TabsTrigger key={id} value={id}>
              {t(`admin.teams.tabs.${id}`)}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="general" className="pt-4">
          <TeamGeneral team={data} />
        </TabsContent>
        <TabsContent value="members" className="pt-4">
          <TeamMembers team={data} />
        </TabsContent>
        <TabsContent value="workflow" className="pt-4">
          <WorkflowEditor team={data} />
        </TabsContent>
        <TabsContent value="labels" className="pt-4">
          <LabelsManager team={data} />
        </TabsContent>
        <TabsContent value="templates" className="pt-4">
          <TemplatesManager team={data} />
        </TabsContent>
        <TabsContent value="fields" className="pt-4">
          <CustomFieldsManager team={data} />
        </TabsContent>
      </Tabs>
    </>
  );
}
