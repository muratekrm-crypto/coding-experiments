'use client';

import { Archive, ArchiveRestore, ArrowLeft, Link2, MoreHorizontal, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { isUuid, orgRoutes, orgUrl, PROJECT_STATUSES, type ProjectTab } from '@nexus/shared';
import { IconPicker } from '@/components/docs/icon-picker';
import { PickerPopover } from '@/components/issues';
import { PageHeader } from '@/components/shell/page-header';
import { Avatar } from '@/components/ui/avatar';
import { Button, IconButton } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from '@/components/ui/menu';
import { EmptyState } from '@/components/ui/misc';
import { PageSpinner } from '@/components/ui/spinner';
import { toast } from '@/components/ui/toast';
import { ApiError } from '@/lib/api/client';
import { useMembers } from '@/lib/api/org-data';
import { useAuth } from '@/lib/auth/auth-provider';
import {
  useArchiveProject,
  useDeleteProject,
  useProject,
  useProjectProgressRealtime,
  useProjectRealtime,
  useUpdateProject,
  type ProjectDetail,
  type ProjectPatch,
} from '@/lib/api/projects';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { cn } from '@/lib/utils/cn';
import { HealthBadge, ProjectIcon, ProjectStatusBadge, StatusIconGlyph } from './project-badges';

export interface ProjectContextValue {
  project: ProjectDetail;
  /** The viewer may edit (permissions and not archived). */
  canEdit: boolean;
  /** Owner/admin, project lead or creator (delete, moderate updates). */
  canAdminister: boolean;
  /** May archive / unarchive (update rights, also while archived). */
  canArchive: boolean;
  /** May comment on the project's updates (shared policy; false while archived). */
  canComment: boolean;
  update: (patch: ProjectPatch) => Promise<unknown>;
}

const ProjectContext = createContext<ProjectContextValue | null>(null);

/** The project of the current /projects/[projectId] route (inside ProjectShell). */
export function useCurrentProject(): ProjectContextValue {
  const ctx = useContext(ProjectContext);
  if (!ctx) throw new Error('useCurrentProject must be used inside ProjectShell');
  return ctx;
}

export const PROJECT_TABS: ProjectTab[] = [
  'overview',
  'roadmap',
  'issues',
  'board',
  'calendar',
  'activity',
  'documents',
  'analytics',
  'updates',
];

/** Active tab from the pathname (`/<slug>/projects/<id>/<tab>`). */
export function tabFromPath(pathname: string, projectId: string): ProjectTab {
  const parts = decodeURIComponent(pathname).split('/').filter(Boolean);
  const i = parts.findIndex((p, idx) => p === projectId && parts[idx - 1] === 'projects');
  const seg = i >= 0 ? parts[i + 1] : undefined;
  return (PROJECT_TABS as string[]).includes(seg ?? '') ? (seg as ProjectTab) : 'overview';
}

/**
 * Layout of a project page: loads the project (not-found state when missing or unreadable),
 * keeps it fresh from its realtime room, and renders the header (icon, inline-editable name,
 * status, health, lead, actions) and the tab navigation.
 */
export function ProjectShell({ projectId, children }: { projectId: string; children: ReactNode }) {
  const t = useT();
  const valid = isUuid(projectId);
  const query = useProject(valid ? projectId : null);
  if (!valid || (query.error && !query.data)) {
    const status = query.error instanceof ApiError ? query.error.status : 404;
    if (valid && status >= 500)
      return (
        <div className="flex h-full flex-col">
          <PageHeader title={t('projects.project')} />
          <div role="alert" className="flex flex-col items-center gap-3 px-6 py-16 text-sm">
            <p className="text-danger">{t('projects.loadError')}</p>
            <Button size="sm" onClick={() => void query.refetch()}>
              {t('common.retry')}
            </Button>
          </div>
        </div>
      );
    return <ProjectNotFound />;
  }
  if (!query.data) return <PageSpinner label={t('projects.header.loading')} />;
  return <LoadedShell project={query.data}>{children}</LoadedShell>;
}

function ProjectNotFound() {
  const t = useT();
  const { org } = useOrg();
  return (
    <div className="flex h-full flex-col">
      <PageHeader title={t('projects.header.notFound')} />
      <EmptyState
        title={t('projects.header.notFound')}
        body={t('projects.header.notFoundBody')}
        action={
          <Link
            href={orgUrl(org.slug, orgRoutes.projects())}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            {t('projects.header.backToProjects')}
          </Link>
        }
      />
    </div>
  );
}

function LoadedShell({ project, children }: { project: ProjectDetail; children: ReactNode }) {
  const t = useT();
  const { org, can } = useOrg();
  const { user } = useAuth();
  const pathname = usePathname();
  const members = useMembers();
  const mutation = useUpdateProject(project.id, members.data);
  useProjectRealtime(project.id);
  useProjectProgressRealtime(project.id, project.teamIds);

  const active = tabFromPath(pathname ?? '', project.id);
  const archived = !!project.archivedAt;
  const value: ProjectContextValue = {
    project,
    canEdit: project.permissions.canUpdate && !archived,
    canAdminister: project.permissions.canDelete,
    // `permissions.canUpdate` is false for archived projects (read-only), but restoring them
    // needs update rights: the viewer can read this project, so their role decides.
    canArchive:
      project.permissions.canUpdate ||
      (archived &&
        can('update', {
          kind: 'project',
          teams: [],
          isMember: true,
          isLead: false,
          isCreator: false,
        })),
    // The viewer can read the project (it loaded), so its teams do not change the outcome.
    canComment:
      !archived &&
      can('comment', {
        kind: 'project',
        teams: [],
        isMember: project.members.some((m) => m.id === user?.id),
        isLead: !!user && project.leadId === user.id,
        isCreator: !!user && project.createdById === user.id,
      }),
    update: (patch) => mutation.mutateAsync(patch).catch(() => undefined),
  };

  useEffect(() => {
    document.title = `${project.name} · ${t(`projects.tabs.${active}`)} · ${org.name}`;
  }, [project.name, active, org.name, t]);

  return (
    <ProjectContext.Provider value={value}>
      <div className="flex h-full min-h-0 flex-col">
        <ProjectHeader />
        {archived ? <ArchivedBanner /> : null}
        <nav aria-label={t('projects.tabs.label')} className="border-b border-border px-2 sm:px-4">
          <ul className="flex gap-1 overflow-x-auto">
            {PROJECT_TABS.map((tab) => (
              <li key={tab}>
                <Link
                  href={orgUrl(org.slug, orgRoutes.project(project.id, tab))}
                  aria-current={active === tab ? 'page' : undefined}
                  className={cn(
                    '-mb-px inline-block whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium',
                    active === tab
                      ? 'border-accent text-fg'
                      : 'border-transparent text-fg-muted hover:text-fg',
                  )}
                >
                  {t(`projects.tabs.${tab}`)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex min-h-0 flex-1 flex-col">{children}</div>
      </div>
    </ProjectContext.Provider>
  );
}

function ArchivedBanner() {
  const t = useT();
  const { project, canArchive } = useCurrentProject();
  const archive = useArchiveProject(project.id);
  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-3 border-b border-border bg-warning-soft px-4 py-2 text-sm text-warning sm:px-6"
    >
      <Archive className="h-4 w-4" aria-hidden="true" />
      <span className="flex-1">{t('projects.header.archivedBanner')}</span>
      {canArchive ? (
        <Button
          size="sm"
          variant="outline"
          loading={archive.isPending}
          onClick={() =>
            archive.mutate(false, {
              onSuccess: () => toast.success(t('projects.header.unarchived')),
              onError: (err) =>
                toast.error(
                  t('projects.header.actionFailed', {
                    message: err instanceof ApiError ? err.message : t('common.unknownError'),
                  }),
                ),
            })
          }
        >
          {t('projects.header.unarchive')}
        </Button>
      ) : null}
    </div>
  );
}

function ProjectHeader() {
  const t = useT();
  const { project, canEdit, update } = useCurrentProject();
  const [editing, setEditing] = useState(false);

  const statusOptions = PROJECT_STATUSES.map((s) => ({
    value: s,
    label: t(`projects.status.${s}`),
    icon: <StatusIconGlyph status={s} />,
  }));

  return (
    <header className="flex min-h-12 flex-wrap items-center gap-x-3 gap-y-2 border-b border-border px-4 py-2 sm:px-6">
      <div className="flex min-w-0 max-w-full items-center gap-2">
        {canEdit ? (
          <IconPicker
            value={project.icon}
            onChange={(icon) => void update({ icon })}
            label={t('projects.header.changeIcon')}
            trigger={
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={t('projects.header.changeIcon')}
                title={t('projects.header.changeIcon')}
              >
                <ProjectIcon icon={project.icon} color={project.color} />
              </Button>
            }
          />
        ) : (
          <ProjectIcon icon={project.icon} color={project.color} />
        )}
        {editing ? (
          <>
            <h1 className="sr-only">{project.name}</h1>
            <NameEditor
              name={project.name}
              onDone={(name) => {
                setEditing(false);
                if (name && name !== project.name) void update({ name });
              }}
            />
          </>
        ) : (
          <h1 className="min-w-0 text-base font-semibold">
            {canEdit ? (
              <button
                type="button"
                onClick={() => setEditing(true)}
                title={t('projects.header.rename')}
                className="block max-w-full truncate rounded px-1 text-left hover:bg-surface-hover"
              >
                {project.name}
                <span className="sr-only">, {t('projects.header.rename')}</span>
              </button>
            ) : (
              <span className="block truncate">{project.name}</span>
            )}
          </h1>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {canEdit ? (
          <PickerPopover
            label={t('projects.overview.statusPicker')}
            options={statusOptions}
            selected={[project.status]}
            onSelect={(v) => void update({ status: v as ProjectDetail['status'] })}
            trigger={
              <button
                type="button"
                aria-label={`${t('projects.status.label')}: ${t(`projects.status.${project.status}`)}`}
                className="rounded"
              >
                <ProjectStatusBadge status={project.status} />
              </button>
            }
          />
        ) : (
          <ProjectStatusBadge status={project.status} />
        )}
        <HealthBadge health={project.health} />
        {project.lead ? (
          <span className="hidden items-center gap-1.5 text-xs text-fg-muted sm:inline-flex">
            <Avatar
              name={project.lead.name}
              src={project.lead.avatarUrl}
              id={project.lead.id}
              size={18}
              decorative
            />
            {t('projects.list.leadLabel', { name: project.lead.name })}
          </span>
        ) : null}
      </div>
      <div className="ml-auto flex items-center gap-1">
        <ProjectActions />
      </div>
    </header>
  );
}

function NameEditor({ name, onDone }: { name: string; onDone: (name: string | null) => void }) {
  const t = useT();
  const [value, setValue] = useState(name);
  const done = useRef(false);
  const finish = (v: string | null) => {
    if (done.current) return;
    done.current = true;
    onDone(v);
  };
  return (
    <Input
      autoFocus
      aria-label={t('projects.header.renameLabel')}
      value={value}
      maxLength={200}
      onChange={(e) => setValue(e.target.value)}
      onFocus={(e) => e.currentTarget.select()}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          if (!value.trim()) {
            toast.error(t('projects.header.nameRequired'));
            return;
          }
          finish(value.trim());
        } else if (e.key === 'Escape') {
          e.preventDefault();
          finish(null);
        }
      }}
      onBlur={() => finish(value.trim() || null)}
      className="h-8 w-64 max-w-full text-base font-semibold"
    />
  );
}

function ProjectActions() {
  const t = useT();
  const router = useRouter();
  const { org } = useOrg();
  const { project, canAdminister, canArchive } = useCurrentProject();
  const archive = useArchiveProject(project.id);
  const remove = useDeleteProject(project.id);
  const [confirming, setConfirming] = useState(false);
  const archived = !!project.archivedAt;
  const failed = (err: unknown) =>
    toast.error(
      t('projects.header.actionFailed', {
        message: err instanceof ApiError ? err.message : t('common.unknownError'),
      }),
    );

  const copyLink = async () => {
    const url = `${window.location.origin}${orgUrl(org.slug, orgRoutes.project(project.id))}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success(t('projects.header.linkCopied'));
    } catch {
      toast.error(t('projects.header.copyFailed'));
    }
  };

  return (
    <>
      <Menu>
        <MenuTrigger asChild>
          <IconButton
            label={t('projects.header.actions')}
            icon={<MoreHorizontal className="h-4 w-4" />}
          />
        </MenuTrigger>
        <MenuContent align="end">
          <MenuItem icon={<Link2 className="h-4 w-4" />} onSelect={() => void copyLink()}>
            {t('projects.header.copyLink')}
          </MenuItem>
          {canArchive ? (
            <MenuItem
              icon={
                archived ? <ArchiveRestore className="h-4 w-4" /> : <Archive className="h-4 w-4" />
              }
              onSelect={() =>
                archive.mutate(!archived, {
                  onSuccess: () =>
                    toast.success(
                      archived ? t('projects.header.unarchived') : t('projects.header.archived'),
                    ),
                  onError: failed,
                })
              }
            >
              {archived ? t('projects.header.unarchive') : t('projects.header.archive')}
            </MenuItem>
          ) : null}
          {canAdminister ? (
            <>
              <MenuSeparator />
              <MenuItem
                destructive
                icon={<Trash2 className="h-4 w-4" />}
                onSelect={() => setConfirming(true)}
              >
                {t('projects.header.delete')}
              </MenuItem>
            </>
          ) : null}
        </MenuContent>
      </Menu>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={t('projects.header.deleteTitle', { name: project.name })}
        body={t('projects.header.deleteBody')}
        confirmLabel={t('projects.header.deleteConfirm')}
        confirmText={project.name}
        pending={remove.isPending}
        onConfirm={() =>
          remove.mutate(project.name, {
            onSuccess: () => {
              setConfirming(false);
              toast.success(t('projects.header.deleted'));
              router.push(orgUrl(org.slug, orgRoutes.projects()));
            },
            onError: failed,
          })
        }
      />
    </>
  );
}
