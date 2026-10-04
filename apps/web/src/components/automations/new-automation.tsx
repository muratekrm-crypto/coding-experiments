'use client';

import { Workflow } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useEffect } from 'react';
import { PageHeader } from '@/components/shell/page-header';
import { PageSpinner } from '@/components/ui/spinner';
import { useI18n } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { NoAccess, BackLink } from './automation-detail';
import { TEMPLATE_KEYS } from './automation-list';
import { RuleBuilder } from './rule-builder';
import { emptyDraft, isTemplateId, templateDraft, type RuleDraft } from './rule-model';
import { useAutomationPermissions } from './use-rule-data';

/**
 * Initial scope of a new rule: the `?team=` the user came from when they may create rules
 * there, else org-wide when allowed, else their first team they lead.
 */
export function initialScope(
  requested: string | null,
  perms: { canCreateOrgWide: boolean; creatableTeamIds: readonly string[] },
): string | null {
  if (requested && perms.creatableTeamIds.includes(requested)) return requested;
  if (perms.canCreateOrgWide) return null;
  return perms.creatableTeamIds[0] ?? null;
}

export function NewAutomation() {
  const { t } = useI18n();
  const { org } = useOrg();
  const perms = useAutomationPermissions();
  const searchParams = useSearchParams();
  const template = searchParams.get('template');
  const team = searchParams.get('team');

  useEffect(() => {
    document.title = `${t('automations.new')} · ${org.name}`;
  }, [t, org.name]);

  if (!perms.read) return <NoAccess title={t('automations.new')} />;
  if (perms.teamsLoading) return <PageSpinner label={t('common.loading')} />;
  if (!perms.canCreateAny) return <NoAccess title={t('automations.new')} />;

  const teamIds = perms.creatableTeams.map((tm) => tm.id);
  const scope = initialScope(team, {
    canCreateOrgWide: perms.canCreateOrgWide,
    creatableTeamIds: teamIds,
  });
  const draft: RuleDraft = isTemplateId(template)
    ? templateDraft(template, t(`automations.templates.${TEMPLATE_KEYS[template]}.name`), scope)
    : emptyDraft(scope);

  return (
    <div className="flex flex-col">
      <PageHeader title={t('automations.new')} icon={<Workflow className="h-4 w-4" />} />
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-4 sm:p-6">
        <BackLink />
        <RuleBuilder
          key={`${template ?? ''}:${scope ?? ''}`}
          initialDraft={draft}
          scopes={{ orgWide: perms.canCreateOrgWide, teamIds }}
        />
      </div>
    </div>
  );
}
