'use client';

import type { ActivityDto, IssueDetail, IssueSummary, MemberDto } from '@nexus/shared/schemas';
import type { RichTextDoc } from '@nexus/shared/rich-text';
import { jsonEqual } from '@nexus/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Archive, Copy, Eye, EyeOff, Link2, MoreHorizontal, Plus, Trash2, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { api, ApiError } from '@/lib/api/client';
import { useLabels, useMemberMap, useMembers, useTeams } from '@/lib/api/hooks/org';
import {
  useIssue,
  useIssueActions,
  useIssueActivity,
  useIssueComments,
  useUpdateIssue,
  type IssuePatch,
} from '@/lib/api/hooks/issues';
import { qk } from '@/lib/api/keys';
import { errorMessage, toastError } from '@/lib/errors';
import { formatDateTime, formatRelative } from '@/lib/format';
import { useI18n, type MessageKey } from '@/lib/i18n';
import { useOrgContext, useOrgPath, useOrgSlug } from '@/lib/org-context';
import { useTopic } from '@/lib/realtime/react';
import { setUi } from '@/lib/ui-store';
import { useDebounced } from '@/lib/use-debounced';
import { CommentThread } from '../comments/comment-thread';
import { RichTextEditor } from '../editor/rich-text-editor';
import { PageHeader } from '../shell/page-header';
import { Avatar } from '../ui/avatar';
import { Button, IconButton } from '../ui/button';
import { useConfirm } from '../ui/confirm';
import { EmptyState, Skeleton } from '../ui/misc';
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from '../ui/menu';
import { Picker } from '../ui/picker';
import { PRIORITY_KEYS, StatusIcon } from './atoms';
import { IssueRowCompact } from './issue-list';
import {
  AssigneePicker,
  DueDateField,
  LabelPicker,
  PriorityPicker,
  ProjectPicker,
  StatePicker,
} from './pickers';

function useIssueUpdater(issue: IssueDetail) {
  const { t } = useI18n();
  const update = useUpdateIssue();
  return (patch: IssuePatch, preview: Partial<IssueSummary> = {}) =>
    update.mutate({ id: issue.id, patch, preview }, { onError: (err) => toastError(err, t) });
}

function PropertyRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[96px_1fr] items-center gap-2">
      <span className="text-xs text-subtle">{label}</span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function Sidebar({ issue }: { issue: IssueDetail }) {
  const { t, locale } = useI18n();
  const { me } = useOrgContext();
  const members = useMemberMap();
  const labels = useLabels();
  const save = useIssueUpdater(issue);
  const canEdit = issue.viewerPermissions.update;
  const [estimate, setEstimate] = useState(issue.estimate === null ? '' : String(issue.estimate));
  return (
    <aside aria-label={t('issues.properties')} className="flex flex-col gap-1.5 text-[13px]">
      <PropertyRow label={t('issues.status')}>
        <StatePicker
          teamId={issue.teamId}
          value={issue.state}
          disabled={!canEdit}
          onChange={(s) => save({ stateId: s.id }, { state: s })}
        />
      </PropertyRow>
      <PropertyRow label={t('issues.priority')}>
        <PriorityPicker
          value={issue.priority}
          disabled={!canEdit}
          onChange={(p) => save({ priority: p }, { priority: p })}
        />
      </PropertyRow>
      <PropertyRow label={t('issues.assignee')}>
        <AssigneePicker
          value={issue.assignee}
          disabled={!canEdit}
          onChange={(userId) => {
            const m = userId ? members.get(userId) : undefined;
            save(
              { assigneeId: userId },
              { assignee: m ? { id: m.userId, name: m.name, avatarUrl: m.avatarUrl } : null },
            );
          }}
        />
      </PropertyRow>
      <PropertyRow label={t('issues.labels')}>
        <LabelPicker
          teamId={issue.teamId}
          value={issue.labels}
          disabled={!canEdit}
          onChange={(ids) =>
            save(
              { labelIds: ids },
              { labels: (labels.data ?? []).filter((l) => ids.includes(l.id)) },
            )
          }
        />
      </PropertyRow>
      <PropertyRow label={t('issues.project')}>
        <ProjectPicker
          value={issue.projectId}
          disabled={!canEdit}
          onChange={(projectId) => save({ projectId }, { projectId })}
        />
      </PropertyRow>
      <PropertyRow label={t('issues.dueDate')}>
        <DueDateField
          value={issue.dueDate}
          disabled={!canEdit}
          label={t('issues.dueDate')}
          onChange={(dueDate) => save({ dueDate }, { dueDate })}
        />
      </PropertyRow>
      <PropertyRow label={t('issues.estimate')}>
        <input
          type="number"
          min={0}
          max={1000}
          step={0.5}
          inputMode="decimal"
          aria-label={t('issues.estimate')}
          disabled={!canEdit}
          value={estimate}
          onChange={(e) => setEstimate(e.target.value)}
          onBlur={() => {
            const next = estimate.trim() === '' ? null : Number(estimate);
            if (next !== issue.estimate && (next === null || Number.isFinite(next)))
              save({ estimate: next }, { estimate: next });
          }}
          className="h-8 w-full rounded-md bg-transparent px-2 hover:bg-surface-2 focus:bg-canvas focus:outline-none focus-visible:outline-2 focus-visible:outline-ring"
          placeholder="—"
        />
      </PropertyRow>
      <div className="mt-4 flex flex-col gap-1 border-t border-border pt-3 text-xs text-subtle">
        <span>
          {t('issues.created')}: {formatDateTime(issue.createdAt, locale, me.timezone)}
          {issue.creator ? ` · ${issue.creator.name}` : ''}
        </span>
        <span>
          {t('issues.updated')}: {formatRelative(issue.updatedAt, locale)}
        </span>
        <span>{t('issues.watcherCount', { count: issue.watcherIds.length })}</span>
      </div>
    </aside>
  );
}

function Title({ issue }: { issue: IssueDetail }) {
  const { t } = useI18n();
  const save = useIssueUpdater(issue);
  const [value, setValue] = useState(issue.title);
  const [lastSynced, setLastSynced] = useState(issue.title);
  if (issue.title !== lastSynced) {
    // Someone else renamed it: follow unless the user is mid-edit.
    setLastSynced(issue.title);
    if (value === lastSynced) setValue(issue.title);
  }
  const commit = () => {
    const next = value.trim();
    if (!next) setValue(issue.title);
    else if (next !== issue.title) save({ title: next }, { title: next });
  };
  return (
    <textarea
      aria-label={t('issues.title')}
      value={value}
      readOnly={!issue.viewerPermissions.update}
      rows={1}
      onChange={(e) => setValue(e.target.value.replace(/\n/g, ' '))}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          (e.target as HTMLTextAreaElement).blur();
        }
        if (e.key === 'Escape') {
          setValue(issue.title);
          (e.target as HTMLTextAreaElement).blur();
        }
      }}
      className="field-sizing-content w-full resize-none bg-transparent text-2xl font-semibold leading-tight outline-none"
      maxLength={500}
    />
  );
}

