'use client';

import {
  Archive,
  ArchiveRestore,
  CalendarDays,
  CircleDot,
  Copy,
  CopyPlus,
  ExternalLink,
  FolderKanban,
  GitBranch,
  Link2,
  Milestone as MilestoneIcon,
  MoreHorizontal,
  SignalHigh,
  Tag,
  Trash2,
  Triangle,
  UserRound,
  Users,
  Unlink,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { ContextMenu as CM, DropdownMenu as DM } from 'radix-ui';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from 'react';
import { isValidDateOnly, orgRoutes, orgUrl } from '@nexus/shared';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog } from '@/components/ui/dialog';
import { Button, IconButton } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/toast';
import { useTeams } from '@/lib/api/org-data';
import {
  useIssueMutations,
  type BulkPatch,
  type BulkResult,
  type IssuePatch,
  type IssueSummary,
} from '@/lib/api/issues';
import { useAuth } from '@/lib/auth/auth-provider';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { cn } from '@/lib/utils/cn';
import {
  customEstimateOption,
  NONE,
  useAssigneeOptions,
  useEstimateOptions,
  useLabelOptions,
  useMilestoneOptions,
  usePriorityOptions,
  useProjectPickerOptions,
  useStatusOptions,
  useTeamPickerOptions,
} from '../pickers/options';
import { PickerList, type PickerOption } from '../pickers/picker-list';
import { useIssueSearchOptions } from '../pickers/pickers';
import { MoveTeamConfirm } from './move-team-confirm';
import { choiceValueOf, resolveStatusChoice } from '../pickers/status-choices';

/**
 * Issue actions shared by list rows, board cards, the bulk bar and keyboard shortcuts:
 * a controller (context) that opens picker dialogs for one or many issues, applies the change
 * through the optimistic mutations, confirms deletes, and reports bulk results.
 * Mount `IssueActionsProvider` around any surface that shows issues.
 */

export type PickerKind =
  | 'status'
  | 'assignee'
  | 'priority'
  | 'labels'
  | 'project'
  | 'milestone'
  | 'estimate'
  | 'dueDate'
  | 'team'
  | 'parent';

export interface BulkReport extends BulkResult {
  identifiers: Map<string, string>;
}

interface Controller {
  openPicker: (kind: PickerKind, issues: readonly IssueSummary[]) => void;
  /** Run a bulk update and report the outcome (toast, live region, `lastBulk`). */
  bulk: (
    issues: readonly IssueSummary[],
    patchFor: (teamId: string) => BulkPatch | null,
  ) => Promise<void>;
  /**
   * Archive several issues (bulk API) with an undo in the toast. More than
   * ARCHIVE_CONFIRM_THRESHOLD issues at once ask for confirmation first.
   */
  archive: (issues: readonly IssueSummary[]) => void;
  confirmDelete: (issue: IssueSummary) => void;
  lastBulk: BulkReport | null;
  clearBulk: () => void;
}

/** Archiving more issues than this at once asks for confirmation. */
export const ARCHIVE_CONFIRM_THRESHOLD = 10;

/**
 * Lets the page hosting the provider react to a confirmed delete (the issue page leaves the
 * page of the issue it shows instead of rendering "not found"). Captured when the user
 * confirms, so callbacks see the page as it was at that moment.
 */
export interface IssueDeleteHooks {
  /** Right before the request is sent (the issue disappears optimistically). */
  onStart?: (issue: IssueSummary) => void;
  onSuccess?: (issue: IssueSummary) => void;
  onError?: (issue: IssueSummary) => void;
}

const ActionsContext = createContext<Controller | null>(null);

export function useIssueActionsController(): Controller {
  const ctx = useContext(ActionsContext);
  if (!ctx) throw new Error('useIssueActionsController must be used inside IssueActionsProvider');
  return ctx;
}

/** Permission hints (UI only) for issues, from the shared policy and cached team data. */
export function useIssuePermissions() {
  const { can } = useOrg();
  const { user } = useAuth();
  const teams = useTeams();
  return useCallback(
    (issue: IssueSummary) => {
      const team = teams.data?.find((t) => t.id === issue.team.id);
      const resource = {
        kind: 'issue' as const,
        team: {
          visibility: team?.visibility ?? 'public',
          teamRole: team?.myRole ?? null,
          archived: !!team?.archivedAt,
        },
        isCreator: issue.creator?.id === user?.id,
        isAssignee: issue.assignee?.id === user?.id,
      };
      return { canUpdate: can('update', resource), canDelete: can('delete', resource) };
    },
    [can, teams.data, user?.id],
  );
}

