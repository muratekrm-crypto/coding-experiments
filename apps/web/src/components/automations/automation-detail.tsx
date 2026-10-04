'use client';

import { orgRoutes, orgUrl } from '@nexus/shared';
import { ArrowLeft, ShieldAlert, Trash2, Workflow } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useId, useState } from 'react';
import { PageHeader } from '@/components/shell/page-header';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
  Badge,
  EmptyState,
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/misc';
import { PageSpinner } from '@/components/ui/spinner';
import { toast } from '@/components/ui/toast';
import { errorMessage } from '@/components/settings/shared';
import {
  useAutomation,
  useDeleteAutomation,
  useToggleAutomation,
  type Automation,
} from '@/lib/api/automations';
import { ApiError } from '@/lib/api/client';
import { useI18n } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { AutoDisabledBanner } from './automation-list';
import {
  detailTabFromParam,
  runStatusFromParam,
  type DetailTab,
  type RunStatus,
} from './list-filters';
import { RuleBuilder } from './rule-builder';
import { RuleView } from './rule-view';
import { RunHistory } from './run-history';
import { TestPanel } from './test-panel';
import { useAutomationPermissions, useTeamIndex } from './use-rule-data';

export function BackLink() {
  const { t } = useI18n();
  const { org } = useOrg();
  return (
    <Link
      href={orgUrl(org.slug, orgRoutes.automations())}
      className="inline-flex w-fit items-center gap-1 text-sm text-fg-muted hover:text-fg hover:underline"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      {t('automations.back')}
    </Link>
  );
}

export function NoAccess({ title }: { title: string }) {
  const { t } = useI18n();
  return (
    <div className="flex flex-col">
      <PageHeader title={title} icon={<Workflow className="h-4 w-4" />} />
      <EmptyState
        icon={<ShieldAlert className="h-8 w-8" />}
        title={t('automations.noAccessTitle')}
        body={t('automations.noAccessBody')}
      />
    </div>
  );
}

/** Tab and run-status filter live in the URL (`?tab=history&status=failed`). */
function useDetailUrl(): {
  tab: DetailTab;
  status: RunStatus | '';
  set: (next: { tab?: DetailTab; status?: RunStatus | '' }) => void;
} {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const tab = detailTabFromParam(searchParams.get('tab'));
  const status = runStatusFromParam(searchParams.get('status'));
  const set = (next: { tab?: DetailTab; status?: RunStatus | '' }) => {
    const params = new URLSearchParams();
    const nextTab = next.tab ?? tab;
    const nextStatus = next.status ?? status;
    if (nextTab !== 'rule') params.set('tab', nextTab);
    if (nextTab === 'history' && nextStatus) params.set('status', nextStatus);
    const q = params.toString();
    router.replace(q ? `${pathname}?${q}` : pathname, { scroll: false });
  };
  return { tab, status, set };
}

export function AutomationDetail({ automationId }: { automationId: string }) {
  const { t } = useI18n();
  const perms = useAutomationPermissions();
  const query = useAutomation(automationId, perms.read);

  if (!perms.read) return <NoAccess title={t('automations.title')} />;
  if (query.isLoading || perms.teamsLoading) return <PageSpinner label={t('common.loading')} />;
  if (query.isError || !query.data) {
    const missing =
      query.error instanceof ApiError && (query.error.status === 404 || query.error.status === 403);
    return (
      <div className="flex flex-col">
        <PageHeader title={t('automations.title')} icon={<Workflow className="h-4 w-4" />} />
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-4 sm:p-6">
          <BackLink />
          <EmptyState
            title={missing ? t('automations.notFoundTitle') : t('automations.loadError')}
            body={missing ? t('automations.notFoundBody') : errorMessage(query.error, t)}
            action={
              missing ? undefined : (
                <Button variant="secondary" onClick={() => void query.refetch()}>
                  {t('common.retry')}
                </Button>
              )
            }
          />
        </div>
      </div>
    );
  }
  return <Loaded automation={query.data} />;
}

