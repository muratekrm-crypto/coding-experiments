import { isValidDateOnly, orgRoutes, safeUrl } from '@nexus/shared';
import type { activityContract } from '@nexus/shared/contracts';
import type { MessageKey, TranslateVars } from '@/lib/i18n';

/**
 * Activity entries → human-readable sentences. Pure: translation and name lookups are injected,
 * so every action / change shape is unit- and property-tested. Values coming from history rows
 * are untrusted (old rows, other producers, redaction): anything unknown is described
 * generically and never rendered as "undefined" or "[object Object]".
 */

export type Activity = activityContract.Activity;
type T = (key: MessageKey, vars?: TranslateVars) => string;

/** A sentence variable: plain text, or a link (internal app path or external URL). */
export type SentenceValue = string | { label: string; href: string; external?: boolean };

export interface ActivityLine {
  key: MessageKey;
  vars: Record<string, SentenceValue>;
  count?: number;
}

export interface ActivityCommit {
  sha: string;
  message: string;
  href: string | null;
}

export interface ActivityActor {
  kind: 'user' | 'automation' | 'system' | 'integration';
  name: string;
  user: { id: string; name: string; avatarUrl: string | null } | null;
}

export interface ActivityDescription {
  actor: ActivityActor;
  lines: ActivityLine[];
  commits: ActivityCommit[];
}

export interface CustomFieldInfo {
  name: string;
  type: string;
  options: ReadonlyArray<{ id: string; name: string }>;
}

/** Name lookups from the shared reference data (all optional: unknown ids degrade gracefully). */
export interface ActivityLookups {
  user?: (id: string) => string | undefined;
  label?: (id: string) => string | undefined;
  project?: (id: string) => string | undefined;
  milestone?: (id: string) => string | undefined;
  team?: (id: string) => string | undefined;
  state?: (id: string) => string | undefined;
  issue?: (id: string) => { identifier: string; title?: string } | undefined;
  customField?: (id: string) => CustomFieldInfo | undefined;
  /** Calendar date (YYYY-MM-DD) for display. */
  formatDate?: (date: string) => string;
  /** Org-relative app path → href (adds the org slug). */
  href?: (path: string) => string;
}

export interface FormatContext {
  t: T;
  lookups?: ActivityLookups;
}

// ----------------------------------------------------------------------------- primitives

const MAX_TEXT = 140;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

function clip(s: string): string {
  const one = s.replace(/\s+/g, ' ').trim();
  return one.length > MAX_TEXT ? `${one.slice(0, MAX_TEXT - 1)}…` : one;
}

/** Non-empty display text of a primitive, or null. */
function text(v: unknown): string | null {
  if (typeof v === 'string') {
    const s = clip(v);
    return s ? s : null;
  }
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : null;
  return null;
}

const asString = (v: unknown): string | null => (typeof v === 'string' && v ? v : null);
const asNumber = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? v : null;

/** Any value in readable form (or null when there is nothing meaningful to show). */
function displayValue(v: unknown, ctx: FormatContext): string | null {
  if (typeof v === 'boolean') return ctx.t(v ? 'activity.values.yes' : 'activity.values.no');
  if (typeof v === 'string' && isValidDateOnly(v)) return formatDate(v, ctx);
  const s = text(v);
  if (s !== null) return s;
  if (Array.isArray(v)) {
    const parts = v.map((x) => text(x)).filter((x): x is string => x !== null);
    if (parts.length === v.length && parts.length > 0) return clip(parts.join(', '));
    if (v.length > 0) return ctx.t('activity.values.items', { count: v.length });
  }
  return null;
}

function formatDate(v: string, ctx: FormatContext): string {
  try {
    return ctx.lookups?.formatDate?.(v) || v;
  } catch {
    return v;
  }
}

/** Lookup that never throws and never returns an empty / non-string name. */
function lookup(fn: ((id: string) => unknown) | undefined, id: string): string | null {
  if (!fn) return null;
  try {
    const v = fn(id);
    return typeof v === 'string' && v.trim() ? clip(v) : null;
  } catch {
    return null;
  }
}