interface MoveRequest {
  issues: IssueSummary[];
  team: { id: string; name: string };
}

export function IssueActionsProvider({
  children,
  deleteHooks,
}: {
  children: ReactNode;
  deleteHooks?: IssueDeleteHooks;
}) {
  const t = useT();
  const mutations = useIssueMutations();
  const [picker, setPicker] = useState<{ kind: PickerKind; issues: IssueSummary[] } | null>(null);
  const [deleting, setDeleting] = useState<IssueSummary | null>(null);
  const [pendingDelete, setPendingDelete] = useState(false);
  const [archiving, setArchiving] = useState<IssueSummary[] | null>(null);
  const [moving, setMoving] = useState<MoveRequest | null>(null);
  const [pendingMove, setPendingMove] = useState(false);
  const [lastBulk, setLastBulk] = useState<BulkReport | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const hooksRef = useRef(deleteHooks);
  useEffect(() => {
    hooksRef.current = deleteHooks;
  }, [deleteHooks]);
  // Dialogs opened by shortcut/menu have no Radix trigger: restore focus ourselves.
  const returnFocus = useRef<HTMLElement | null>(null);
  // A picker that hands over to a confirmation keeps the remembered focus target for it.
  const handoff = useRef(false);
  const remember = () => {
    const el = document.activeElement;
    returnFocus.current = el instanceof HTMLElement && el !== document.body ? el : null;
  };
  const restoreFocus = useCallback(() => {
    const el = returnFocus.current;
    requestAnimationFrame(() => {
      if (el?.isConnected) el.focus();
    });
  }, []);

  /** Record a bulk outcome (`lastBulk`, live region) and toast it, optionally with an action. */
  const report = useCallback(
    (
      issues: readonly IssueSummary[],
      result: BulkResult,
      options: { done?: string; action?: { label: string; onClick: () => void } } = {},
    ) => {
      const identifiers = new Map(issues.map((i) => [i.id, i.identifier]));
      setLastBulk({ ...result, identifiers });
      const msg = result.failed.length
        ? t('issues.bulk.partial', { updated: result.updated.length, failed: result.failed.length })
        : (options.done ?? t('issues.bulk.done', { count: result.updated.length }));
      setAnnouncement(msg);
      const show = result.failed.length ? toast.warning : toast.success;
      if (options.action) show(msg, { action: options.action });
      else show(msg);
    },
    [t],
  );

  /** Archive through the bulk API; the toast offers to restore exactly what was archived. */
  const runArchive = useCallback(
    (issues: readonly IssueSummary[]) =>
      void mutations
        .bulk(issues, () => ({ archive: true }))
        .then((result) => {
          const archived = issues.filter((i) => result.updated.includes(i.id));
          report(issues, result, {
            done: t('issues.bulk.archived', { count: archived.length }),
            action: archived.length
              ? {
                  label: t('issues.bulk.undo'),
                  onClick: () =>
                    void mutations
                      .bulk(archived, () => ({ archive: false }))
                      .then((r) =>
                        report(archived, r, {
                          done: t('issues.bulk.restored', { count: r.updated.length }),
                        }),
                      )
                      .catch(() => undefined),
                }
              : undefined,
          });
        })
        .catch(() => undefined),
    [mutations, report, t],
  );

  const controller = useMemo<Controller>(
    () => ({
      openPicker: (kind, issues) => {
        if (!issues.length) return;
        remember();
        setPicker({ kind, issues: [...issues] });
      },
      confirmDelete: (issue) => {
        remember();
        setDeleting(issue);
      },
      bulk: (issues, patchFor) =>
        mutations
          .bulk(issues, patchFor)
          .then((r) => report(issues, r))
          .catch(() => undefined),
      archive: (issues) => {
        if (!issues.length) return;
        if (issues.length <= ARCHIVE_CONFIRM_THRESHOLD) {
          runArchive(issues);
          return;
        }
        remember();
        setArchiving([...issues]);
      },
      lastBulk,
      clearBulk: () => setLastBulk(null),
    }),
    [lastBulk, mutations, report, runArchive],
  );

  const confirmMove = () => {
    if (!moving) return;
    const { issues, team } = moving;
    setPendingMove(true);
    void Promise.allSettled(
      issues.map((issue) =>
        mutations
          .update(issue, { teamId: team.id })
          .then((updated) =>
            toast.success(
              t('issues.actions.movedToTeam', { identifier: updated.identifier, team: team.name }),
            ),
          ),
      ),
    ).finally(() => {
      setPendingMove(false);
      setMoving(null);
      restoreFocus();
    });
  };

  return (
    <ActionsContext.Provider value={controller}>
      {children}
      {picker ? (
        <IssuePickerDialog
          kind={picker.kind}
          issues={picker.issues}
          onClose={() => {
            setPicker(null);
            if (handoff.current) handoff.current = false;
            else restoreFocus();
          }}
          onBulkResult={report}
          onMoveToTeam={(issues, team) => {
            const toMove = issues.filter((i) => i.team.id !== team.id);
            if (!toMove.length) return;
            handoff.current = true;
            setMoving({ issues: toMove, team });
          }}
        />
      ) : null}
      <MoveTeamConfirm
        open={moving !== null}
        onOpenChange={(o) => {
          if (o || pendingMove) return;
          setMoving(null);
          restoreFocus();
        }}
        identifiers={moving?.issues.map((i) => i.identifier) ?? []}
        teamName={moving?.team.name ?? ''}
        pending={pendingMove}
        onConfirm={confirmMove}
      />
      <ConfirmDialog
        open={archiving !== null}
        onOpenChange={(o) => {
          if (o) return;
          setArchiving(null);
          restoreFocus();
        }}
        title={t('issues.bulk.archiveTitle', { count: archiving?.length ?? 0 })}
        body={t('issues.bulk.archiveBody')}
        confirmLabel={t('issues.bulk.archiveConfirm', { count: archiving?.length ?? 0 })}
        destructive={false}
        onConfirm={() => {
          if (archiving) runArchive(archiving);
          setArchiving(null);
          restoreFocus();
        }}
      />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => {
          if (o) return;
          setDeleting(null);
          restoreFocus();
        }}
        title={t('issues.actions.deleteTitle', { identifier: deleting?.identifier ?? '' })}
        body={t('issues.actions.deleteBody')}
        confirmLabel={t('issues.actions.deleteConfirm')}
        pending={pendingDelete}
        onConfirm={() => {
          if (!deleting) return;
          const issue = deleting;
          const hooks = hooksRef.current;
          setPendingDelete(true);
          hooks?.onStart?.(issue);
          mutations
            .remove(issue)
            .then(
              () => {
                toast.success(t('issues.actions.deleted', { identifier: issue.identifier }));
                setDeleting(null);
                hooks?.onSuccess?.(issue);
              },
              () => hooks?.onError?.(issue),
            )
            .catch(() => undefined)
            .finally(() => setPendingDelete(false));
        }}
      />
      <div aria-live="polite" role="status" className="sr-only">
        {announcement}
      </div>
    </ActionsContext.Provider>
  );
}