function Description({ issue }: { issue: IssueDetail }) {
  const { t } = useI18n();
  const org = useOrgSlug();
  const qc = useQueryClient();
  const members = useMembers();
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'conflict'>('idle');
  const [editorKey, setEditorKey] = useState(0);
  const baseVersion = useRef(issue.version);
  const editing = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mentions = (members.data ?? []).map((m) => ({
    id: m.userId,
    name: m.name,
    avatarUrl: m.avatarUrl,
  }));

  // Follow the server's version while nobody is typing here.
  useEffect(() => {
    if (!editing.current) baseVersion.current = issue.version;
  }, [issue.version]);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const save = async (doc: RichTextDoc) => {
    setStatus('saving');
    try {
      const saved = await api.patch<IssueDetail>(`/orgs/${org}/issues/${issue.id}`, {
        description: doc,
        expectedVersion: baseVersion.current,
      });
      baseVersion.current = saved.version;
      editing.current = false;
      qc.setQueryData(qk.issue(org, issue.identifier), saved);
      setStatus('saved');
    } catch (err) {
      if (err instanceof ApiError && err.code === 'VERSION_CONFLICT') setStatus('conflict');
      else {
        setStatus('idle');
        toastError(err, t);
      }
    }
  };

  const onChange = (doc: RichTextDoc) => {
    // Never save a document identical to what the server has.
    if (jsonEqual(doc, issue.description)) return;
    editing.current = true;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void save(doc), 800);
  };

  return (
    <div>
      <RichTextEditor
        key={editorKey}
        label={t('issues.description')}
        value={issue.description as RichTextDoc | null}
        editable={issue.viewerPermissions.update && status !== 'conflict'}
        onChange={onChange}
        placeholder={t('issues.addDescription')}
        mentions={mentions}
        contentClassName="min-h-24 text-[15px]"
      />
      <div aria-live="polite" className="mt-1 h-5 text-xs text-subtle">
        {status === 'saving' ? t('common.saving') : status === 'saved' ? t('common.saved') : null}
        {status === 'conflict' ? (
          <span className="text-warning">
            {t('common.conflict')}{' '}
            <button
              type="button"
              className="underline"
              onClick={async () => {
                await qc.invalidateQueries({ queryKey: qk.issue(org, issue.identifier) });
                editing.current = false;
                setStatus('idle');
                setEditorKey((k) => k + 1);
              }}
            >
              {t('issues.reloadDescription')}
            </button>
          </span>
        ) : null}
      </div>
    </div>
  );
}

function SubIssues({ issue }: { issue: IssueDetail }) {
  const { t } = useI18n();
  return (
    <section aria-labelledby="sub-issues" className="mt-6">
      <div className="mb-1 flex items-center justify-between">
        <h2 id="sub-issues" className="text-[13px] font-semibold">
          {t('issues.subIssues')}{' '}
          <span className="font-normal text-subtle">{issue.subIssues.length || ''}</span>
        </h2>
        {issue.viewerPermissions.update ? (
          <IconButton
            label={t('issues.addSubIssue')}
            size="icon-sm"
            onClick={() => setUi({ createIssue: { teamId: issue.teamId, parentId: issue.id } })}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          </IconButton>
        ) : null}
      </div>
      {issue.subIssues.map((s) => (
        <IssueRowCompact key={s.id} issue={s} />
      ))}
    </section>
  );
}