/** Name of an id-valued reference, falling back to a generic noun ("a label"). */
function refName(
  v: unknown,
  fn: ((id: string) => unknown) | undefined,
  unknownKey: MessageKey,
  ctx: FormatContext,
): string | null {
  if (v === null || v === undefined) return null;
  if (typeof v === 'string' && v) {
    const name = lookup(fn, v);
    if (name) return name;
    // Producers sometimes store names instead of ids.
    if (!UUID_RE.test(v)) return clip(v);
    return ctx.t(unknownKey);
  }
  return ctx.t(unknownKey);
}

function hrefOf(path: string, ctx: FormatContext): string {
  try {
    return ctx.lookups?.href?.(path) || path;
  } catch {
    return path;
  }
}

function issueRef(v: unknown, ctx: FormatContext): SentenceValue {
  if (typeof v === 'string' && v) {
    let found: { identifier: string; title?: string } | undefined;
    try {
      found = ctx.lookups?.issue?.(v);
    } catch {
      found = undefined;
    }
    const identifier = found && typeof found.identifier === 'string' ? found.identifier : null;
    if (identifier) return { label: identifier, href: hrefOf(orgRoutes.issue(identifier), ctx) };
    // Identifiers (ENG-42) may be stored directly.
    if (/^[A-Za-z][A-Za-z0-9]*-\d+$/.test(v))
      return { label: v, href: hrefOf(orgRoutes.issue(v), ctx) };
  }
  return ctx.t('activity.unknown.issue');
}

function humanize(key: string): string {
  const words = key
    .replace(/[._-]+/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .trim()
    .toLowerCase();
  return clip(words) || '—';
}

const ISSUE_FIELD_KEYS: Record<string, MessageKey> = {
  title: 'issues.fields.title',
  description: 'issues.fields.description',
  priority: 'issues.fields.priority',
  estimate: 'issues.fields.estimate',
  dueDate: 'issues.fields.dueDate',
  startDate: 'issues.fields.startDate',
  state: 'issues.fields.state',
  assignee: 'issues.fields.assignee',
  labels: 'issues.fields.labels',
  project: 'issues.fields.project',
  milestone: 'issues.fields.milestone',
  team: 'issues.fields.team',
  parent: 'issues.fields.parent',
};

function fieldLabel(key: string, ctx: FormatContext): string {
  const k = ISSUE_FIELD_KEYS[key];
  return k ? ctx.t(k).toLowerCase() : humanize(key);
}

const PRIORITY_KEYS = ['none', 'urgent', 'high', 'medium', 'low'] as const;
function priorityName(v: unknown, ctx: FormatContext): string | null {
  const n = asNumber(v);
  if (n === null || !Number.isInteger(n) || n < 0 || n > 4) return null;
  return ctx.t(`issues.priorities.${PRIORITY_KEYS[n]!}`);
}

const STATE_TYPES = ['backlog', 'unstarted', 'started', 'completed', 'canceled'] as const;
function stateTypeName(v: unknown, ctx: FormatContext): string | null {
  return typeof v === 'string' && (STATE_TYPES as readonly string[]).includes(v)
    ? ctx.t(`issues.stateTypes.${v as (typeof STATE_TYPES)[number]}`)
    : text(v);
}

const PROJECT_STATUSES = ['planned', 'started', 'paused', 'completed', 'canceled'] as const;
function projectStatusName(v: unknown, ctx: FormatContext): string | null {
  return typeof v === 'string' && (PROJECT_STATUSES as readonly string[]).includes(v)
    ? ctx.t(`issues.team.projectStatus.${v as (typeof PROJECT_STATUSES)[number]}`)
    : text(v);
}

const HEALTH = ['on_track', 'at_risk', 'off_track'] as const;
function healthName(v: unknown, ctx: FormatContext): string | null {
  return typeof v === 'string' && (HEALTH as readonly string[]).includes(v)
    ? ctx.t(`activity.health.${v as (typeof HEALTH)[number]}`)
    : text(v);
}

const FREQUENCIES = ['daily', 'weekly', 'monthly', 'yearly'] as const;
function frequencyName(v: unknown, ctx: FormatContext): string | null {
  return typeof v === 'string' && (FREQUENCIES as readonly string[]).includes(v)
    ? ctx.t(`activity.frequencies.${v as (typeof FREQUENCIES)[number]}`)
    : text(v);
}

const RELATION_TYPES = ['blocks', 'blocked_by', 'relates', 'duplicates', 'duplicated_by'] as const;
type RelationType = (typeof RELATION_TYPES)[number];
const isRelationType = (v: unknown): v is RelationType =>
  typeof v === 'string' && (RELATION_TYPES as readonly string[]).includes(v);

const line = (
  key: MessageKey,
  vars: Record<string, SentenceValue> = {},
  count?: number,
): ActivityLine => (count === undefined ? { key, vars } : { key, vars, count });

/** set / changed / removed variants by which side has a displayable value. */
function transition(
  from: string | null,
  to: string | null,
  keys: { set: MessageKey; changed: MessageKey; removed: MessageKey },
  fallback: ActivityLine,
): ActivityLine {
  if (from !== null && to !== null)
    return from === to ? fallback : line(keys.changed, { from, to });
  if (to !== null) return line(keys.set, { to });
  if (from !== null) return line(keys.removed, { from });
  return fallback;
}

/** Generic sentence for a change we do not know specifically. */
function genericChange(key: string, from: unknown, to: unknown, ctx: FormatContext): ActivityLine {
  const field = fieldLabel(key, ctx);
  const f = displayValue(from, ctx);
  const tv = displayValue(to, ctx);
  if (f !== null && tv !== null && f !== tv)
    return line('activity.generic.fieldChangedFromTo', { field, from: f, to: tv });
  if (tv !== null) return line('activity.generic.fieldSet', { field, to: tv });
  if (f !== null && (to === null || to === undefined))
    return line('activity.generic.fieldCleared', { field });
  return line('activity.generic.fieldChanged', { field });
}

// ------------------------------------------------------------------------- issue changes

function idList(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && !!x) : [];
}