// ------------------------------------------------------------------------- picker dialog

const allSame = <T,>(values: T[]): T | undefined =>
  values.length && values.every((v) => v === values[0]) ? values[0] : undefined;

const TITLES: Record<PickerKind, Parameters<ReturnType<typeof useT>>[0]> = {
  status: 'issues.pickers.status',
  assignee: 'issues.pickers.assignee',
  priority: 'issues.pickers.priority',
  labels: 'issues.pickers.labels',
  project: 'issues.pickers.project',
  milestone: 'issues.pickers.milestone',
  estimate: 'issues.pickers.estimate',
  dueDate: 'issues.pickers.dueDate',
  team: 'issues.pickers.team',
  parent: 'issues.pickers.parent',
};

/** The team picker hands the chosen team over for confirmation (the move is not undoable). */
type MoveToTeam = (issues: IssueSummary[], team: { id: string; name: string }) => void;

function IssuePickerDialog({
  kind,
  issues,
  onClose,
  onBulkResult,
  onMoveToTeam,
}: {
  kind: PickerKind;
  issues: IssueSummary[];
  onClose: () => void;
  onBulkResult: (issues: readonly IssueSummary[], result: BulkResult) => void;
  onMoveToTeam: MoveToTeam;
}) {
  const t = useT();
  const title = t(TITLES[kind]);
  const subtitle =
    issues.length === 1
      ? `${issues[0]!.identifier} ${issues[0]!.title}`
      : t('issues.bulk.selected', { count: issues.length });
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={title}
      description={subtitle}
      className="sm:w-[min(440px,calc(100vw-2rem))]"
    >
      <div className="-mx-4 -my-4">
        <PickerBody
          kind={kind}
          issues={issues}
          onDone={onClose}
          onBulkResult={onBulkResult}
          onMoveToTeam={onMoveToTeam}
        />
      </div>
    </Dialog>
  );
}