function Relations({ issue }: { issue: IssueDetail }) {
  const { t } = useI18n();
  const org = useOrgSlug();
  const orgPath = useOrgPath();
  const actions = useIssueActions();
  const [type, setType] = useState<'BLOCKS' | 'RELATES' | 'DUPLICATE'>('RELATES');
  const [query, setQuery] = useState('');
  const debounced = useDebounced(query, 200);
  const candidates = useQuery({
    queryKey: [...qk.issues(org), 'relation-search', debounced],
    queryFn: () =>
      api.get<{ data: IssueSummary[] }>(`/orgs/${org}/issues`, { q: debounced, limit: 20 }),
    enabled: debounced.length > 0,
  });
  const labelFor = (r: IssueDetail['relations'][number]): MessageKey =>
    r.type === 'BLOCKS'
      ? r.direction === 'outgoing'
        ? 'issues.blocks'
        : 'issues.blockedBy'
      : r.type === 'DUPLICATE'
        ? 'issues.duplicateOf'
        : 'issues.relatesTo';
  return (
    <section aria-labelledby="relations" className="mt-6">
      <h2 id="relations" className="mb-1 text-[13px] font-semibold">
        {t('issues.relations')}
      </h2>
      <ul className="flex flex-col">
        {issue.relations.map((r) => (
          <li
            key={r.id}
            className="flex items-center gap-2 rounded-md px-2 py-1 text-[13px] hover:bg-surface-2"
          >
            <span className="w-24 shrink-0 text-xs text-subtle">{t(labelFor(r))}</span>
            <StatusIcon type={r.issue.stateType} color="var(--muted)" />
            <a
              href={orgPath(`/issue/${r.issue.identifier}`)}
              className="min-w-0 flex-1 truncate hover:underline"
            >
              <span className="mr-1.5 font-mono text-xs text-subtle">{r.issue.identifier}</span>
              {r.issue.title}
            </a>
            {issue.viewerPermissions.update ? (
              <IconButton
                label={t('issues.removeRelation')}
                size="icon-sm"
                onClick={() => actions.unrelate.mutate(r.id, { onError: (e) => toastError(e, t) })}
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </IconButton>
            ) : null}
          </li>
        ))}
      </ul>
      {issue.viewerPermissions.update ? (
        <div className="mt-1 flex items-center gap-2">
          <select
            aria-label={t('issues.relationType')}
            value={type}
            onChange={(e) => setType(e.target.value as typeof type)}
            className="h-7 rounded-md border border-border bg-canvas px-1.5 text-xs"
          >
            <option value="RELATES">{t('issues.relatesTo')}</option>
            <option value="BLOCKS">{t('issues.blocks')}</option>
            <option value="DUPLICATE">{t('issues.duplicateOf')}</option>
          </select>
          <Picker
            label={t('issues.addRelation')}
            options={(candidates.data?.data ?? [])
              .filter((c) => c.id !== issue.id)
              .map((c) => ({ value: c.id, label: c.title, hint: c.identifier }))}
            value={null}
            onSearchChange={setQuery}
            onChange={(id) =>
              id &&
              actions.relate.mutate(
                { id: issue.id, type, relatedIssueId: id },
                { onError: (e) => toastError(e, t) },
              )
            }
            emptyText={
              debounced ? t('search.noResults', { query: debounced }) : t('issues.typeToSearch')
            }
            trigger={
              <Button size="sm" variant="ghost">
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                {t('issues.addRelation')}
              </Button>
            }
          />
        </div>
      ) : null}
    </section>
  );
}

function describeActivity(
  a: ActivityDto,
  t: (k: MessageKey, p?: Record<string, string | number>) => string,
  members: Map<string, MemberDto>,
): string[] {
  if (a.action === 'issue.created') return [t('activity.created')];
  if (a.action === 'issue.deleted') return [t('activity.deleted')];
  if (a.action === 'issue.restored') return [t('activity.restored')];
  if (a.action === 'issue.moved') return [t('activity.moved')];
  const name = (id: unknown) =>
    typeof id === 'string' ? (members.get(id)?.name ?? '—') : t('common.none');
  const out: string[] = [];
  for (const [field, change] of Object.entries(a.changes)) {
    const { from, to } = change;
    switch (field) {
      case 'state':
        out.push(t('activity.state', { from: String(from), to: String(to) }));
        break;
      case 'assignee':
        out.push(to ? t('activity.assigned', { to: name(to) }) : t('activity.unassigned'));
        break;
      case 'priority':
        out.push(t('activity.priority', { to: t(PRIORITY_KEYS[Number(to)] ?? 'priority.none') }));
        break;
      case 'labels': {
        const added = Array.isArray(to) ? to.join(', ') : '';
        const removed = Array.isArray(from) ? from.join(', ') : '';
        if (added) out.push(t('activity.labelsAdded', { labels: added }));
        if (removed) out.push(t('activity.labelsRemoved', { labels: removed }));
        break;
      }
      case 'title':
        out.push(t('activity.title', { to: String(to) }));
        break;
      case 'dueDate':
        out.push(to ? t('activity.dueDate', { to: String(to) }) : t('activity.dueDateRemoved'));
        break;
      case 'description':
        out.push(t('activity.description'));
        break;
      default:
        out.push(t('activity.field', { field }));
    }
  }
  return out;
}