function labelNames(ids: string[], ctx: FormatContext): string {
  return clip(
    ids
      .map((id) => refName(id, ctx.lookups?.label, 'activity.unknown.label', ctx) ?? '')
      .filter(Boolean)
      .join(', '),
  );
}

function customFieldLines(from: unknown, to: unknown, ctx: FormatContext): ActivityLine[] {
  const before = isRecord(from) ? from : {};
  const after = isRecord(to) ? to : {};
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])];
  if (keys.length === 0)
    return [line('activity.generic.fieldChanged', { field: humanize('customFields') })];
  return keys.slice(0, 10).map((id) => {
    let def: CustomFieldInfo | undefined;
    try {
      def = ctx.lookups?.customField?.(id);
    } catch {
      def = undefined;
    }
    const field =
      def && typeof def.name === 'string' && def.name.trim()
        ? clip(def.name)
        : ctx.t('activity.unknown.field');
    const value = after[id];
    if (value === null || value === undefined)
      return line('activity.issue.customFieldCleared', { field });
    let shown: string | null = null;
    if (def?.type === 'select' && typeof value === 'string') {
      const opt = Array.isArray(def.options) ? def.options.find((o) => o?.id === value) : undefined;
      shown = opt && typeof opt.name === 'string' ? clip(opt.name) : null;
    } else shown = displayValue(value, ctx);
    return shown === null
      ? line('activity.generic.fieldChanged', { field })
      : line('activity.issue.customFieldSet', { field, to: shown });
  });
}