function PickerBody({
  kind,
  issues,
  onDone,
  onBulkResult,
  onMoveToTeam,
}: {
  kind: PickerKind;
  issues: IssueSummary[];
  onDone: () => void;
  onBulkResult: (issues: readonly IssueSummary[], result: BulkResult) => void;
  onMoveToTeam: MoveToTeam;
}) {
  const t = useT();
  const m = useIssueMutations();
  const teamIds = useMemo(() => [...new Set(issues.map((i) => i.team.id))], [issues]);
  const single = issues.length === 1 ? issues[0]! : null;
  const status = useStatusOptions(kind === 'status' ? teamIds : []);
  const priorities = usePriorityOptions();
  const assignees = useAssigneeOptions();
  const labels = useLabelOptions(kind === 'labels' ? teamIds : []);
  const projects = useProjectPickerOptions();
  const commonProject = allSame(issues.map((i) => i.project?.id ?? null)) ?? null;
  const milestones = useMilestoneOptions(kind === 'milestone' ? commonProject : null);
  const estimates = useEstimateOptions();
  const teams = useTeamPickerOptions();
  const [query, setQuery] = useState('');
  const search = useIssueSearchOptions(
    kind === 'parent' ? query : '',
    issues.map((i) => i.id),
  );

  /** Apply a patch: one issue → PATCH (with version); several → per-issue or bulk. */
  const applyEach = (patchOf: (issue: IssueSummary) => IssuePatch | null, extra = {}) => {
    for (const issue of issues) {
      const patch = patchOf(issue);
      if (patch) void m.update(issue, patch, extra).catch(() => undefined);
    }
  };
  const applyBulk = (patchFor: (teamId: string) => BulkPatch | null) => {
    void m
      .bulk(issues, patchFor)
      .then((r) => onBulkResult(issues, r))
      .catch(() => undefined);
  };

  const list = (props: {
    options: readonly PickerOption[];
    selected?: string[];
    multiple?: boolean;
    onSelect: (value: string) => void;
    loading?: boolean;
    extra?: (q: string) => PickerOption[];
    filter?: boolean;
  }) => (
    <PickerList
      label={t(TITLES[kind])}
      {...props}
      query={kind === 'parent' ? query : undefined}
      onQueryChange={kind === 'parent' ? setQuery : undefined}
      onSelect={(v) => {
        props.onSelect(v);
        if (!props.multiple) onDone();
      }}
    />
  );

  switch (kind) {
    case 'status': {
      const current = allSame(issues.map((i) => choiceValueOf(i.state, status.multiTeam)));
      return list({
        options: status.options,
        loading: status.isLoading,
        selected: current ? [current] : [],
        onSelect: (v) => {
          if (single) {
            const s = resolveStatusChoice(v, status.byTeam.get(single.team.id) ?? []);
            if (s && s.id !== single.state.id)
              void m.update(single, { stateId: s.id }).catch(() => undefined);
            return;
          }
          applyBulk((teamId) => {
            const s = resolveStatusChoice(v, status.byTeam.get(teamId) ?? []);
            return s ? { stateId: s.id } : null;
          });
        },
      });
    }
    case 'priority': {
      const current = allSame(issues.map((i) => String(i.priority)));
      return list({
        options: priorities,
        selected: current ? [current] : [],
        onSelect: (v) =>
          single
            ? void m.update(single, { priority: Number(v) }).catch(() => undefined)
            : applyBulk(() => ({ priority: Number(v) })),
      });
    }
    case 'assignee': {
      const current = allSame(issues.map((i) => i.assignee?.id ?? NONE));
      return list({
        options: assignees.options,
        loading: assignees.isLoading,
        selected: current ? [current] : [],
        onSelect: (v) => {
          const assigneeId = v === NONE ? null : v;
          if (single) void m.update(single, { assigneeId }).catch(() => undefined);
          else applyBulk(() => ({ assigneeId }));
        },
      });
    }
    case 'labels': {
      const counts = new Map<string, number>();
      for (const i of issues)
        for (const l of i.labels) counts.set(l.id, (counts.get(l.id) ?? 0) + 1);
      const options = labels.options.map((o) => {
        const n = counts.get(o.value) ?? 0;
        return { ...o, mixed: n > 0 && n < issues.length };
      });
      const selected = options
        .filter((o) => counts.get(o.value) === issues.length)
        .map((o) => o.value);
      return list({
        options,
        multiple: true,
        loading: labels.isLoading,
        selected,
        onSelect: (v) => {
          const all = counts.get(v) === issues.length;
          const patch: IssuePatch = all ? { removeLabelIds: [v] } : { addLabelIds: [v] };
          if (single) void m.update(single, patch).catch(() => undefined);
          else applyBulk(() => patch);
        },
      });
    }
    case 'project': {
      const current = allSame(issues.map((i) => i.project?.id ?? NONE));
      return list({
        options: projects.options,
        loading: projects.isLoading,
        selected: current ? [current] : [],
        onSelect: (v) => {
          const projectId = v === NONE ? null : v;
          if (single) void m.update(single, { projectId }).catch(() => undefined);
          else applyBulk(() => ({ projectId }));
        },
      });
    }
    case 'milestone': {
      const current = allSame(issues.map((i) => i.milestone?.id ?? NONE));
      return list({
        options: commonProject ? milestones.options : [],
        loading: milestones.isLoading && !!commonProject,
        selected: current ? [current] : [],
        onSelect: (v) => {
          const milestoneId = v === NONE ? null : v;
          applyEach(() => ({ milestoneId }));
        },
      });
    }
    case 'estimate': {
      const current = allSame(issues.map((i) => (i.estimate === null ? NONE : String(i.estimate))));
      return list({
        options: estimates,
        extra: (q) => customEstimateOption(q, t),
        selected: current ? [current] : [],
        onSelect: (v) => applyEach(() => ({ estimate: v === NONE ? null : Number(v) })),
      });
    }
    case 'team': {
      const options = teams.options.filter((o) => !(single && o.value === single.team.id));
      return list({
        options,
        loading: teams.isLoading,
        // Same confirmation as the issue page's Team property (new identifier, labels).
        onSelect: (v) => {
          const team = teams.byId.get(v);
          if (team) onMoveToTeam(issues, { id: team.id, name: team.name });
        },
      });
    }
    case 'parent':
      return list({
        options: search.options,
        loading: search.isLoading,
        filter: false,
        onSelect: (v) => {
          const parent = search.issues.find((i) => i.id === v);
          if (!parent) return;
          const summary = {
            id: parent.id,
            identifier: parent.identifier,
            title: parent.title,
            state: parent.state,
          };
          for (const issue of issues) {
            void m
              .update(issue, { parentId: parent.id }, { parent: summary })
              .then(() =>
                toast.success(
                  t('issues.actions.parentSet', {
                    identifier: issue.identifier,
                    parent: parent.identifier,
                  }),
                ),
              )
              .catch(() => undefined);
          }
        },
      });
    case 'dueDate':
      return (
        <DueDateForm
          issues={issues}
          onDone={onDone}
          onApply={(d) => applyEach(() => ({ dueDate: d }))}
        />
      );
  }
}