function Loaded({ automation: a }: { automation: Automation }) {
  const { t } = useI18n();
  const { org } = useOrg();
  const router = useRouter();
  const perms = useAutomationPermissions();
  const { byId } = useTeamIndex();
  const { tab, status, set } = useDetailUrl();
  const [dirty, setDirty] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const toggle = useToggleAutomation();
  const remove = useDeleteAutomation();
  const switchId = useId();

  const team = a.teamId ? byId.get(a.teamId) : undefined;
  const archived = !!team?.archivedAt;
  const canManage = perms.manage(a.teamId);
  const canDelete = perms.canDelete(a.teamId);
  const shownTab: DetailTab = tab === 'test' && !canManage ? 'rule' : tab;

  useEffect(() => {
    document.title = `${a.name} · ${t('automations.title')} · ${org.name}`;
  }, [a.name, t, org.name]);

  const scope = a.teamId
    ? t('automations.scope.team', { name: team ? team.name : t('automations.scope.unknownTeam') })
    : t('automations.scope.orgWide');

  return (
    <div className="flex flex-col">
      <PageHeader
        title={a.name}
        icon={<Workflow className="h-4 w-4" />}
        actions={
          <>
            {canManage ? (
              <div className="flex items-center gap-2">
                <Switch
                  id={switchId}
                  checked={a.enabled}
                  label={t('automations.enableToggle', { name: a.name })}
                  onCheckedChange={(enabled) =>
                    toggle.mutate(
                      { id: a.id, enabled },
                      {
                        onSuccess: (saved) =>
                          toast.success(
                            t(
                              saved.enabled
                                ? 'automations.enabledToast'
                                : 'automations.disabledToast',
                              {
                                name: saved.name,
                              },
                            ),
                          ),
                        onError: (err) =>
                          toast.error(
                            t('automations.toggleFailed', {
                              name: a.name,
                              message: errorMessage(err, t),
                            }),
                          ),
                      },
                    )
                  }
                />
                <span className="text-xs text-fg-muted" aria-hidden="true">
                  {a.enabled ? t('automations.enabled') : t('automations.disabled')}
                </span>
              </div>
            ) : null}
            {canDelete ? (
              <Button
                size="sm"
                variant="ghost"
                leftIcon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
                onClick={() => setDeleting(true)}
              >
                {t('automations.delete.action')}
              </Button>
            ) : null}
          </>
        }
      />
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-4 sm:p-6">
        <BackLink />
        <div className="flex flex-wrap items-center gap-2 text-xs text-fg-muted">
          <Badge tone={a.teamId ? 'accent' : 'neutral'}>{scope}</Badge>
          {canManage ? null : (
            <Badge tone={a.enabled ? 'success' : 'neutral'}>
              {a.enabled ? t('automations.enabled') : t('automations.disabled')}
            </Badge>
          )}
          {a.createdBy ? (
            <span>{t('automations.createdBy', { name: a.createdBy.name })}</span>
          ) : null}
        </div>
        {a.disabledReason ? <AutoDisabledBanner reason={a.disabledReason} /> : null}
        {canManage ? null : (
          <p role="note" className="rounded-md border border-border bg-surface-2 px-3 py-2 text-sm">
            {archived ? t('automations.archivedTeam') : t('automations.readOnly')}
          </p>
        )}

        <Tabs value={shownTab} onValueChange={(v) => set({ tab: v as DetailTab })}>
          <TabsList label={t('automations.tabs.label')}>
            <TabsTrigger value="rule">{t('automations.tabs.rule')}</TabsTrigger>
            {canManage ? (
              <TabsTrigger value="test">{t('automations.tabs.test')}</TabsTrigger>
            ) : null}
            <TabsTrigger value="history">{t('automations.tabs.history')}</TabsTrigger>
          </TabsList>
          {/* Kept mounted so unsaved edits survive switching to the dry run and back. */}
          <TabsContent value="rule" forceMount className="pt-4 data-[state=inactive]:hidden">
            {canManage ? (
              <RuleBuilder automation={a} onDirtyChange={setDirty} />
            ) : (
              <RuleView automation={a} />
            )}
          </TabsContent>
          {canManage ? (
            <TabsContent value="test" className="pt-4">
              <TestPanel automation={a} dirty={dirty} />
            </TabsContent>
          ) : null}
          <TabsContent value="history" className="pt-4">
            <RunHistory
              automationId={a.id}
              status={status}
              onStatusChange={(s) => set({ tab: 'history', status: s })}
            />
          </TabsContent>
        </Tabs>
      </div>

      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title={t('automations.delete.title', { name: a.name })}
        body={t('automations.delete.body')}
        confirmLabel={t('automations.delete.confirm')}
        pending={remove.isPending}
        onConfirm={() =>
          remove.mutate(a.id, {
            onSuccess: () => {
              setDeleting(false);
              toast.success(t('automations.delete.done'));
              router.push(orgUrl(org.slug, orgRoutes.automations()));
            },
            onError: (err) => toast.error(errorMessage(err, t)),
          })
        }
      />
    </div>
  );
}