function Activity({ issue }: { issue: IssueDetail }) {
  const { t, locale } = useI18n();
  const { me } = useOrgContext();
  const members = useMemberMap();
  const activity = useIssueActivity(issue.id);
  const comments = useIssueComments(issue.id);
  const org = useOrgSlug();
  const entries = [...(activity.data?.data ?? [])].reverse();
  return (
    <section aria-labelledby="activity" className="mt-8">
      <h2 id="activity" className="mb-3 text-[13px] font-semibold">
        {t('issues.activity')}
      </h2>
      <ol className="mb-6 flex flex-col gap-2">
        {entries.map((a) =>
          describeActivity(a, t, members).map((line, i) => (
            <li key={`${a.id}:${i}`} className="flex items-center gap-2 text-xs text-muted">
              <Avatar user={a.actor} size="xs" decorative />
              <span>
                <span className="font-medium text-fg">{a.actor?.name ?? t('activity.system')}</span>{' '}
                {line}
              </span>
              <time
                dateTime={a.createdAt}
                title={formatDateTime(a.createdAt, locale, me.timezone)}
                className="text-subtle"
              >
                · {formatRelative(a.createdAt, locale)}
              </time>
            </li>
          )),
        )}
      </ol>
      <h2 className="mb-3 text-[13px] font-semibold">{t('issues.comments')}</h2>
      <CommentThread
        comments={comments.data ?? []}
        target={{ kind: 'issue', id: issue.id }}
        cacheKey={qk.issueComments(org, issue.id)}
        canComment={issue.viewerPermissions.comment}
      />
    </section>
  );
}