function DueDateForm({
  issues,
  onApply,
  onDone,
}: {
  issues: IssueSummary[];
  onApply: (date: string | null) => void;
  onDone: () => void;
}) {
  const t = useT();
  const id = useId();
  const [value, setValue] = useState(allSame(issues.map((i) => i.dueDate ?? '')) ?? '');
  return (
    <form
      className="flex flex-col gap-3 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (value === '' || isValidDateOnly(value)) {
          onApply(value || null);
          onDone();
        }
      }}
    >
      <label htmlFor={id} className="text-sm font-medium">
        {t('issues.fields.dueDate')}
      </label>
      <Input
        id={id}
        type="date"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        autoFocus
      />
      <div className="flex justify-end gap-2">
        <Button
          variant="ghost"
          onClick={() => {
            onApply(null);
            onDone();
          }}
        >
          {t('issues.pickers.clearDate')}
        </Button>
        <Button type="submit" variant="primary">
          {t('common.save')}
        </Button>
      </div>
    </form>
  );
}

// ------------------------------------------------------------------------------ menus

interface MenuKit {
  Item: ComponentType<{
    onSelect?: (e: Event) => void;
    disabled?: boolean;
    className?: string;
    children?: ReactNode;
  }>;
  Separator: ComponentType<{ className?: string }>;
}