function issueChangeLines(
  key: string,
  change: { from: unknown; to: unknown },
  all: Record<string, { from: unknown; to: unknown }>,
  ctx: FormatContext,
): ActivityLine[] {
  const { from, to } = change;
  const L = ctx.lookups;
  switch (key) {
    case 'state':
      return [
        transition(
          text(from),
          text(to),
          {
            set: 'activity.issue.stateSet',
            changed: 'activity.issue.stateChanged',
            removed: 'activity.issue.stateChangedUnknown',
          },
          line('activity.issue.stateChangedUnknown'),
        ),
      ];
    case 'stateId': {
      const f = typeof from === 'string' ? lookup(L?.state, from) : null;
      const tv = typeof to === 'string' ? lookup(L?.state, to) : null;
      return [
        transition(
          f,
          tv,
          {
            set: 'activity.issue.stateSet',
            changed: 'activity.issue.stateChanged',
            removed: 'activity.issue.stateChangedUnknown',
          },
          line('activity.issue.stateChangedUnknown'),
        ),
      ];
    }
    case 'stateType': {
      const f = stateTypeName(from, ctx);
      const tv = stateTypeName(to, ctx);
      return f && tv
        ? [line('activity.issue.stateTypeChanged', { from: f, to: tv })]
        : [line('activity.issue.stateChangedUnknown')];
    }
    case 'title': {
      const f = text(from);
      const tv = text(to);
      if (f && tv) return [line('activity.issue.titleChanged', { from: f, to: tv })];
      if (tv) return [line('activity.issue.titleSet', { to: tv })];
      return [genericChange(key, from, to, ctx)];
    }
    case 'description':
      return [line('activity.issue.descriptionEdited')];
    case 'priority': {
      const f = priorityName(from, ctx);
      const tv = priorityName(to, ctx);
      return f && tv
        ? [line('activity.issue.priorityChanged', { from: f, to: tv })]
        : [genericChange(key, from, to, ctx)];
    }
    case 'assignee':
    case 'assigneeId': {
      const f = refName(from, L?.user, 'activity.unknown.user', ctx);
      const tv = refName(to, L?.user, 'activity.unknown.user', ctx);
      if (f && tv) return [line('activity.issue.reassigned', { from: f, to: tv })];
      if (tv) return [line('activity.issue.assigned', { to: tv })];
      if (f) return [line('activity.issue.unassigned', { from: f })];
      return [genericChange('assignee', null, null, ctx)];
    }
    case 'labels':
    case 'labelIds': {
      const before = idList(from);
      const after = idList(to);
      const added = after.filter((id) => !before.includes(id));
      const removed = before.filter((id) => !after.includes(id));
      const out: ActivityLine[] = [];
      if (added.length)
        out.push(
          line('activity.issue.labelsAdded', { labels: labelNames(added, ctx) }, added.length),
        );
      if (removed.length)
        out.push(
          line(
            'activity.issue.labelsRemoved',
            { labels: labelNames(removed, ctx) },
            removed.length,
          ),
        );
      return out.length ? out : [genericChange('labels', null, null, ctx)];
    }
    case 'project':
    case 'projectId':
      return [
        transition(
          refName(from, L?.project, 'activity.unknown.project', ctx),
          refName(to, L?.project, 'activity.unknown.project', ctx),
          {
            set: 'activity.issue.projectSet',
            changed: 'activity.issue.projectChanged',
            removed: 'activity.issue.projectRemoved',
          },
          genericChange('project', null, null, ctx),
        ),
      ];
    case 'milestone':
    case 'milestoneId':
      return [
        transition(
          refName(from, L?.milestone, 'activity.unknown.milestone', ctx),
          refName(to, L?.milestone, 'activity.unknown.milestone', ctx),
          {
            set: 'activity.issue.milestoneSet',
            changed: 'activity.issue.milestoneChanged',
            removed: 'activity.issue.milestoneRemoved',
          },
          genericChange('milestone', null, null, ctx),
        ),
      ];
    case 'parent':
    case 'parentId': {
      const f = from === null || from === undefined ? null : issueRef(from, ctx);
      const tv = to === null || to === undefined ? null : issueRef(to, ctx);
      if (f && tv) return [line('activity.issue.parentChanged', { from: f, to: tv })];
      if (tv) return [line('activity.issue.parentSet', { to: tv })];
      if (f) return [line('activity.issue.parentRemoved', { from: f })];
      return [genericChange('parent', null, null, ctx)];
    }
    case 'team':
    case 'teamId': {
      const f = refName(from, L?.team, 'activity.unknown.team', ctx);
      const tv = refName(to, L?.team, 'activity.unknown.team', ctx);
      if (!f || !tv) return [genericChange('team', null, null, ctx)];
      const ident = all.identifier;
      const fromId = ident ? text(ident.from) : null;
      const toId = ident ? text(ident.to) : null;
      return fromId && toId
        ? [line('activity.issue.teamMovedIdentifier', { from: f, to: tv, fromId, toId })]
        : [line('activity.issue.teamMoved', { from: f, to: tv })];
    }
    case 'identifier': {
      // Reported together with the team move when both are present.
      if (all.team || all.teamId) return [];
      const f = text(from);
      const tv = text(to);
      return f && tv
        ? [line('activity.issue.identifierChanged', { from: f, to: tv })]
        : [genericChange(key, from, to, ctx)];
    }
    case 'estimate':
      return [
        transition(
          text(from),
          text(to),
          {
            set: 'activity.issue.estimateSet',
            changed: 'activity.issue.estimateChanged',
            removed: 'activity.issue.estimateRemoved',
          },
          genericChange(key, null, null, ctx),
        ),
      ];
    case 'dueDate':
    case 'startDate': {
      const date = (v: unknown) =>
        typeof v === 'string' && isValidDateOnly(v) ? formatDate(v, ctx) : null;
      const prefix = key === 'dueDate' ? 'dueDate' : 'startDate';
      return [
        transition(
          date(from),
          date(to),
          {
            set: `activity.issue.${prefix}Set`,
            changed: `activity.issue.${prefix}Changed`,
            removed: `activity.issue.${prefix}Removed`,
          },
          genericChange(key, null, null, ctx),
        ),
      ];
    }
    case 'customFields':
      return customFieldLines(from, to, ctx);
    case 'recurrence': {
      const tv = frequencyName(to, ctx);
      if (tv) return [line('activity.issue.recurrenceSet', { to: tv })];
      if (to === null || to === undefined) return [line('activity.issue.recurrenceRemoved')];
      return [genericChange(key, from, to, ctx)];
    }
    case 'duplicatedFrom':
      return [line('activity.issue.createdDuplicate', { issue: issueRef(to, ctx) })];
    case 'recurrenceOf':
      return [line('activity.issue.createdRecurring')];
    default:
      return [genericChange(key, from, to, ctx)];
  }
}