function IssueMenu({ issue }: { issue: IssueDetail }) {
  const { t } = useI18n();
  const router = useRouter();
  const orgPath = useOrgPath();
  const confirm = useConfirm();
  const actions = useIssueActions();
  const teams = useTeams();
  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(t('common.copied'));
    } catch {
      toast.error(t('common.unknownError'));
    }
  };
  return (
    <Menu>
      <MenuTrigger asChild>
        <IconButton label={t('common.more')}>
          <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
        </IconButton>
      </MenuTrigger>
      <MenuContent align="end">
        <MenuItem onSelect={() => void copy(window.location.href)}>
          <Link2 className="h-3.5 w-3.5" aria-hidden="true" /> {t('issues.copyLink')}
        </MenuItem>
        <MenuItem onSelect={() => void copy(issue.identifier)}>
          <Copy className="h-3.5 w-3.5" aria-hidden="true" /> {t('issues.copyIdentifier')}
        </MenuItem>
        <MenuItem
          onSelect={() =>
            actions.watch.mutate(
              { id: issue.id, watching: !issue.viewerIsWatching },
              { onError: (e) => toastError(e, t) },
            )
          }
        >
          {issue.viewerIsWatching ? (
            <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          {issue.viewerIsWatching ? t('issues.unwatch') : t('issues.watch')}
        </MenuItem>
        {issue.viewerPermissions.update ? (
          <>
            <MenuItem
              onSelect={() =>
                actions.duplicate.mutate(issue.id, {
                  onSuccess: (copy) => router.push(orgPath(`/issue/${copy.identifier}`)),
                  onError: (e) => toastError(e, t),
                })
              }
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" /> {t('issues.duplicate')}
            </MenuItem>
            {(teams.data ?? [])
              .filter((x) => x.id !== issue.teamId && !x.archivedAt && x.viewerRole !== null)
              .slice(0, 8)
              .map((team) => (
                <MenuItem
                  key={team.id}
                  onSelect={() =>
                    actions.move.mutate(
                      { id: issue.id, teamId: team.id },
                      {
                        onSuccess: (moved) => router.replace(orgPath(`/issue/${moved.identifier}`)),
                        onError: (e) => toastError(e, t),
                      },
                    )
                  }
                >
                  {t('issues.moveToTeamNamed', { team: team.name })}
                </MenuItem>
              ))}
            <MenuItem
              onSelect={() =>
                actions.archive.mutate(
                  { id: issue.id, archived: !issue.archivedAt },
                  { onError: (e) => toastError(e, t) },
                )
              }
            >
              <Archive className="h-3.5 w-3.5" aria-hidden="true" />{' '}
              {issue.archivedAt ? t('common.restore') : t('common.archive')}
            </MenuItem>
          </>
        ) : null}
        {issue.viewerPermissions.delete ? (
          <>
            <MenuSeparator />
            <MenuItem
              danger
              onSelect={async () => {
                if (
                  !(await confirm({
                    title: t('issues.deleteTitle', { identifier: issue.identifier }),
                    description: t('issues.deleteConfirm'),
                    danger: true,
                    confirmLabel: t('common.delete'),
                  }))
                )
                  return;
                actions.remove.mutate(issue.id, {
                  onSuccess: () => {
                    toast.success(t('issues.deleted', { identifier: issue.identifier }));
                    router.push(orgPath('/my-issues'));
                  },
                  onError: (e) => toastError(e, t),
                });
              }}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> {t('common.delete')}
            </MenuItem>
          </>
        ) : null}
      </MenuContent>
    </Menu>
  );
}

export function IssueDetailView({ identifier }: { identifier: string }) {
  const { t } = useI18n();
  const org = useOrgSlug();
  const orgPath = useOrgPath();
  const qc = useQueryClient();
  const query = useIssue(identifier);
  const issue = query.data;
  const teams = useTeams();

  useTopic(
    issue ? `issue:${issue.id}` : null,
    (event) => {
      if (!issue) return;
      if (event.type.startsWith('comment.'))
        void qc.invalidateQueries({ queryKey: qk.issueComments(org, issue.id) });
      else {
        void qc.invalidateQueries({ queryKey: qk.issue(org, identifier) });
        void qc.invalidateQueries({ queryKey: qk.issueActivity(org, issue.id) });
      }
    },
    () => void qc.invalidateQueries({ queryKey: qk.issues(org) }),
  );

  if (query.isPending) {
    return (
      <div className="mx-auto max-w-5xl p-8">
        <Skeleton className="mb-4 h-8 w-2/3" />
        <Skeleton className="h-40" />
      </div>
    );
  }
  if (query.isError || !issue) {
    const notFound = query.error instanceof ApiError && query.error.status === 404;
    return (
      <EmptyState
        title={notFound ? t('common.notFound') : t('common.unknownError')}
        description={notFound ? t('common.notFoundDescription') : errorMessage(query.error, t)}
      />
    );
  }
  const team = teams.data?.find((x) => x.id === issue.teamId);
  return (
    <>
      <PageHeader
        title={issue.identifier}
        crumbs={team ? [{ label: team.name, href: orgPath(`/team/${team.key}/issues`) }] : []}
        actions={<IssueMenu issue={issue} />}
      />
      <title>{`${issue.identifier} ${issue.title} · NEXUS`}</title>
      {issue.archivedAt ? (
        <div role="status" className="bg-warning-soft px-4 py-1.5 text-center text-xs text-warning">
          {t('issues.archivedNotice')}
        </div>
      ) : null}
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-6 lg:grid-cols-[minmax(0,1fr)_260px] lg:px-8">
        <div className="min-w-0">
          {issue.parent ? (
            <a
              href={orgPath(`/issue/${issue.parent.identifier}`)}
              className="mb-2 inline-block text-xs text-subtle hover:text-fg"
            >
              {issue.parent.identifier} · {issue.parent.title}
            </a>
          ) : null}
          <Title key={issue.id} issue={issue} />
          <div className="mt-3">
            <Description key={issue.id} issue={issue} />
          </div>
          <SubIssues issue={issue} />
          <Relations issue={issue} />
          <Activity issue={issue} />
        </div>
        <Sidebar key={issue.id} issue={issue} />
      </div>
    </>
  );
}