const itemClass =
  'flex cursor-default select-none items-center gap-2 rounded-md px-2 py-1.5 text-sm outline-none data-[highlighted]:bg-surface-hover data-[disabled]:opacity-50';

function useIssueMenuItems(issue: IssueSummary) {
  const t = useT();
  const router = useRouter();
  const { org } = useOrg();
  const controller = useIssueActionsController();
  const m = useIssueMutations();
  const permissions = useIssuePermissions()(issue);
  const href = orgUrl(org.slug, orgRoutes.issue(issue.identifier));

  const copy = (text: string, done: string) => {
    void navigator.clipboard
      .writeText(text)
      .then(() => toast.success(done))
      .catch(() => toast.error(t('issues.actions.copyFailed')));
  };

  type Entry =
    | { sep: true; key: string }
    | {
        sep?: false;
        key: string;
        label: string;
        icon: ReactNode;
        run: () => void;
        danger?: boolean;
        hidden?: boolean;
        disabled?: boolean;
      };
  const icon = (I: ComponentType<{ className?: string }>) => <I className="h-3.5 w-3.5" />;
  const entries: Entry[] = [
    {
      key: 'open',
      label: t('issues.actions.open'),
      icon: icon(ExternalLink),
      run: () => router.push(href),
    },
    { sep: true, key: 's1' },
    {
      key: 'status',
      label: t('issues.actions.status'),
      icon: icon(CircleDot),
      run: () => controller.openPicker('status', [issue]),
      disabled: !permissions.canUpdate,
    },
    {
      key: 'assignee',
      label: t('issues.actions.assignee'),
      icon: icon(UserRound),
      run: () => controller.openPicker('assignee', [issue]),
      disabled: !permissions.canUpdate,
    },
    {
      key: 'priority',
      label: t('issues.actions.priority'),
      icon: icon(SignalHigh),
      run: () => controller.openPicker('priority', [issue]),
      disabled: !permissions.canUpdate,
    },
    {
      key: 'labels',
      label: t('issues.actions.labels'),
      icon: icon(Tag),
      run: () => controller.openPicker('labels', [issue]),
      disabled: !permissions.canUpdate,
    },
    {
      key: 'project',
      label: t('issues.actions.project'),
      icon: icon(FolderKanban),
      run: () => controller.openPicker('project', [issue]),
      disabled: !permissions.canUpdate,
    },
    {
      // Milestones belong to a project: only offered when the issue has one.
      key: 'milestone',
      label: t('issues.actions.milestone'),
      icon: icon(MilestoneIcon),
      hidden: !issue.project,
      run: () => controller.openPicker('milestone', [issue]),
      disabled: !permissions.canUpdate,
    },
    {
      key: 'estimate',
      label: t('issues.actions.estimate'),
      icon: icon(Triangle),
      run: () => controller.openPicker('estimate', [issue]),
      disabled: !permissions.canUpdate,
    },
    {
      key: 'due',
      label: t('issues.actions.dueDate'),
      icon: icon(CalendarDays),
      run: () => controller.openPicker('dueDate', [issue]),
      disabled: !permissions.canUpdate,
    },
    { sep: true, key: 's2' },
    {
      key: 'duplicate',
      label: t('issues.actions.duplicate'),
      icon: icon(CopyPlus),
      disabled: !permissions.canUpdate,
      run: () =>
        void m
          .duplicate(issue)
          .then((dup) =>
            toast.success(t('issues.actions.duplicated', { identifier: dup.identifier }), {
              action: {
                label: t('issues.actions.view'),
                onClick: () => router.push(orgUrl(org.slug, orgRoutes.issue(dup.identifier))),
              },
            }),
          )
          .catch(() => undefined),
    },
    {
      key: 'team',
      label: t('issues.actions.moveToTeam'),
      icon: icon(Users),
      run: () => controller.openPicker('team', [issue]),
      disabled: !permissions.canUpdate,
    },
    {
      key: 'parent',
      label: t('issues.actions.setParent'),
      icon: icon(GitBranch),
      run: () => controller.openPicker('parent', [issue]),
      disabled: !permissions.canUpdate,
    },
    {
      key: 'unparent',
      label: t('issues.actions.removeParent'),
      icon: icon(Unlink),
      hidden: !issue.parent,
      disabled: !permissions.canUpdate,
      run: () =>
        void m
          .update(issue, { parentId: null })
          .then(() =>
            toast.success(t('issues.actions.parentRemoved', { identifier: issue.identifier })),
          )
          .catch(() => undefined),
    },
    { sep: true, key: 's3' },
    {
      key: 'link',
      label: t('issues.actions.copyLink'),
      icon: icon(Link2),
      run: () => copy(window.location.origin + href, t('issues.actions.linkCopied')),
    },
    {
      key: 'id',
      label: t('issues.actions.copyId'),
      icon: icon(Copy),
      run: () =>
        copy(issue.identifier, t('issues.actions.idCopied', { identifier: issue.identifier })),
    },
    { sep: true, key: 's4' },
    issue.archivedAt
      ? {
          key: 'restore',
          label: t('issues.actions.restore'),
          icon: icon(ArchiveRestore),
          disabled: !permissions.canUpdate,
          run: () =>
            void m
              .setArchived(issue, false)
              .then(() =>
                toast.success(t('issues.actions.restored', { identifier: issue.identifier })),
              )
              .catch(() => undefined),
        }
      : {
          key: 'archive',
          label: t('issues.actions.archive'),
          icon: icon(Archive),
          disabled: !permissions.canUpdate,
          run: () =>
            void m
              .setArchived(issue, true)
              .then(() =>
                toast.success(t('issues.actions.archived', { identifier: issue.identifier }), {
                  action: {
                    label: t('issues.actions.restore'),
                    onClick: () => void m.setArchived(issue, false).catch(() => undefined),
                  },
                }),
              )
              .catch(() => undefined),
        },
    {
      key: 'delete',
      label: t('issues.actions.delete'),
      icon: icon(Trash2),
      danger: true,
      hidden: !permissions.canDelete,
      run: () => controller.confirmDelete(issue),
    },
  ];
  return entries;
}