// ------------------------------------------------------------------------------ actions

function changesOf(entry: Activity): Record<string, { from: unknown; to: unknown }> {
  const out: Record<string, { from: unknown; to: unknown }> = {};
  if (!isRecord(entry.changes)) return out;
  for (const [k, v] of Object.entries(entry.changes)) {
    out[k] = isRecord(v) ? { from: v.from, to: v.to } : { from: undefined, to: v };
  }
  return out;
}

function relationLine(entry: Activity, ctx: FormatContext, added: boolean): ActivityLine {
  const change = changesOf(entry).relations;
  const value = added ? change?.to : change?.from;
  const info = isRecord(value) ? value : {};
  const issue = issueRef(info.issueId, ctx);
  if (!isRelationType(info.type))
    return line('activity.generic.fieldChanged', { field: humanize('relations') });
  if (added) return line(`activity.issue.relationAdded.${info.type}`, { issue });
  return line('activity.issue.relationRemoved', {
    relation: ctx.t(`activity.relationTypes.${info.type}`),
    issue,
  });
}

function pullRequestValue(v: unknown, ctx: FormatContext): SentenceValue {
  const pr = isRecord(v) ? v : {};
  const number = asNumber(pr.number);
  const title = text(pr.title);
  const label =
    number !== null
      ? clip(ctx.t('activity.issue.pullRequest', { number, title: title ?? '' }))
      : (title ?? '#?');
  const href = safeUrl(pr.url);
  return href && /^https?:/i.test(href) ? { label, href, external: true } : label;
}

function commitsOf(v: unknown): ActivityCommit[] {
  const data = isRecord(v) ? v : {};
  const list = Array.isArray(data.commits) ? data.commits : [];
  return list.slice(0, 10).flatMap((c) => {
    if (!isRecord(c)) return [];
    const sha = asString(c.sha);
    if (!sha) return [];
    const href = safeUrl(c.url);
    return [
      {
        sha: sha.slice(0, 12),
        message: text(c.message) ?? '',
        href: href && /^https?:/i.test(href) ? href : null,
      },
    ];
  });
}

/** Files and comments: the same sentences for issues and documents. */
function contributionLines(
  action: 'attachment_added' | 'attachment_removed' | 'commented',
  changes: Record<string, { from: unknown; to: unknown }>,
  ctx: FormatContext,
): ActivityLine[] {
  if (action === 'commented') return [line('activity.issue.commented')];
  const added = action === 'attachment_added';
  const file = text(added ? changes.attachment?.to : changes.attachment?.from);
  return [
    line(added ? 'activity.issue.attachmentAdded' : 'activity.issue.attachmentRemoved', {
      file: file ?? ctx.t('activity.unknown.file'),
    }),
  ];
}

