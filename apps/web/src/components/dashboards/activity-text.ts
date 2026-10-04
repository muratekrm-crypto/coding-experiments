import { orgRoutes, orgUrl } from '@nexus/shared';
import type { Activity } from '@/lib/api/dashboards';
import type { MessageKey, TranslateVars } from '@/lib/i18n';

/** Human-readable activity feed entries (dashboards widget and people profiles). */
type T = (key: MessageKey, vars?: TranslateVars) => string;

const ACTIONS = ['created', 'updated', 'commented', 'archived', 'restored', 'deleted'] as const;
const ENTITIES = ['issue', 'project', 'document', 'milestone', 'team'] as const;

/** Display name from the change set when the entry carries one (title / name / identifier). */
function entityName(a: Activity): string | null {
  for (const field of ['title', 'name', 'identifier']) {
    const change = a.changes[field];
    const value = change ? (change.to ?? change.from) : null;
    if (typeof value === 'string' && value.trim()) return value;
  }
  return null;
}

export function activitySentence(t: T, a: Activity): string {
  const actor =
    a.actor?.name ??
    (a.actorType === 'user' ? t('dashboards.activity.someone') : t('dashboards.activity.system'));
  const name = entityName(a);
  const kind = (ENTITIES as readonly string[]).includes(a.entityType)
    ? (a.entityType as (typeof ENTITIES)[number])
    : 'item';
  const entity = name ? `“${name}”` : t(`dashboards.activity.entity.${kind}`);
  const action = (ACTIONS as readonly string[]).includes(a.action)
    ? (a.action as (typeof ACTIONS)[number])
    : 'changed';
  return t(`dashboards.activity.${action}`, { actor, entity });
}

export function activityHref(slug: string, a: Activity): string | null {
  if (a.action === 'deleted') return null;
  if (a.entityType === 'project') return orgUrl(slug, orgRoutes.project(a.entityId));
  if (a.entityType === 'document') return orgUrl(slug, orgRoutes.doc(a.entityId));
  return null;
}

const FIELD_NAMES = [
  'title',
  'description',
  'stateId',
  'assigneeId',
  'priority',
  'labelIds',
  'projectId',
  'milestoneId',
  'parentId',
  'dueDate',
  'startDate',
  'estimate',
  'teamId',
  'name',
  'status',
  'health',
  'leadId',
  'targetDate',
] as const;

/** Changed field names in words ("status, assignee"); unknown fields are shown as-is. */
export function fieldList(t: T, fields: readonly string[]): string {
  return fields
    .map((f) =>
      (FIELD_NAMES as readonly string[]).includes(f)
        ? t(`dashboards.activity.fieldNames.${f as (typeof FIELD_NAMES)[number]}`)
        : f,
    )
    .join(', ');
}