function MenuItems({ issue, kit }: { issue: IssueSummary; kit: MenuKit }) {
  const entries = useIssueMenuItems(issue);
  const { Item, Separator } = kit;
  return (
    <>
      {entries.map((e) =>
        e.sep ? (
          <Separator key={e.key} className="my-1 h-px bg-border" />
        ) : e.hidden ? null : (
          <Item
            key={e.key}
            disabled={e.disabled}
            onSelect={() => e.run()}
            className={cn(itemClass, e.danger ? 'text-danger' : 'text-fg')}
          >
            <span aria-hidden="true" className="inline-flex text-fg-muted">
              {e.icon}
            </span>
            {e.label}
          </Item>
        ),
      )}
    </>
  );
}

const contentClass = 'z-50 min-w-52 rounded-lg border border-border bg-surface p-1 shadow-card';

/** "…" button with the issue's actions. */
export function IssueActionsMenu({
  issue,
  className,
  tabIndex = -1,
}: {
  issue: IssueSummary;
  className?: string;
  /** -1 (default) inside rows with roving focus; 0 where the button is its own tab stop. */
  tabIndex?: number;
}) {
  const t = useT();
  return (
    <DM.Root>
      <DM.Trigger asChild>
        <IconButton
          label={`${t('issues.actions.menu')}: ${issue.identifier}`}
          icon={<MoreHorizontal className="h-4 w-4" />}
          size="icon-sm"
          className={className}
          tabIndex={tabIndex}
          onClick={(e) => e.stopPropagation()}
        />
      </DM.Trigger>
      <DM.Portal>
        <DM.Content align="end" sideOffset={4} collisionPadding={8} className={contentClass}>
          <MenuItems issue={issue} kit={{ Item: DM.Item, Separator: DM.Separator }} />
        </DM.Content>
      </DM.Portal>
    </DM.Root>
  );
}

/** Right-click (or the Menu key / Shift+F10) on `children` opens the issue's actions. */
export function IssueContextMenu({
  issue,
  children,
}: {
  issue: IssueSummary;
  children: ReactNode;
}) {
  return (
    <CM.Root>
      <CM.Trigger asChild>{children}</CM.Trigger>
      <CM.Portal>
        <CM.Content collisionPadding={8} className={contentClass}>
          <MenuItems issue={issue} kit={{ Item: CM.Item, Separator: CM.Separator }} />
        </CM.Content>
      </CM.Portal>
    </CM.Root>
  );
}