function issueLines(entry: Activity, ctx: FormatContext): ActivityLine[] {
  const changes = changesOf(entry);
  switch (entry.action) {
    case 'created': {
      const lines: ActivityLine[] = [];
      if (changes.duplicatedFrom)
        lines.push(
          line('activity.issue.createdDuplicate', {
            issue: issueRef(changes.duplicatedFrom.to, ctx),
          }),
        );
      else if (changes.recurrenceOf) lines.push(line('activity.issue.createdRecurring'));
      else lines.push(line('activity.issue.created'));
      return lines;
    }
    case 'updated': {
      const lines = Object.entries(changes).flatMap(([k, c]) =>
        issueChangeLines(k, c, changes, ctx),
      );
      return lines.length ? lines : [line('activity.generic.updated')];
    }
    case 'archived':
      return [line('activity.issue.archived')];
    case 'restored':
      return [line('activity.issue.restored')];
    case 'deleted':
      return [
        line('activity.issue.deleted', {
          identifier: text(changes.identifier?.from) ?? ctx.t('activity.unknown.issue'),
        }),
      ];
    case 'relation_added':
      return [relationLine(entry, ctx, true)];
    case 'relation_removed':
      return [relationLine(entry, ctx, false)];
    case 'attachment_added':
    case 'attachment_removed':
    case 'commented':
      return contributionLines(entry.action, changes, ctx);
    case 'github.pr_opened':
    case 'github.pr_merged':
      return [
        line(
          entry.action === 'github.pr_merged'
            ? 'activity.issue.prMerged'
            : 'activity.issue.prOpened',
          {
            pr: pullRequestValue(changes.pullRequest?.to, ctx),
          },
        ),
      ];
    case 'github.commits_pushed': {
      const data = isRecord(changes.commits?.to) ? changes.commits!.to : {};
      const commits = commitsOf(data);
      const count = Math.max(commits.length, 1);
      return [
        line(
          'activity.issue.commitsPushed',
          {
            branch: text((data as Record<string, unknown>).branch) ?? '—',
            repository: text((data as Record<string, unknown>).repository) ?? '—',
          },
          count,
        ),
      ];
    }
    default:
      return genericAction(entry, changes, ctx);
  }
}

function projectLines(entry: Activity, ctx: FormatContext): ActivityLine[] {
  const changes = changesOf(entry);
  const L = ctx.lookups;
  const name = (k: string, which: 'from' | 'to') =>
    text(changes[k]?.[which]) ?? ctx.t('activity.unknown.project');
  switch (entry.action) {
    case 'created':
      return [line('activity.project.created', { name: name('name', 'to') })];
    case 'archived':
      return [line('activity.project.archived')];
    case 'unarchived':
      return [line('activity.project.unarchived')];
    case 'commented':
      // Comments on the project's updates are recorded on the project.
      return [line('activity.project.commented')];
    case 'update_posted':
      return [
        line('activity.project.updatePosted'),
        ...(changes.health ? projectChangeLines('health', changes.health, ctx) : []),
      ];
    case 'updated': {
      const lines = Object.entries(changes).flatMap(([k, c]) => projectChangeLines(k, c, ctx));
      return lines.length ? lines : [line('activity.generic.updated')];
    }
    case 'milestone_created':
      return [
        line('activity.project.milestoneCreated', {
          name: text(changes.name?.to) ?? ctx.t('activity.unknown.milestone'),
        }),
      ];
    case 'milestone_updated':
      return [
        line('activity.project.milestoneUpdated', {
          name:
            text(changes.name?.to) ??
            lookup(L?.milestone, entry.entityId) ??
            ctx.t('activity.unknown.milestone'),
        }),
      ];
    case 'milestone_deleted':
      return [
        line('activity.project.milestoneDeleted', {
          name: text(changes.name?.from) ?? ctx.t('activity.unknown.milestone'),
        }),
      ];
    case 'team_added':
      return [
        line('activity.project.teamAdded', {
          team: text(changes.team?.to) ?? ctx.t('activity.unknown.team'),
        }),
      ];
    case 'team_removed':
      return [
        line('activity.project.teamRemoved', {
          team: text(changes.team?.from) ?? ctx.t('activity.unknown.team'),
        }),
      ];
    case 'member_added':
      return [
        line('activity.project.memberAdded', {
          member:
            refName(changes.member?.to, L?.user, 'activity.unknown.user', ctx) ??
            ctx.t('activity.unknown.user'),
        }),
      ];
    case 'member_removed':
      return [
        line('activity.project.memberRemoved', {
          member:
            refName(changes.member?.from, L?.user, 'activity.unknown.user', ctx) ??
            ctx.t('activity.unknown.user'),
        }),
      ];
    case 'member_left':
      return [line('activity.project.memberLeft')];
    case 'dependency_added':
      return [
        line('activity.project.dependencyAdded', {
          project: text(changes.dependsOn?.to) ?? ctx.t('activity.unknown.project'),
        }),
      ];
    case 'dependency_removed':
      return [
        line('activity.project.dependencyRemoved', {
          project: text(changes.dependsOn?.from) ?? ctx.t('activity.unknown.project'),
        }),
      ];
    default:
      return genericAction(entry, changes, ctx);
  }
}

