'use client';

import { SquarePen } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { isUuid, orgRoutes, orgUrl, type RichTextDoc } from '@nexus/shared';
import { RichTextEditor, type RichTextEditorHandle } from '@/components/editor';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { FormError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/misc';
import { Select } from '@/components/ui/select';
import { toast } from '@/components/ui/toast';
import { ApiError } from '@/lib/api/client';
import { useCreateIssue, useIssueTemplates } from '@/lib/api/issues';
import { useTeams, useWorkflowStates } from '@/lib/api/org-data';
import { useProject } from '@/lib/api/projects';
import { useRegisterCommands } from '@/lib/hooks/use-commands';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { useIssueShortcuts } from './keyboard';
import {
  AssigneePicker,
  DueDatePicker,
  EstimatePicker,
  LabelPicker,
  PriorityPicker,
  ProjectPicker,
  StatePicker,
  TeamPicker,
} from './pickers/pickers';
import { onQuickCreate, type QuickCreateDefaults } from './quick-create-bus';

export { openQuickCreate, type QuickCreateDefaults } from './quick-create-bus';

const NO_TEMPLATE = '__none__';
const newKey = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

const decode = (segment: string): string | null => {
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
};

/**
 * What the current page pre-fills in a new issue: the team of /[orgSlug]/team/[teamKey]/… and
 * the project of /[orgSlug]/projects/[projectId]/… (pure; unit tested).
 */
export function quickCreateRouteContext(pathname: string): {
  teamKey: string | null;
  projectId: string | null;
} {
  const team = /^\/[^/]+\/team\/([^/?#]+)/.exec(pathname);
  const project = /^\/[^/]+\/projects\/([^/?#]+)/.exec(pathname);
  const projectId = project ? decode(project[1]!) : null;
  return {
    teamKey: team ? decode(team[1]!) : null,
    projectId: projectId && isUuid(projectId) ? projectId.toLowerCase() : null,
  };
}

/**
 * Global "New issue" dialog (mounted once via GLOBAL_OVERLAYS). Opens with `c`, the command
 * palette, or `openQuickCreate(defaults)`. Team pages pre-fill their team, project pages their
 * project (and a linked team the viewer belongs to) unless the defaults say otherwise.
 * Mod+Enter submits; "Create more" keeps the dialog open with the same properties. Each
 * submission carries an Idempotency-Key, reused when the same draft is retried, so a double
 * submit cannot create two issues.
 */
export function QuickCreateIssue() {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [defaults, setDefaults] = useState<QuickCreateDefaults>({});
  const [session, setSession] = useState(0);
  const returnFocus = useRef<HTMLElement | null>(null);

  const show = useCallback((d: QuickCreateDefaults = {}) => {
    returnFocus.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setDefaults(d);
    setSession((s) => s + 1);
    setOpen(true);
  }, []);
  const close = () => {
    setOpen(false);
    const el = returnFocus.current;
    // Radix restores focus to a trigger; opened by shortcut there is none, so do it here.
    requestAnimationFrame(() => el?.isConnected && el.focus());
  };

  useEffect(() => onQuickCreate(show), [show]);
  useIssueShortcuts({
    c: () => {
      if (open || document.querySelector('[role="dialog"][data-state="open"]')) return false;
      show();
      return true;
    },
  });
  useRegisterCommands([
    {
      id: 'issues:new',
      title: t('issues.newIssue'),
      group: t('issues.issues'),
      shortcut: 'c',
      keywords: ['create', 'issue', 'new'],
      icon: <SquarePen className="h-4 w-4" />,
      run: () => show(),
    },
  ]);

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => (o ? setOpen(true) : close())}
      title={t('issues.quickCreate.title')}
      className="sm:top-[8vh] sm:w-[min(680px,calc(100vw-2rem))]"
    >
      {open ? <QuickCreateForm key={session} defaults={defaults} onDone={close} /> : null}
    </Dialog>
  );
}

function QuickCreateForm({
  defaults,
  onDone,
}: {
  defaults: QuickCreateDefaults;
  onDone: () => void;
}) {
  const t = useT();
  const router = useRouter();
  const { org } = useOrg();
  const teams = useTeams();
  const route = quickCreateRouteContext(usePathname() ?? '');
  const routeKey = route.teamKey;
  // On a project page the project (and one of its teams) is pre-filled, unless the caller
  // chose a project. Archived projects take no new issues.
  const routeProject = useProject(defaults.projectId === undefined ? route.projectId : null);
  const pageProject =
    routeProject.data && !routeProject.data.archivedAt ? routeProject.data : undefined;
  const create = useCreateIssue();
  const titleId = useId();
  const templateId = useId();
  const createMoreId = useId();
  const titleRef = useRef<HTMLInputElement>(null);
  const editorRef = useRef<RichTextEditorHandle>(null);

  const usable = useMemo(
    () =>
      (teams.data ?? []).filter(
        (x) => !x.archivedAt && (x.myRole !== null || org.role === 'owner' || org.role === 'admin'),
      ),
    [teams.data, org.role],
  );
  const initialTeam =
    defaults.teamId ??
    usable.find((x) => routeKey && x.key.toLowerCase() === routeKey.toLowerCase())?.id ??
    pageProject?.teamIds.find((id) => usable.some((x) => x.id === id && x.myRole !== null)) ??
    usable.find((x) => x.myRole !== null)?.id ??
    usable[0]?.id ??
    null;
  const [teamChoice, setTeamChoice] = useState<string | null>(null);
  const teamId = teamChoice ?? initialTeam;
  const team = usable.find((x) => x.id === teamId) ?? teams.data?.find((x) => x.id === teamId);
  const states = useWorkflowStates(teamId);
  const templates = useIssueTemplates(teamId);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState<RichTextDoc | null>(null);
  const [template, setTemplate] = useState<string>(NO_TEMPLATE);
  const [stateId, setStateId] = useState<string | null>(defaults.stateId ?? null);
  const [priority, setPriority] = useState(defaults.priority ?? 0);
  const [assigneeId, setAssigneeId] = useState<string | null>(defaults.assigneeId ?? null);
  const [labelIds, setLabelIds] = useState<string[]>(defaults.labelIds ?? []);
  // undefined = not chosen in this dialog: the caller's default, else the page's project.
  const [projectChoice, setProjectId] = useState<string | null | undefined>(defaults.projectId);
  const projectId = projectChoice !== undefined ? projectChoice : (pageProject?.id ?? null);
  const [estimate, setEstimate] = useState<number | null>(null);
  const [dueDate, setDueDate] = useState<string | null>(defaults.dueDate ?? null);
  const [createMore, setCreateMore] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState(newKey);
  const [titleError, setTitleError] = useState<string | null>(null);

  const defaultState = states.data?.find((s) => s.isDefault) ?? states.data?.[0];
  const effectiveState =
    stateId && states.data?.some((s) => s.id === stateId) ? stateId : (defaultState?.id ?? null);

  const changeTeam = (id: string) => {
    if (id === teamId) return;
    setTeamChoice(id);
    // Statuses, team labels and templates belong to the old team.
    setStateId(null);
    setLabelIds([]);
    setTemplate(NO_TEMPLATE);
    setIdempotencyKey(newKey());
  };

  const applyTemplate = (id: string) => {
    setTemplate(id);
    setIdempotencyKey(newKey());
    const tpl = templates.data?.find((x) => x.id === id);
    if (!tpl) return;
    if (tpl.title && !title.trim()) setTitle(tpl.title);
    if (tpl.description) setDescription(tpl.description);
    const d = tpl.defaults;
    if (d.priority !== undefined) setPriority(d.priority);
    if (d.labelIds) setLabelIds(d.labelIds);
    if (d.estimate !== undefined) setEstimate(d.estimate);
    if (d.stateId) setStateId(d.stateId);
    if (d.assigneeId) setAssigneeId(d.assigneeId);
    if (d.projectId) setProjectId(d.projectId);
  };

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    if (!teamId || create.isPending) return;
    if (!title.trim()) {
      setTitleError(t('issues.quickCreate.titleRequired'));
      titleRef.current?.focus();
      return;
    }
    setTitleError(null);
    const doc = editorRef.current?.isEmpty() ? null : (editorRef.current?.getJSON() ?? description);
    create.mutate(
      {
        idempotencyKey,
        body: {
          teamId,
          title: title.trim(),
          ...(doc ? { description: doc } : {}),
          ...(effectiveState ? { stateId: effectiveState } : {}),
          priority,
          assigneeId,
          labelIds,
          projectId,
          estimate,
          dueDate,
          ...(defaults.parentId ? { parentId: defaults.parentId } : {}),
          ...(template !== NO_TEMPLATE ? { templateId: template } : {}),
        },
      },
      {
        onSuccess: (issue) => {
          const href = orgUrl(org.slug, orgRoutes.issue(issue.identifier));
          toast.success(t('issues.quickCreate.created', { identifier: issue.identifier }), {
            action: { label: t('issues.actions.view'), onClick: () => router.push(href) },
          });
          setIdempotencyKey(newKey());
          if (createMore) {
            setTitle('');
            setDescription(null);
            editorRef.current?.clear();
            titleRef.current?.focus();
          } else onDone();
        },
      },
    );
  };

  const serverErrors = create.error instanceof ApiError ? create.error.fieldErrors() : {};
  const formError =
    create.error && !serverErrors.title
      ? t('issues.errors.createFailed', {
          message:
            create.error instanceof ApiError ? create.error.message : t('common.unknownError'),
        })
      : null;

  if (teams.isLoading) return <p className="text-sm text-fg-muted">{t('common.loading')}</p>;
  if (!teamId) return <p className="text-sm text-fg-muted">{t('issues.quickCreate.noTeams')}</p>;

  return (
    <form
      onSubmit={submit}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
          e.preventDefault();
          submit();
        }
      }}
      className="flex flex-col gap-3"
      aria-label={t('issues.quickCreate.title')}
    >
      <div className="flex flex-wrap items-center gap-2">
        <TeamPicker value={teamId} onChange={(x) => changeTeam(x.id)} />
        {(templates.data ?? []).length > 0 ? (
          <div className="flex items-center gap-2">
            <label htmlFor={templateId} className="sr-only">
              {t('issues.quickCreate.template')}
            </label>
            <div className="w-48">
              <Select
                id={templateId}
                value={template}
                onValueChange={applyTemplate}
                options={[
                  { value: NO_TEMPLATE, label: t('issues.quickCreate.noTemplate') },
                  ...(templates.data ?? []).map((x) => ({ value: x.id, label: x.name })),
                ]}
              />
            </div>
          </div>
        ) : null}
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor={titleId} className="sr-only">
          {t('issues.quickCreate.titleLabel')}
        </label>
        <Input
          id={titleId}
          ref={titleRef}
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            if (titleError) setTitleError(null);
          }}
          placeholder={t('issues.quickCreate.titlePlaceholder')}
          aria-invalid={titleError || serverErrors.title ? true : undefined}
          aria-describedby={titleError || serverErrors.title ? `${titleId}-err` : undefined}
          required
          maxLength={255}
          autoFocus
          autoComplete="off"
          className="h-10 border-transparent text-base font-medium focus:border-accent"
        />
        {titleError || serverErrors.title ? (
          <p id={`${titleId}-err`} role="alert" className="text-xs font-medium text-danger">
            {titleError ?? serverErrors.title}
          </p>
        ) : null}
      </div>
      <RichTextEditor
        ref={editorRef}
        variant="minimal"
        orgId={org.organizationId}
        value={description}
        onChange={setDescription}
        onSubmit={() => submit()}
        placeholder={t('issues.quickCreate.descriptionPlaceholder')}
        ariaLabel={t('issues.quickCreate.descriptionLabel')}
        className="rounded-md border border-border px-2.5 py-2"
        contentClassName="min-h-[4.5rem] text-sm"
      />
      <div
        role="group"
        aria-label={t('issues.quickCreate.properties')}
        className="flex flex-wrap items-center gap-1"
      >
        {team ? (
          <StatePicker
            teamId={team.id}
            value={effectiveState}
            onChange={(s) => setStateId(s.id)}
            className="border border-border"
          />
        ) : null}
        <PriorityPicker value={priority} onChange={setPriority} className="border border-border" />
        <AssigneePicker
          value={assigneeId}
          onChange={(m) => setAssigneeId(m?.userId ?? null)}
          className="border border-border"
        />
        <LabelPicker
          teamId={teamId}
          value={labelIds}
          onChange={setLabelIds}
          className="border border-border"
        />
        <ProjectPicker
          value={projectId}
          onChange={(p) => setProjectId(p?.id ?? null)}
          className="border border-border"
        />
        <EstimatePicker value={estimate} onChange={setEstimate} className="border border-border" />
        <DueDatePicker value={dueDate} onChange={setDueDate} className="border border-border" />
      </div>
      <FormError message={formError} />
      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border pt-3">
        <span className="mr-auto hidden text-xs text-fg-subtle sm:inline">
          {t('issues.quickCreate.submitHint')}
        </span>
        <div className="flex items-center gap-2">
          <Switch id={createMoreId} checked={createMore} onCheckedChange={setCreateMore} />
          <label htmlFor={createMoreId} className="text-sm text-fg-muted">
            {t('issues.quickCreate.createMore')}
          </label>
        </div>
        <Button type="submit" variant="primary" loading={create.isPending}>
          {t('issues.quickCreate.submit')}
        </Button>
      </div>
    </form>
  );
}