function projectChangeLines(
  key: string,
  change: { from: unknown; to: unknown },
  ctx: FormatContext,
): ActivityLine[] {
  const { from, to } = change;
  switch (key) {
    case 'name': {
      const f = text(from);
      const tv = text(to);
      return f && tv
        ? [line('activity.project.renamed', { from: f, to: tv })]
        : [genericChange(key, from, to, ctx)];
    }
    case 'status': {
      const f = projectStatusName(from, ctx);
      const tv = projectStatusName(to, ctx);
      return f && tv
        ? [line('activity.project.statusChanged', { from: f, to: tv })]
        : [genericChange(key, from, to, ctx)];
    }
    case 'leadId': {
      const f = refName(from, ctx.lookups?.user, 'activity.unknown.user', ctx);
      const tv = refName(to, ctx.lookups?.user, 'activity.unknown.user', ctx);
      if (tv) return [line('activity.project.leadSet', { to: tv })];
      if (f) return [line('activity.project.leadRemoved', { from: f })];
      return [genericChange('lead', null, null, ctx)];
    }
    case 'startDate':
    case 'targetDate': {
      const tv = typeof to === 'string' && isValidDateOnly(to) ? formatDate(to, ctx) : null;
      const prefix = key === 'startDate' ? 'startDate' : 'targetDate';
      if (tv) return [line(`activity.project.${prefix}Set`, { to: tv })];
      if (to === null) return [line(`activity.project.${prefix}Removed`)];
      return [genericChange(key, from, to, ctx)];
    }
    case 'health': {
      const f = healthName(from, ctx);
      const tv = healthName(to, ctx);
      if (f && tv) return [line('activity.project.healthChanged', { from: f, to: tv })];
      if (tv) return [line('activity.project.healthSet', { to: tv })];
      return [genericChange(key, from, to, ctx)];
    }
    default:
      return [genericChange(key, from, to, ctx)];
  }
}

function documentLines(entry: Activity, ctx: FormatContext): ActivityLine[] {
  const changes = changesOf(entry);
  switch (entry.action) {
    case 'created':
      return [
        line(changes.duplicatedFrom ? 'activity.document.duplicated' : 'activity.document.created'),
      ];
    case 'renamed': {
      const f = text(changes.title?.from);
      const tv = text(changes.title?.to);
      return f && tv
        ? [line('activity.document.renamed', { from: f, to: tv })]
        : [genericChange('title', changes.title?.from, changes.title?.to, ctx)];
    }
    case 'updated': {
      // Linking a page to a project (or moving it between projects / unlinking it).
      const lines = Object.entries(changes).map(([k, c]) =>
        k === 'projectId'
          ? transition(
              refName(c.from, ctx.lookups?.project, 'activity.unknown.project', ctx),
              refName(c.to, ctx.lookups?.project, 'activity.unknown.project', ctx),
              {
                set: 'activity.document.projectSet',
                changed: 'activity.document.projectChanged',
                removed: 'activity.document.projectRemoved',
              },
              genericChange('project', null, null, ctx),
            )
          : genericChange(k, c.from, c.to, ctx),
      );
      return lines.length ? lines : [line('activity.generic.updated')];
    }
    case 'moved':
      return [line('activity.document.moved')];
    case 'archived':
      return [line('activity.document.archived')];
    case 'restored':
      return [line('activity.document.restored')];
    case 'version_created':
      return [line('activity.document.versionCreated')];
    case 'version_restored':
      return [
        line('activity.document.versionRestored', { version: text(changes.version?.to) ?? '?' }),
      ];
    case 'attachment_added':
    case 'attachment_removed':
    case 'commented':
      return contributionLines(entry.action, changes, ctx);
    default:
      return genericAction(entry, changes, ctx);
  }
}

function genericAction(
  entry: Activity,
  changes: Record<string, { from: unknown; to: unknown }>,
  ctx: FormatContext,
): ActivityLine[] {
  const action = typeof entry.action === 'string' ? entry.action : '';
  if (action === 'updated') {
    const lines = Object.entries(changes).map(([k, c]) => genericChange(k, c.from, c.to, ctx));
    return lines.length ? lines : [line('activity.generic.updated')];
  }
  return [line('activity.generic.action', { action: humanize(action || 'updated') })];
}

function describeActor(entry: Activity, t: T): ActivityActor {
  const user =
    entry.actor && typeof entry.actor.name === 'string' && entry.actor.name.trim()
      ? {
          id: entry.actor.id,
          name: entry.actor.name,
          avatarUrl: entry.actor.avatarUrl ?? null,
        }
      : null;
  switch (entry.actorType) {
    case 'automation':
      return { kind: 'automation', name: t('activity.actors.automation'), user: null };
    case 'system':
      return { kind: 'system', name: t('activity.actors.system'), user: null };
    case 'integration':
      return {
        kind: 'integration',
        name: t(
          typeof entry.action === 'string' && entry.action.startsWith('github.')
            ? 'activity.actors.github'
            : 'activity.actors.integration',
        ),
        user: null,
      };
    case 'api_key':
      return user
        ? { kind: 'user', name: t('activity.actors.apiKey', { name: user.name }), user }
        : { kind: 'integration', name: t('activity.actors.api'), user: null };
    default:
      return user
        ? { kind: 'user', name: user.name, user }
        : { kind: 'user', name: t('activity.actors.deletedUser'), user: null };
  }
}

/** Describe one activity entry: actor + one sentence per change (+ pushed commits). */
export function describeActivity(entry: Activity, ctx: FormatContext): ActivityDescription {
  const actor = describeActor(entry, ctx.t);
  let lines: ActivityLine[];
  switch (entry.entityType) {
    case 'issue':
      lines = issueLines(entry, ctx);
      break;
    case 'project':
    case 'milestone':
      lines = projectLines(entry, ctx);
      break;
    case 'document':
    case 'database':
      lines = documentLines(entry, ctx);
      break;
    default:
      lines = genericAction(entry, changesOf(entry), ctx);
  }
  const commits =
    entry.action === 'github.commits_pushed' ? commitsOf(changesOf(entry).commits?.to) : [];
  return { actor, lines: lines.length ? lines : [line('activity.generic.updated')], commits };
}

// ------------------------------------------------------------------------------ rendering

const MARK = '⁣';

/**
 * Translate a line, returning the text split into segments so links can be rendered in place:
 * strings stay text, `{ label, href }` variables become link segments.
 */
export function lineSegments(
  l: ActivityLine,
  t: T,
): Array<string | { label: string; href: string; external?: boolean }> {
  const links: Array<{ label: string; href: string; external?: boolean }> = [];
  const vars: TranslateVars = {};
  for (const [k, v] of Object.entries(l.vars)) {
    if (typeof v === 'string') vars[k] = v;
    else {
      vars[k] = `${MARK}${links.length}${MARK}`;
      links.push(v);
    }
  }
  if (l.count !== undefined) vars.count = l.count;
  const out = t(l.key, vars);
  if (links.length === 0) return [out];
  return out
    .split(MARK)
    .map((part, i) => (i % 2 === 1 ? (links[Number(part)] ?? part) : part))
    .filter((p) => p !== '');
}

/** Plain-text sentence (screen reader labels, tests). */
function lineText(l: ActivityLine, t: T): string {
  return lineSegments(l, t)
    .map((s) => (typeof s === 'string' ? s : s.label))
    .join('');
}

/** "Alice changed the status from Todo to Done; assigned the issue to Bob" */
export function activityText(entry: Activity, ctx: FormatContext): string {
  const d = describeActivity(entry, ctx);
  return `${d.actor.name} ${d.lines.map((l) => lineText(l, ctx.t)).join('; ')}`;
}
